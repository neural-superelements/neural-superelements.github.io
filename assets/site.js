const q=s=>document.querySelector(s),video=q('#film video'),dlg=q('#zoom'),large=q('#zoom img');
const play=q('#play'),seek=q('#seek'),phase=q('#phase'),model=q('#body');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let step=0,playing=!reduced,visible=false,last=performance.now(),cycle,frames,markers,points,index=0;
const collection=q('#parts'),canvas=q('.model canvas'),ctx=canvas.getContext('2d');
const preview=document.createElement('video');
preview.muted=true;preview.playsInline=true;preview.preload='metadata';

const starts=[5057.5,4478.5,5661.333333],strides=[10,7,4],sizes=[[848,874],[1020,834],[1000,806]];
let fallback=false,stoppedAt=0,serial=0;
function progress(input,value=+input.value){
 const fraction=(value-input.min)/(input.max-input.min);
 input.style.setProperty('--progress',Math.max(0,Math.min(1,fraction))*100+'%');
}
const graph=q('.graph svg'),ref=q('#ref'),now=q('#now');
const contextPath=ref.cloneNode(false);
contextPath.removeAttribute('id');
contextPath.setAttribute('stroke-width','2.4');
contextPath.setAttribute('opacity','.28');
ref.before(contextPath);
const trace=k=>'M'+points.slice(0,k+1).map(([x,y])=>[x,y]).join(' L');
let raf=0;
function raw(){model.src=frames[step].src;canvas.hidden=true;model.style.visibility='visible'}
function startPreview(){
 const turn=++serial;
 preview.pause();
 cancelAnimationFrame(raf);
 if(!playing||!visible||!video.paused||document.hidden)return;
 last=performance.now();stoppedAt=0;
 raf=requestAnimationFrame(tick);
 if(fallback)return;
 if(!preview.src)preview.src=video.src;
 preview.currentTime=(starts[index]+step*strides[index])/60;
 preview.play().catch(e=>{
  if(turn===serial&&e.name!=='AbortError'){fallback=true;raw()}
 });
}
function syncFrame(time){
 if(!playing||!visible||!video.paused||preview.seeking||fallback||stoppedAt||preview.readyState<2)return;
 const frame=time*60;
 const pos=Math.max(0,(frame-starts[index])/strides[index]);
 if(frame<starts[index]-1)return;
 if(pos>points.length+2){show(points.length-1);raw();preview.pause();stoppedAt=performance.now();return}
 const k=Math.min(points.length-1,Math.floor(pos));
 if(k!==step)show(k);
 const fraction=k===points.length-1?0:pos-k;
 const a=points[k],b=points[k+1]||a;
 const v=a.map((n,i)=>n+(b[i]-n)*fraction);
 progress(seek,pos);
 ref.setAttribute('d',trace(k)+' L'+v[0]+','+v[1]);
 now.setAttribute('transform','translate('+v[0]+','+v[2]+')');
 const w=canvas.width,h=canvas.height;
 ctx.drawImage(preview,522-w/2,556-h/2,w,h,0,0,w,h);
 canvas.hidden=false;model.style.visibility='hidden';
 if(k===points.length-1){preview.pause();stoppedAt=performance.now()}
}
if(preview.requestVideoFrameCallback){
 const paint=(_,meta)=>{syncFrame(meta.mediaTime);preview.requestVideoFrameCallback(paint)};
 preview.requestVideoFrameCallback(paint)
}

