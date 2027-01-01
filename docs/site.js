'use strict';
const $ = id => document.getElementById(id);
const zh = document.documentElement.lang === 'zh-CN';
const number = n => n.toLocaleString('en-US');
const m = $('demoMovie'), play = $('play'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
let optedOut = reduced.matches || navigator.connection?.saveData;
function caption(){
  $('playLabel').textContent = m.paused ? (zh?'播放':'Play') : (zh?'暂停':'Pause');
  $('playIcon').setAttribute('d',m.paused?'M7 4l12 8-12 8Z':'M7 5v14m10-14v14');
  play.setAttribute('aria-label',m.paused?(zh?'播放功能演示':'Play demo'):(zh?'暂停功能演示':'Pause demo'));
}
function time(t){return '0:'+String(Math.floor(t||0)).padStart(2,'0')}
function seek(){
  if(!Number.isFinite(m.duration)||!m.duration)return;
  $('time').textContent=time(m.currentTime)+' / '+time(Math.round(m.duration));
  $('elapsed').style.transform='scaleX('+m.currentTime/m.duration+')';
}
function start(){m.play().catch(()=>{m.controls=true;caption()})}
function toggle(){
  if(m.paused){optedOut=false;start()}else{optedOut=true;m.pause()}
}
m.controls=false;
$('playerbar').hidden=false;
m.addEventListener('timeupdate',seek);
m.addEventListener('loadedmetadata',seek);
m.addEventListener('pause',caption);
m.addEventListener('play',caption);
m.addEventListener('click',()=>{if(!m.controls)toggle()});
play.addEventListener('click',toggle);
$('expand').addEventListener('click',async()=>{
  try{if(m.requestFullscreen)await m.requestFullscreen();else if(m.webkitEnterFullscreen)m.webkitEnterFullscreen();else location.href=m.src}
  catch{location.href=m.src}
});
document.addEventListener('fullscreenchange',()=>{m.controls=!!document.fullscreenElement});
caption();seek();
if('IntersectionObserver' in window){
  new IntersectionObserver(items=>{
    if(items[0].isIntersecting){if(!optedOut)start()}
    else m.pause();
  },{threshold:.08}).observe(m)
}else if(!optedOut)start();
reduced.addEventListener?.('change',e=>{if(e.matches){optedOut=true;m.pause()}});

const agents = $('agents'), context = $('context');
function render(){
  const n=Number(agents.value), tokens=Number(context.value);
  $('limit').textContent=n;
  $('total').textContent=n+1;
  $('raw').textContent=number(tokens);
  $('usable').textContent=number(Math.floor(tokens*.95));
  const cards=$('units').children;
  for(let i=0;i<cards.length;i++)cards[i].dataset.on=String(i<n);
  for(const r of [agents,context])r.style.setProperty('--fill',100*(Number(r.value)-Number(r.min))/(Number(r.max)-Number(r.min))+'%');
}
for(const r of [agents,context])r.addEventListener('input',render);
for(const b of document.querySelectorAll('button[data-slider]')){
  b.addEventListener('click',()=>{$(b.dataset.slider).value=b.value;render()});
}
render();
const share=$('share');
share.hidden=false;
share.addEventListener('click',async()=>{
  const url=document.querySelector('link[rel=canonical]').href;
  try{
    await navigator.clipboard.writeText(url);
    $('shared').textContent=zh?'已复制网址':'Link copied';
    setTimeout(()=>$('shared').textContent=zh?'复制分享链接':'Copy page link',2100)
  }catch{window.prompt(zh?'复制这个网址':'Copy the page URL',url)}
});
