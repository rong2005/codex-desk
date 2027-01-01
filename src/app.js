'use strict'
const M='model',E='model_reasoning_effort',W='model_context_window',C='model_auto_compact_token_limit',EN='agents.enabled',N='agents.max_concurrent_threads_per_session',SM='agents.default_subagent_model',SE='agents.default_subagent_reasoning_effort',SB='sandbox_mode',AP='approval_policy',NET='sandbox_workspace_write.network_access'
let data=null,cur=null,entry=null,tab='model',mode='config',migrate=false,dirs=false,changes={},dirty=false,seq=0,serial=0,spin=false,op=false,advanced=false,historyOpen=false,fold=false,timer=null,pending=null,saveToken='',afterCheck=false,boot=false,dialogType='',issue=null,scanTime=''
const dlg=$('modal'),fmt=n=>Number(n).toLocaleString('en-US'),short=n=>n>=1000?Number((n/1000).toFixed(2))+'K':String(n)
const dis=v=>v?'disabled':''
const names=()=>({[M]:T('主代理模型','Primary model'),[E]:T('主代理推理','Primary effort'),[SM]:T('子代理模型','Subagent model'),[SE]:T('子代理推理','Subagent effort'),[EN]:T('启用子代理','Enable subagents'),[N]:T('并发上限','Concurrency'),[W]:T('上下文窗口','Context window'),[C]:T('自动压缩阈值','Compaction threshold'),[SB]:T('文件权限','File access'),[AP]:T('命令审批','Approvals'),[NET]:T('工作区联网','Workspace network')})
const tags=()=>({low:T('低 · Low','Low'),medium:T('中 · Medium','Medium'),high:T('高 · High','High'),xhigh:T('特高 · Extra High','Extra High'),max:T('最高 · Max','Max'),ultra:'Ultra',persistent:T('持续 · Persistent','Persistent')})
const sand=()=>({'read-only':T('只读','Read only'),'workspace-write':T('工作区读写','Workspace write'),'danger-full-access':T('完全访问','Full access')})
const approvals=()=>({'on-request':T('按需审批','On request'),never:T('从不询问','Never ask')})
const global=()=>entry?.key==='global',title=r=>r.key==='global'?T('全局设置','Global settings'):r.name
const changed=k=>Object.hasOwn(changes,k)
const own=k=>changed(k)?changes[k]??undefined:cur.local[k]
const val=k=>own(k)??cur.parent[k]
const model=sub=>sub?(val(SM)||val(M)):val(M),info=sub=>data.catalog[model(sub)]||{}
const effort=sub=>sub?(val(SE)??(val(SM)?info(true).default:effort(false))):(val(E)||info(false).default)
const count=()=>!cur?0:Object.keys(changes).length+Number(mode!==cur.mode)+Number(dirs!==cur.folders)+Number(migrate)
const enabled=()=>val(EN)!==false,cap=()=>info(false).maximum||Math.max(val(W)||0,1000000),size=()=>val(W)??info(false).window
const modelName=k=>String(data.catalog[k]?.name||k||T('自动选择','Automatic')).replace(/^GPT-([\d.]+)-/i,'GPT-$1 ')
const chip=(s,cl='')=>`<span class="chip ${cl}">${esc(s)}</span>`
const btn=(act,text,icon='',cl='btn',attr='')=>`<button type="button" class="${cl}" data-act="${act}" ${attr}>${icon?I(icon,17):''}${text?`<span class="txtLabel">${esc(text)}</span>`:''}</button>`
const tip=t=>`title="${esc(t)}" aria-label="${esc(t)}"`
const ico=(a,name,t,attr='')=>btn(a,'',name,'icon',tip(t)+' '+attr)
const ask=k=>btn('explain','','help','ask',`data-topic="${k}" ${tip(T('查看说明','Explain this setting'))}`)
const msg=(s,kind='')=>`<div class="callout ${kind}">${I(kind==='info'?'info':'warn',16)}<span>${esc(s)}</span></div>`
const noteKey=k=>cur.parent[k]!==undefined?T('继承上级','Inherit'):T('还原默认','Default')
const reset=(k,label,mini=false)=>btn('reset',label||noteKey(k),'reset','reset '+(mini?'miniReset':''),`data-field="${k}" ${tip(T('移除本层的设置，沿用上级或默认值','Remove this override and use the inherited or default value'))} ${dis(own(k)===undefined)}`)
const toggle=(key,on,t,locked=false)=>`<button class="switch" role="switch" data-act="toggle" data-field="${key}" aria-checked="${on}" aria-label="${esc(t)}" ${dis(locked)}><b></b><span class="txtLabel">${on?T('已开启','On'):T('已关闭','Off')}</span></button>`
function pretty(k,v){
 if(v===undefined||v===null)return T('默认','Default')
 if(k===M||k===SM)return modelName(v)
 if(k===E||k===SE)return tags()[v]||v
 if(k===SB)return sand()[v]||v
 if(k===AP)return approvals()[v]||v
 if(typeof v==='boolean')return v?T('已开启','On'):T('已关闭','Off')
 return typeof v==='number'?fmt(v):v
}
function selection(k,options,lock=false){
 const v=own(k),opts=Object.entries(options)
 let a=cur.parent[k]!==undefined?T('继承 · ','Inherit · ')+pretty(k,cur.parent[k]):T('使用默认值','Default')
 if(cur.parent[k]===undefined){
   if(k===M)a=T('Codex 默认模型','Codex default')
   if(k===SM||k===SE)a=T('跟随主代理','Match primary')
   if((k===SE&&val(SM))||k===E){const sub=k===SE;a=T('模型默认','Model default')+(info(sub).default?' · '+(tags()[info(sub).default]||info(sub).default):'')}
 }
 if(k===SB&&cur.profile)a=T('命名权限配置','Named profile')
 if(k===AP&&cur.customApproval)a=T('细分审批策略','Granular approvals')
 if(v!==undefined&&!Object.hasOwn(options,String(v)))opts.push([String(v),String(v)+' '+T('（需核对）','(review)')])
 return `<div class="select"><select data-field="${k}" aria-label="${names()[k]}" class="${changed(k)?'changed':''}" ${dis(lock)}><option value="">${esc(a)}</option>${opts.map(([key,text])=>`<option value="${esc(key)}" ${v===key?'selected':''}>${esc(text)}</option>`).join('')}</select>${I('down',15)}</div>`
}
function number(k,v){return `<label class="num ${changed(k)?'changed':''}"><input aria-label="${names()[k]}" data-field="${k}" inputmode="numeric" type="number" min="1" step="1" placeholder="${T('默认','Auto')}" value="${esc(v??'')}"><span>tokens</span></label>`}
async function call(action,body={}){
 const r=await window.pywebview.api.dispatch(action,body)
 if(!r||!r.ok){const raw=r?.error||'本地服务无法响应。';const ex=new Error(localize(raw));ex.codeText=raw;throw ex}
 return r.value
}
function toast(s){
 clearTimeout(timer);$('toast').innerHTML=I('ok')+`<span>${esc(s)}</span>`;$('toast').classList.add('show')
 timer=setTimeout(()=>$('toast').classList.remove('show'),3100)
}
function modal(type,name,body,foot='',closable=true){
 dialogType=type;$('toast').classList.remove('show')
 dlg.innerHTML=`<div class="modalTitle"><h2>${esc(name)}</h2>${closable?ico('close','x',T('关闭','Close')):''}</div><div class="modalBody">${body}</div>${foot?`<div class="modalFoot">${foot}</div>`:''}`
 if(!dlg.open)dlg.showModal()
}
function failed(e){modal('error',T('操作未完成','Action not completed'),msg(e.message||String(e),'error'),btn('close',T('知道了','Got it'),'','primary'))}
const close=()=>{if(dlg.open)dlg.close();dialogType=''}
function scaleUI(){
 const w=innerWidth*100/prefs.zoom
 document.documentElement.lang=ENGLISH()?'en':'zh-CN'
 document.title=T('Codex 配置台 4.1.1','Codex Desk 4.1.1')
 document.documentElement.style.setProperty('--zoom',prefs.zoom/100)
 document.documentElement.classList.toggle('night',prefs.theme==='dark')
 $('desk').classList.toggle('narrow',w<1050);$('desk').classList.toggle('mini',w<868)
 if(w>=868)$('desk').classList.remove('showSide')
}
function prefsSave(){
 scaleUI()
 call('display',{...prefs,seq:++serial}).catch(failed)
}
function sidebar(){
 const filter=$('search')?.value||''
 $('brand').innerHTML=`<svg width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#4453d6"/><path d="M8 11h20M8 18h20M8 25h20" stroke="white" stroke-width="2" stroke-linecap="round"/><g stroke="#4453d6" stroke-width="1.8" fill="#fff"><circle cx="15" cy="11" r="3.7"/><circle cx="23" cy="18" r="3.7"/><circle cx="13" cy="25" r="3.7"/></g></svg><strong>${T('Codex 配置台','Codex Desk')}</strong><em>4.1.1</em>${ico('hideSide','x',T('关闭侧栏','Close sidebar'))}`
 const desc=T('搜索项目或路径','Search projects')
 $('filter').innerHTML=`<div class="searchbar">${I('search',16)}<input id="search" placeholder="${desc}" aria-label="${desc}" autocomplete="off" value="${esc(filter)}">${btn('clear','','x','','id="clear" hidden '+tip(T('清空','Clear')))}</div>${ico('scan','refresh',T('重新扫描  F5','Refresh  F5'))}`
 $('search').oninput=search
 $('sidebottom').innerHTML=`<button class="helpLink petLink" data-act="pet">${I('spark',18)}${T('桌宠与启动','Pet & startup')}${I('right',15)}</button>
 <button class="helpLink" data-act="help">${I('book',18)}${T('新手指南','Quick start guide')}${I('right',15)}</button>
 <div class="sideActions">${btn('add',T('添加项目','Add folder'),'plus')}${btn('deep',T('扫描目录','Scan folder'),'scan')}</div><div class="meta"><span class="row"><i class="dot"></i>${Object.keys(data.catalog).length} ${T('个模型','models')}</span><span>${T('已扫描','Scanned')} ${scanTime}</span></div>`
 search()
}
function search(){
 if(!data||!$('search'))return
 const q=$('search').value.trim().toLowerCase();$('clear').hidden=!q
 const item=r=>{
 const tag=r.problem?T('需检查','Check'):!r.exists?T('不可用','Missing'):r.key==='global'?'':r.summary.n?T(r.summary.n+' 并发',r.summary.n+' slots'):r.group==='history'?r.path.split('\\').at(-2)?.slice(5)||'':r.file?T('独立','Local'):T('继承','Inherits')
 const selected=r.key===entry?.key
 return `<button class="entry ${r.key==='global'?'global':''} ${selected?'active':''} ${r.group==='history'?'session':''} ${r.problem?'error':''}" data-act="open" data-key="${r.key}" title="${esc(r.path)}">${I(r.key==='global'?'globe':r.group==='history'?'msg':selected?'open':'folder',18)}<span>${esc(title(r))}</span>${r.summary.lock?I('lock',14):''}${tag?`<em class="mark">${esc(tag)}</em>`:''}</button>`
 }
 const rows=g=>data.rows.filter(r=>r.group===g&&(r.name+' '+r.path).toLowerCase().includes(q))
 function group(g,name,act,hidden){
    const arr=rows(g);if(!arr.length)return ''
    return `<button class="group" data-act="${act}">${name}<em>${arr.length}</em>${I(hidden&&!q?'right':'down',15)}</button>${hidden&&!q?'':arr.map(item).join('')}`
 }
 $('projects').innerHTML=item(data.rows[0])+btn('overview',T('项目总览','All projects'),'stack','entry')+'<div class="sideRule"></div>'+group('project',T('本地项目','Local projects'),'projects',fold)+group('history',T('会话目录','Session folders'),'historyList',!historyOpen)+(!rows('project').length&&!rows('history').length?`<div class="empty">${T('未找到项目，试试添加项目。','No matches. Try adding a folder.')}</div>`:'')
}
function shortPath(text){
 const parts=text.split(String.fromCharCode(92))
 if(text.length<63||parts.length<5)return text
 return [parts[0],'…',...parts.slice(-3)].join(String.fromCharCode(92))
}
function header(){
 const name=title(entry),hist=T('备份记录','Backups'),scale=T('显示大小','Display size'),dark=prefs.theme==='dark'
 $('heading').innerHTML=`<div class="identity"><div class="titles">${ico('drawer','folder',T('切换项目','Switch project'))}<h1 title="${esc(name)}">${esc(name)}</h1>${chip(global()?T('全局默认','User defaults'):entry.file?T('项目配置','Project'):T('沿用默认','Inherited'))}</div><button class="path" data-act="folder" title="${esc(entry.config)}">${I('folder',15)}<span>${esc(shortPath(entry.config))}</span>${I('right',13)}</button></div>
 <div class="toolbar"><div class="langswitch" role="group" aria-label="Language / 语言"><button data-act="lang" data-lang="zh" aria-pressed="${!ENGLISH()}" class="${!ENGLISH()?'chosen':''}">中文</button><button data-act="lang" data-lang="en" aria-pressed="${ENGLISH()}" class="${ENGLISH()?'chosen':''}">EN</button></div>
 <button data-act="size" class="sizeBtn" ${tip(scale)}>${I('text',17)}<span class="rate">${prefs.zoom}%</span></button>${ico('theme',dark?'sun':'moon2',dark?T('切换浅色','Use light theme'):T('切换深色','Use dark theme'))}${btn('history',hist,'clock','btn smallBtn',tip(hist)+' '+dis(!cur))}</div>`
 const a=(k,n,i)=>`<button class="tab ${tab===k?'active':''}" data-act="tab" data-tab="${k}">${I(i)}${n}${k==='review'&&(data.notes.length||cur?.notes.length)?'<span class="badgeDot"></span>':''}</button>`
 $('tabs').innerHTML=cur?a('model',T('模型与并发','Models & limits'),'sliders2')+a('files',T('权限与文件','Access & files'),'shield')+a('review',T('配置检查','Inspect'),'checkfile')+btn('folder',T('打开目录','Open folder'),'open','tab right',tip(T('打开目录','Open folder'))):''
}
function footer(){
 const n=count()
 if(dirty!==!!n){dirty=!!n;call('mark',{value:dirty,seq:++serial}).catch(()=>{})}
 const state=!cur?T('无法编辑此目录','Cannot edit this folder'):n?T('有 '+n+' 项调整待确认',n+' pending '+(n===1?'change':'changes')):!cur.hasConfig?T('保存时创建配置文件','The file will be created on save'):T('已与磁盘同步','In sync with disk')
 $('foot').innerHTML=`<div class="status ${n?'changed':''}">${I(n?'edit':cur?'ok':'info',17)}<span>${state}</span></div><div class="ops">${btn('undo',T('放弃改动','Discard'),'','ghost',dis(!n))}${btn('preview',T('预览并保存','Review & save'),'checkfile','primary',dis(!n)+' title="Ctrl + S"')}</div>`
}
function starter(){
 const seq=[T('选择范围','Pick a scope'),T('调整参数','Edit settings'),T('预览并保存','Review & save')]
 return `<div class="starter"><div class="trail">${seq.map((s,i)=>`<span><em>${i+1}</em>${s}</span>`).join(I('right',14))}</div><div class="ops">${btn('guide',T('第一次使用？','How it works'),'help','txt')}${ico('hideHint','x',T('收起提示','Hide tips'))}</div></div>`
}
function nHint(){
 const n=val(N)
 if(!enabled())return T('已关闭子代理。新的对话将沿用已保存的设置。','Subagents are off. New chats use saved settings.')
 if(!n)return T('当前由 Codex 决定上限。初次使用可从 4 个开始。','Codex chooses the limit. Try 4 to start.')
 return T(`主代理另计，最多同时打开 <b>${Number(n)+1}</b> 个代理。`,`Up to <b>${Number(n)+1}</b> agents including the primary.`)+(n>=16?T(' 高并发会增加用量。',' Higher limits may increase usage.'):'')
}
function effective(){
 const n=size(),i=info(false)
 if(!n||!i.maximum)return T('模型上限未知，可输入窗口大小。','Unknown model limit. Enter a token count.')
 return T(`预计可用 <b>${fmt(Math.floor(n*i.pct/100))}</b> tokens · 有效比例 ${i.pct}%`,`<b>${fmt(Math.floor(n*i.pct/100))}</b> usable tokens at ${i.pct}%`)
}
function issues(){
 let notes=[]
 if(!data.cache)notes.push(T('未读取到模型目录，正在使用参考值。请在 Codex 中核对。','The model catalog is unavailable. Verify the example values in Codex.'))
 if(!global()&&entry.trust!=='trusted')notes.push(T('请先在 Codex 中确认该项目受信任，未受信任的目录会跳过项目配置。','Confirm project trust in Codex. Settings in untrusted folders are skipped.'))
 for(const sub of [false,true]){
    const e=effort(sub),i=info(sub)
    if(i.levels&&e&&!i.levels.includes(e))notes.push(T((sub?'子代理':'主代理')+'不支持所选档位，请重新选择。',(sub?'Subagent':'Primary')+' effort is unsupported. Select another effort.'))
 }
 if(val(W)>cap()&&info(false).maximum)notes.push(T('窗口超过模型上限，可点“使用上限”修正。','Window exceeds the model limit. Choose “Use max”.'))
 if(val(C)>size()&&size())notes.push(T('压缩阈值不能超过上下文窗口。','The compaction threshold exceeds the context window.'))
 if(val(N)>32)notes.push(T('已保存的上限超过 32。未动滑块时会保留原值。','The existing limit exceeds 32. It stays unchanged until you adjust it.'))
 if(mode==='lock'&&(migrate||(cur.lock.length&&(cur.lock[0]!==model(true)||cur.lock[1]!==effort(true)))))notes.push(T('启动检查将更新，保存后需要在 Codex 里重新信任。','The launch hook will change. Review and trust it again in Codex.'))
 if(global()&&[N,SM,SE].some(changed))notes.push(T('项目独立设置会覆盖全局值，可从项目总览核对。','Independent project settings take priority. Check All projects for overrides.'))
 return notes
}
function rules(){
 if(global())return `<div class="rulerow"><small>${T('这里设置未单独指定的默认值。固定模型与档位，请在对应项目中设置。','These defaults apply unless overridden. Pin a specific level in the project itself.')}</small></div>`
 const choices={config:T('仅默认值','Defaults only'),guide:T('同步项目指令','Sync project guide'),lock:T('固定档位 · Hook','Pin with a hook')}
 if(cur.lock.length&&(cur.guardKind!=='python'||cur.guardMissing))choices.upgrade=T('换用内置 Python 检查','Use bundled Python hook')
 const hint=migrate?T('仅迁移实现，保留所选档位。','Migrate without changing effort.'):mode==='lock'?T('检查每次创建请求，拒绝不匹配的参数。','Reject mismatched launch requests.'):mode==='guide'?T('将分工要求写入 AGENTS.md。','Write delegation guidance to AGENTS.md.'):T('启动时仍可明确指定其他参数。','Explicit launch options can override defaults.')
 return `<div class="rulerow"><label>${I('lock',15)}${T('调度规则','Rules')}${ask('rules')}</label><small>${hint}</small><div class="select"><select id="policy" aria-label="${T('调度规则','Rules')}" ${dis(!cur.syncAllowed||!enabled())}>${Object.entries(choices).map(([v,name])=>`<option value="${v}" ${(migrate?'upgrade':mode)===v?'selected':''}>${name}</option>`).join('')}</select>${I('down',15)}</div></div>`
}
function modelPage(){
 const sub=enabled(),n=val(N),raw=size(),current=Math.min(32,Math.max(1,n||1)),mm=Math.min(cap(),Math.max(1000,raw||1000))
 const models=Object.fromEntries(Object.keys(data.catalog).map(k=>[k,modelName(k)])),levels=sub=>Object.fromEntries((info(sub).levels||Object.keys(tags())).map(k=>[k,tags()[k]||k]))
 const ticks=[1,8,16,24,32].map(x=>`<button data-act="setN" data-num="${x}" class="${x===n?'chosen':''}" style="left:${(x-1)/31*100}%" ${dis(!sub)}>${x}</button>`).join('')
 return `${prefs.hint?starter():''}<section class="panel hero">
 <div class="sectionHead"><div class="row"><h2>${I('layers',19)}${T('子代理并发上限','Subagent limit')}${ask('limit')}</h2><span class="divi"></span>${toggle(EN,sub,names()[EN])}${own(EN)!==undefined?reset(EN,T('还原开关','Reset switch'),true):''}</div>
 <div class="ops">${btn('presets',T('推荐预设','Presets'),'spark','btn smallBtn')}${btn('preset','32 × Ultra','bolt','outline smallBtn')}</div></div>
 <div class="count ${sub?'':'off'}"><div class="stepper">${ico('less','minus',T('减少','Decrease'),dis(!sub||n===1))}<b id="nDisplay" class="${n?'':'auto'}">${esc(n||T('自动','Auto'))}</b>${ico('more','plus',T('增加','Increase'),dis(!sub||n>=32))}</div>
 <div class="range"><input type="range" min="1" max="32" id="parallel" data-range="n" aria-label="${names()[N]}" value="${current}" style="--pct:${100*(current-1)/31}%" ${dis(!sub)}><div class="ticks rail">${ticks}</div></div></div>
 <div class="hint"><span id="nHint">${nHint()}</span><div class="row">${reset(N,T('还原上限','Reset limit'))}<span class="divi"></span>${btn('prompt',T('调度指令','Prompt'),'copy','txt',dis(!sub))}</div></div>
 </section>
 <section class="panel"><div class="grid">
 <h2>${T('模型分配','Agents')}${ask('agents')}</h2><div class="col">${T('使用模型','Model')}</div><div class="col">${T('推理强度','Reasoning effort')}${ask('effort')}</div>
 <div class="role">${I('chip',19)}<div>${T('主代理','Primary')}<small>${T('规划与汇总','Plans & reviews')}</small></div></div>${selection(M,models)}${selection(E,levels(false))}
 <div class="role sub">${I('users',19)}<div>${T('子代理','Subagents')}<small>${T('并行执行','Parallel tasks')}</small></div></div>${selection(SM,models,!sub)}${selection(SE,levels(true),!sub)}
 </div>${rules()}</section>
 <section class="panel"><div class="sectionHead"><h2>${I('window',19)}${T('上下文窗口','Context window')}${ask('context')}</h2>
 <div class="ops">${reset(W)}<span class="divi"></span>${btn('maxWindow',T('使用上限','Use max'),'','txt',dis(!info(false).maximum))}</div></div>
 <div class="context"><div class="range"><input type="range" data-range="w" id="winrange" aria-label="${names()[W]}" min="1000" max="${cap()}" step="1000" value="${mm}" style="--pct:${100*(mm-1000)/Math.max(1,cap()-1000)}%" ${dis(!info(false).maximum)}>
 <div class="ticks"><span>1K</span>${info(false).window?btn('defWindow',T('模型默认 ','Default ')+short(info(false).window),'',''):''}<span>${info(false).maximum?short(cap()):'—'}</span></div></div>${number(W,raw)}</div>
 <div class="hint"><span id="effective">${effective()}</span>${btn('compact',T('自动压缩','Auto-compact')+' · '+(val(C)?short(val(C)):T('默认','Default')),advanced?'down':'right','quiet')}</div>
 ${advanced?`<div class="compact between"><small>${T('达到阈值时压缩历史，留空沿用默认值。','Compact at this threshold. Clear for default.')}</small><div class="ops">${reset(C)}${number(C,val(C))}</div></div>`:''}</section>
 <div id="warnings" ${issues().length?'':'hidden'}>${issues().map(s=>msg(s)).join('')}</div>`
}
function filesPage(){
 const item=(label,note,control)=>`<div class="setting"><div><h3>${esc(label)}</h3><p>${esc(note)}</p></div>${control}</div>`
 const full=val(SB)==='danger-full-access',free=full&&val(AP)==='never',work=val(SB)==='workspace-write'
 const action=free?chip(T('完全访问 · 从不询问','Full access · Never ask'),'caution'):btn('full',T('设为完全访问','Set full access'),'','btn smallBtn',dis(cur.customApproval||cur.profile))
 const sub=full?T('完全访问已包含联网。','Full access includes networking.'):T('仅在工作区读写模式下单独设置。','Only available in workspace write mode.')
 const extra=cur.fixedfiles?T('已有自定义保存规则，保留原文。','Custom file rules are preserved.'):!cur.dirsAllowed?T('已有自定义路径或覆盖文件，已保留。','Existing paths or overrides are preserved.'):T('单独的成果存入 outputs，草稿和临时文件存入 work。','Put deliverables in outputs and working files in work.')
 return `<section class="panel"><div class="sectionHead"><h2>${I('shield',19)}${T('执行权限','Execution permissions')}${ask('access')}</h2>${action}</div>
 ${item(T('文件与命令','Files and commands'),T('决定工具可以读写哪些文件。','Choose which files local tools can change.'),selection(SB,sand(),cur.profile))}
 ${item(T('命令审批','Command approvals'),T('选择“从不询问”不会解除沙箱限制。','Never ask still respects the sandbox.'),selection(AP,approvals(),cur.customApproval))}
 ${item(T('工作区联网','Network access'),sub,`<div class="row">${reset(NET)}${toggle(NET,full||work&&!!val(NET),names()[NET],!work||cur.profile)}</div>`)}
 ${full?msg(T('完全访问允许读写项目外文件和联网。系统授权、插件确认和 Hook 信任仍单独管理。','Full access permits networking and changes outside this project. The OS, plugins and hooks may still require approval.')):''}</section>
 <section class="panel"><div class="sectionHead"><h2>${I('folder',19)}${T('文件与目录','Project files')}</h2>${btn('folder',T('打开目录','Open folder'),'open','txt')}</div>
 ${global()?msg(T('请在左侧选择具体项目，再为它设置输出和临时目录。','Select a project on the left to set its output and temporary folders.'),'info'):
 item(T('保存在本项目','Keep files in this project'),extra,toggle('folders',dirs,T('项目内保存','Project folders'),!cur.dirsAllowed))+
 `<div class="pathBox"><code>${esc(entry.path)}</code><small>${dirs?T('成果　outputs　 ·　工作文件　work　 ·　临时文件　work\\tmp','Outputs: outputs　·　Work: work　·　Temp: work\\tmp'):cur.temp?T('原临时目录 ','Temp folder ')+esc(cur.temp):T('保留默认路径','Using default paths')}</small></div>
 <p class="note" style="margin-top:12px">${T('保存规则用于指导 Codex 创建文件，不移动已有资料。完全访问时，仍可写入项目之外。','File guidance applies to new work. Existing files stay in place. Full access still permits writes elsewhere.')}</p>`}
 </section>`
}
function reviewPage(){
 const all=[...new Set([...data.notes.map(localize),...cur.notes.map(localize),...issues()])]
 const defaults={[EN]:true,[N]:T('自动','Automatic'),[W]:size(),[SM]:model(true),[SE]:effort(true),[E]:effort(false),[C]:T('自动','Automatic'),[SB]:cur.profile?T('命名权限','Named profile'):null,[AP]:cur.customApproval?T('细分策略','Granular policy'):null}
 const trs=Object.entries(names()).map(([k,n])=>{
    const direct=own(k)!==undefined
    const from=changed(k)?T('待保存','Pending'):direct?(global()?T('全局','Global'):T('本项目','Project')):cur.origin[k]?localize(cur.origin[k]):T('默认 / 估算','Default / estimate')
    return `<tr><td>${n}<br><code>${k}</code></td><td>${esc(pretty(k,val(k)??defaults[k]))}</td><td>${chip(from,changed(k)?'caution':direct?'':'grey')}</td></tr>`
 }).join('')
 return `<section class="panel"><div class="sectionHead"><h2>${I('checkfile',19)}${T('配置检查','Configuration check')}</h2>${entry.manual?btn('forget',T('从手动列表移除','Forget folder'),'','txt'):''}</div>
 <div class="pillrow">${entry.sources.map(x=>chip(localize(x),'grey')).join('')}${global()?chip(T('全局默认','Global defaults')):entry.trust==='trusted'?chip(T('已信任项目','Trusted project'),'good'):chip(T('需核对信任','Check trust'),'caution')}${chip(cur.hasConfig?T('已读取 TOML','TOML loaded'):T('无独立配置','No local file'),'grey')}${cur.lock.length?chip(T('已保存检查 · ','Saved hook · ')+cur.lock[1].toUpperCase()+' / '+cur.guardKind,'grey'):''}${cur.guideFile?chip('AGENTS.md','grey'):''}</div>
 ${all.length?all.map(t=>msg(t)).join(''):msg(T('未发现已知冲突。会话实际设置可能受工作区策略或手动选择影响。','No known conflicts. Workspace policies and session choices may still override these settings.'),'info')}
 ${cur.roles.length?`<div class="pillrow">${T('自定义角色','Custom roles')} ${cur.roles.map(x=>chip(x,'grey')).join(' ')}</div>`:''}
 </section><section class="panel"><div class="sectionHead"><h2>${I('layers',19)}${T('各项设置来自哪里','Setting sources')}</h2><small>${T('含尚未保存的调整','Includes pending changes')}</small></div>
 <table class="table"><thead><tr><th>${T('参数','Setting')}</th><th>${T('合并值','Combined value')}</th><th>${T('来源','Source')}</th></tr></thead><tbody>${trs}</tbody></table></section>`
}
function content(reset=false){
 if(!entry)return
 const y=reset?0:$('viewport').scrollTop
 header()
 if(cur)$('content').innerHTML=tab==='model'?modelPage():tab==='files'?filesPage():reviewPage()
 else if(issue)$('content').innerHTML=`<section class="panel empty">${I('warn',26)}<h3>${T('无法编辑这个目录','This folder cannot be edited')}</h3><span>${esc(localize(issue))}</span><div class="ops">${btn('scan',T('重新扫描','Refresh'),'refresh')}${entry.manual?btn('forget',T('从手动列表移除','Forget folder')):''}</div></section>`
 else $('content').innerHTML=`<div class="empty"><span class="loader"></span>${T('正在读取配置…','Reading settings…')}</div>`
 $('viewport').scrollTop=y
 footer()
}
async function chooseEntry(key,stay=false){
 const next=++seq
 if(!stay){tab='model';advanced=false}
 entry=data.rows.find(r=>r.key===key)||data.rows[0]
 if(entry.group==='history')historyOpen=true
 if(entry.group==='project')fold=false
 $('desk').classList.remove('showSide')
 changes={};dirs=false;migrate=false;cur=null;issue=null;saveToken=''
 search();content(true)
 try{
   const res=await call('select',{key:entry.key})
   if(next!==seq)return
   cur=res;mode=res.mode;dirs=res.folders;content(true)
 }catch(e){if(next===seq){issue=e.codeText||e.message;content(true)}}
}
async function scan(key,stay=false){
 if(spin)return
 spin=true
 try{
  data=await call('scan')
  scanTime=new Date().toTimeString().slice(0,5)
  sidebar()
  const start=data.rows.find(r=>r.group==='project'&&r.exists&&r.file&&!r.problem)
  await chooseEntry(key||start?.key||'global',stay)
 }finally{spin=false}
}
async function choose(deep){
 if(op)return;op=true;let progress
 try{
   if(deep){
    modal('deep',T('扫描文件夹','Scan a folder'),`<div class="empty"><span class="loader"></span><span id="progress">${T('请先选择包含项目的文件夹。','Select a folder containing projects.')}</span></div><p>${T('查找项目配置、AGENTS.md 和 Git 仓库。自动跳过系统、链接和依赖目录。','Looks for project configurations, instruction files and Git repositories. Skips system folders, links and dependencies.')}</p>`,btn('stop',T('停止扫描','Stop scanning'),'','ghost'),false)
    progress=setInterval(async()=>{try{let p=await call('progress');if($('progress')&&p)$('progress').textContent=localize(p)}catch{}},330)
   }
   const a=await call(deep?'deep':'add');close()
   if(!a)return
   if(a.cancel){toast(T('已取消，项目列表未变化。','Scan cancelled. No folders added.'));return}
   $('search').value='';fold=false
   await scan(a.key||entry.key)
   toast(deep?T('找到 '+a.found+' 个目录，跳过 '+a.skipped+' 个。','Found '+a.found+' folders. Skipped '+a.skipped+'.'):T('项目已加入列表。','Folder added.'))
 }finally{clearInterval(progress);op=false}
}
const backBtn=()=>btn('close',T('关闭','Close'),'','btn')
const gotIt=()=>btn('close',T('明白了','Got it'),'check','primary')
function overview(){
 const arr=data.rows.filter(r=>r.group!=='global')
 const head=`<div class="summaryItem head"><span>${T('目录','Directory')}</span><span>${T('配置','Scope')}</span><span>${T('并发','Limit')}</span><span>${T('子代理','Effort')}</span><i></i></div>`
 const rows=arr.map(r=>`<button class="summaryItem" data-act="open" data-key="${r.key}" title="${esc(r.path)}"><span class="row">${I(r.group==='history'?'msg':'folder')}<span><strong>${esc(r.name)}</strong><small>${esc(r.path)}</small></span></span>
 <span>${r.problem||!r.exists?chip(T('需检查','Check'),'caution'):r.file?chip(T('项目配置','Local')):chip(T('继承','Inherited'),'grey')}</span><span>${esc(r.summary.n||'—')}</span><span>${esc(String(r.summary.effort||'—').toUpperCase())}</span>${I('right',14)}</button>`).join('')
 modal('overview',T('项目总览','All projects'),`<p>${T('已发现 '+arr.length+' 个目录。这里仅显示已保存的独立值，点击行可进入编辑。',arr.length+' folders found. Only saved local overrides are shown. Choose a row to edit.')}</p>${head}${rows||`<div class="empty">${T('请添加项目。','Add a project to get started.')}</div>`}`,backBtn())
}
function history(){
 const rows=cur.backups.map(v=>`<div class="historyRow"><div><b>${esc(v.time)}</b>　${v.kind==='restore'?T('恢复前','Before restore'):T('保存前','Before save')}<small>${esc(v.files.join(' · '))}</small></div>${v.canRestore?btn('restore',T('预览恢复','Preview restore'),'reset','btn smallBtn',`data-id="${v.id}"`):chip(T('版本不同','Different version'),'grey')}</div>`).join('')
 modal('history',T('备份与恢复','Backup history'),`<p>${T('只展示本目录的备份。为保护后续修改，当前文件需与当次写入的版本一致才能恢复。','Only backups for this folder are shown. To preserve later edits, restore is available when the current files match the saved version.')}</p>${rows||`<div class="empty">${I('clock',27)}<h3>${T('还没有备份','No backups yet')}</h3>${T('首次保存时将自动备份原文件。','Saving for the first time creates a backup.')}</div>`}`,(rows?btn('backupFolder',T('打开备份目录','Open backups'),'open','ghost'):'')+backBtn())
}
function explain(key){
 const topics={
 limit:[T('并发上限是什么？','What does the limit do?'),T('子代理可以并行处理彼此独立的工作。上限设为 4 时，最多同时有 4 个子代理和 1 个主代理。设置上限不会立即创建任务。','Subagents can handle independent work in parallel. A limit of 4 means up to 4 subagents plus 1 primary. Setting a limit starts no tasks.'),T('初次使用可以从 2–4 个开始。耗时和用量会随工作量和档位变化。','Start with 2–4. Workload and effort affect time and usage.')],
 agents:[T('主代理和子代理','Primary and subagents'),T('主代理读懂目标、拆分任务并检查结果。子代理处理分配到的部分，例如分头阅读几个文件。','The primary agent plans the work and reviews results. Subagents handle assigned parts, such as reading different files.'),T('不确定选哪个模型时，先让子代理跟随主代理。需要指定档位时，可以在右侧单独选择。','If unsure, match the primary model. Choose a different effort on the right when needed.')],
 effort:[T('怎么选推理强度？','Which effort should I pick?'),T('普通工作先试 Medium 或 High，复杂分析可以试 Max。Ultra 可主动调度子代理，会增加用量。','Try Medium or High for routine work and Max for deeper analysis. Ultra can delegate proactively and may use more quota.'),T('选项取决于本机模型目录。子代理的档位单独设置，实际启动仍受账户和客户端支持范围限制。','Options reflect the local model catalog. Subagents have independent settings, subject to client and account limits.')],
 context:[T('上下文窗口怎么算？','Understanding context'),T('窗口限制单次运行可容纳的上下文。程序按模型目录提供的有效比例估计可用值。例如 872,000 × 95% = 828,400。','The context window limits how much information fits in a request. Usable context is estimated from the model catalog. For example, 872,000 × 95% = 828,400.'),T('更大的窗口不会自动加快回复。建议先保留默认压缩阈值，只有确实需要时再调整。','A larger window does not guarantee faster replies. Keep automatic compaction on its default unless you need a custom threshold.')],
 rules:[T('哪种调度规则适合我？','Which delegation rule?'),T('仅默认值：最简单，只改配置文件。上级指令或显式参数可能覆盖它。','Defaults only edits the config file. Explicit parameters can override it.'),T('同步项目指令：把分工、独立上下文和档位写入项目的 AGENTS.md。','Sync project guide adds delegation settings to AGENTS.md, including the effort and isolated context.'),T('固定档位：额外使用本地 Hook 检查创建请求。变更后要在 Codex 中打开 /hooks 审核。旧版可选“换用内置 Python 检查”单独迁移。','Pin with a hook also checks spawn requests. Review any updated rule in Codex using /hooks. Use the bundled Python option to migrate an older hook.')],
 access:[T('权限范围','Permission scope'),T('只读适合查看资料。工作区读写适合日常编辑。完全访问可以在项目之外读写，请仅用于可信目录。','Read only is for inspection. Workspace write covers normal editing. Full access can modify files outside the project. Use it only in trusted folders.'),T('从不询问控制命令审批。系统和插件可有各自的授权要求。','Never ask applies to command approvals. Your operating system or plugins may still require permissions.')]
 }
 const [heading,...parts]=topics[key]||topics.limit
 modal('explain',heading,parts.map(t=>`<p>${esc(t)}</p>`).join(''),gotIt())
}
function help(){
 const s=[
 ['1',T('先选范围','Pick a scope'),T('只改一个项目就选左栏项目名。修改“全局设置”会影响所有没有单独配置的项目。','Choose a project in the sidebar to edit just that folder. Global defaults apply where there is no local override.')],
 ['2',T('选预设，或自己调整','Choose a preset or adjust controls'),T('建议先用“日常协作”试试。滑块只设置上限。模型、推理档位、权限都可以单独调整。','Try Everyday first. The slider sets an upper limit. Model, effort and permissions remain independent.')],
 ['3',T('看清差异再保存','Review before saving'),T('预览会列出哪些文件和字段要改。确认后创建备份。需要撤销时，点右上角的“备份记录”。','Review the affected files and values. A backup is created before writing. Use Backups to undo a save.')],
 ['4',T('回到 Codex 新建对话','Start a new Codex chat'),T('先确认已信任项目。如果改了启动检查，再去 /hooks 审核。已有对话可能沿用原设置。','Make sure Codex trusts the project. Review changed hooks with /hooks. Existing chats may retain their settings.')]
 ]
 modal('help',T('新手指南','Quick start guide'),`<div class="steps">${s.map(([n,h,p])=>`<div><div class="stepno">${n}</div><div><h3>${h}</h3><p>${p}</p></div></div>`).join('')}</div><div class="pathBox">${T('快捷键','Shortcuts')}<small>Ctrl + F　${T('查找','Find')}　 ·　 Ctrl + S　${T('预览','Review')}　 ·　 F5　${T('扫描','Refresh')}</small><small>Ctrl + / −　${T('界面缩放','Zoom')}　 ·　 Ctrl + 0　${T('还原','Reset')}</small></div><p class="note">${T('配置台只在本机工作，不会发起模型请求。','Codex Desk works locally and makes no model requests.')}</p>`,(prefs.hint?'':btn('showHint',T('显示步骤提示','Show steps'),'guides','ghost'))+backBtn()+btn('helpPreset',T('看看预设','See presets'),'arrow','primary',dis(!cur)))
}
const zooms=[90,100,110,125,140,150]
function zoomBox(){
 modal('size',T('显示大小','Display size'),`<p>${T('界面跟随 Windows 高分屏缩放。你还可以单独放大字体、图标和控件。','The app follows Windows display scaling. Use these controls to adjust the size of text, icons and controls.')}</p>
 <div class="sizeList">${zooms.map(v=>btn('zoom',v+'%','','btn '+(prefs.zoom===v?'chosen':''),`data-z="${v}"`)).join('')}</div>
 <div class="pathBox"><b>${T('预览 · 主代理与子代理','Preview · Primary & subagents')}</b><small>GPT-6.3 Astra　·　828,400 tokens</small></div>`,btn('zoom',T('还原 100%','Reset to 100%'),'reset','ghost','data-z="100"')+btn('close',T('完成','Done'),'check','primary'))
}
function presets(){
 const items=[
 [2,'medium','gauge',T('轻量起步','Light'),T('适合短任务和熟悉流程。','For short tasks and first runs.')],
 [4,'high','users',T('日常协作','Everyday'),T('适合代码阅读、资料整理和日常开发。','For reviewing files and day-to-day development.')],
 [8,'max','layers',T('深度分析','In-depth'),T('适合复杂分析与复核，用量较高。','For complex work and reviews. Higher usage.')],
 [32,'ultra','bolt',T('高并发','High concurrency'),T('适合大量独立任务，可能快速消耗额度。','For many independent tasks. Can use quota quickly.')]
 ]
 modal('presets',T('从合适的规模开始','Choose a starting point'),`<p>${T('先选择一个预设，回到主界面还能微调。预设不改主代理、权限或目录，也不会立即运行任务。','Pick a starting point, then fine-tune it. Presets leave primary settings, permissions and paths unchanged and never start a task.')}</p>
 ${items.map(([n,e,i,h,p])=>`<button class="preset" data-act="choosePreset" data-num="${n}" data-effort="${e}" ${dis(!modelFor(e))}><span class="softIcon">${I(i,20)}</span><span class="details"><strong>${h}</strong> ${n===4?chip(T('推荐','Suggested'),'good'):''}<small>${p}</small><small>${modelFor(e)?esc(modelName(modelFor(e))):T('当前模型不支持','No supported model')}</small></span><b>${n} × ${e[0].toUpperCase()+e.slice(1)}</b>${I('right',15)}</button>`).join('')}`,backBtn())
}
function promptBox(){
 const m=model(true),e=effort(true),n=val(N)
 const args=['fork_turns="none"',m?'model="'+m+'"':'',e?'reasoning_effort="'+e+'"':''].filter(Boolean).join(', ')
 const s=T(`请将任务拆成独立部分，${n?'最多同时启用 '+n+' 个子代理':'按需使用子代理'}，由主代理统一分工、等待和复核。每次调用 spawn_agent 时传入 ${args}。为每个子代理明确目标、背景、工作范围和验收标准，避免同时修改同一文件。子代理不要再派生其他代理。`,`Divide the task into independent parts. ${n?'Use at most '+n+' concurrent subagents.':'Use subagents as needed.'} The primary agent plans and reviews all results. For spawn_agent use ${args}. Provide each agent with context, objectives, ownership and acceptance criteria. Avoid overlapping file edits. Subagents should not delegate further.`)
 modal('prompt',T('调度指令','Delegation prompt'),`<p>${T('复制到 Codex 对话，再补充你的任务。这里不会启动代理。','Copy this into a Codex chat and add your task. This does not launch agents.')}</p><textarea readonly id="promptText">${esc(s)}</textarea>`,backBtn()+btn('copy',T('复制指令','Copy prompt'),'copy','primary'))
}

