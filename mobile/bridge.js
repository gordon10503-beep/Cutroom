import {Zip,ZipPassThrough} from 'fflate';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {Filesystem, Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';

const downloads=Capacitor.getPlatform()==='android'?registerPlugin('CutroomDownloads'):null;
const story=downloads?registerPlugin('CutroomStory'):null;
const sources=new Map();
const testing=!Capacitor.isNativePlatform()&&new URLSearchParams(location.search).has('preview');
function job(operation,payload,onProgress,savePart){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('worker.js');
  worker.onmessage=async({data})=>{
   if(data.progress){onProgress?.(data.progress);return}
   if(data.part){
    try{
     await savePart(data.part.name,new Blob([data.part.bytes]));
     worker.postMessage('saved');
    }catch(error){worker.terminate();reject(error)}
    return;
   }
   worker.terminate();
   if(data.error)reject(Error(data.error));else resolve(data.value);
  };
  worker.onerror=e=>{worker.terminate();reject(Error(e.message||'The media worker stopped.'))};
  worker.postMessage({operation,...payload});
 });
}
function preview(id){return id==='sample'?'assets/alpine-session.mp4':sources.get(id).url}
async function grid(file,options,onProgress,savePart){
 const img=await createImageBitmap(file);
 try{
  const {rows,cols,portrait,x,y,zoom}=options;
  if(![rows,cols].every(n=>Number.isInteger(+n)&&n>=1&&n<=10))throw Error('Choose 1–10 rows and columns.');
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=portrait?1440:1080;
  const ctx=canvas.getContext('2d',{alpha:false});
  const fit=options.keep?Math.max:Math.min;
  const scale=fit(img.width/(cols*canvas.width),img.height/(rows*canvas.height))/(options.keep?1:zoom);
  const w=canvas.width*scale,h=canvas.height*scale;
  const left=(img.width-cols*w)*(options.keep?.5:x),top=(img.height-rows*h)*(options.keep?.5:y);
  for(let index=0;index<rows*cols;index++){
   const r=Math.floor(index/cols),c=index%cols;
   onProgress?.({label:"Tile "+(r*cols+c+1)+" of "+rows*cols,fraction:(r*cols+c)/(rows*cols)});
   ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,left+w*c,top+h*r,w,h,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
   await savePart('post-'+String(rows*cols-index).padStart(3,'0')+'.jpg',blob);
  }
 } finally{img.close()}
}
async function request(route,body,headers,onProgress){
 if(route==='/upload'){
  const id=crypto.randomUUID(),file=body;
  let meta;
  if(headers['X-Tool']==='grid'){
   const img=await createImageBitmap(file);meta={width:img.width,height:img.height};img.close();
  }else meta=await job('probe',{file});
  const token=story&&headers['X-Tool']==='story'?(await story.claimVideo()).token:null;
  sources.set(id,{file,url:URL.createObjectURL(file),token,audio:meta.audio});return {...meta,id};
 }
 const options=JSON.parse(body);
 const source=sources.get(options.id);
 const getFile=async()=>source?.file??new File([await (await fetch('assets/alpine-session.mp4')).blob()],'sample.mp4');
 if(route==='/frames')return job('frames',{file:await getFile()});
 const {task}=options;
 const native=Capacitor.isNativePlatform();
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 const total=task==='grid'?options.rows*options.cols:(options.ranges?.length??options.boundaries?.length-1);
 const files=[],chunks=[];
 const zip=!testing&&!native&&total?new Zip((error,bytes)=>{if(error)throw error;chunks.push(bytes)}):null;
 async function savePart(name,blob){
  if(testing){
   const type=name.endsWith('.mp4')?'video/mp4':name.endsWith('.wav')?'audio/wav':'image/jpeg';
   files.push({name,blob:blob.slice(0,blob.size,type)});
   return;
  }
  if(zip){
   const entry=new ZipPassThrough(name);
   zip.add(entry);entry.push(new Uint8Array(await blob.arrayBuffer()),true);
   return;
  }
  const label='Saving file '+(files.length+1)+' of '+total;
  const saved=await saveFile(blob,stamp,name,onProgress,label,total>1);
  files.push(saved);
 }
 let blob;
 try{
  const token=options.id==='sample'?'sample':source?.token;
  if(task==='story'&&story&&token){
   const ranges=options.ranges??options.boundaries.slice(1).map((end,i)=>[options.boundaries[i],end]);
   const listener=await story.addListener('progress',event=>onProgress?.(event));
   try{
    const result=await story.exportClips({token,stamp,ranges,frames:options.frames,audio:source?.audio??true,
     mp4:!source||/\.mp4$/i.test(source.file.name)});
    files.push(...result.files);
   }catch(e){
    if(e.code!=='FALLBACK')throw e;
   }finally{await listener.remove()}
   if(files.length<total)options.fromIndex=files.length;
  }
  if(task==='grid')await grid(await getFile(),options,onProgress,savePart);
  else if(!files.length||files.length<total){
   const progress=task==='story'&&story?event=>onProgress?.({...event,label:event.label+' · Keep app open'}):onProgress;
   blob=await job('export',{file:await getFile(),song:sources.get(options.song)?.file,options},progress,savePart);
  }
 }catch(error){
  if(!testing&&files.length)throw Error(files.length+' of '+total+' files saved. See Saved exports. '+error.message);
  throw error;
 }
 if(files.length){
  files.sort((a,b)=>a.name.localeCompare(b.name));
  if(files.length===1)return files[0];
  const location=files.every(f=>f.location==='Downloads/Cutroom')?'Downloads/Cutroom':null;
  const missing=files.filter(f=>f.warning).length;
  return {files,location,warning:missing?missing+' files saved only in Cutroom. Tap Saved exports to retry.':''};
 }
 const name=task==='grid'?'profile-grid.zip':task==='story'?'story-clips.zip':task==='loop'?'cover-loop.mp4':options.mode==='none'?'audio-mix.wav':'audio-clips.zip';
 if(zip){zip.end();blob=new Blob(chunks,{type:'application/zip'})}
 if(!native)return {url:URL.createObjectURL(blob),name,blob};
 return saveFile(blob,stamp,name,onProgress,'Saving export',false);
}
async function saveFile(blob,stamp,name,onProgress,label,batch){
 const finalName=stamp+'-'+name,path='Cutroom/'+finalName,temp=path+'.partial';
 try{
  for(let offset=0;offset<blob.size;offset+=786432){
   onProgress?.({label,fraction:offset/blob.size});
   const chunk=blob.slice(offset,offset+786432);
   const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(reader.error);reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(chunk)});
   const args={path:temp,directory,data:encoded,recursive:true};
   if(offset===0)await Filesystem.writeFile(args);else await Filesystem.appendFile(args);
  }
  await Filesystem.rename({from:temp,to:path,directory});
 }catch(error){
  await Filesystem.deleteFile({path:temp,directory}).catch(()=>{});
  throw Error('Could not save export: '+error.message);
 }
 const result={name:finalName,path};
 if(downloads){
  onProgress?.({label:'Saving to Downloads'});
  try{
   const saved=await downloads.download({name:finalName,batch});
   result.location=saved?.location;
  }catch(error){result.warning=error.message}
 }
 return result;
}
const directory=Capacitor.getPlatform()==='android'?Directory.External:Directory.Documents;
async function share(result){
 const files=await Promise.all((result.files||[result]).map(async({path})=>{
  const {uri}=await Filesystem.getUri({path,directory});
  return uri;
 }));
 try{await Share.share({files})}catch(e){if(!/cancel/i.test(e.message))throw e}
}
async function exportsList(){
 await Filesystem.mkdir({path:'Cutroom',directory,recursive:true}).catch(()=>{});
 const {files}=await Filesystem.readdir({path:'Cutroom',directory});
 return files.filter(f=>f.type==='file'&&!f.name.endsWith('.partial')).map(f=>f.name).sort((a,b)=>b.slice(0,24).localeCompare(a.slice(0,24))||a.localeCompare(b));
}
window.mobileMedia={testing,downloads,request,preview,exportsList,share:Capacitor.isNativePlatform()?share:null,
 saveText:(blob,name)=>saveFile(blob,new Date().toISOString().replace(/[:.]/g,'-'),name,null,'Saving',false),
 release(id){
 const source=sources.get(id);if(source){URL.revokeObjectURL(source.url);sources.delete(id)}
}};