function loadCase(j){
 index=j;cycle=paths[j];seek.max=cycle.m.length-1;
 frames=cycle.m.map((_,i)=>({src:'assets/'+cycle.dir+'/'+i+'.webp'}));
 const dx=219/Math.max(...cycle.m.map(Math.abs)),dy=141/Math.max(...cycle.r.map(Math.abs));
 points=cycle.m.map((m,i)=>[269+dx*m,199-dy*cycle.r[i],199-dy*cycle.n[i]]);
 contextPath.setAttribute('d',trace(points.length-1));
 q('#samples').replaceChildren();
 markers=points.map(([x,_,y])=>{
  const c=document.createElementNS('http://www.w3.org/2000/svg','circle');
  c.setAttribute('r','3.2');c.setAttribute('fill','#215caf');c.setAttribute('stroke','white');c.setAttribute('stroke-width','.7');
  c.setAttribute('cx',x);c.setAttribute('cy',y);q('#samples').append(c);return c;
 });
 const tags=document.querySelectorAll('.graph text');tags[0].textContent=cycle.y;tags[1].textContent=cycle.x;
 q('.graph svg').setAttribute('aria-label',cycle.y+' against '+cycle.x+'. Grey line for fine FEM, blue dots for the NSE.');
 model.alt='NSE displacement of the '+cycle.name;
 [canvas.width,canvas.height]=sizes[j];
 [...collection.children].forEach((b,k)=>b.setAttribute('aria-pressed',k===j));
 show(playing&&visible?0:points.length-1);raw();startPreview();
}
function show(k){
 step=k;seek.value=k;progress(seek);if(fallback)model.src=frames[k].src;
 ref.setAttribute('d',trace(k));
 markers.forEach((m,i)=>m.style.display=i<k?'':'none');
 now.setAttribute('transform','translate('+points[k][0]+','+points[k][2]+')');
 const m=cycle.m;
 phase.value=!k?'At rest':k===points.length-1?'End of path':Math.abs(m[k])>=Math.abs(m[k-1])?'Loading':'Unloading';
 seek.setAttribute('aria-valuetext',phase.value+' · '+k+' / '+seek.max);
}
function playLabel(){
 const active=playing&&video.paused;
 play.classList.toggle('paused',!active);
 play.setAttribute('aria-label',active?'Pause loading':'Play loading');
}
function setPlay(b){
 playing=b;
 if(b){video.pause();if(step===points.length-1)show(0)}
 playLabel();raw();startPreview();
}
function tick(t){
 if(!playing||!visible||!video.paused||document.hidden)return;
 const end=step===points.length-1;
 if(!fallback&&!preview.requestVideoFrameCallback)syncFrame(preview.currentTime);
 if(end&&(fallback?t-last>2200:stoppedAt&&t-stoppedAt>2200)){
  loadCase((index+1)%paths.length);return;
 }
 if(!end&&fallback&&t-last>=(step===0?380:1000*strides[index]/60)){
  show(step+1);last=t;
 }
 raf=requestAnimationFrame(tick);
}
paths.forEach((item,i)=>{
 const b=document.createElement('button');
 b.textContent=item.name;
 b.onclick=()=>{
  video.pause();playing=!reduced;loadCase(i);playLabel();
 };
 collection.append(b);
});
loadCase(2);playLabel();
play.onclick=()=>setPlay(!playing||!video.paused);
function inspectStep(k){
 if(!playing&&step===k)return;
 playing=false;video.pause();show(k);playLabel();raw();startPreview();
}
seek.oninput=()=>inspectStep(+seek.value);
q('#restart').onclick=()=>{show(0);setPlay(true)};

// Work in SVG coordinates so dragging and the range always select the same
// recorded states. The reference trace remains visible while scrubbing.
function inspectCurve(e){
 const cursor=new DOMPoint(e.clientX,e.clientY).matrixTransform(graph.getScreenCTM().inverse());
 let best=Infinity,k=0;
 points.forEach(([x,y,yn],i)=>{
  const distance=(cursor.x-x)**2+Math.min((cursor.y-y)**2,(cursor.y-yn)**2);
  if(distance<best){best=distance;k=i}
 });
 inspectStep(k);
}
let pointer=null;
graph.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
 graph.setPointerCapture(e.pointerId);
 if(e.pointerType!=='touch')inspectCurve(e);
};
graph.onpointermove=e=>{
 if(pointer?.id!==e.pointerId)return;
 if(e.pointerType==='touch'&&!graph.classList.contains('dragging')&&
    Math.abs(e.clientX-pointer.x)<Math.max(5,Math.abs(e.clientY-pointer.y)))return;
 graph.classList.add('dragging');
 inspectCurve(e);
};
graph.onpointerup=e=>{if(pointer?.id===e.pointerId)inspectCurve(e)};
graph.onlostpointercapture=graph.onpointercancel=()=>{
 graph.classList.remove('dragging');pointer=null;
};
new IntersectionObserver(([e])=>{
 const active=e.intersectionRatio>=.18;
 if(visible===active)return;
 visible=active;
 if(active&&playing&&step===points.length-1&&!stoppedAt){show(0);raw()}
 startPreview();
},{threshold:[0,.18]}).observe(q('.stage'));

