'use strict'
let view=null,root='',selected='',en=false,draft={},base=[],signature='',saving=false,pending=false,good='',error='',ack=false
const T=(z,e)=>en?e:z
const statuses=()=>({running:T('运行中','Running'),approval:T('待审批','Review'),input:T('等回复','Your turn'),idle:T('空闲','Idle'),done:T('已完成','Done'),failed:T('失败','Failed'),interrupted:T('已中断','Stopped'),unconfirmed:T('待确认','Unknown')})
const phases=()=>({waiting:T('等你派任务','Ready for a task'),rest:T('休息片刻','Taking a break'),sleepy:T('有点困了','Getting sleepy'),confident:T('干劲十足','In the zone'),fatigued:T('揉揉肩，接着写','Feeling tired'),spent:T('累趴了','Worn out')})
const approvals=()=>({'on-request':T('按需询问','On request'),auto:T('自动审核','Auto review'),never:T('从不询问','Never ask')})
const msg=()=>({denied:T('无法更改这项设置。','This setting cannot be changed.'),timeout:T('响应超时，请在 Codex 核对。','Timed out. Check this thread in Codex.'),unavailable:T('请在 Codex 中打开此对话。','Open this conversation in Codex.'),busy:T('对话正在运行或被占用。点「转到对话」回到 Codex 调整。','This chat is busy. Choose Open in Codex to edit it.'),unsupported:T('当前 Codex 不支持对话设置。','This version of Codex cannot edit thread settings.'),rejected:T('Codex 未接受更改，请检查权限或模型。','Codex rejected this change. Check permissions and model.'),unverified:T('无法确认是否写入，请在 Codex 核实。','Could not verify the change. Check in Codex.'),model:T('请选择本机模型支持的推理档位。','Pick a supported reasoning level.'),missing:T('对话已不可用。','Thread unavailable.'),changed:T('对话已更新，请重新选择后再应用。','The thread changed. Select the settings again.'),no_cli:T('找不到 Codex CLI，暂时只能查看对话设置。','Codex CLI not found. Read only.')})
const active=r=>['running','input','approval'].includes(r.status)
const short=n=>n==null?'—':n>=1e6?+(n/1e6).toFixed(2)+'M':n>=1000?+(n/1000).toFixed(1)+'K':String(n)
const pct=r=>r.window>0&&r.used!=null?Math.round(r.used/r.window*100):null
const elapsed=s=>{let n=Math.max(0,Math.floor((s||0)/60));return n>=60?Math.floor(n/60)+T(' 小时 ','h ')+n%60+T(' 分钟','m'):n+T(' 分钟',' min')}
const state=r=>`<span class="state ${esc(r.status)}">${esc(statuses()[r.status]||'—')}</span>`
const pretty=s=>String(s||'—').replace(/^gpt-([0-9.]+)-(.+)$/i,(_,v,n)=>'GPT-'+v+' '+n[0].toUpperCase()+n.slice(1))
const option=(v,name,sel)=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(name)}</option>`
const label=(id,icon,title)=>{let el=$(id);el.title=title;el.setAttribute('aria-label',title);el.innerHTML=I(icon)}
const sign=r=>[r.model,r.effort,r.approval,r.sandbox??null,r.turn??null]
const changed=()=>Object.keys(draft).length>0
async function call(a,data={}){
 let r=await window.pywebview.api.dispatch(a,data)
 if(!r?.ok)throw new Error(r?.error||'unavailable')
 return r.value
}
function panelChrome(){
 DeskTheme.render(view.ui||{},view.ui?.windowsMode)
 document.documentElement.lang=en?'en':'zh-CN'
 $('badge').innerHTML='<img src="@@brand-icon@@" width="43" height="43" alt="">'
 $('title').textContent=T('Codex 会话看板','Codex conversations')
 label('settings','sliders2',T('打开 Codex 配置助手','Open Codex Config Manager'))
 label('close','x',T('收起','Dismiss'))
 $('glass').innerHTML=I('search',15)
 $('query').placeholder=T('搜索对话或项目','Search conversations')
 $('query').setAttribute('aria-label',$('query').placeholder)
 let s=$('scope').value||'all'
 $('scope').innerHTML=[['all',T('全部对话','All chats')],['live',T('进行中','In progress')],['saved',T('已归档','Archived')]].map(([v,t])=>option(v,t,s)).join('')
 $('scope').setAttribute('aria-label',T('筛选','Filter'))
 $('open').innerHTML=I('arrow',15)+T('转到对话','Open in Codex')
}
function pick(id,sub=id,notify=true){
 if(saving)return
 root=id;selected=sub;draft={};signature='';ack=false;good='';error=''
 if(notify&&id)call('focus',{id:sub}).catch(()=>{})
}
function draw(){
 if(!view)return
 const unavailable=['missing','incompatible','reading'].includes(view.notice)
 $('phase').innerHTML=`<i class="dot"></i>${esc(phases()[view.phase]||'Codex')} · ${elapsed(view.age)}`
 $('meters').innerHTML=[[view.active,T('总并发','Total active')],[view.roots,T('主对话','Main chats')],[view.workers,T('子代理','Subagents')]].map(([v,t])=>`<div title="${esc(t===T('总并发','Total active')?T('正在进行的主对话和子代理合计，含等待回复或审批的任务。','Active main chats and agents, including turns waiting for input or approval.'):t===T('主对话','Main chats')?T('你直接发起、目前还没结束的对话。','Your main chats with a turn in progress.'):T('主对话派出的子代理中，还有多少正在工作。','Subagents with active tasks.'))}"><b>${unavailable?'—':v}</b><small>${t}</small></div>`).join('')
 $('notice').hidden=!view.notice
 $('notice').textContent=!view.notice?'':view.notice==='partial'?T('部分状态来自近期事件，可能有延迟。','Some states are estimated from recent events.'):T('暂时读不到 Codex 的记录，助手会自动重试。','Codex records unavailable. Retrying…')
 const q=$('query').value.toLowerCase().trim(),s=$('scope').value
 const ids=view.order.filter(id=>{
   const r=view.rows[id]
   return (s==='saved'?r.archived:!r.archived&&(s!=='live'||r.concurrency))&&(!q||[id,...r.children].some(k=>{const x=view.rows[k];return (x.name+' '+x.project+' '+x.model).toLowerCase().includes(q)}))
 })
 if(!saving&&(!ids.includes(root)||!view.rows[selected]))pick(ids[0]||'',ids[0]||'',false)
 const list=ids.map(id=>{
   const r=view.rows[id],p=pct(r)
   return `<button class="${id===root?'current':''}" data-root="${esc(id)}" aria-pressed="${id===root}"><div class="line"><b class="clip" title="${esc(r.name)}">${esc(r.name)}</b>${state(r)}</div><small><span class="clip">${esc([r.project,pretty(r.model),r.effort?.toUpperCase()].filter(Boolean).join(' · '))}</span><span>${I('users',13)} ${r.working}　${p===null?'—':p+'%'}</span></small></button>`
 }).join('')||`<div class="empty">${T('这里还没有符合条件的对话','No matching conversations')}</div>`
 if($('list').dataset.last!==list){
   $('list').dataset.last=list
   const y=$('list').scrollTop
   $('list').innerHTML=list;$('list').scrollTop=y
 }
 detail()
}
function locked(r){
 return r.sub||r.archived||!view.cli||(!view.shared&&(active(r)||r.status==='unconfirmed'))
}
function launchLine(r){
 const e=r.launch||{},upper=x=>esc(String(x||'—').toUpperCase())
 if(!r.sub)return r.effort==='ultra'&&r.estimate?'<div class="launchLine">'+T('设置 ULTRA · 预计请求 ','ULTRA selected · Expected request ')+upper(r.estimate)+'</div>':''
 const notes={
    event:T('启动记录与线程或预期不一致','Launch differs from thread or estimate'),
    pin:T('与当前固定规则不同','Differs from current pin'),
    default:T('与当前默认值不同','Differs from current default'),
    mapped:T('符合预计映射','Expected mapping'),
    unknown:T('档位不同，请核对','Different effort. Check in Codex')
 }
 const alarm=r.alert&&r.alert!=='mapped',target=['pin','default'].includes(r.alert)
 const text=notes[r.alert]||''
 const h=T('来自主对话的启动事件。设置可随后变化，规则按当前文件对照。','Recorded by the parent at launch. Thread settings and project rules can change later.')
 return '<div class="launchLine '+(alarm?'attention':'')+'" title="'+esc(h)+'">'+T('线程 ','Thread ')+upper(r.effort)+' · '+T('启动 ','Launch ')+(e.model&&e.model!==r.model?esc(pretty(e.model))+' ':'')+(e.effort?upper(e.effort):T('未记录','Not recorded'))+
   (!e.effort&&r.estimate?' · '+T('预计 ','Estimate ')+upper(r.estimate):'')+(text?' · '+text:'')+
   (target?' · '+esc(pretty(r.target?.model))+' / '+upper(r.target?.effort):'')+'</div>'
}
function detail(){
 const r=view.rows[selected],parent=view.rows[root]
 $('focus').hidden=!r||!parent
 if(!r||!parent)return
 const p=pct(r),time=active(r)&&r.start?elapsed(view.now-r.start):r.recent?new Date(r.recent*1000).toLocaleString(en?'en-US':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'—'
 const stat=`<b class="clip" title="${esc(r.name)}">${esc(r.name)}</b>${state(r)}`
 const hint=T('用最近一次请求的 token 数除以对话窗口大小。压缩后等新记录更新。','Last request divided by its context window. After compaction, wait for a new sample.')
 $('single').innerHTML=`<div class="line">${stat}</div><div class="usage" title="${hint}"><span>${T('上下文估算','Context est.')}</span><span class="muted">${short(r.used)} / ${short(r.window)}</span><b>${p===null?'—':p+'%'}</b></div><div class="bar"><i class="${p>=85?'hot':''}" style="width:${Math.min(100,p||0)}%"></i></div>
 <div class="slot">${I('users',14)} ${T('子代理','Agents')} ${parent.working} / ${parent.limit??'—'} · ${T('累计用量','Total tokens')} ${short(r.cumulative)}<span>${I('clock',13)} ${esc(time)}</span></div>${launchLine(r)}`
 const children=parent.children.length?[root,...parent.children].map(k=>{
   const x=view.rows[k]
   return `<button data-child="${esc(k)}" class="${k===selected?'pick':''}">${active(x)?'<i class="dot"></i>':''}${x.alert&&x.alert!=='mapped'?'<span class="attention">⚠ </span>':''}${k===root?T('主对话','Main'):esc(x.name.slice(0,20))}</button>`
 }).join(''):''
 if($('children').dataset.last!==children){$('children').innerHTML=children;$('children').dataset.last=children}
 const sig=JSON.stringify([selected,sign(r),view.models,locked(r),en])
 if(sig!==signature&&!saving){
   if(changed()&&JSON.stringify(base)!==JSON.stringify(sign(r))){draft={};ack=false;error='changed'}
   signature=sig;base=sign(r);fields()
 }
 feedback()
}
function fields(){
 const r=view.rows[selected],vals={...r,...draft}
 const control=(key,label,opts)=>{
   const v=vals[key]||'',options=Object.entries(opts)
   if(!Object.hasOwn(opts,v))options.unshift([v,v||'—'])
   return `<label>${label}<select id="${key}" ${locked(r)||saving?'disabled':''} aria-label="${label}">${options.map(([k,n])=>option(k,n,v)).join('')}</select></label>`
 }
 const models=Object.fromEntries(Object.keys(view.models).map(m=>[m,pretty(m)]))
 const efforts=Object.fromEntries((view.models[vals.model]||[]).map(v=>[v,v.toUpperCase()]))
 $('params').innerHTML=control('model',T('模型','Model'),models)+control('effort',T('推理','Effort'),efforts)+control('approval',T('审批','Approvals'),approvals())
}
function feedback(){
 const r=view.rows[selected],block=locked(r)
 let note=r.sub||r.archived?T('子代理和归档对话仅供查看。','Subagents and archived chats are read only.'):!view.cli?msg().no_cli:block?msg().busy:T('下次发消息时生效。当前的审批请求请回到 Codex 处理。','Applies to your next message. Review pending requests in Codex.')
 if(draft.approval==='never')note=T('「从不询问」只关闭命令审批提示，文件权限不变。','No approval prompts. File access stays unchanged.')
 if(ack)note=T('请核对审批方式，再点「确认更改」。','Click again to confirm the approval policy.')
 $('feedback').textContent=saving?T('正在写入并核对…','Saving and verifying…'):error?msg()[error]||msg().unavailable:good||note
 $('feedback').className=error?'bad':good?'good':''
 $('apply').textContent=saving?T('核对中…','Checking…'):ack?T('确认更改','Confirm change'):T('应用到下一轮','Apply next turn')
 $('apply').disabled=!changed()||block||saving
}
window.clearPetData=()=>{
 view=null
 $('focus').hidden=true
 $('list').replaceChildren()
 $('list').dataset.last=''
 $('single').replaceChildren()
 $('children').replaceChildren()
 $('children').dataset.last=''
 $('query').value=''
 $('meters').replaceChildren()
}
$('params').onchange=e=>{
 const k=e.target.id,r=view.rows[selected],v=e.target.value
 if(!r||saving||locked(r))return
 if(v===r[k])delete draft[k];else draft[k]=v
 if(k==='model'){
    const levels=view.models[v]||[]
    if(!levels.includes(draft.effort||r.effort)){
      if(levels.includes(r.effort))delete draft.effort
      else draft.effort=levels.includes('medium')?'medium':levels[0]||''
    }
    fields()
 }
 good='';error='';ack=false;feedback()
}
$('apply').onclick=async()=>{
 if(saving||!changed()||locked(view.rows[selected]))return
 if(draft.approval&&draft.approval!=='on-request'&&!ack){ack=true;feedback();return}
 saving=true;error='';good='';feedback();fields()
 try{
   await call('save',{id:selected,before:base,fields:draft})
   Object.assign(view.rows[selected],draft)
   draft={};good=T('已核对，下轮生效。','Verified. Applies next turn.')
 }catch(e){error=e.message}
 finally{saving=false;ack=false;signature='';detail()}
}
$('list').onclick=e=>{const b=e.target.closest('[data-root]');if(b){pick(b.dataset.root);draw()}}
$('children').onclick=e=>{const b=e.target.closest('[data-child]');if(b){pick(root,b.dataset.child);detail()}}
$('query').oninput=draw;$('scope').onchange=draw
for(const id of ['open','settings','close'])$(id).onclick=()=>call(id,{id:selected}).catch(e=>{error=e.message;if(selected)feedback()})
$('children').addEventListener('wheel',e=>{
 if($('children').scrollWidth>$('children').clientWidth&&e.deltaY){
  $('children').scrollLeft+=e.deltaY;e.preventDefault()
 }
},{passive:false})
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('close').click()})
async function sync(){
 if(!window.pywebview?.api?.dispatch||pending||saving)return
 pending=true
 try{
   const next=await call('sync')
   if(!next)return
   const change=!view||JSON.stringify(view.ui)!==JSON.stringify(next.ui)
   view=next;en=view.ui?.lang==='en'
   if(change)panelChrome()
   draw()
 }catch(e){window.issue=e.message;$('notice').hidden=false;$('notice').textContent=T('刷新中…','Refreshing…')}
 finally{pending=false}
}
window.inspectPet=()=>({rows:document.querySelectorAll('[data-root]').length,overflow:document.body.scrollWidth>innerWidth+1||$('focus').scrollWidth>$('focus').clientWidth+1,model:$('model')?.value})
window.addEventListener('pywebviewready',sync)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
setInterval(sync,850);sync()
