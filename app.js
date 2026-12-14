const $ = id => document.getElementById(id);
const paths = {
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 moon:'<path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>',
 scissors:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3"/>',
 grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 12h18M12 3v18"/>',
 loop:'<path d="m17 2 4 4-4 4M3 12V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-2v3a3 3 0 0 1-3 3H3"/>',
 audio:'<path d="M3 10v4m4-9v14m5-17v20m5-16v12m4-8v4"/>',
 monitor:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8m-4-3v3"/>',
 sliders:'<path d="M3 6h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="6" r="2"/><circle cx="15" cy="17" r="2"/>',
 layers:'<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5"/>',
 download:'<path d="M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5"/>',
 film:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M2 9h5m-5 6h5"/>',
 play:'<path fill="currentColor" d="m7 4 13 8-13 8z"/>',pause:'<path stroke-width="4" d="M8 4v16m8-16v16"/>',
 volume:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24">'+paths[name]+'</svg>';
const tools = {
 story:['Story splitter','Split a video into story-ready clips.','scissors','video','Split settings','Clip sequence','Export clips'],
 grid:['Photo grid','Divide a photo into tiles for your profile grid.','grid','image','Grid settings','Posting order','Export tiles'],
 loop:['GIF looper','Loop a GIF for the full length of your song.','loop','GIF','Loop settings','Video output','Export video'],
 audio:['Audio editor','Adjust pitch and tempo independently.','audio','audio','Audio settings','Audio output','Export audio']
};
const states = {
 story:{media:{id:'sample',name:'Alpine session · Demo.mp4',duration:134,width:960,height:540,audio:true,thumb:'/assets/alpine.jpg',times:Array.from({length:3216},(_,i)=>i/24)},mode:'fixed',length:60,count:3,frames:[],past:[],future:[],selected:0},
 grid:{keep:false,rows:3,cols:3,portrait:true,x:.5,y:.5,zoom:1},loop:{key:0,tempo:1},audio:{media:{id:'sample',name:'Alpine session · Demo audio',duration:134,audio:true},key:0,tempo:1,mode:'none',length:60,count:3,frames:[],past:[],future:[],selected:0}
};
let task='story', selectingSong=false;
const current=()=>states[task];
function isSplitter(){return task==='story'||isAudioEditor()}
function isAudioEditor(){return task==='audio'}
function timestamp(seconds){
 const ms=Math.round(seconds*1000);
 return fmt(ms/1000)+'.'+String(ms%1000).padStart(3,'0');
}
function lastPosition(m){return isAudioEditor()?Math.ceil(m.duration*1000)-1:m.times.length-1}
function positionTime(m,index){return isAudioEditor()?index/1000:m.times[index]}
function positionAt(m,time){return isAudioEditor()?Math.min(lastPosition(m),Math.max(0,Math.round(time*1000))):frameAt(m.times,time)}
const fmt=n=>Math.floor(n/60).toString().padStart(2,'0')+':'+Math.floor(n%60).toString().padStart(2,'0');
function button(id, name, label){return '<button class="iconbtn" id="'+id+'" aria-label="'+label+'">'+icon(name)+'</button>'}
function field(key,label,value,unit='',text=false){
 return '<label class="fieldlabel" for="'+key+'">'+label+'</label><div class="inputrow"><input id="'+key+'" type="'+(text?'text':'number')+'" step="any"><span class="unit">'+unit+'</span></div>';
}
const compact=matchMedia('(max-width: 790px), (max-width: 1024px) and (max-height: 560px), (max-width: 1024px) and (pointer:coarse)');
const ui={
 media:document.querySelector('.media'),settings:document.querySelector('.settings'),
 output:document.querySelector('.output'),apply:document.querySelector('.apply')
};

function setTheme(theme){
 const day=theme==='day';
 document.documentElement.dataset.theme=day?'day':'night';
 $('theme').innerHTML=icon(day?'moon':'sun')+'<span>'+(day?'Night':'Day')+'</span>';
 $('theme').ariaLabel=$('theme').title='Switch to '+(day?'night':'day')+' mode';
}
setTheme(document.documentElement.dataset.theme);
$('theme').onclick=()=>{
 const theme=document.documentElement.dataset.theme==='day'?'night':'day';
 setTheme(theme);
 try{localStorage.setItem('cutroom.theme',theme)}catch{}
};

// Move the editing controls on rotation, leaving the playing media attached.
function layoutEditor(){
 const small=compact.matches;
 document.body.classList.toggle('compact',small);
 if($('keepRatio'))$('zoomField').hidden=current().keep&&!small;
 const pane=$('mobilePane'),tabs=$('mobileTabs');
 if(small){
  $('topbar').append($('headerActions'),$('import'));
  pane.append(ui.settings,$('editTools'),$('delivery'),ui.output,$('source'));
  $('mobileFooter').append(ui.apply);
 }else{
  document.querySelector('header').append($('headerActions'));
  document.querySelector('.heading').append($('import'));
  ui.media.append($('editTools'),$('source'));
  document.querySelector('.workspace').append(ui.settings);
  ui.settings.append(ui.apply);ui.apply.append($('delivery'));
  document.querySelector('main').append(ui.output);
 }
 tabs.replaceChildren();
 if(!small)return;
 const s=current(),playable=isSplitter()&&s.media;
 const sections=[];
 if(task==='audio'||task==='loop')sections.push(['sound','Sound']);
 if(task==='grid')sections.push(['grid','Layout'],['crop','Framing']);
 if(isSplitter())sections.push(['cuts',task==='audio'?'Split':'Cuts']);
 if(playable)sections.push(['captions','Captions'],['notes','Notes']);
 sections.push(['results',isSplitter()?'Clips':task==='grid'?'Order':'Output']);
 for(const [key,label] of sections){
  const b=document.createElement('button');
  b.textContent=label;b.dataset.pane=key;b.setAttribute('aria-controls','mobilePane');
  b.onclick=()=>openPane(key);tabs.append(b);
 }
 const active=sections.some(([key])=>key===s.pane)?s.pane:sections[0][0];
 updateOutputTab();openPane(active);
}
function updateOutputTab(){
 const tab=$('mobileTabs').querySelector('[data-pane=results]');
 if(!tab||!isSplitter())return;
 const count=$('outputCount').textContent.split(' ')[0];
 const splitting=current().mode!=='none';
 tab.textContent=splitting?'Clips':'Output';
 if(splitting&&/^\d+$/.test(count)){
  const badge=document.createElement('span');badge.textContent=count;tab.append(badge);
 }
}
function openPane(key){
 if(!compact.matches)return;
 const s=current();
 if(key!=='results')for(const el of $('delivery').querySelectorAll('video,audio'))el.pause();
 s.pane=key;document.body.dataset.pane=key;
 for(const b of $('mobileTabs').children)b.setAttribute('aria-pressed',b.dataset.pane===key);
 if($('ruler')){
  const track=['captions','notes'].includes(key)?key:'cuts';
  if(s.track!==track)selectTrack(track);
 }
 $('mobilePane').scrollTop=0;
}
compact.addEventListener('change',layoutEditor);
function showResult(){
 if(compact.matches)openPane('results');
 else $('delivery').scrollIntoView({block:'nearest'});
}

let preview=null;
function setupPreview(media,state){
 const session={media,state,context:null,ready:null,node:null};
 preview=session;
 async function play(){
  if(!media.paused){media.pause();return}
  for(const el of $('delivery').querySelectorAll('audio,video'))el.pause();
  try{
   if(!session.context){
    const ctx=new AudioContext();session.context=ctx;
    session.ready=ctx.audioWorklet.addModule('assets/preview-pitch.js').then(()=>{
     if(preview!==session)return;
     const source=ctx.createMediaElementSource(media);
     session.node=new AudioWorkletNode(ctx,'preview-pitch');
     source.connect(session.node).connect(ctx.destination);
    });
   }
   await Promise.all([session.context.resume(),session.ready]);
   if(preview!==session)return;
   updatePreview();await media.play();
  }catch(error){if(preview===session)$('status').textContent='Preview: '+error.message}
 }
 return play;
}
function updatePreview(){
 if(!preview)return;
 const {media,state,node}=preview;
 const speed=Number(state.tempo),pitch=Number(state.key);
 if(Number.isFinite(speed)&&speed>0){
  try{media.preservesPitch=true;media.playbackRate=speed}
  catch{ $('status').textContent='This tempo exceeds the playback range of this device.' }
 }
 if(node&&Number.isFinite(pitch))node.parameters.get('semitones').value=pitch;
}
function render(){
 $('video')?.pause();
 for(const el of $('delivery').querySelectorAll('audio,video'))el.pause();
 if(preview){preview.media.pause();preview.context?.close();preview=null}

 const t=tools[task], s=current();
 document.body.dataset.tool=task;
 $('nav').innerHTML=Object.entries(tools).map(([k,v])=>'<button data-task="'+k+'" class="'+(k===task?'active':'')+'">'+icon(v[2])+v[0]+'</button>').join('');
 for(const b of $('nav').children)b.onclick=()=>{if(task!==b.dataset.task){task=b.dataset.task;render()}};
 $('title').textContent=$('crumb').textContent=t[0];$('subtitle').textContent=t[1];
 if(window.mobileMedia?.share&&!$('savedExports')){
  const b=document.createElement('button');b.className='secondary';b.id='savedExports';b.innerHTML=icon('layers')+'<span>Saved exports</span>';b.ariaLabel=b.title='Saved exports';
  b.onclick=openLibrary;
  document.querySelector('.session').replaceWith(b);
 }
 $('import').ariaLabel='Import '+t[3];$('import').innerHTML=icon('upload')+'Import '+t[3];$('settingsTitle').textContent=t[4];$('outputTitle').textContent=t[5];
 $('export').innerHTML=icon('download')+t[6];$('export').disabled=!!s.busy;
 $('delivery').replaceChildren();$('status').textContent=s.message||'';if(s.download)showDownload(s);else if(s.busy&&s.progress)displayProgress(s,s.progress);
 renderMedia();renderSettings();renderResults();layoutEditor();
}
function renderMedia(){
 const s=current(), m=s.media;
 $('resolution').textContent=m?.width?m.width+' × '+m.height:tools[task][3].toUpperCase();
 $('viewer').onfocusout=$('viewer').onkeydown=null;
 $('stage').innerHTML='';$('player').innerHTML='';$('editTools').replaceChildren();$('source').innerHTML='';
 if(task==='loop'&&s.song){
  const audio=document.createElement('audio');audio.src=previewUrl(s.song.id);
  $('player').innerHTML='<div class="controls">'+button('songPlay','play','Play soundtrack preview')+' Soundtrack preview</div>';
  $('player').append(audio);$('songPlay').onclick=setupPreview(audio,s);
  audio.onplay=audio.onpause=()=>{if(audio.isConnected)$('songPlay').innerHTML=icon(audio.paused?'play':'pause')};
 }
 if(!m){
  const empty=document.createElement('button');empty.className='empty';
  empty.innerHTML=icon(tools[task][2])+'Import '+(isAudioEditor()?'an audio file':task==='grid'?'a photo':'a GIF')+' to begin';
  empty.onclick=()=>choose();$('stage').append(empty);return;
 }
 const url=previewUrl(m.id);
 if(isSplitter()){
  $('stage').innerHTML=isAudioEditor()?'<div class="empty">'+icon('audio')+'<span id="audioName"></span><audio id="video" preload="auto"></audio></div>':'<video id="video" playsinline preload="auto"></video><span class="over">SOURCE PREVIEW</span>';
  if(isAudioEditor())$('audioName').textContent=$('audioName').title=m.name;
  const v=$('video');if(m.thumb)v.poster=m.thumb;v.src=url;
  $('player').innerHTML='<div class="controls">'+button('play','play','Play preview')+'<span class="time" id="clock"></span><input type="range" id="seek" aria-label="Seek media" min="0" step=".01">'+button('volume','volume','Toggle sound')+(isAudioEditor()?'':button('full','full','Fullscreen'))+'</div>';
  const sync=()=>{if(v!==$('video'))return;updateRuler(v.currentTime);if(s.mode==='custom'&&(m.times||isAudioEditor())){syncCursor(positionAt(m,v.currentTime))}else{$('seek').value=v.currentTime}};
  mountRuler(v,m);
  $('seek').max=m.duration;sync();v.ontimeupdate=sync;
  v.onplay=v.onpause=()=>{if(!v.isConnected)return;cancelAnimationFrame(v.follow);if(!v.paused){for(const el of $('delivery').querySelectorAll('audio,video'))el.pause();followPlayback(v)}$('play').innerHTML=icon(v.paused?'play':'pause');$('play').ariaLabel=v.paused?'Play preview':'Pause preview'};
  $('play').onclick=()=>v.paused?v.play().catch(()=>{$('status').textContent='Preview unavailable for this codec. Export is available.'}):v.pause();
  if(isAudioEditor())$('play').onclick=setupPreview(v,s);
  $('seek').oninput=e=>{if(s.mode==='custom'&&(m.times||isAudioEditor()))seekFrame(+e.target.value);else{v.pause();v.currentTime=+e.target.value}};$('volume').onclick=()=>{v.muted=!v.muted;$('volume').innerHTML=icon(v.muted?'mute':'volume')};
  $('seek').oncontextmenu=e=>{
   if(s.mode!=='custom'||(!m.times&&!isAudioEditor()))return;
   e.preventDefault();const rect=$('seek').getBoundingClientRect();
   const frame=Math.round(clamp((e.clientX-rect.left-7)/Math.max(1,rect.width-14))* lastPosition(m));
   seekFrame(frame);addCut(frame);
  };
  v.oncontextmenu=e=>{if(s.mode==='custom'&&(m.times||isAudioEditor())){e.preventDefault();v.pause();addCut(positionAt(m,v.currentTime))}};
  if($('full'))$('full').onclick=()=>v.requestFullscreen();
  if(!isAudioEditor()&&!m.thumb)v.onloadeddata=()=>{try{const c=document.createElement('canvas');c.width=130;c.height=74;c.getContext('2d').drawImage(v,0,0,130,74);m.thumb=c.toDataURL();renderResults()}catch{}};
 }else if(task==='grid'){mountCrop(m)}
 else{$('stage').innerHTML='<img alt="Imported image preview"><span class="over">SOURCE PREVIEW</span>'; $('stage').querySelector('img').src=url}
 $('source').innerHTML='<div class="source"><div class="fileicon">'+icon(task==='story'?'film':tools[task][2])+'</div><div><div class="filename"></div><div class="meta"></div></div></div>';
 $('source').querySelector('.filename').textContent=m.name;
 $('source').querySelector('.meta').textContent=[m.duration?fmt(m.duration):'',m.width?m.width+' × '+m.height:'',m.name.split('.').pop().toUpperCase()].filter(Boolean).join('  ·  ');
}
function renderSettings(){
 const s=current(), box=$('settings');let html='', keys=[];
 if(task==='audio'||task==='loop'){
  html+='<div class="soundFields"><div class="field">'+field('key','PITCH SHIFT',s.key,'semitones')+'</div><div class="field">'+field('tempo','TEMPO MULTIPLIER',s.tempo,'×')+'</div></div>';
  keys.push('key','tempo');
 }
 if(isSplitter()){
 const modes=[['fixed','Fixed duration'],['equal','Equal parts'],['custom','Custom cuts']];
 if(isAudioEditor())modes.unshift(['none','No cut']);
 html+='<div class="splitFields"><div class="fieldlabel splitlabel"><label for="splitMode">SPLIT MODE</label></div>'+
  '<div class="inputrow"><select id="splitMode">'+modes.map(([key,label])=>
   '<option value="'+key+'"'+(s.mode===key?' selected':'')+'>'+label+'</option>').join('')+'</select></div>';
 if(s.mode==='custom'){
  html+='<div class="field startField"><span class="fieldlabel">CLIP RANGE</span><div id="rangeState"></div></div>';
 }else if(s.mode!=='none'){
  const k=s.mode==='fixed'?'length':'count';
  html+='<div class="field">'+field(k,k==='length'?'CLIP LENGTH':'NUMBER OF CLIPS',s[k],k==='length'?'sec':'clips')+'</div>';keys.push(k);
  html+='<output class="hint" id="splitSummary"></output>';
 }
 html+='</div>';
 }else if(task==='grid'){
 html='<div class="gridLock"><label class="ratioLock"><input id="keepRatio" type="checkbox"> Keep original ratio</label></div><p class="hint" id="ratioHint"></p>'+field('rows','ROWS',s.rows)+'<div class="field">'+field('cols','COLUMNS',s.cols)+'</div><div class="field"><label class="fieldlabel" for="shape">TILE SHAPE</label><div class="inputrow"><select id="shape"><option value="portrait">Portrait · 3:4</option><option value="square">Square · 1:1</option></select></div></div>';keys=['rows','cols'];
 html+='<div class="field" id="zoomField"><div class="resetRow"><label class="fieldlabel" for="zoom">CROP ZOOM</label><button class="textbtn" id="centerCrop">Reset framing</button></div><input id="zoom" type="range" min="1" max="4" step=".01"><p class="hint lockHint" hidden>Turn off Keep original ratio in Layout to zoom or crop.</p></div>';

 }
 const audioImport=task==='loop'?'<button class="secondary" id="song">'+icon('audio')+'Import audio</button>':'';
 const imports='<div class="importgroup"><div class="fieldlabel">SOURCE MEDIA</div><div class="importbuttons"><button class="secondary" id="panelImport">'+icon('upload')+'Import '+tools[task][3]+'</button>'+audioImport+'</div></div>';
 box.innerHTML=imports+html;
 if(task==='grid'){
  const dimensions=document.createElement('div');dimensions.className='dimensions';
  const rowLabel=box.querySelector('[for=rows]'),rowInput=$('rows').parentElement;
  const rows=document.createElement('div');rowLabel.before(dimensions);
  rows.append(rowLabel,rowInput);dimensions.append(rows,$('cols').closest('.field'));
 }
 addResets(s,box);
 $('panelImport').onclick=()=>choose();
 if($('song')){
  $('song').onclick=()=>choose(true);
  if(s.song){
   const name=document.createElement('div');name.className='meta';name.title=s.song.name;name.textContent='Soundtrack · '+s.song.name;
   box.querySelector('.importgroup').append(name);
  }
 }
 if($('key')){
  for(const [step,label] of [[-1,'−'],[1,'+']]){
   const btn=document.createElement('button');btn.className='pitchStep';btn.textContent=label;
   btn.ariaLabel=step<0?'Lower pitch one semitone':'Raise pitch one semitone';
   btn.onclick=()=>{$('key').value=(Number($('key').value)||0)+step;$('key').dispatchEvent(new Event('input'))};
   const row=$('key').parentElement;if(step<0)row.prepend(btn);else row.append(btn);
  }
 }
 if($('tempo')){
  const range=document.createElement('input');range.type='range';range.id='tempoSlider';range.ariaLabel='Tempo multiplier';range.min='.25';range.max='4';range.step='.01';range.value=s.tempo;
  $('tempo').closest('.field').append(range);
  let dragging=false, heldStop=null;
  range.onpointerdown=event=>{
   if(event.isPrimary&&event.button===0){
    dragging=true;
    const start=Math.round(range.valueAsNumber*100);
    heldStop=start%5===0?start:null;
    range.setPointerCapture(event.pointerId);
   }
  };
  range.onlostpointercapture=()=>{dragging=false;heldStop=null};
  range.oninput=()=>{
   if(dragging){
    // Work in hundredths so both sides of a detent have identical thresholds.
    const raw=Math.round(range.valueAsNumber*100);
    const nearest=Math.round(raw/5)*5;
    if(heldStop!==null&&Math.abs(raw-heldStop)>2)heldStop=null;
    if(heldStop===null&&Math.abs(raw-nearest)<=1)heldStop=nearest;
    if(heldStop!==null)range.value=heldStop/100;
   }
   $('tempo').value=range.value;
   $('tempo').dispatchEvent(new Event('input'));
  };
 }
 if($('zoom')){$('zoom').value=s.zoom;$('zoom').oninput=e=>{s.zoom=+e.target.value;drawCrop()};$('centerCrop').onclick=()=>{Object.assign(s,{x:.5,y:.5,zoom:1});$('zoom').value=1;drawCrop()}}
 if(isSplitter()&&s.media){
  $('cutEditor')?.remove();
  $('quickCut')?.remove();
  const tools=document.createElement('div');
  $('editTools').append(tools);
  if(s.mode==='custom'){
   tools.id='cutEditor';
  }else{
   tools.id='quickCut';
   const manual=document.createElement('button');
   manual.className='secondary';
   manual.innerHTML=icon('scissors')+(s.frames.length%2?' Set B · End clip':' Set A · Start clip');
   manual.onclick=()=>markCut(s);
   tools.append(manual);
  }
  setupTimeline();
  selectTrack(s.track||'cuts');
 }
 if($('splitMode'))$('splitMode').onchange=e=>{
  s.mode=e.target.value;s.track='cuts';s.pane='cuts';
  if(s.media&&s.mode!=='custom')s.media.pendingCuts=[];
  renderSettings();renderResults();
  $('splitMode').focus({preventScroll:true});
  if(compact.matches)$('mobilePane').scrollTop=0;
 };
 for(const k of keys){$(k).value=s[k];$(k).oninput=e=>{s[k]=e.target.value;if(k==='rows'||k==='cols')matchGrid(k);if(k==='tempo')$('tempoSlider').value=s[k];if(k==='tempo'||k==='key'){updatePreview();if(isAudioEditor()&&s.mode!=='none')return}renderResults()}}
 if($('keepRatio')){
  $('keepRatio').checked=s.keep;
  $('keepRatio').onchange=e=>{
   s.keep=e.target.checked;
   matchGrid('cols');renderResults();
  };
  matchGrid('cols');
 }
 if($('shape')){$('shape').value=s.portrait?'portrait':'square';$('shape').onchange=e=>{s.portrait=e.target.value==='portrait';matchGrid('cols');renderResults()}}
}
function cutTime(s,index){
 return index>lastPosition(s.media)?s.media.duration:positionTime(s.media,index);
}
function points(s){
 const d=s.media.duration;
 if(s.mode==='custom'){
  if(!isAudioEditor()&&!s.media.times)throw Error('Reading video frames…');
  const pairs=[];
  for(let i=0;i+1<s.frames.length;i+=2)pairs.push([cutTime(s,s.frames[i]),cutTime(s,s.frames[i+1])]);
  return pairs;
 }
 const count=s.mode==='equal'?Number(s.count):Math.ceil(d/Number(s.length));
 if(!Number.isInteger(count)||count<1||count>1000)throw Error('Choose a positive length and between 1 and 1,000 clips.');
 return [...Array.from({length:count},(_,i)=>i*(s.mode==='equal'?d/count:Number(s.length))),d];
}
function renderResults(){
 const state=current();
 if($('splitSummary')&&state.media){
  const marks=$('cutMarks');
  marks.replaceChildren();
  state.autoCuts=[];
  try{
   const bounds=points(state),n=bounds.length-1;
   state.autoCuts=bounds.slice(1,-1);
   for(const time of state.autoCuts){
    const tick=document.createElement('i');
    tick.style.left=100*time/state.media.duration+'%';
    marks.append(tick);
   }
   const last=bounds[n]-bounds[n-1];
   const seconds=t=>Number(t.toFixed(3))+' s';
   $('splitSummary').textContent=n===1?'1 clip · '+seconds(last):
    state.mode==='fixed'&&last<Number(state.length)-1e-8?
     (n-1)+' × '+seconds(+state.length)+' + '+seconds(last)+' final clip':
     n+' clips · '+seconds(bounds[1])+' each';
  }catch(error){$('splitSummary').textContent=error.message}
 }
 if($('ruler'))updateRuler($('video').currentTime);
 const s=current(),box=$('results');$('outputCount').textContent='';box.innerHTML='';
 if(compact.matches)queueMicrotask(updateOutputTab);
 const splitting=isSplitter()&&s.mode!=='none';
 $('outputTitle').textContent=splitting?'Clip sequence':tools[task][5];
 $('export').innerHTML=icon('download')+(splitting?'Export clips':tools[task][6]);
 if(splitting){
 if(!s.media){box.className='note';box.textContent='Import audio to build the clip sequence.';return}
 try{
  const p=points(s),custom=s.mode==='custom';
  const pairs=custom?p:p.slice(1).map((end,i)=>[p[i],end]);
  $('outputCount').textContent=pairs.length+(pairs.length===1?' clip':' clips');
  box.className=pairs.length?'clips':'note';
  if(!pairs.length)box.textContent='Set A and B to create your first clip.';
  pairs.forEach(([start,end],i)=>{
   const b=document.createElement('button'),n=String(i+1).padStart(2,'0');
   b.className='clip'+(i===s.selected?' selected':'');
   const label=custom&&!isAudioEditor()?'F'+(s.frames[2*i]+1)+' – F'+s.frames[2*i+1]:timestamp(start)+' – '+timestamp(end);
   b.innerHTML='<div class="strip"><span class="num">'+n+'</span></div><div class="cliptext"><strong>Clip '+n+'</strong><span>'+label+'</span></div>';
   if(s.media.thumb)b.firstChild.style.backgroundImage='url("'+s.media.thumb+'")';
   if(custom)bindSequenceCut(b,[start,end],0);
   b.onclick=e=>{if(custom&&e.detail)return;s.selected=i;$('video').currentTime=start;renderResults()};
   box.append(b);
  });
 }catch(e){box.className='note';box.textContent=e.message}
 }else if(task==='grid'){
 box.className='note';box.textContent='Upload the numbered tiles in ascending order, starting with post-001 at the bottom right.';
 const cols=Number(s.cols),rows=Number(s.rows),valid=[cols,rows].every(x=>Number.isInteger(x)&&x>=1&&x<=10);
 $('outputCount').textContent=valid?cols*rows+' tiles':'—';if(valid)drawCrop();
 }else{box.className='note';const d=(task==='loop'?s.song:s.media)?.duration;const speed=Number(s.tempo);
 box.textContent=task==='loop'?'The GIF repeats until the adjusted soundtrack ends.':'Export a WAV file with your pitch and tempo settings.';
 $('outputCount').textContent=(d&&speed>0?fmt(d/speed)+' · ':'')+(task==='loop'?'MP4':'WAV')}
}
function choose(song=false){if(current().busy||current().importing)return;selectingSong=song;$('file').accept=song||isAudioEditor()?'audio/*':task==='story'?'video/*':task==='grid'?'image/*':'image/gif';$('file').value='';$('file').click()}
function previewUrl(id){return window.mobileMedia?mobileMedia.preview(id):'/media/'+id}
async function request(path,body,headers={},onProgress){
 if(window.mobileMedia)return mobileMedia.request(path,body,headers,onProgress);
 const r=await fetch(path,{method:'POST',headers:{'X-Cutroom':'local',...headers},body});if(r.headers.get('content-type')?.includes('ndjson')){
  const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();let pending='';
  while(true){
   const {value,done}=await reader.read();if(done)break;pending+=value;
   const lines=pending.split('\n');pending=lines.pop();
   for(const line of lines){
    if(!line)continue;const event=JSON.parse(line);
    if(event.error)throw Error(event.error);if(event.result)return event.result;onProgress?.(event);
   }
  }
  throw Error('Export connection closed before the file was saved.');
 }
 const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed.');return data}
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;const s=current(), song=selectingSong, kind=task;if(s.busy||s.importing)return;s.importing=true;$('export').disabled=true;s.message='Importing '+f.name+'…';clearDownload(s);$('status').textContent=s.message;
 try{const m=await request('/upload',f,{'X-Tool':kind,'X-Extension':f.name.split('.').pop()});
 if((song||kind==='audio')&&!m.audio)throw Error('Choose a file with an audio track.');
 if(!song&&kind!=='audio'&&!m.width)throw Error('Choose a file with a visual track.');
 if(kind==='story'&&!(m.duration>0))throw Error('Choose a video with a known duration.');
 if(kind==='story'||kind==='audio')Object.assign(s,{moving:null,frames:[],past:[],future:[],track:'cuts',pane:kind==='audio'?'sound':'cuts'});
 if(kind==='audio')s.mode='none';
 if(kind==='grid')Object.assign(s,{x:.5,y:.5,zoom:1,pane:'grid'});
 if(kind==='loop')s.pane='sound';
 window.mobileMedia?.release(s[song?'song':'media']?.id);m.name=f.name;s[song?'song':'media']=m;s.selected=0;s.message='';}catch(e){s.message=e.message}s.importing=false;if(s===current())render();
};
function displayProgress(s,event){
 s.progress=event;
 if(s!==current())return;
 let bar=$('progressBar');
 if(!bar){
  $('status').innerHTML='<span id="progressLabel"></span><progress id="progressBar" aria-label="Export progress" class="exportProgress" max="1"></progress>';
  bar=$('progressBar');
 }
 if(Number.isFinite(event.fraction))bar.value=event.fraction;else bar.removeAttribute('value');
 $('progressLabel').textContent=event.label+(bar.hasAttribute('value')?' · '+Math.round(bar.value*100)+'%':'…');
}
function action(container,label,run){
 const btn=document.createElement('button');btn.className='secondary';btn.textContent=label;
 btn.onclick=async()=>{btn.disabled=true;try{await run()}catch(error){container.append(' '+error.message)}finally{btn.disabled=false}};
 container.append(btn);
}
function openLibrary(){
 const dialog=document.createElement('dialog');
 dialog.className='library';
 dialog.innerHTML='<div class="panelhead"><h2>Saved exports</h2><button class="secondary">Close</button></div><div class="exportList">Loading…</div>';
 document.body.append(dialog);
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 dialog.showModal();
 const list=dialog.querySelector('.exportList');
 mobileMedia.exportsList().then(names=>{
  list.textContent=names.length?'':'Your exported files will appear here.';
  for(const name of names){
   const row=document.createElement('div');
   row.className='savedRow';
   const title=document.createElement('strong');
   title.textContent=name;
   row.append(title);
   if(mobileMedia.downloads)action(row,'Download',async()=>{
    const saved=await mobileMedia.downloads.download({name});
    if(saved?.location)row.querySelector('small').textContent='Saved to '+saved.location;
   });
   action(row,'Share',()=>mobileMedia.share({path:'Cutroom/'+name}));
   row.append(document.createElement('small'));
   list.append(row);
  }
 }).catch(error=>{list.textContent=error.message});
}
function clearDownload(s){
 if(s===current())$('delivery').replaceChildren();
 for(const item of s.download?.files||[s.download]){
  if(item?.blob&&item.url)URL.revokeObjectURL(item.url);
 }
 s.download=null;
}
function showDownload(s){
 const file=s.download,container=$('delivery');$('status').textContent='';container.textContent='Export saved. ';
 if(window.mobileMedia?.testing){
  container.textContent='Preview ready · held in memory';
  for(const item of file.files||[file]){
   const details=document.createElement('details'),title=document.createElement('summary');
   title.textContent=item.name;details.append(title);
   details.ontoggle=()=>{
    if(!details.open){details.querySelector('audio,video')?.pause();return}
    if(details.children.length>1)return;
    item.url??=URL.createObjectURL(item.blob);
    const type=item.blob.type.split('/')[0];
    const el=document.createElement(type==='image'?'img':type==='text'?'pre':type);
    if(type==='text')item.blob.text().then(t=>el.textContent=t);
    else{el.src=item.url;el.controls=true}
    const link=document.createElement('a');link.href=item.url;link.download=item.name;link.textContent='Save a copy';
    if(type==='video'||type==='audio')el.onplay=()=>{
     $('video')?.pause();preview?.media.pause();
     for(const other of container.querySelectorAll('audio,video'))if(other!==el)other.pause();
    };
    details.append(el,link);
   };
   details.open=!container.querySelector('details');container.append(details);
  }
  return;
 }
 if(file.files){
  container.textContent=file.files.length+' files saved '+(file.location?'to '+file.location:'in Cutroom')+'. ';
  if(file.warning)container.append(file.warning);
  if(file.location)action(container,'Open Downloads',()=>mobileMedia.downloads.open());
  action(container,'Share all',()=>mobileMedia.share(file));
  action(container,'Saved exports',openLibrary);

 }else if(file.path){
  const message=document.createElement('div');
  message.textContent=file.location?'Saved to '+file.location:'Saved in Cutroom';
  const name=document.createElement('div');name.className='meta';name.textContent=file.name;
  container.replaceChildren(message,name);
  if(file.warning)container.append(file.warning);
  if(mobileMedia.downloads){
   if(file.location==='Downloads/Cutroom')action(container,'Open Downloads',()=>mobileMedia.downloads.open());
   action(container,'Save as…',async()=>{
    const copy=await mobileMedia.downloads.download({name:file.name,choose:true});
    if(copy?.location)message.textContent='Saved to '+copy.location;
   });
  }else action(container,'Saved exports',openLibrary);
  action(container,'Share',()=>mobileMedia.share(file));

 }else{
  const a=document.createElement('a');a.href=file.url;a.download=file.name;a.textContent='Download '+file.name;container.append(a);
  if(file.folderId)action(container,'Open export folder',()=>request('/open-folder',JSON.stringify({id:file.folderId})));
 }
}
$('export').onclick=async()=>{
 const s=current();if(s.busy||s.importing)return;clearDownload(s);
 try{if(!s.media)throw Error('Import your '+tools[task][3]+' first.');if(task==='loop'&&!s.song)throw Error('Import a soundtrack first.');
 const data={task,id:s.media.id,mode:s.mode,length:s.length,count:s.count,rows:s.rows,cols:s.cols,portrait:s.portrait,keep:s.keep,x:s.x,y:s.y,zoom:s.zoom,key:s.key,tempo:s.tempo,song:s.song?.id};
 if(isSplitter()&&s.mode!=='none'){
  const boundaries=points(s);
  if(s.mode==='custom'){
   if(!boundaries.length||s.frames.length%2)throw Error(s.frames.length?'Set B to finish the clip before exporting.':'Set A and B to create a clip.');
   data.ranges=boundaries;
   if(!isAudioEditor())data.frames=s.frames;
  }else if(window.mobileMedia)data.boundaries=boundaries;
 }
 data.sourceDuration=(task==='loop'?s.song:s.media)?.duration;s.busy=true;s.message='Exporting…';$('export').disabled=true;displayProgress(s,{label:'Preparing export'});$('status').scrollIntoView({block:'nearest'});
 s.download=await request('/export',JSON.stringify(data),{'Content-Type':'application/json','Accept':'application/x-ndjson'},event=>displayProgress(s,event));s.message='';
 if(current()===s){showDownload(s);showResult();if(s.download.blob&&!window.mobileMedia?.testing)$('delivery').querySelector('a').click()}
 }catch(e){s.message=e.message;if(s===current()){$('status').textContent=e.message;$('status').scrollIntoView({block:'nearest'})}}
 finally{s.busy=false;if(s===current())$('export').disabled=false}
};
$('import').onclick=()=>choose();for(const id of ['monitor','sliders','layers'])$(id).innerHTML=icon(id);render();
function clamp(value){return Math.min(1,Math.max(0,value))}

function frameAt(times, time){
 let low=0,high=times.length;
 while(low+1<high){
  const mid=Math.floor((low+high)/2);
  if(times[mid]<=time)low=mid;else high=mid;
 }
 return low;
}

function syncCursor(index){
 $('seek').value=index;
 if($('playTime'))$('playTime').textContent=timestamp(positionTime(current().media,index));
 if($('frameNumber')&&document.activeElement!==$('frameNumber'))$('frameNumber').value=isAudioEditor()?index/1000:index+1;
}

function seekFrame(index){
 const {media}=current();
 if(!Number.isInteger(index)||index<0||index>lastPosition(media))return;
 const start=positionTime(media,index),end=isAudioEditor()?start:media.times[index+1]??media.duration;
 const video=$('video');video.pause();video.currentTime=start+Math.max(0,end-start)/2;
 syncCursor(index);
}

async function setupTimeline(){
 const s=current(),m=s.media,seek=$('seek');
 let marks=$('cutMarks');
 if(!marks){
  const wrap=document.createElement('div');wrap.className='seekwrap';
  seek.before(wrap);wrap.append(seek);marks=document.createElement('div');marks.id='cutMarks';wrap.append(marks);
 }
 marks.replaceChildren();
 if(s.mode!=='custom'){s.moving=null;seek.max=m.duration;seek.step='.01';seek.value=$('video').currentTime;seek.disabled=false;return}
 if(!m.times&&!isAudioEditor()){
  const pending=document.createElement('button');
  pending.className='primary';pending.id='pendingCut';
  pending.onclick=()=>markCut(s);
  $('cutEditor').replaceChildren(pending);
  pending.textContent='Set '+(m.pendingCuts?.length%2?'B':'A')+' · indexing frames';
  try{
   m.loading??=request('/frames',JSON.stringify({id:m.id})).then(result=>m.times=result.times);
   await m.loading;
  }catch(error){
   m.loading=null;
   if(current()===s&&s.media===m&&$('cutEditor'))$('cutEditor').textContent=error.message;
   return;
  }
  if(current()!==s||s.media!==m||seek!==$('seek')||!$('cutEditor'))return;
 }
 seek.disabled=false;seek.max=lastPosition(m);seek.step=1;
 $('cutEditor').innerHTML='<div class="cuthead"><label for="frameNumber" class="fieldlabel">PLAYHEAD FRAME</label><div><button class="textbtn history" id="undo" aria-label="Undo cut edit" title="Undo (Ctrl+Z)">↶</button><button class="textbtn history" id="redo" aria-label="Redo cut edit" title="Redo (Ctrl+Y)">↷</button></div></div><div class="cutrow"><div class="inputrow"><input id="frameNumber" type="number" min="1" step="1" aria-label="Playhead frame"><span class="unit"></span></div><button class="secondary" id="addCut">Set A</button></div><div class="playtime">Cut time <output id="playTime"></output></div><p class="hint">Tap A or B to adjust it.</p><div id="cutList"></div>';
 const number=$('frameNumber'),audio=isAudioEditor();
 const steps=document.createElement('div');
 steps.className='cutSteps';
 const unit=audio?'0.1 s':'1 frame';
 steps.innerHTML='<button id="backStep">− '+unit+'</button><button id="listenCut">Replay 2 s</button><button id="nextStep">+ '+unit+'</button>';
 $('cutEditor').querySelector('.cutrow').after(steps);
 const cutButton=$('addCut');
 const actionRow=document.createElement('div');actionRow.className='cutActions';
 actionRow.append(cutButton,$('undo'),$('redo'));
 $('cutEditor').prepend(actionRow);
 $('cutEditor').querySelector('.cuthead div').remove();
 const position=()=>positionAt(m,$('video').currentTime);
 const nudge=direction=>{
  const increment=audio?100:1;
  seekFrame(Math.max(0,Math.min(lastPosition(m),position()+direction*increment)));
 };
 $('backStep').onclick=()=>nudge(-1);
 $('nextStep').onclick=()=>nudge(1);
 const video=$('video');
 $('listenCut').onclick=async()=>{
  const index=position(),end=positionTime(m,index);
  video.pause();
  if(end<=0){$('cutHint').textContent='Choose a position after the start to replay it.';return}
  video.currentTime=Math.max(0,end-2);
  const playButton=$('play');
  await playButton.onclick();
  if(video.paused||!steps.isConnected)return;
  function stopAtCut(){
   if(!steps.isConnected||video.paused)return;
   if(video.currentTime>=end){seekFrame(index);return}
   requestAnimationFrame(stopAtCut);
  }
  stopAtCut();
 };
 $('cutEditor').querySelector('.hint').id='cutHint';
 const cancel=document.createElement('button');
 cancel.id='cancelMove';cancel.className='textbtn';cancel.textContent='Cancel move';
 cancel.onclick=()=>{s.moving=null;paintCuts()};
 $('cutList').before(cancel);
 if(audio){
  number.min=0;number.step='.001';number.max=lastPosition(m)/1000;number.ariaLabel='Playhead seconds';
  document.querySelector('label[for=frameNumber]').textContent='PLAYHEAD TIME';number.nextElementSibling.textContent='sec';
 }else{
  const row=document.createElement('div');row.className='playtime';
  const output=document.createElement('output');row.append('Frame rate',output);
  if(m.times.length>1){
   const span=m.times.at(-1)-m.times[0],interval=span/(m.times.length-1);
   const variable=m.times.some((t,i)=>i>0&&Math.abs(t-m.times[i-1]-interval)>Math.max(.0011,interval*.015));
   output.textContent=Number((1/interval).toFixed(3))+' fps'+(variable?' (variable, average)':'');
  }else{output.textContent=m.fps?Number(m.fps.toFixed(3))+' fps (reported)':'Single frame'}
  $('playTime').parentElement.after(row);
  number.max=m.times.length;number.nextElementSibling.textContent='/ '+m.times.length}
 const detail=document.createElement('div');detail.className='cutDetails';
 steps.before(detail);
 detail.append($('cutEditor').querySelector('.cuthead'),$('cutEditor').querySelector('.cutrow'),...$('cutEditor').querySelectorAll('.playtime'));
 number.required=true;
 const enteredPosition=()=>audio?Math.round(+number.value*1000):+number.value-1;
 number.oninput=()=>{if(number.validity.valid)seekFrame(enteredPosition())};
 const commit=()=>{
  if(video.paused&&!number.reportValidity())return;
  const index=video.paused?enteredPosition():position();
  addCut(video.ended?lastPosition(m)+1:index);
 };
 number.onkeydown=e=>{if(e.key==='Enter')commit()};
 $('addCut').onclick=commit;
 $('undo').onclick=()=>cutHistory(false);$('redo').onclick=()=>cutHistory(true);
 syncCursor(positionAt(m,$('video').currentTime));paintCuts();
 for(const time of m.pendingCuts||[]){
  addCut(time>=m.duration?lastPosition(m)+1:positionAt(m,time));
 }
 m.pendingCuts=[];
 renderResults();
}

function paintCuts(){
 const s=current();
 $('undo').disabled=!s.past.length;$('redo').disabled=!s.future.length;
 const moving=s.moving!=null;
 const index=moving?s.moving:s.frames.length,side=index%2?'B':'A';
 $('addCut').textContent=moving?'Move '+side:'Set '+side+(side==='A'?' · Start clip':' · End clip');
 $('cancelMove').hidden=!moving;
 $('rangeState').textContent='Clip '+String(1+Math.floor(index/2)).padStart(2,'0')+' · '+side;
 $('cutHint').textContent=moving?'Choose a new position for '+side+'.':side==='A'?'Set A where the next clip begins.':'Start '+timestamp(cutTime(s,s.frames.at(-1)))+' · Set B where it ends.';
 const list=$('cutList'),marks=$('cutMarks');list.replaceChildren();marks.replaceChildren();
 s.frames.forEach((frame,i)=>{
  if(i%2)return;
  const chip=document.createElement('div');chip.className='cutchip';
  for(const j of [i,i+1]){
   if(j>=s.frames.length)break;
   const jump=document.createElement('button'),value=s.frames[j];
   jump.textContent=(j%2?'B ':'A ')+timestamp(cutTime(s,value));
   jump.onclick=()=>{s.moving=j;seekFrame(Math.min(lastPosition(s.media),value));paintCuts();if(compact.matches)$('mobilePane').scrollTop=0};
   if(j===s.moving)chip.classList.add('moving');
   chip.append(jump);
   const tick=document.createElement('i');tick.style.left=100*cutTime(s,value)/s.media.duration+'%';marks.append(tick);
  }
  const remove=document.createElement('button');remove.textContent='×';remove.ariaLabel='Remove clip '+(i/2+1);
  remove.onclick=()=>editCuts(s.frames.filter((_,j)=>j<i||j>i+1));
  chip.append(remove);list.append(chip);
 });
}
function editCuts(next){
 const s=current();s.moving=null;s.past.push(s.frames);s.future=[];s.frames=next;s.selected=Math.max(0,Math.floor(next.length/2)-1);
 updateRuler($('video').currentTime);if(!s.busy)$('status').textContent='';paintCuts();renderResults();
}
function addCut(frame){
 const s=current(),i=s.moving??s.frames.length,next=s.frames.slice();
 const limit=lastPosition(s.media)+1;
 if(!Number.isInteger(frame)||frame<0||frame>limit)return;
 if(i%2?frame<=next[i-1]:frame>=(next[i+1]??limit)){
  $('cutHint').textContent='B must come after A.';$('rangeState').textContent='B must follow A';return;
 }
 next[i]=frame;editCuts(next);
}
function cutHistory(redo){
 const s=current(),from=redo?s.future:s.past,to=redo?s.past:s.future;
 if(!from.length)return;
 s.moving=null;to.push(s.frames);s.frames=from.pop();s.selected=Math.max(0,Math.floor(s.frames.length/2)-1);paintCuts();renderResults();if(!s.busy)$('status').textContent='';
}
document.addEventListener('keydown',e=>{
 if((compact.matches&&current().pane!=='cuts')||e.target.matches('input,textarea,select')||!$('undo')||$('cutEditor').hidden||!(e.ctrlKey||e.metaKey)||e.altKey)return;
 const key=e.key.toLowerCase();
 if(key==='z'||key==='y'){e.preventDefault();cutHistory(key==='y'||e.shiftKey)}
});

const stageResize=new ResizeObserver(()=>{if($('cropWindow'))drawCrop()});
stageResize.observe($('stage'));
function mountCrop(media){
 const stage=$('stage');
 stage.innerHTML='<div id="cropWindow" tabindex="0" aria-label="Photo crop. Drag or use arrow keys to move the photo."><img draggable="false" alt="Selected photo crop"><div class="guide"></div></div>';
 const crop=$('cropWindow'),img=crop.querySelector('img'),s=states.grid;
 img.onload=()=>{if(crop.isConnected){matchGrid('cols');renderResults()}};img.src=previewUrl(media.id);
 let drag;
 crop.onpointerdown=e=>{if(s.keep||e.button!==0)return;crop.setPointerCapture(e.pointerId);drag={x:s.x,y:s.y,left:e.clientX,top:e.clientY}};
 crop.onpointermove=e=>{
  if(!drag)return;
  const dx=img.getBoundingClientRect().width-crop.clientWidth,dy=img.getBoundingClientRect().height-crop.clientHeight;
  if(dx>0.1)s.x=clamp(drag.x-(e.clientX-drag.left)/dx);
  if(dy>0.1)s.y=clamp(drag.y-(e.clientY-drag.top)/dy);
  positionPhoto();
 };
 crop.onlostpointercapture=()=>drag=null;
 crop.onkeydown=e=>{
  if(s.keep)return;
  const delta={ArrowLeft:[.025,0],ArrowRight:[-.025,0],ArrowUp:[0,.025],ArrowDown:[0,-.025]}[e.key];
  if(delta){e.preventDefault();s.x=clamp(s.x+delta[0]);s.y=clamp(s.y+delta[1]);positionPhoto()}
 };
 $('player').innerHTML='<p class="hint crophint">Drag the photo to frame your grid.</p>';
}
function positionPhoto(){
 const crop=$('cropWindow');if(!crop)return;
 const s=states.grid,img=crop.querySelector('img');
 if(s.keep){img.style.left='50%';img.style.top='50%';img.style.transform='translate(-50%,-50%)';return}
 img.style.left=s.x*100+'%';img.style.top=s.y*100+'%';img.style.transform='translate('+(-100*s.x)+'%, '+(-100*s.y)+'%)';
}
function drawCrop(){
 const crop=$('cropWindow');if(!crop)return;
 const s=states.grid,ratio=s.cols/s.rows*(s.portrait?.75:1),img=crop.querySelector('img');
 if(![+s.rows,+s.cols].every(n=>Number.isInteger(n)&&n>=1&&n<=10)||!img.naturalWidth)return;
 crop.style.aspectRatio=ratio;crop.style.width=Math.min($('stage').clientWidth,ratio*$('stage').clientHeight)+'px';
 const imageRatio=img.naturalWidth/img.naturalHeight;
 crop.classList.toggle('locked',s.keep);
 img.style.width=100*Math.max(1,imageRatio/ratio)*s.zoom+'%';img.style.height=100*Math.max(1,ratio/imageRatio)*s.zoom+'%';
 if(s.keep){img.style.width='100%';img.style.height='100%';img.style.objectFit='contain'}
 else img.style.objectFit='fill';
 positionPhoto();
 const guide=crop.querySelector('.guide');guide.style.gridTemplateColumns='repeat('+s.cols+',1fr)';guide.style.gridTemplateRows='repeat('+s.rows+',1fr)';
 if(guide.children.length!==s.cols*s.rows)guide.innerHTML='<i></i>'.repeat(s.cols*s.rows);
}
function bindSequenceCut(card,boundaries,index){
 const media=current().media;
 card.classList.add('editable');
 let startX;
 card.title='Tap to seek or drag to mark the next endpoint';
 const marker=document.createElement('span');
 marker.className='sequenceMarker';card.append(marker);
 function preview(event){
  const rect=card.getBoundingClientRect();
  const ratio=clamp((event.clientX-rect.left)/rect.width);
  const start=boundaries[index],length=boundaries[index+1]-start;
  const position=positionAt(media,start+ratio*length);
  seekFrame(position);
  marker.style.left=100*clamp((positionTime(media,position)-start)/length)+'%';
  marker.dataset.time=timestamp(positionTime(media,position));
  marker.classList.toggle('nearEnd',ratio>.7);
  return position;
 }
 card.onpointerdown=event=>{
  if(event.button!==0)return;
  startX=event.clientX;card.setPointerCapture(event.pointerId);
  card.classList.add('scrubbing');preview(event);
 };
 card.onpointermove=event=>{if(card.hasPointerCapture(event.pointerId))preview(event)};
 card.onpointerup=event=>{
  if(!card.hasPointerCapture(event.pointerId))return;
  card.releasePointerCapture(event.pointerId);card.classList.remove('scrubbing');
  const index=preview(event);
  if(Math.abs(event.clientX-startX)>=8)addCut(index);
 };
 card.onlostpointercapture=()=>card.classList.remove('scrubbing');
 card.oncontextmenu=event=>{event.preventDefault();addCut(preview(event))};
}
function addResets(s,box){
 function reset(parent,label,run){
  const button=document.createElement('button');
  button.className='textbtn resetSetting';button.textContent='Reset';button.ariaLabel='Reset '+label;
  button.onclick=run;parent.append(button);
 }
 for(const [key,value] of Object.entries({key:0,tempo:1,length:60,count:3})){
  const field=$(key);
  if(!field)continue;
  const label=box.querySelector('label[for="'+key+'"]');
  const row=document.createElement('div');row.className='resetRow';label.before(row);row.append(label);
  reset(row,label.textContent.toLowerCase(),()=>{field.value=value;field.dispatchEvent(new Event('input'))});
 }
 if(task==='grid'){
  reset(box.querySelector('.gridLock'),'grid',()=>{
   Object.assign(s,{keep:false,rows:3,cols:3,portrait:true,x:.5,y:.5,zoom:1});
   renderSettings();renderResults();
  });
  box.querySelector('.gridLock .resetSetting').textContent='Reset grid';
 }
 if(isSplitter()){
  reset(box.querySelector('.splitlabel'),'split settings',()=>{
   if(s.frames.length)s.past.push(s.frames);
   if(s.media)s.media.pendingCuts=[];
   Object.assign(s,{mode:isAudioEditor()?'none':'fixed',length:60,count:3,moving:null,frames:[],future:[],selected:0,track:'cuts'});
   renderSettings();renderResults();
  });
 }
}
function matchGrid(changed){
 const s=states.grid;
 if(!$('keepRatio'))return;
 $('zoom').disabled=s.keep;
 $('zoomField').hidden=s.keep&&!compact.matches;
 $('centerCrop').disabled=s.keep;
 $('zoomField').querySelector('.lockHint').hidden=!s.keep;
 const hint=document.querySelector('.crophint');
 if(hint)hint.textContent=s.keep?'Full photo · borders appear where needed':'Drag the photo to frame your grid.';
 $('ratioHint').textContent=s.keep?'Rows and columns adjust together.':'';
 const img=$('cropWindow')?.querySelector('img');
 if(!s.keep||!img?.naturalWidth)return;
 const ratio=img.naturalWidth/img.naturalHeight/(s.portrait?.75:1);
 const other=changed==='cols'?'rows':'cols';
 if(!Number.isInteger(+s[changed])||s[changed]<1||s[changed]>10)return;
 s[other]=Math.min(10,Math.max(1,Math.round(changed==='cols'?s.cols/ratio:s.rows*ratio)));
 $(other).value=s[other];
 $('ratioHint').textContent=img.naturalWidth+' × '+img.naturalHeight+' · '+s.rows+' rows × '+s.cols+' columns';
}
function markCut(s){
 const time=$('video').currentTime;
 if(!isAudioEditor()&&!s.media.times){
  s.media.pendingCuts??=[];
  s.media.pendingCuts.push(time);
 }
 if(s.mode!=='custom'){
  s.mode='custom';renderSettings();renderResults();
 }
 if(compact.matches&&s.pane!=='cuts')openPane('cuts');
 if($('pendingCut'))$('pendingCut').textContent='Set '+(s.media.pendingCuts.length%2?'B':'A')+' · '+s.media.pendingCuts.length+' queued';
 if(isAudioEditor()||s.media.times)addCut($('video').ended?lastPosition(s.media)+1:positionAt(s.media,time));
}
function mountRuler(video,media){
 const s=current();
 media.cues??={captions:[],notes:[]};
 const panel=document.createElement('div');
 panel.className='timelinePanel';
 panel.innerHTML='<div class="rulerHead"><button id="zoomOut" aria-label="Zoom out">−</button><button id="fitTime">Fit</button><button id="zoomIn" aria-label="Zoom in">+</button><span id="scaleText"></span></div><div id="ruler" role="slider" tabindex="0" aria-label="Timeline" aria-valuemin="0"><div id="ticks"></div><div id="pins"></div><i id="needle"></i></div><div class="tracks"><button data-track="cuts">Cuts</button><button data-track="captions">Captions</button><button data-track="notes">Notes</button></div><div id="cuePanel" hidden></div>';
 $('player').append(panel);
 $('editTools').append($('cuePanel'));
 const ruler=$('ruler');
 const toggle=document.createElement('button');
 toggle.id='timelineZoom';toggle.ariaLabel='Timeline zoom';toggle.setAttribute('aria-expanded','false');
 const zoomBar=panel.querySelector('.rulerHead');
 zoomBar.id='zoomControls';toggle.setAttribute('aria-controls',zoomBar.id);
 $('clock').after(toggle);
 function showZoom(visible){
  panel.classList.toggle('zooming',visible);
  toggle.setAttribute('aria-expanded',String(visible));
 }
 toggle.onclick=()=>showZoom(!panel.classList.contains('zooming'));
 $('viewer').onkeydown=e=>{if(e.key==='Escape'&&panel.classList.contains('zooming')){showZoom(false);toggle.focus()}};
 $('viewer').onfocusout=e=>{if(!zoomBar.contains(e.relatedTarget)&&e.relatedTarget!==toggle)showZoom(false)};
 ruler.setAttribute('aria-valuemax',media.duration);
 media.magnification??=1;
 ruler.title='Pinch or scroll to zoom · Two fingers or Shift-drag to pan · Drag to seek';
 ruler.setAttribute('aria-description',ruler.title);
 function zoom(value,anchor=video.currentTime,fraction=.5){
  media.magnification=Math.max(1,Math.min(64,value));
  const span=media.duration/media.magnification;
  media.viewStart=Math.max(0,Math.min(media.duration-span,anchor-fraction*span));
  ruler.browsing=true;
  updateRuler(video.currentTime);
 }
 ruler.addEventListener('wheel',e=>{
  if(!media.duration)return;
  e.preventDefault();
  const rect=ruler.getBoundingClientRect(),x=clamp((e.clientX-rect.left)/rect.width);
  const span=media.duration/media.magnification;
  const unit=e.deltaMode===1?16:e.deltaMode===2?rect.width:1;
  if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){
   zoom(media.magnification,media.viewStart+(e.deltaX||e.deltaY)*unit*span/rect.width,0);
  }else{
   zoom(media.magnification*Math.exp(-e.deltaY*unit*(e.ctrlKey?.01:.0025)),media.viewStart+x*span,x);
  }
 },{passive:false});
 video.addEventListener('play',()=>{ruler.browsing=false});
 video.addEventListener('seeking',()=>{ruler.browsing=false});
 $('zoomIn').onclick=()=>zoom(media.magnification*2);
 $('zoomOut').onclick=()=>zoom(media.magnification/2);
 $('fitTime').onclick=()=>{zoom(1);showZoom(false)};
 for(const b of panel.querySelectorAll('[data-track]'))b.onclick=()=>{s.pane=b.dataset.track;selectTrack(s.pane)};
 function scrub(e){
  const rect=ruler.getBoundingClientRect();
  video.currentTime=media.viewStart+clamp((e.clientX-rect.left)/rect.width)*media.duration/media.magnification;
  updateRuler(video.currentTime);
 }
 const fingers=new Map();
 let gesture=null,firstX,dragging=false;
 function pair(){
  const [a,b]=fingers.values(),rect=ruler.getBoundingClientRect();
  return {distance:Math.max(6,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),
   center:((a.clientX+b.clientX)/2-rect.left)/rect.width};
 }
 ruler.onpointerdown=e=>{
  if(e.button!==0||fingers.size>=2)return;
  showZoom(false);ruler.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);ruler.dataset.drag='1';
  if(fingers.size===2){
   const {distance,center}=pair();
   gesture={distance,scale:media.magnification,anchor:media.viewStart+center*media.duration/media.magnification};
  }else{
   firstX=e.clientX;dragging=false;
   gesture=e.shiftKey?{pan:media.viewStart}:null;
  }
 };
 ruler.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,e);
  if(fingers.size===2){
   const {distance,center}=pair();
   zoom(gesture.scale*distance/gesture.distance,gesture.anchor,center);
  }else if(gesture?.pan!=null){
   zoom(media.magnification,gesture.pan,(e.clientX-firstX)/ruler.clientWidth);
  }else if(!gesture&&(dragging||Math.abs(e.clientX-firstX)>5)){
   dragging=true;video.pause();scrub(e);
  }
 };
 function release(e){
  if(!fingers.delete(e.pointerId))return;
  if(!gesture&&e.type==='pointerup'){video.pause();scrub(e);if(s.mode==='custom'&&(media.times||isAudioEditor()))syncCursor(positionAt(media,video.currentTime))}
  if(!fingers.size){gesture=null;delete ruler.dataset.drag}
 }
 ruler.onpointerup=ruler.onpointercancel=ruler.onlostpointercapture=release;
 ruler.oncontextmenu=e=>{
  e.preventDefault();
  if(gesture||e.pointerType==='touch'||s.track!=='cuts')return;
  video.pause();scrub(e);markCut(s);
 };
 ruler.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();video.pause();
  const direction=e.key==='ArrowRight'?1:-1;
  if(media.times)seekFrame(Math.max(0,Math.min(media.times.length-1,positionAt(media,video.currentTime)+direction)));
  else video.currentTime=Math.max(0,Math.min(media.duration,video.currentTime+direction*.1));
 };
}
function followPlayback(video){
 if(!video.isConnected||video.paused)return;
 updateRuler(video.currentTime);
 video.follow=requestAnimationFrame(()=>followPlayback(video));
}
function updateRuler(time){
 const ruler=$('ruler');
 if(!ruler)return;
 const s=current(),m=s.media;
 const span=m.duration/m.magnification;
 if(!span)return;
 if(m.viewStart==null||(!ruler.dataset.drag&&(!ruler.browsing||!$('video').paused)&&(time<m.viewStart||time>m.viewStart+span))){
  m.viewStart=Math.max(0,Math.min(m.duration-span,time-span/2));
 }
 const start=m.viewStart;
 const percent=t=>100*(t-start)/span+'%';
 $('needle').style.left=percent(time);
 ruler.setAttribute('aria-valuenow',time.toFixed(3));
 $('clock').textContent=timestamp(time)+' / '+fmt(m.duration);
 const track=s.track||'cuts';
 const values=track==='cuts'?(s.mode==='custom'?s.frames:s.autoCuts):m.cues[track];
 const signature=[track,start,span,s.mode].join('/');
 if(ruler.signature===signature&&ruler.values===values)return;
 ruler.signature=signature;ruler.values=values;
 $('timelineZoom').textContent=$('scaleText').textContent=Number(m.magnification.toFixed(1))+'×';
 $('ticks').replaceChildren();$('pins').replaceChildren();
 for(let i=0;i<=4;i++){
  const label=document.createElement('span'),t=start+span*i/4;
  label.textContent=span<10?t.toFixed(2):fmt(t);
  label.style.left=percent(t);$('ticks').append(label);
 }
 const times=track!=='cuts'?values.map(c=>c.time):s.mode==='custom'?s.frames.map(f=>cutTime(s,f)):
  s.mode==='none'?[]:s.autoCuts||[];
 for(const [i,t] of times.entries()){
  if(t<start||t>start+span)continue;
  const pin=document.createElement('i');if(track==='cuts'&&s.mode==='custom'&&i%2===0)pin.className='startPin';pin.title=timestamp(t);pin.style.left=percent(t);$('pins').append(pin);
 }
}
function editLyrics(media,refresh){
 const dialog=document.createElement('dialog');
 dialog.className='library lyricEditor';
 dialog.setAttribute('aria-labelledby','lyricsTitle');
 dialog.innerHTML=`
  <div class="panelhead"><h2 id="lyricsTitle">Caption lyrics</h2><button class="secondary" id="importLyrics">Import TXT</button></div>
  <input hidden type="file" accept=".txt,text/plain" id="lyricsFile">
  <label for="lyricsText">Paste lyrics, one line per caption</label>
  <textarea id="lyricsText" placeholder="First line&#10;Second line" spellcheck="false"></textarea>
  <p class="hint" id="lyricsInfo" role="status"></p>
  <div class="lyricButtons"><button class="secondary" id="cancelLyrics">Cancel</button><button class="primary" id="applyLyrics">Use lyrics</button></div>`;
 document.body.append(dialog);
 const field=$('lyricsText'),info=$('lyricsInfo'),apply=$('applyLyrics'),file=$('lyricsFile');
 const cues=media.cues.captions;
 field.value=media.lyrics?.join('\n')||'';
 const lines=()=>field.value.split(/\r\n?|\n/).map(line=>line.trim()).filter(Boolean);
 function describe(){
  const count=lines().length;
  apply.disabled=!count&&!media.lyrics;
  apply.textContent=count||!media.lyrics?'Use lyrics':'Unlink lyrics';
  info.textContent=count?
   count+(count===1?' line':' lines')+' · '+Math.min(count,cues.length)+' matched to existing times. '+Math.max(0,count-cues.length)+' left to time.':
   media.lyrics?'Unlink to keep timed captions and discard untimed lines.':'Blank lines are skipped. Tap Next caption as each line starts.';
 }
 field.oninput=describe;
 $('importLyrics').onclick=()=>{file.value='';file.click()};
 file.onchange=async()=>{
  const source=file.files[0];if(!source)return;
  try{
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await source.arrayBuffer());
   if(!text.trim()||text.includes('\0'))throw Error();
   field.value=text;describe();
  }catch{info.textContent='Choose a non-empty UTF-8 text file.'}
 };
 $('cancelLyrics').onclick=()=>dialog.close();
 apply.onclick=()=>{
  const next=lines();
  if(next.length&&cues.some((c,i)=>i<next.length&&c.text.trim()&&c.text!==next[i])&&
    !confirm('Replace the text at matching caption times? Your timestamps will stay in place.'))return;
  if(next.length){
   media.lyrics=[...next,...cues.slice(next.length).map(c=>c.text)];
   cues.forEach((cue,i)=>{cue.text=media.lyrics[i]});
  }else delete media.lyrics;
  dialog.close();refresh();
 };
 dialog.onclose=()=>dialog.remove();
 describe();dialog.showModal();
}
function selectTrack(track){
 const s=current(),m=s.media;
 s.track=track;
 for(const btn of document.querySelectorAll('[data-track]'))btn.setAttribute('aria-pressed',btn.dataset.track===track);
 for(const el of [$('quickCut'),$('cutEditor')])if(el)el.hidden=track!=='cuts';
 const panel=$('cuePanel');panel.hidden=track==='cuts';
 updateRuler($('video').currentTime);
 if(panel.hidden)return;
 const caption=track==='captions';
 panel.innerHTML='<div class="cueTools"><button class="primary" id="markCue"></button></div><div class="cueList"></div><div class="cueActions"><button class="secondary" id="saveCue"></button><button class="textbtn" id="clearCues">Clear</button></div>';
 if(caption){
  const lyrics=document.createElement('button');
  lyrics.className='secondary';lyrics.id='lyrics';lyrics.textContent='Lyrics';
  lyrics.title='Import TXT or paste lyrics';
  lyrics.onclick=()=>editLyrics(m,refresh);
  panel.querySelector('.cueTools').append(lyrics);
 }
 $('markCue').textContent=caption?'Next caption':'Mark note';
 $('saveCue').textContent=caption?'Save captions (.srt)':'Save notes (.txt)';
 const list=panel.querySelector('.cueList');
 function refresh(){
  const cues=m.cues[track];
  const lines=caption&&m.lyrics;
  if(caption){
   const mark=$('markCue'),next=lines?.[cues.length];
   mark.replaceChildren();
   const label=document.createElement('span');
   label.textContent=next?'Next caption · '+(cues.length+1)+'/'+lines.length:'Next caption';
   mark.append(label);
   if(lines){
    const line=document.createElement('strong');
    line.textContent=next||'All lyrics timed · add a blank caption';
    line.title=line.textContent;mark.append(line);
   }
  }
  list.replaceChildren();
  $('saveCue').disabled=$('clearCues').disabled=!cues.length;
  for(const [i,cue] of cues.entries()){
   const row=document.createElement('div');row.className='cueEntry';
   const jump=document.createElement('button');jump.textContent=timestamp(cue.time);
   jump.onclick=()=>{$('video').pause();$('video').currentTime=cue.time};
   const input=document.createElement('input');input.placeholder=caption?'Caption text':'Note';input.value=cue.text;
   input.ariaLabel=input.placeholder+' at '+jump.textContent;
   input.oninput=()=>{cue.text=input.value;if(lines&&i<lines.length)lines[i]=input.value};
   input.onfocus=()=>{if(compact.matches)list.scrollTop=row.offsetTop};
   const remove=document.createElement('button');remove.textContent='×';remove.ariaLabel='Remove '+jump.textContent;
   remove.onclick=()=>{
    m.cues[track]=cues.filter(c=>c!==cue);
    if(lines)m.cues[track].forEach((c,index)=>{c.text=lines[index]});
    refresh();
   };
   row.append(jump,input,remove);list.append(row);
  }
  updateRuler($('video').currentTime);
 }
 $('markCue').onclick=()=>{
  const time=Math.round($('video').currentTime*1000)/1000;
  if(time>=m.duration)return;
  const cues=m.cues[track];
  if(!cues.some(c=>c.time===time)){
   m.cues[track]=[...cues,{time,text:''}].sort((a,b)=>a.time-b.time);
   if(caption&&m.lyrics){
    // Keep lyrics in reading order when a missing time is inserted earlier.
    if(m.lyrics.length===cues.length)m.lyrics.push('');
    m.cues[track].forEach((c,i)=>{c.text=m.lyrics[i]});
   }
  }
  refresh();
  const index=m.cues[track].findIndex(c=>c.time===time);
  list.scrollTop=list.children[index].offsetTop;
 };
 $('clearCues').onclick=()=>{
  if(confirm(caption&&m.lyrics?'Clear caption times and keep the lyrics for another take?':'Clear all '+track+' for this file?')){m.cues[track]=[];refresh()}
 };
 $('saveCue').onclick=async()=>{
  if(caption&&m.lyrics?.length>m.cues.captions.length&&
    !confirm('Some lyrics still need timestamps. Save only the timed captions?'))return;
  const cues=m.cues[track],stamp=t=>{
   const ms=Math.round(t*1000);
   return String(Math.floor(ms/3600000)).padStart(2,'0')+':'+timestamp(ms%3600000/1000).replace('.',',');
  };
  const text=cues.map((cue,i)=>caption?
   [i+1,stamp(cue.time)+' --> '+stamp(cues[i+1]?.time??m.duration),cue.text.trim()||'[Caption '+(i+1)+']'].join('\n'):
   timestamp(cue.time)+'  '+cue.text).join(caption?'\n\n':'\n');
  const name=caption?'captions.srt':'notes.txt';
  const file=new Blob([text+'\n'],{type:'text/plain;charset=utf-8'});
  if(window.mobileMedia?.testing){
   clearDownload(s);s.download={name,blob:file};showDownload(s);
   showResult();
  }else if(window.mobileMedia?.share){
   try{const saved=await mobileMedia.saveText(file,name);clearDownload(s);s.download=saved;if(s===current()){showDownload(s);showResult()}}
   catch(error){$('status').textContent=error.message}
  }else{
   const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download=name;link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
 };
 refresh();
}
