'use strict'
const gallery=()=>[
 ['stand',T('白龙程序员 · GPT 娘','Meet your little dragon'),T('把鼠标移到桌宠上，查看对话与并发。左键拖动，右键打开菜单。','Hover to see conversations and activity. Drag to move. Right-click for the menu.')],
 ['stand',T('直立待命','On standby'),T('空闲 0–2 分钟，等你派任务。','Idle for 0–2 minutes. Ready for your first task.')],
 ['tea',T('喝口茶','Tea break'),T('空闲 2–10 分钟，随机换个姿势。','Idle for 2–10 minutes. Poses rotate at random.')],
 ['book',T('翻翻书','Reading'),T('空闲 2–10 分钟，偷偷多看一页。','Idle for 2–10 minutes. Just one more page.')],
 ['stretch',T('伸懒腰','Stretching'),T('从待命过渡到休息。','From standing by to taking a break.')],
 ['yawn',T('打哈欠','Yawning'),T('空闲满 10 分钟，开始犯困。','After 10 idle minutes, eyes grow heavy.')],
 ['rub',T('揉眼睛','Sleepy eyes'),T('空闲 10 分钟以上，换着姿势打盹。','After 10 idle minutes, rotate through sleepy poses.')],
 ['nap',T('抱尾巴打盹','Tail cuddle'),T('空闲 10 分钟以上，尾巴刚好能当枕头。','After 10 idle minutes, a tail makes a perfect pillow.')],
 ['curl',T('蜷起来睡','Curled up'),T('空闲 10 分钟以上，有任务就醒来。','After 10 idle minutes. A new task wakes her up.')],
 ['open',T('打开电脑','Opening the laptop'),T('接到任务，从休息切换到工作。','A new task is in. Time to get to work.')],
 ['ready',T('踌躇满志','Ready to go'),T('工作不到 30 分钟，干劲十足。','Under 30 minutes of work. Full of energy.')],
 ['type',T('专心敲键盘','In the zone'),T('工作不到 30 分钟，专心处理任务。','Under 30 minutes of work. Typing away.')],
 ['neck',T('揉揉肩','Neck stretch'),T('连续工作满 30 分钟，开始有点累。','After 30 minutes of work, fatigue sets in.')],
 ['tired',T('托腮工作','Getting tired'),T('连续工作 30–60 分钟，努力睁着眼。','30–60 minutes of work. Trying to keep her eyes open.')],
 ['dizzy',T('头晕眼花','Seeing stars'),T('连续工作满 1 小时，眼睛开始转圈。','After an hour of work, the room starts spinning.')],
 ['flop',T('累趴了','Worn out'),T('连续工作 1 小时以上，趴在电脑旁。','After an hour of work, she flops beside her laptop.')],
 ['relief',T('松一口气','All done'),T('所有任务结束，重新开始空闲计时。','The last task finished. The idle timer starts again.')]
]
async function petSettings(){
 const p=await call('petPrefs')
 p.blink=p.blink!==false
 await Dragon.load()
 const row=(id,label,note)=>`<label class="petRow"><span><b>${label}</b><small>${note}</small></span><input id="pet-${id}" type="checkbox" role="switch" ${p[id]?'checked':''}><i></i></label>`
 const cards=gallery()
 const status=p.detected?T('已检测到 Codex','Codex detected'):T('未检测到 Codex','Codex not running')
 const follow=T('登录 Windows 后运行本机监听程序。检测到 Codex 时打开桌宠，未勾选桌宠时打开配置台。关闭此项会移除启动项。','Starts a local watcher at Windows sign-in. Launches the pet with Codex, or opens Codex Desk if the pet is off. Turn off to remove the startup entry.')
 modal('pet',T('桌宠与启动','Pet & startup'),
 `<div class="petHero"><canvas id="petPic" width="400" height="400" aria-hidden="true"></canvas><div><small id="petCount"></small><h3 id="petTitle"></h3><p id="petCaption"></p><div class="row"><button id="petPrev" aria-label="${T('上一个姿势','Previous pose')}">${I('back',16)}</button><button id="petNext">${T('下一姿势','Next pose')} ${I('arrow',16)}</button><button id="petPlay"></button></div></div></div>
 ${row('show',T('显示桌宠','Show desktop pet'),T('单独开启后立即显示。若同时开启跟随，桌宠会随 Codex 出现和退出。','Show the pet now. With both switches on, it appears and exits with Codex.'))}
 ${row('follow',T('跟随 Codex 启动','Start with Codex'),follow)}
 ${row('blink',T('眨眼与睡眠闭眼','Blink and close eyes during sleep'),T('默认开启。专注时会少眨眼，睡着后自然闭眼。','On by default. She blinks between actions and closes her eyes to sleep.'))}
 ${row('private',T('隐藏对话与项目名称','Hide chat and project names'),T('适合录屏或共享桌面。对话只显示短编号。','Show short IDs when recording or screen sharing.'))}
 <div class="petSize"><b>${T('桌宠大小','Pet size')}</b><div>${[104,136,168,208].map((size,i)=>`<label><input type="radio" name="petSize" value="${size}" ${p.size===size?'checked':''}><span>${[T('小','S'),T('中','M'),T('大','L'),T('特大','XL')][i]}</span></label>`).join('')}</div></div>
 <small class="petHint">${T('桌宠从本机 Codex 记录估算状态和用量。连续工作按有活动任务的时间计，重叠任务只算一次。','Activity and usage come from local Codex records. Overlapping tasks count as one stretch of work.')}</small>`,
 `<small>${esc(status)} · ${p.monitor?T('监听中','Watching'):T('未监听','Watcher off')}</small>`+btn('close',T('取消','Cancel'))+btn('petSave',T('保存设置','Save settings'),'ok','primary'))
 Dragon.blink=p.blink!==false
 $('pet-blink').onchange=e=>{Dragon.blink=e.target.checked}
 let i=0,playing=false,frame=0,last=-10,next=0
 const pic=$('petPic'),start=performance.now(),scene=new Dragon.Animator()
 const now=()=>(performance.now()-start)/1000
 pic.onpointerenter=e=>scene.glance(now(),2*e.offsetX/pic.clientWidth-1)
 function show(n){
   i=(n+cards.length)%cards.length
   const [name,title,caption]=cards[i]
   $('petTitle').textContent=title
   $('petCaption').textContent=caption
   $('petCount').textContent=i?T('动作预览','Motion preview')+'   '+i+' / 16':T('实时动画  ·  16 种动作','LIVE ANIMATION  ·  16 MOVES')
   $('petPlay').textContent=playing?T('停止连播','Stop tour'):T('连续播放','Play all')
   pic.dataset.pose=name
   scene.cue(name,now())
   next=now()+(name==='book'?5.15:name==='curl'||name==='nap'?4.55:3.9)
 }
 function animate(){
   if(!pic.isConnected||!dlg.open)return
   const t=now()
   if(playing&&t>=next)show(i===16?1:i+1)
   if(t-last>.028){
     const px=Math.max(180,Math.min(620,Math.round(pic.getBoundingClientRect().width*devicePixelRatio)))
     if(pic.width!==px)pic.width=pic.height=px
     scene.draw(pic,t)
     pic.dataset.rendered='1'
     last=t
   }
   frame=requestAnimationFrame(animate)
 }
 $('petPrev').onclick=()=>show(i<=1?16:i-1)
 $('petNext').onclick=()=>show(i===16?1:i+1)
 $('petPlay').onclick=()=>{
   playing=!playing
   show(playing?(i===16?1:i+1):i)
 }
 dlg.addEventListener('close',()=>cancelAnimationFrame(frame),{once:true})
 show(0)
 animate()
}
async function savePet(){
 const value={size:Number(dlg.querySelector('[name=petSize]:checked').value)}
 for (const k of ['follow','show','private','blink']) value[k]=$('pet-'+k).checked
 op=true
 try{
   await call('applyPet',value)
   close()
   toast(value.show&&value.follow?T('已保存，桌宠将跟随 Codex。','Saved. The pet will follow Codex.'):T('已保存桌宠与启动设置。','Pet and startup settings saved.'))
 }finally{op=false}
}