function confirmLeave(fn){
 if(!count())return fn()
 pending=fn
 modal('unsaved',T('放弃尚未保存的调整？','Discard unsaved edits?'),`<p>${esc(title(entry))} · ${T('继续会丢弃当前改动，已保存的文件不受影响。','Continuing will discard your draft. Saved files will stay intact.')}</p>`,btn('close',T('继续编辑','Keep editing'),'','ghost')+btn('discard',T('放弃调整','Discard changes'),'','primary'))
}
function displayChange(v){
 const label=sand()[v]||approvals()[v]
 if(label)return label
 if(typeof v==='string'&&/^\d{5,}$/.test(v))return fmt(v)
 return localize(v)
}
async function preview(id){
 if(op||spin||!cur)return
 op=true
 const snapshot=JSON.stringify([changes,mode,dirs,migrate]),index=seq
 try{
  const a=id?await call('restore',{key:entry.key,id}):await call('preview',{key:entry.key,rev:cur.rev,changes,mode,folders:dirs,migrate,lang:prefs.lang})
  if(snapshot!==JSON.stringify([changes,mode,dirs,migrate])||index!==seq)return
  saveToken=a.token;afterCheck=a.changes.some(q=>q.field.includes('Hook'))||!!id&&cur.lock.length>0
  const rows=a.files.map(file=>`<h3><code>${esc(file)}</code></h3><div class="diff labels"><span>${T('设置','Setting')}</span><span>${T('当前','Current')}</span><i></i><span>${T('修改后','New')}</span></div>${a.changes.filter(c=>c.file===file).map(c=>`<div class="diff"><span>${esc(localize(c.field))}</span><em>${esc(displayChange(c.before))}</em>${I('arrow',15)}<b>${esc(displayChange(c.after))}</b></div>`).join('')}`).join('')
  const warnings=a.notes.map(localize)
  if(!global()&&entry.trust!=='trusted')warnings.push(T('在 Codex 中确认项目信任状态。','Check project trust in Codex.'))
  if(cur.notes.length&&a.changes.some(c=>c.field.includes('子代理')||c.field.includes('Hook')))warnings.push(...cur.notes.filter(t=>t.includes('其他 Hook')||t.includes('优先')||t.includes('自定义代理指令')).map(localize))
  modal('preview',id?T('确认恢复','Review restore'):T('预览更改','Review changes'),`<div class="pathBox"><b>${esc(title(entry))}</b>　${chip(global()?T('全局','Global'):T('项目','Project'))}<code>${esc(entry.path)}</code></div>${rows}${warnings.map(s=>msg(s)).join('')}`,`<small>${T('保存前自动备份','Automatic backup before writing')}</small>`+btn('close',T('取消','Cancel'),'','ghost')+btn('apply',id?T('确认恢复','Restore'):T('确认保存','Save changes'),'check','primary'))
 }finally{op=false}
}
async function apply(){
 if(op||!saveToken)return
 op=true;const token=saveToken;saveToken=''
 dlg.querySelectorAll('button').forEach(b=>b.disabled=true)
 try{
  const a=await call('apply',{token});close()
  changes={};mode=cur.mode;dirs=cur.folders;migrate=false;footer()
  await scan(a.key,true)
  if(afterCheck)modal('hookSaved',T('已保存，下一步检查 Hook','Saved. Check the hook in Codex'),`<p>${T('在对应项目中新建 Codex 对话，使用 /hooks 审核新增或变动的检查。未信任的规则会被跳过。','Open a new Codex chat in this project. Use /hooks to review added or updated checks. Untrusted hooks are skipped.')}</p><div class="pathBox"><small>${T('自动备份','Backup')}</small><code>${esc(a.backup)}</code></div>`,gotIt())
  else toast(T('保存成功。新建 Codex 对话以读取设置。','Saved. Start a new Codex chat to use these settings.'))
 }finally{op=false}
}
function field(k,v){
 if((cur.local[k]??null)===(v??null))delete changes[k]
 else changes[k]=v??null
}
function modelFor(e){
 return [model(true),model(false),'gpt-6.3-astra',...Object.keys(data.catalog)].find(m=>data.catalog[m]?.levels?.includes(e))
}
function preset(n,e){
 const k=modelFor(e)
 if(!k)throw new Error(T('模型列表没有提供该档位。','No local model offers that effort level.'))
 field(EN,true);field(N,n);field(SM,k);field(SE,e)
 if(!global()&&cur.syncAllowed&&mode==='config'&&cur.mode!=='lock'&&!cur.notes.some(v=>v.includes('自定义代理指令')||v.includes('override.md')))mode='guide'
 tab='model';content(true)
 toast(T(`已暂选 ${n} × ${e.toUpperCase()}，预览后再确认保存。`,`Selected ${n} × ${e.toUpperCase()}. Review to save.`))
}
function edit(k,v){
 field(k,v)
 if(k===M||k===SM){
   const sub=k===SM,i=info(sub),e=effort(sub)
   if(e&&i.levels&&!i.levels.includes(e)){
     field(sub?SE:E,i.default||i.levels[0])
     toast(T('新模型不支持原档位，已暂选该模型的默认值。','The old effort is unavailable. Selected the new model’s default.'))
   }
 }
 content()
}
function refreshControl(k){
 const el=document.querySelector(`[data-act=reset][data-field="${k}"]`)
 if(el)el.disabled=own(k)===undefined
 const f=document.querySelector(`input[type=number][data-field="${k}"]`)
 if(f)f.closest('.num').classList.toggle('changed',changed(k))
 const warns=$('warnings')
 if(warns){const entries=issues();warns.hidden=!entries.length;warns.innerHTML=entries.map(s=>msg(s)).join('')}
 if(k===C){const b=document.querySelector('[data-act=compact] .txtLabel');if(b)b.textContent=T('自动压缩','Auto-compact')+' · '+(val(C)?short(val(C)):T('默认','Default'))}
 footer()
}
function slider(el){
 const n=el.dataset.range==='n',v=Number(el.value)
 field(n?N:W,v)
 el.style.setProperty('--pct',100*(v-Number(el.min))/Math.max(1,el.max-el.min)+'%')
 if(n){
   $('nDisplay').textContent=v;$('nDisplay').classList.remove('auto');$('nHint').innerHTML=nHint()
   document.querySelectorAll('[data-act=setN]').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.num)===v))
   document.querySelector('[data-act=less]').disabled=v===1;document.querySelector('[data-act=more]').disabled=v===32
 }else{
    document.querySelector('input[data-field="model_context_window"]').value=v;$('effective').innerHTML=effective()
 }
 refreshControl(n?N:W)
}
function clean(){
 changes={};mode=cur.mode;dirs=cur.folders;migrate=false;saveToken='';content()
}
function setSize(n){
 prefs.zoom=n;prefsSave();header()
 if(dialogType==='size')zoomBox()
}
function adjustSize(step){
 const i=zooms.indexOf(prefs.zoom);setSize(zooms[Math.max(0,Math.min(zooms.length-1,i+step))])
}
document.addEventListener('input',e=>{
 const el=e.target
 if(el.dataset.range){slider(el);return}
 if(el.type==='number'&&el.dataset.field){
    const k=el.dataset.field
    field(k,el.value===''?null:Number(el.value))
    if(k===W){
        let range=$('winrange');range.value=Math.min(cap(),size()||1000)
        range.style.setProperty('--pct',100*(range.value-1000)/Math.max(1,cap()-1000)+'%')
        $('effective').innerHTML=effective()
    }
    refreshControl(k)
 }
})
document.addEventListener('change',e=>{
 const el=e.target,k=el.dataset.field
 if(el.id==='policy'){
    migrate=el.value==='upgrade';mode=migrate?'lock':el.value;content();return
 }
 if(el.type==='number'&&k){if(!el.value)el.value=val(k)??(k===W?info(false).window??'':'');refreshControl(k);return}
 if(k&&el.tagName==='SELECT')edit(k,el.value===''?null:el.value)
})
async function action(b){
 const a=b.dataset.act,k=b.dataset.field
 if(spin||b.disabled||op&&a!=='stop')return
 switch(a){
 case 'drawer':$('desk').classList.add('showSide');break
 case 'hideSide':$('desk').classList.remove('showSide');break
 case 'theme':prefs.theme=prefs.theme==='dark'?'light':'dark';prefsSave();header();break
 case 'lang':if(prefs.lang!==b.dataset.lang){
    prefs.lang=b.dataset.lang;prefsSave();$('toast').classList.remove('show');sidebar();content()
 }break
 case 'size':zoomBox();break
 case 'zoom':setSize(Number(b.dataset.z));break
 case 'pet':await petSettings();break
 case 'petSave':await savePet();break
 case 'help':case 'guide':help();break
 case 'showHint':close();prefs.hint=true;prefsSave();tab='model';content(true);break
 case 'hideHint':prefs.hint=false;prefsSave();content();break
 case 'helpPreset':close();$('desk').classList.remove('showSide');presets();break
 case 'explain':explain(b.dataset.topic);break
 case 'open':
    if(dlg.open)close()
    $('desk').classList.remove('showSide')
    if(entry?.key!==b.dataset.key)return confirmLeave(()=>chooseEntry(b.dataset.key))
    break
 case 'overview':overview();break
 case 'tab':tab=b.dataset.tab;content(true);break
 case 'clear':$('search').value='';search();$('search').focus();break
 case 'projects':fold=!fold;search();break
 case 'historyList':historyOpen=!historyOpen;search();break
 case 'folder':case 'backupFolder':await call(a,{key:entry.key});break
 case 'close':close();break
 case 'undo':clean();break
 case 'discard':{const fn=pending;pending=null;close();if(cur)clean();if(fn)await fn();break}
 case 'stop':await call('cancel');break
 case 'add':case 'deep':return confirmLeave(()=>choose(a==='deep'))
 case 'forget':return confirmLeave(async()=>{await call('forget',{key:entry.key});await scan('global');toast(T('手动记录已移除，项目文件保持不变。','Folder forgotten. Project files were not changed.'))})
 case 'scan':return confirmLeave(async()=>{await scan(entry?.key,true);toast(T('扫描完成，共 '+(data.rows.length-1)+' 个目录。','Scan complete. '+(data.rows.length-1)+' folders.'))})
 case 'history':return confirmLeave(history)
 case 'restore':await preview(b.dataset.id);break
 case 'more':edit(N,Math.min(32,(val(N)??0)+1));break
 case 'less':edit(N,Math.max(1,Math.min(32,(val(N)??2)-1)));break
 case 'setN':edit(N,Number(b.dataset.num));break
 case 'preset':preset(32,'ultra');break
 case 'presets':presets();break
 case 'choosePreset':close();preset(Number(b.dataset.num),b.dataset.effort);break
 case 'toggle':if(k==='folders'){dirs=!dirs;content()}else edit(k,k===EN?!enabled():!val(k));break
 case 'compact':advanced=!advanced;content();if(advanced)document.querySelector('.compact')?.scrollIntoView({block:'nearest'});break
 case 'full':field(SB,'danger-full-access');field(AP,'never');content();break
 case 'maxWindow':edit(W,cap());break
 case 'defWindow':edit(W,info(false).window);break
 case 'reset':edit(k,null);break
 case 'prompt':promptBox();break
 case 'copy':$('promptText').select();if(document.execCommand('copy')){close();toast(T('指令已复制','Prompt copied'))}else{$('promptText').focus()};break
 case 'preview':await preview();break
 case 'apply':await apply();break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]')
 if($('desk').classList.contains('showSide')&&!e.target.closest('aside')&&!e.target.closest('dialog')){$('desk').classList.remove('showSide');return}
 if(b)action(b).catch(failed)
})
document.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase()
 if(k==='escape'&& !dlg.open)$('desk').classList.remove('showSide')
 if(k==='f5'||(e.ctrlKey&&k==='r')){e.preventDefault();if(!dlg.open)action({dataset:{act:'scan'}}).catch(failed);return}
 if(!e.ctrlKey)return
 if(k==='s'){e.preventDefault();if(!dlg.open&&count())preview().catch(failed)}
 if(!dlg.open&&k==='f'){e.preventDefault();if($('desk').classList.contains('mini'))$('desk').classList.add('showSide');$('search')?.focus();$('search')?.select()}
 if(['=','+','-','0'].includes(k)&&entry){
    e.preventDefault();if(k==='0')setSize(100);else adjustSize(k==='-'?-1:1)
 }
})
dlg.addEventListener('cancel',e=>{if(op)e.preventDefault();else dialogType=''})
window.addEventListener('dragover',e=>e.preventDefault())
window.addEventListener('drop',e=>e.preventDefault())
window.addEventListener('resize',scaleUI)
let lastWheel=0
window.addEventListener('wheel',e=>{
 if(!e.ctrlKey||!entry)return
 e.preventDefault()
 if(Date.now()-lastWheel>145){adjustSize(e.deltaY<0?1:-1);lastWheel=Date.now()}
},{passive:false})
async function init(){
 if(boot||!window.pywebview?.api?.dispatch)return
 boot=true
 try{
    prefs=await call('prefs')
    scaleUI()
    await scan()
 }catch(e){failed(e)}
}
window.addEventListener('pywebviewready',init)
init();setTimeout(init,1000)
