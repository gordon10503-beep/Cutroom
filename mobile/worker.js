importScripts('ffmpeg-core.js');
function audioFilter(key,speed,rate){
 const pitch=2**(Number(key)/12),tempo=Number(speed);
 if(!(pitch>0&&tempo>0&&Number.isFinite(pitch)&&Number.isFinite(tempo)))throw Error('Choose a finite pitch and positive tempo.');
 const filters=[];
 if(pitch!==1)filters.push('asetrate='+Math.round(rate*pitch),'aresample='+rate);
 let factor=tempo/pitch;
 if(!Number.isFinite(factor)||factor<=0||Math.round(rate*pitch)<1||rate*pitch>2147483647)throw Error('Pitch or tempo exceeds the audio engine range.');
 while(factor<.5){filters.push('atempo=0.5');factor*=2}
 while(factor>2){filters.push('atempo=2');factor/=2}
 if(factor!==1)filters.push('atempo='+factor);
 return filters.join(',')||'anull';
}
self.onmessage=async({data})=>{
 try{const value=await processMedia(data);self.postMessage({value})}
 catch(error){self.postMessage({error:error.message||String(error)})}
};
async function processMedia({file,song,operation,options}){
 const core=await createFFmpegCore(),fs=core.FS;
 let lastError='';
 core.setLogger(({message})=>{lastError=message});
 function command(tool,args){
  core.reset();lastError='';
  const code=core[tool](...args.map(String));
  if(code!==0&&!(tool==='ffprobe'&&code===-1))throw Error(lastError||'Could not process this media.');
 }
 function mount(blob,dir){
  fs.mkdir(dir);fs.mount(fs.filesystems.WORKERFS,{blobs:[{name:'source',data:blob}]},dir);
  return dir+'/source';
 }
 const input=mount(file,'/input');
 function probe(...args){
  command('ffprobe',['-v','error',...args,'-of','json','-o','meta.json',input]);
  return JSON.parse(fs.readFile('meta.json',{encoding:'utf8'}));
 }
 const meta=probe('-show_streams','-show_format'),v=meta.streams.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic),a=meta.streams.find(s=>s.codec_type==='audio');
 const duration=Number(meta.format.duration)||0;
 if(operation==='probe')return {duration,width:v?.width||0,height:v?.height||0,audio:!!a};
 if(operation==='frames'){
  // Ordinary AVC MP4s store one presentation timestamp per frame in the
  // sample table. Sort B-frames into display order without decoding pixels.
  if(v?.codec_name==='h264'&&meta.format.format_name.includes('mp4')&&Number(v.nb_frames)>0){
   const {packets}=probe('-select_streams','V:0','-show_packets','-show_entries','packet=pts_time,flags');
   const times=(packets||[]).filter(p=>!p.flags?.includes('D')).map(p=>Number(p.pts_time)-(Number(meta.format.start_time)||0)).sort((a,b)=>a-b);
   if(times.length===Number(v.nb_frames)&&times.every((t,i)=>Number.isFinite(t)&&t>=0&&(!i||t>times[i-1])))return {times};
  }
  const {frames}=probe('-select_streams','V:0','-show_frames','-show_entries','frame=best_effort_timestamp_time');
  return {times:frames.map(f=>Number(f.best_effort_timestamp_time)-(Number(meta.format.start_time)||0))};
 }
 const d=options, encode=(...args)=>command('exec',['-v','error',...args]);
 let phase='Rendering audio',expected=(d.sourceDuration||duration)/Number(d.tempo||1);
 let lastUpdate=0;
 core.setProgress(({time})=>{
  if(performance.now()-lastUpdate<120)return;
  lastUpdate=performance.now();
  self.postMessage({progress:{label:phase,fraction:expected>0?Math.min(.99,time/1e6/expected):null}});
 });
 const video=['-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','ultrafast','-threads',1,'-pix_fmt','yuv420p','-c:a','aac'];
 function blob(name,type){return new Blob([fs.readFile(name)],{type})}
 let track=input;
 if(d.task==='loop'||d.task==='audio'){
  const audio=d.task==='loop'?mount(song,'/song'):input;
  let rate=Number(a?.sample_rate)||48000;
  // Normalize to a known rate before applying a pitch ratio.
  const filter='aresample='+rate+','+audioFilter(d.key,d.tempo,rate);
  track='edited.wav';encode('-i',audio,'-map','0:a:0','-af',filter,'-c:a','pcm_s24le',track);
  if(d.task==='loop'){
   command('ffprobe',['-v','error','-show_entries','format=duration','-of','json','-o','length.json',track]);
   const length=JSON.parse(fs.readFile('length.json',{encoding:'utf8'})).format.duration;
   phase='Rendering video';expected=Number(length);
   encode('-stream_loop',-1,'-ignore_loop',1,'-i',input,'-i',track,'-map','0:v:0','-map','1:a:0','-t',length,'-vf','fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2',...video.slice(2),'cover.mp4');
   return blob('cover.mp4','video/mp4');
  }
  if(d.mode==='none')return blob(track,'audio/wav');
 }
 const bounds=d.boundaries;
 const count=d.ranges?.length??bounds.length-1;
 for(let i=d.fromIndex??0;i<count;i++){
  const [start,end]=d.ranges?.[i]??[bounds[i],bounds[i+1]],name='clip-'+String(i+1).padStart(3,'0');
  phase='Clip '+(i+1)+' of '+count;
  expected=(end-start)/(d.task==='audio'?d.tempo:1);
  self.postMessage({progress:{label:phase,fraction:0}});
  const output=name+(d.task==='story'?'.mp4':'.wav');
  if(d.task==='story'){
   if(d.mode==='custom'){
    const first=d.frames[i*2],stop=d.frames[i*2+1];
    const seek=meta.format.format_name.includes('mp4')&&Number(v.start_time)===0&&Number(meta.format.start_time)===0;
    const trim='trim=start_frame='+(seek?0:first)+':end_frame='+(seek?stop-first:stop)+',setpts=PTS-STARTPTS,pad=ceil(iw/2)*2:ceil(ih/2)*2';
    const inputArgs=seek?['-ss',start.toFixed(6),'-i',input,'-t',(end-start).toFixed(6)]:['-i',input];
    const audioArgs=seek?[]:['-af','atrim=start='+start+':end='+end+',asetpts=PTS-STARTPTS'];
    encode(...inputArgs,'-map','0:V:0','-map','0:a:0?','-vf',trim,...audioArgs,'-vsync','vfr',...video.slice(2),output);
   }else encode('-ss',start,'-i',input,'-t',end-start,'-map','0:V:0','-map','0:a:0?',...video,output);
  }else{
   const rate=Number(a.sample_rate),first=Math.round(start*rate/d.tempo),stop=Math.round(end*rate/d.tempo);
   const trim=end===d.sourceDuration?[]:['-af','atrim=end_sample='+(stop-first)];
   encode('-ss',first/rate,'-i',track,...trim,'-c:a','pcm_s24le',output);
  }
  // Wait for storage before rendering the next clip to bound peak memory.
  const bytes=fs.readFile(output);
  fs.unlink(output);
  await new Promise(resolve=>{
   self.onmessage=resolve;
   self.postMessage({part:{name:output,bytes}},[bytes.buffer]);
  });
 }
 return null;
}