const demo=q('#demo'),toggle=q('#motionToggle');demo.muted=true;
let auto=!reduced,inView=false;
const methodSeek=q('#methodSeek');
function sync(){
 if(auto&&inView&&video.paused&&!document.hidden){
  if(demo.currentTime<8||demo.currentTime>=72.85)demo.currentTime=8;
  demo.play().catch(e=>{
   if(e.name!=='AbortError'&&inView&&video.paused){auto=false;toggle.textContent='Play'}
  });
 }else demo.pause();
 toggle.textContent=auto&&video.paused?'Pause':'Play';
}
toggle.onclick=()=>{
 if(!video.paused){auto=true;video.pause()}else auto=!auto;
 sync();
};
let pendingMethodSeek=false;
methodSeek.oninput=()=>{
 auto=false;video.pause();sync();progress(methodSeek);
 if(demo.readyState>=1){demo.currentTime=Number(methodSeek.value);return}
 // With reduced motion the clip may never have been played or preloaded.
 if(pendingMethodSeek)return;
 pendingMethodSeek=true;
 demo.addEventListener('loadedmetadata',()=>{
  pendingMethodSeek=false;
  demo.currentTime=Number(methodSeek.value);
 },{once:true});
 demo.preload='auto';
 if(demo.networkState!==demo.NETWORK_LOADING)demo.load();
};
let methodFrame=0;
function methodUpdate(){
 if(pendingMethodSeek)return;
 if(!demo.paused&&demo.currentTime>=72.88)demo.currentTime=8;
 methodSeek.value=demo.currentTime;
 progress(methodSeek);
 cancelAnimationFrame(methodFrame);
 if(!demo.paused&&!demo.seeking)methodFrame=requestAnimationFrame(methodUpdate);
}
for(const event of ['playing','pause','seeked'])demo.addEventListener(event,methodUpdate);
progress(methodSeek);
new IntersectionObserver(([e])=>{
 inView=e.intersectionRatio>=.28;sync()
},{threshold:[0,.28]}).observe(demo);
function syncDemos(){
 playLabel();startPreview();sync();
}
video.addEventListener('play',syncDemos);
video.addEventListener('pause',syncDemos);
document.addEventListener('visibilitychange',syncDemos);
q('#gallery').innerHTML=['2.5D training','Unseen 3D','Beyond training scale'].map((s,j)=>
 '<div><h3>'+s+'</h3><div>'+Array.from({length:j===2?3:4},(_,i)=>'<img alt="'+s+' part" src="assets/parts/'+(4*j+i)+'.webp">').join('')+'</div></div>').join('');
function choose(id,cb){
 const buttons=[...q(id).children];
 buttons.forEach((b,i)=>b.onclick=()=>{
  buttons.forEach(other=>other.setAttribute('aria-pressed',String(other===b)));cb(b,i);
 })
}
const view=q('#view'),divider=q('#view input');
divider.oninput=()=>{
 view.style.setProperty('--cut',divider.value+'%');
 divider.setAttribute('aria-valuetext',divider.value+'% fine FEM, '+(100-divider.value)+'% NSE');
};
divider.oninput();
choose('#cases',(b,i)=>{
 view.children[0].src='assets/fields/pA'+b.dataset.case+'n.png';
 view.children[1].src='assets/fields/pA'+b.dataset.case+'a.png';
 divider.value=50;divider.oninput();
});
const runs=[
 ['Flange · path 3',242],['U-bracket · path 3',1311],
 ['U-bracket · targeted',891],['Plate · pull',447],
 ['Plate · side load',373],['Plate · out-of-plane',313],['Plate · twist',255]];
q('#runs').innerHTML=runs.map(([label])=>'<div><span>'+label+'</span><span class="rail"><i></i></span><strong></strong></div>').join('');
runs.forEach(([,v],k)=>{
 const row=q('#runs').children[k];
 row.querySelector('i').style.transform='scaleX('+(v/1311)+')';
 row.querySelector('strong').textContent=v.toLocaleString('en-US')+'×';
});
document.querySelectorAll('.zoom').forEach(a=>a.onclick=e=>{
 if(e.metaKey||e.ctrlKey)return;
 e.preventDefault();
 large.src=a.href;large.alt=a.querySelector('img').alt;large.className='';
 dlg.showModal();dlg.scrollTo(0,0)
});
large.onclick=()=>large.classList.toggle('big');
dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
q('#copy').onclick=async function(){
 const pre=q('pre');
 try{await navigator.clipboard.writeText(pre.innerText);this.textContent='Copied'}
 catch{getSelection().selectAllChildren(pre);this.textContent=document.execCommand('copy')?'Copied':'Select and copy'}
 setTimeout(()=>this.textContent='Copy BibTeX',2200)
};

const chapters=q('#chapters');
const chapterList=[...chapters.options];
const reverseChapters=chapterList.slice().reverse();
const chapterAt=t=>reverseChapters.find(o=>Number(o.value)<=t)||chapterList[0];
const canDetectOpen=window.CSS?.supports?.('selector(select:open)');
chapters.onchange=()=>{video.currentTime=+chapters.value;video.play().catch(nativePlayer)};
const planes=new Image(),depth=q('#depth');
function section(){
 progress(depth);
 document.querySelectorAll('#planes canvas').forEach((c,j)=>c.getContext('2d').drawImage(planes,32*j,32*depth.value,32,32,0,0,32,32))
}
planes.onload=section;planes.src='assets/sections.png';depth.oninput=section;

