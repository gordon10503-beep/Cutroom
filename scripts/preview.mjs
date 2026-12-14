import {createServer} from 'node:http';
import {createReadStream,watch,readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {stat} from 'node:fs/promises';
import {spawn,execFileSync} from 'node:child_process';
import {extname,resolve,sep} from 'node:path';

const root=resolve('dist/mobile'),port=8790,host='127.0.0.1',url='http://'+host+':'+port+'/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.mp4':'video/mp4','.jpg':'image/jpeg','.ico':'image/x-icon'};
const clients=new Set();
const server=createServer(async(req,res)=>{
 try{
  if(req.headers.host!==host+':'+port)throw Error();
  const path=decodeURIComponent(new URL(req.url,url).pathname);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Cutroom-Preview','1');
  if(path==='/events'){
   res.writeHead(200,{'Content-Type':'text/event-stream'});
   res.write(': connected\n\n');clients.add(res);
   res.on('close',()=>clients.delete(res));return;
  }
  const file=path==='/'?resolve('scripts/preview.html'):resolve(root,'.'+path);
  if(path!=='/'&&!file.startsWith(root+sep))throw Error();
  const {size}=await stat(file);
  const type=types[extname(file)];
  if(!type)throw Error();
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start=range?Number(range[1]):0,end=range?.[2]?Math.min(+range[2],size-1):size-1;
  if(start>end){res.writeHead(416);res.end();return}
  if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  res.writeHead(range?206:200,{'Content-Type':type,'Content-Length':end-start+1,'Accept-Ranges':'bytes'});
  const stream=createReadStream(file,{start,end});
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy()).pipe(res);
 }catch{res.writeHead(404);res.end()}
});
function open(){
 console.log('Cutroom mobile preview',url);
 if(!process.argv.includes('--no-open'))spawn('explorer.exe',[url],{detached:true,stdio:'ignore'}).unref();
}
function build(){execFileSync(process.execPath,['scripts/build-mobile.mjs'],{stdio:'inherit'})}
server.on('error',async err=>{
 if(err.code==='EADDRINUSE'&&(await fetch(url).catch(()=>null))?.headers.get('X-Cutroom-Preview')==='1'){open();return}
 throw err;
});
server.listen(port,host,()=>{
 build();open();
 console.log('Watching editor files. Press Ctrl+C to stop.');
 // Ignore metadata-only events, including reads of a sample asset on Windows.
 function fingerprint(){
  const hash=createHash('sha256');
  for(const path of ['app.js','style.css','index.html','scripts/preview.html',...['mobile','assets'].flatMap(dir=>readdirSync(dir,{withFileTypes:true}).filter(f=>f.isFile()).map(f=>dir+'/'+f.name))]){
   hash.update(path).update(readFileSync(path));
  }
  return hash.digest('hex');
 }
 let timer,previous=fingerprint();
 for(const folder of ['.','mobile','assets','scripts'])watch(folder,(_,name)=>{
  if(folder==='.'&&!['index.html','style.css','app.js'].includes(name))return;
  if(folder==='scripts'&&name!=='preview.html')return;
  clearTimeout(timer);timer=setTimeout(()=>{
   try{
    const next=fingerprint();
    if(next===previous)return;
    build();previous=next;
    for(const res of clients)res.write('data: reload\n\n');
   }
   catch{console.error('Build failed. Save again to retry.')}
  },300);
 });
});
