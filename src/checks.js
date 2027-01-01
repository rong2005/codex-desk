'use strict'
// Forecasts come only from the current catalog. Observations arrive separately from Codex.
const V2='features.multi_agent_v2'
const checkLabel=()=>T('子代理自检','Check subagent')
const labelEffort=e=>String(e||'—').toUpperCase()
const predicted=sub=>{
 const v=effort(sub),i=info(sub)
 return !data.cache||!i.levels?.includes(v)||v==='persistent'?null:v==='ultra'?i.ultraRequest:v
}
const quotaButton=()=>btn('planCheck',checkLabel(),'checkfile','btn smallBtn',dis(!enabled()||!data.cache))
function forecasts(){
 const line=sub=>{
   const choice=effort(sub),est=predicted(sub)
   return `<span>${sub?T('子代理','Subagent'):T('主代理','Primary')} <b>${esc(labelEffort(choice))}</b> <i>→</i> <b>${est?esc(labelEffort(est)):T('待核实','Unknown')}</b></span>`
 }
 return `<div class="estimate"><small>${T('所选档位 → 预计请求','Selection → Expected request')}</small>${line(false)}${enabled()?line(true):''}</div>`
}
function checkPanel(){
 const legacy=info(false).agentVersion==='v1',explicit=val(V2)!==undefined
 const pinned=mode==='lock',pinLabel=T('严格锁定','Strict pin')
 const extra=enabled()&&(legacy||explicit||changed(V2))
 const note=legacy&&!val(V2)?T('主模型默认使用旧版调度，可能无法创建子代理。建议开启新版调度。','This primary uses the legacy dispatcher and may fail to start agents. Enable the new dispatcher.'):
  T('使用新版子代理工具。保存后在新对话中生效。','Use the newer subagent tools for new conversations after saving.')
 const fix=[false,true].filter(sub=>(!sub||enabled())&&effort(sub)==='ultra'&&info(sub).levels?.includes('max')).map(sub=>
    btn('exactMax',sub?T('子代理改用 Max','Set subagent to Max'):T('主代理改用 Max','Set primary to Max'),'','txt',`data-role="${sub?'sub':'main'}"`)
 ).join('')
 const pinNotice=pinned?(cur.guardMissing&&!migrate?T('检查程序缺失，请在调度规则中选择修复。','The checker is missing. Use the repair option under Rules.'):T('只允许指定模型、档位和独立上下文。规则变更后请在 /hooks 审核。','Only the pinned model, effort and a fresh context are allowed. Review changed rules in /hooks.')):
  T('开启后用项目 Hook 拦截指定其他模型或档位的启动请求。','A project hook can block launches that change the model or effort.')
 return `<div class="checkPanel"><div class="checkLine">${forecasts()}${quotaButton()}</div>
 ${[false,true].some(sub=>(!sub||enabled())&&effort(sub)==='ultra')?`<small class="checkNote">${T('Ultra 可自动分工，启动档位可能变化。需要请求值为 MAX 时可直接切换。','Ultra may delegate and map to a different launch effort. Choose Max for a MAX request.')} ${fix}</small>`:''}
 ${!global()?`<div class="checkLine pinLine"><div><b>${pinLabel}</b><small>${pinNotice}</small></div>${toggle('pin',pinned,pinLabel,!cur.syncAllowed||!enabled())}</div>`:''}
 ${extra?`<div class="checkLine dispatchLine ${legacy&&!val(V2)?'legacy':''}"><div><b>${T('新版调度','New dispatcher')}</b><small>${note}</small></div><div class="ops">${reset(V2,undefined,true)}${toggle(V2,!!val(V2),names()[V2])}</div></div>`:''}</div>`
}
let beforePin=null
function togglePin(){
 if(mode!=='lock'){
   const was={mode,sm:own(SM),se:own(SE),scope:cur}
   setPolicy('lock')
   beforePin={...was,pinned:[own(SM),own(SE)]}
 }else{
   const was=beforePin
   if(was?.scope===cur&&was.pinned[0]===own(SM)&&was.pinned[1]===own(SE)){
      field(SM,was.sm);field(SE,was.se)
   }
   setPolicy(was?.scope===cur?was.mode:'guide')
 }
}
function setPolicy(next){
 beforePin=null
 migrate=next==='upgrade';mode=migrate?'lock':next
 if(mode==='lock'&&!migrate){
  const sm=model(true),se=effort(true)
  if(sm&&se&&info(true).levels?.includes(se)){field(SM,sm);field(SE,se)}
 }
 content()
}
function confirmModel(n,e,k){
 const old=model(true),levels=info(true).levels||[]
 const keep=levels.includes('max')&&e==='ultra'?'max':levels.includes(effort(true))?effort(true):info(true).default
 const why=T(`${modelName(old)} 不支持 ${labelEffort(e)}。你可以保留原模型和可用档位，或明确切换到另一款模型。`,`${modelName(old)} does not support ${labelEffort(e)}. Keep the current model with a supported effort or choose another model.`)
 const attrs=`data-num="${n}" data-effort="${e}"`
 const alternatives=Object.keys(data.catalog).filter(x=>data.catalog[x].levels.includes(e))
 const options=alternatives.map(x=>`<option value="${esc(x)}" ${x===k?'selected':''}>${esc(modelName(x))}</option>`).join('')
 const preferred=keep&&info(true).levels?.includes(keep)
 modal('replaceModel',T('预设需要更换子代理模型','This preset requires a different model'),
   `<p>${esc(why)}</p><div class="choices">
    ${preferred?`<div><small>${T('保留当前模型','Keep current model')}</small><strong>${esc(modelName(old))}</strong>${btn('keepPreset',n+' × '+labelEffort(keep),'','primary',`data-num="${n}" data-effort="${esc(keep)}"`)}</div>`:''}
    ${options?`<div><small>${T('换成支持该档位的模型','Switch to a supported model')}</small><div class="select"><select id="changeModel" aria-label="${names()[SM]}">${options}</select>${I('down',15)}</div>${btn('swapPreset',T('切换并选择 ','Switch to ')+n+' × '+labelEffort(e),'','outline',attrs)}</div>`:''}</div>`,
   btn('close',T('取消，保持原样','Cancel without changes'),'','ghost'))
}
const rawAvailable=()=>data.cache&&info(false).maximum&&info(false).pct
function calculate(){
 const {pct,maximum}=info(false),max=Math.floor(maximum*pct/100)
 if(!rawAvailable())return
 modal('calculate',T('按可用上下文换算','Convert usable context'),
  `<p>${T('输入希望实际可用的 token 数，助手帮你换算配置值。结果向上取整。','Enter a usable token count. The calculated configuration value is rounded up.')}</p>
  <label class="targetTokens">${T('目标可用量','Usable tokens')}<input id="usable" type="number" step="1" min="1" max="${max}" value="${max}"></label>
  <div class="calcOutput" id="converted" aria-live="polite"></div>`,
  btn('close',T('取消','Cancel'),'','ghost')+btn('useTarget',T('填入窗口','Use this value'),'check','primary'))
 const refresh=()=>{
  const target=$('usable').valueAsNumber,v=Math.ceil(target*100/pct)
  const ok=Number.isSafeInteger(target)&&target>=1&&v<=maximum
  const accept=dlg.querySelector('[data-act="useTarget"]')
  accept.disabled=!ok;accept.dataset.raw=ok?String(v):''
  $('converted').innerHTML=ok?`<b>${fmt(v)}</b> × ${pct}% → <b>${fmt(Math.floor(v*pct/100))}</b> tokens`:esc(T('请输入 1 至 '+fmt(max)+' 的整数。','Enter an integer from 1 to '+fmt(max)+'.'))
 }
 $('usable').oninput=refresh;refresh();$('usable').select()
}
let trial=null
const measure=(label,text)=>`<div><span>${esc(label)}</span><b>${esc(text)}</b></div>`
const pair=(m,e)=>modelName(m)+' · '+labelEffort(e)
async function planCheck(){
 op=true
 try{
   const snap=JSON.stringify([entry.key,cur.rev,changes])
   const a=await call('planCheck',{key:entry.key,rev:cur.rev,changes})
   if(snap!==JSON.stringify([entry.key,cur.rev,changes]))return
   trial=a
   modal('planCheck',T('确认线上短测','Review online check'),
    `<p>${T('按当前选择启动一个只读临时对话，请主代理派一个子代理返回随机测试码。无需先保存。','Use the current selections in a temporary read-only chat. One subagent will return a unique code. Saving is optional.')}</p>
    <div class="measure">${measure(T('主代理','Primary'),pair(a.main,a.effort))}${measure(T('子代理','Subagent'),pair(a.sub,a.subEffort))}
    ${measure(T('预计启动档位','Expected launch'),labelEffort(a.expected))}
    ${measure(T('主代理窗口 · 原始 → 可用','Primary · Raw → Usable'),fmt(a.window)+' → '+fmt(a.mainWindow))}
    ${measure(T('子代理预计可用','Subagent estimate'),fmt(a.subWindow))}</div>
    <p>${T('只用空目录和固定测试指令。此次不加载项目文件，不验证项目 Hook 的信任状态。','Uses a blank directory and a fixed prompt. Project files and hook trust are outside this check.')}</p>
    ${msg(T('将使用本机 Codex 账号额度。系统和工具上下文也计入用量。取消后已发出的请求仍可能计费。','This uses your Codex quota, including system and tool context. Requests already sent may still count if cancelled.'))}`,
    btn('close',T('取消','Cancel'),'','ghost')+btn('runCheck',T('使用额度并测试一次','Use quota and run once'),'check','primary'))
 }finally{op=false}
}
function trialError(key){
 return ({
  no_cli:T('找不到 Codex CLI，请先安装或启动 Codex。','Codex CLI was not found. Start or install Codex.'),
  context:T('无法确认隔离环境或实际主模型，已停止测试。请核对 Codex 的模型、全局指令和工具设置。','Could not verify the isolated session or primary settings. Check your Codex model, global instructions and tools.'),
  cancelled:T('测试已取消。已发送的请求仍可能产生用量。','Check cancelled. Requests sent before cancellation may still use quota.'),
  reroute:T('Codex 报告了模型改道。请核对模型权限和额度。','Codex reported a model reroute. Check access and quota.'),
  rejected:T('Codex 未接受测试。请核对登录状态、网络、模型权限和额度。','Codex rejected the check. Check login, connection, access and quota.'),
  unexpected:T('出现预期之外的操作或多次派发，测试已停止。','Unexpected tool use or multiple launches. Check stopped.'),
  no_child:T('未记录到子代理启动事件。请检查新版调度或升级 Codex。','No launch event recorded. Check the dispatcher or update Codex.'),
  reply:T('未获得完整的子代理回执。请在 Codex 核对调用。','The subagent reply could not be verified. Review the launch in Codex.'),
  timeout:T('等待超时，已停止本次测试。','Timed out. This check has stopped.')
 })[key]||T('未能完成核验。请检查 Codex 版本、登录状态和本机配置。','Unable to verify. Check the Codex version, login and local settings.')
}
async function runCheck(){
 if(dialogType!=='planCheck'||!trial)return
 const test=trial;trial=null;op=true
 modal('testing',checkLabel(),`<p><span class="loader"></span> ${T('正在等待子代理启动事件、回执与窗口数据…','Waiting for the launch event, reply and context data…')}</p>`,btn('stopCheck',T('停止测试','Stop check'),'','btn'),false)
 try{
   const a=await call('runCheck',{token:test.token,quota:true})
   if(a.error||!a.complete){
    modal('checkResult',T('自检未完成','Check incomplete'),msg(trialError(a.error)),gotIt())
    return
   }
   const flags=a.flags||[],flagLabels={model:T('模型','Model'),effort:T('所选档位','Selection'),launch:T('启动档位','Launch'),window:T('窗口','Window')}
   const got=v=>v==null?'—':fmt(v)
   const message=flags.length?T('需要核对 · ','Review · ')+flags.map(k=>flagLabels[k]).join(' / '):T('子代理已返回正确的测试码，模型、启动档位和窗口均符合预期。','Correct reply. The model, launch effort and windows match expectations.')
   const results=measure(T('所选子代理','Selected'),pair(test.sub,test.subEffort))+measure(T('线程读回','Thread'),pair(a.readModel,a.readEffort))+measure(T('实际启动事件','Launch event'),pair(a.actualModel,a.launch))+
    measure(T('预计启动档位','Expected launch'),labelEffort(test.expected))+measure(T('窗口 · 主代理 / 子代理','Windows · Primary / subagent'),got(a.mainWindow)+' / '+got(a.subWindow))+measure(T('合计用量','Total usage'),got(a.total)+' tokens')
   modal('checkResult',flags.length?T('自检有差异','Check differences'):T('自检通过','Check passed'),msg(message,flags.length?'':'info')+`<div class="measure">${results}</div><p>${T('启动事件来自 Codex 客户端。服务端内部推理预算不可见。','Codex reports the launch event. Internal server reasoning budgets are unavailable.')}</p>`,gotIt())
 }finally{op=false}
}