// Keep native controls available until the inline controls are ready.
const player=q('.player'), filmPlay=q('#filmPlay'),filmSeek=q('#filmSeek');
const clockLabel=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const transport=q('#transport'),tip=q('#seekTip'),ticks=q('#chapterTicks');
function drawTicks(){
 ticks.replaceChildren();
 for(const chapter of chapterList.slice(1)){
  const mark=document.createElement('i');
  mark.style.left=100*chapter.value/filmSeek.max+'%';
  ticks.append(mark);
 }
}
// Native ranges travel from one thumb radius to the other. On mobile the
// tick layer is hidden, but its CSS inset still defines that same radius.
const thumbRadius=()=>parseFloat(getComputedStyle(ticks).left)||6.5;
function showTip(t){
 const width=filmSeek.clientWidth;
 tip.hidden=false;
 tip.style.maxWidth=width+'px';
 tip.textContent=clockLabel(t)+'  '+chapterAt(t).textContent;
 const half=tip.offsetWidth/2;
 const inset=thumbRadius(),x=inset+(width-2*inset)*t/filmSeek.max;
 tip.style.left=Math.min(width-half,Math.max(half,x))+'px';
}
filmSeek.onpointermove=e=>{
 const rect=filmSeek.getBoundingClientRect(),inset=thumbRadius();
 const fraction=(e.clientX-rect.left-inset)/Math.max(1,rect.width-2*inset);
 showTip(e.buttons?+filmSeek.value:Math.min(1,Math.max(0,fraction))*filmSeek.max);
};
filmSeek.onpointerleave=filmSeek.onblur=filmSeek.onpointercancel=()=>tip.hidden=true;
filmSeek.onpointerup=e=>{if(e.pointerType==='touch')tip.hidden=true};
filmSeek.onkeydown=e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  e.preventDefault();
  filmSeek.value=+filmSeek.value+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?5:1);
  filmSeek.oninput();
 }
};
filmSeek.oninput=()=>{
 video.currentTime=Number(filmSeek.value);
 if(!tip.hidden||filmSeek.matches(':focus-visible'))showTip(+filmSeek.value);
 updateClock();
};
let filmFrame=0;
function updateClock(){
 const t=video.currentTime;
 filmSeek.value=t;
 progress(filmSeek,t);
 const label=clockLabel(t),chapter=chapterAt(t);
 if(q('#elapsed').textContent!==label)q('#elapsed').textContent=label;
 if(chapters.selectedIndex!==chapter.index&&!(canDetectOpen&&chapters.matches(':open')))chapters.selectedIndex=chapter.index;
 const readable=label+' — '+chapter.textContent;
 if(filmSeek.getAttribute('aria-valuetext')!==readable)filmSeek.setAttribute('aria-valuetext',readable);
}
function animateFilm(){
 updateClock();
 if(!video.paused&&!video.seeking)filmFrame=requestAnimationFrame(animateFilm);
}
function filmState(){
 const running=!video.paused;
 filmPlay.classList.toggle('running',running);
 filmPlay.setAttribute('aria-label',running?'Pause film':'Play film');
 if(running||video.currentTime>0)player.classList.remove('cover');
 if(Number.isFinite(video.duration)&&Number(filmSeek.max)!==video.duration){
  filmSeek.max=video.duration;
  q('#duration').textContent=clockLabel(video.duration);
  drawTicks();
 }
 q('#sound').classList.toggle('muted',video.muted);
 q('#sound').setAttribute('aria-label',video.muted?'Unmute':'Mute');
 cancelAnimationFrame(filmFrame);
 animateFilm();
}
function nativePlayer(error){
 if(error.name==='AbortError')return;
 video.controls=true;transport.hidden=true;
}
function toggleFilm(){
 if(video.paused)video.play().catch(nativePlayer);
 else video.pause();
}
filmPlay.onclick=toggleFilm;
video.onclick=()=>{if(!video.controls)toggleFilm()};
q('#sound').onclick=()=>{video.muted=!video.muted};
const full=q('#full');
full.onclick=()=>{
 if(video.requestFullscreen)video.requestFullscreen().catch(nativePlayer);
 else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen();
};
if(!video.requestFullscreen&&!video.webkitEnterFullscreen)full.hidden=true;
document.addEventListener('fullscreenchange',()=>{video.controls=transport.hidden||document.fullscreenElement===video});
for(const event of ['play','pause','loadedmetadata','volumechange','seeked'])video.addEventListener(event,filmState);
chapters.onblur=updateClock;
player.classList.add('cover');
drawTicks();filmState();
transport.hidden=false;
video.controls=false;
