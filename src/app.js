'use strict'
const M='model',E='model_reasoning_effort',W='model_context_window',C='model_auto_compact_token_limit',EN='agents.enabled',N='agents.max_concurrent_threads_per_session',SM='agents.default_subagent_model',SE='agents.default_subagent_reasoning_effort',SB='sandbox_mode',AP='approval_policy',NET='sandbox_workspace_write.network_access'
let data=null,cur=null,entry=null,tab='model',mode='config',migrate=false,dirs=false,changes={},dirty=false,seq=0,serial=0,spin=false,op=false,advanced=false,historyOpen=false,fold=false,timer=null,pending=null,saveToken='',afterCheck=false,boot=false,dialogType='',issue=null,scanTime=''
const dlg=$('modal'),fmt=n=>Number(n).toLocaleString('en-US'),short=n=>n>=1000?Number((n/1000).toFixed(2))+'K':String(n)
const dis=v=>v?'disabled':''
const names=()=>({[M]:T('主代理模型','Primary model'),[E]:T('主代理推理','Primary effort'),[SM]:T('子代理模型','Subagent model'),[SE]:T('子代理推理','Subagent effort'),[EN]:T('启用子代理','Enable subagents'),[V2]:T('新版子代理调度','New dispatcher'),[N]:T('并发上限','Concurrency'),[W]:T('上下文窗口','Context window'),[C]:T('自动压缩阈值','Compaction threshold'),[SB]:T('文件权限','File access'),[AP]:T('命令审批','Approvals'),[NET]:T('工作区联网','Workspace network')})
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
const close=()=>{if(dialogType==='appearance')Appearance.revert();if(dlg.open)dlg.close();dialogType=''}
function scaleUI(){
 const w=innerWidth*100/prefs.zoom
 document.documentElement.lang=ENGLISH()?'en':'zh-CN'
 document.title=T('@@title-zh@@ @@version@@','@@title-en@@ @@version@@')
 document.documentElement.style.setProperty('--zoom',prefs.zoom/100)
 Appearance.render()
 $('desk').classList.toggle('narrow',w<1050);$('desk').classList.toggle('mini',w<868)
 if(w>=868)$('desk').classList.remove('showSide')
}
function prefsSave(){
 scaleUI()
 call('display',{...prefs,seq:++serial}).catch(failed)
}
function sidebar(){
 const filter=$('search')?.value||''
 $('brand').innerHTML=`<img class="brandIcon" src="@@brand-icon@@" alt=""><div class="brandName"><strong>${T('@@title-zh@@','@@title-en@@')}</strong><small>${T('项目设置与桌宠','Projects & desktop pet')} · @@version@@</small></div>${ico('hideSide','x',T('关闭侧栏','Close sidebar'))}`
 const desc=T('搜索项目或路径','Search projects')
 $('filter').innerHTML=`<div class="searchbar">${I('search',16)}<input id="search" placeholder="${desc}" aria-label="${desc}" autocomplete="off" value="${esc(filter)}">${btn('clear','','x','','id="clear" hidden '+tip(T('清空','Clear')))}</div>${ico('scan','refresh',T('重新扫描  F5','Refresh  F5'))}`
 $('search').oninput=search
 $('sidebottom').innerHTML=`<button class="helpLink petLink" data-act="pet">${I('spark',18)}${T('桌宠与启动','Pet & startup')}${I('right',15)}</button>
 <button class="helpLink" data-act="help">${I('book',18)}${T('新手指南','Quick start guide')}${I('right',15)}</button>
 <div class="sideActions">${btn('add',T('添加项目','Add folder'),'plus','btn',tip(T('手动选一个项目，把它加到左侧列表。','Pick one project folder to add to the list.')))}${btn('deep',T('扫描目录','Scan folder'),'scan','btn',tip(T('选上级文件夹，在里面查找多个项目。','Choose a parent folder to find projects inside it.')))}</div><div class="meta"><span class="row"><i class="dot"></i>${Object.keys(data.catalog).length} ${T('个模型','models')}</span><span>${T('已扫描','Scanned')} ${scanTime}</span></div>`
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
 $('projects').innerHTML=item(data.rows[0])+btn('overview',T('项目总览','All projects'),'stack','entry',tip(T('对比各项目已保存的并发上限和推理档位。','Compare saved limits and effort across projects.')))+'<div class="sideRule"></div>'+group('project',T('本地项目','Local projects'),'projects',fold)+group('history',T('会话目录','Session folders'),'historyList',!historyOpen)+(!rows('project').length&&!rows('history').length?`<div class="empty">${T('没找到匹配的项目。换个关键词，或点「添加项目」选文件夹。','No matches. Try adding a folder.')}</div>`:'')
}
function shortPath(text){
 const parts=text.split(String.fromCharCode(92))
 if(text.length<63||parts.length<5)return text
 return [parts[0],'…',...parts.slice(-3)].join(String.fromCharCode(92))
}
function header(){
 const name=title(entry),hist=T('备份记录','Backups'),scale=T('显示大小','Display size')
 $('heading').innerHTML=`<div class="identity"><div class="titles">${ico('drawer','folder',T('切换项目','Switch project'))}<h1 title="${esc(name)}">${esc(name)}</h1>${chip(global()?T('全局默认','User defaults'):entry.file?T('项目配置','Project'):T('沿用默认','Inherited'))}</div><button class="path" data-act="folder" title="${esc(entry.config)}">${I('folder',15)}<span>${esc(shortPath(entry.config))}</span>${I('right',13)}</button></div>
 <div class="toolbar"><div class="langswitch" role="group" aria-label="Language / 语言"><button data-act="lang" data-lang="zh" aria-pressed="${!ENGLISH()}" class="${!ENGLISH()?'chosen':''}">中文</button><button data-act="lang" data-lang="en" aria-pressed="${ENGLISH()}" class="${ENGLISH()?'chosen':''}">EN</button></div>
 <button data-act="size" class="sizeBtn" ${tip(scale)}>${I('text',17)}<span class="rate">${prefs.zoom}%</span></button>${Appearance.button()}${btn('history',hist,'clock','btn smallBtn',tip(T('查看当前目录的备份，恢复前可先对比差异。','View backups for this folder and compare changes before restoring.'))+' '+dis(!cur))}</div>`
 const a=(k,n,i)=>`<button class="tab ${tab===k?'active':''}" data-act="tab" data-tab="${k}">${I(i)}${n}${k==='review'&&(data.notes.length||cur?.notes.length)?'<span class="badgeDot"></span>':''}</button>`
 $('tabs').innerHTML=cur?a('model',T('模型与并发','Models & limits'),'sliders2')+a('files',T('权限与文件','Access & files'),'shield')+a('review',T('配置检查','Inspect'),'checkfile')+btn('folder',T('打开目录','Open folder'),'open','tab right',tip(T('打开目录','Open folder'))):''
}
function footer(){
 const n=count()
 if(dirty!==!!n){dirty=!!n;call('mark',{value:dirty,seq:++serial}).catch(()=>{})}
 const state=!cur?T('无法编辑此目录','Cannot edit this folder'):n?T('有 '+n+' 项调整待确认',n+' pending '+(n===1?'change':'changes')):!cur.hasConfig?T('首次保存会创建配置文件','The file will be created on save'):T('没有待保存的更改','No unsaved changes')
 $('foot').innerHTML=`<div class="status ${n?'changed':''}">${I(n?'edit':cur?'ok':'info',17)}<span>${state}</span></div><div class="ops">${btn('undo',T('放弃改动','Discard'),'','ghost',dis(!n))}${btn('preview',T('预览并保存','Review & save'),'checkfile','primary',dis(!n)+' title="Ctrl + S"')}</div>`
}
function starter(){
 const seq=[T('选项目或全局','Choose scope'),T('调整设置','Edit settings'),T('预览并保存','Review & save')]
 return `<div class="starter"><div class="trail">${seq.map((s,i)=>`<span><em>${i+1}</em>${s}</span>`).join(I('right',14))}</div><div class="ops">${btn('guide',T('新手指南','Quick guide'),'help','txt')}${ico('hideHint','x',T('收起提示','Hide tips'))}</div></div>`
}
function nHint(){
 const n=val(N)
 if(!enabled())return T('子代理已关闭。保存后，新对话将由主代理独立处理。','Subagents are off. Save to use only the primary agent in new chats.')
 if(!n)return T('目前由 Codex 决定并发上限。想手动设置，可以先试 4 个。','Codex chooses the limit. Try 4 to start.')
 return T(`每个对话最多同时运行 ${Number(n)} 个子代理，加上主代理共 <b>${Number(n)+1}</b> 个。`,`Up to ${Number(n)} subagents per chat, or <b>${Number(n)+1}</b> including the primary.`)+(n>=16?T(' 并发越高，额度可能用得越快。',' Higher limits may increase usage.'):'')
}
function effective(){
 const n=size(),i=info(false)
 if(!n||!i.maximum)return T('没查到模型上限。请先在 Codex 里核对，再填入 token 数。','Model limit unavailable. Check the token limit in Codex before entering it.')
 const raw=fmt(n),usable=fmt(Math.floor(n*i.pct/100))
 const corrected=n===Math.floor(i.maximum*i.pct/100)&&n!==i.maximum
 const active=enabled()&&info(true).pct&&(info(true).pct!==i.pct||(!val(W)&&info(true).window!==n))
 const child=active?T(' · 子代理可用 ',' · Subagent usable ')+fmt(Math.floor((val(W)??info(true).window)*info(true).pct/100)):''
 return T(`原始 <b>${raw}</b> × ${i.pct}% → 预计可用 <b>${usable}</b> tokens`,`Raw <b>${raw}</b> × ${i.pct}% → usable <b>${usable}</b> tokens`)+child+(corrected?btn('maxWindow',T('改为可用 ','Use ')+raw+T('',' usable'),'','windowFix'):'')
}
function issues(){
 let notes=[]
 if(!data.cache)notes.push(T('没找到本机模型列表。这里显示的是参考值，请先在 Codex 中确认。','The model catalog is unavailable. Verify the example values in Codex.'))
 if(!global()&&entry.trust!=='trusted')notes.push(T('Codex 会跳过未信任项目的设置。请先核对这个项目的信任状态。','Confirm project trust in Codex. Settings in untrusted folders are skipped.'))
 for(const sub of [false,true]){
    const e=effort(sub),i=info(sub)
    if(i.levels&&e&&!i.levels.includes(e))notes.push(T((sub?'子代理':'主代理')+'不支持所选档位，请重新选择。',(sub?'Subagent':'Primary')+' effort is unsupported. Select another effort.'))
 }
 if(enabled()&&mode==='lock'&&cur.hooksDisabled)notes.push(T('当前配置禁用了 Hook，严格锁定无法执行。','Hooks are disabled. The pin cannot run.'))
 if(enabled()&&cur.inheritedLocks?.some(([m,e])=>m!==model(true)||e!==effort(true)))notes.push(T('上级固定规则与所选子代理不同，请核对上级配置。','An inherited pin differs from this subagent. Review the parent configuration.'))
 if(enabled()&&val(W)&&info(true).maximum&&val(W)>info(true).maximum)notes.push(T('设定的窗口超过子代理的模型上限，请核对可用量。','The window exceeds the subagent limit. Check the usable context.'))
 if(data.cache&&model(true)&&!info(true).levels)notes.push(T('该子模型不在当前目录中，请重新选择。','The subagent model is missing from the catalog. Choose another model.'))
 if(val(W)>cap()&&info(false).maximum)notes.push(T('窗口超过模型上限，可点“使用上限”修正。','Window exceeds the model limit. Choose “Use max”.'))
 if(val(C)>size()&&size())notes.push(T('压缩阈值不能超过上下文窗口。','The compaction threshold exceeds the context window.'))
 if(val(N)>32)notes.push(T('已保存的上限超过 32。未动滑块时会保留原值。','The existing limit exceeds 32. It stays unchanged until you adjust it.'))
 if(mode==='lock'&&(migrate||(cur.lock.length&&(cur.lock[0]!==model(true)||cur.lock[1]!==effort(true)))))notes.push(T('启动检查将更新，保存后需要在 Codex 里重新信任。','The launch hook will change. Review and trust it again in Codex.'))
 if(global()&&[N,SM,SE].some(changed))notes.push(T('有单独设置的项目会继续用自己的值。点「项目总览」可以查看。','Independent project settings take priority. Check All projects for overrides.'))
 return notes
}
function rules(){
 if(global())return `<div class="rulerow"><small>${T('这里改的是全局默认值。要固定某个项目的子代理模型和推理强度，请在左侧选中该项目。','Projects use these defaults unless they have their own settings. Select a project to pin its subagent model and effort.')}</small></div>`
 const choices={config:T('仅默认值','Defaults only'),guide:T('同步项目指令','Sync project guide'),lock:T('严格锁定 · Hook','Strict pin · Hook')}
 if(cur.lock.length&&(cur.guardKind!=='python'||cur.guardMissing))choices.upgrade=T('修复或更新检查程序','Repair or update hook')
 const hint=migrate?T('换用内置检查程序，保留当前模型和档位。','Replace the checker and keep the current model and effort.'):mode==='lock'?T('同时更新 AGENTS.md 与启动检查。锁定的是启动选项，Ultra 仍可能映射。','Sync the guide and check launch inputs. Ultra can still be mapped.'):mode==='guide'?T('把分工要求写进 AGENTS.md，供 Codex 接任务时参考。','Add delegation instructions to AGENTS.md for Codex to read.'):T('只写入默认值。启动子代理时仍可另选模型和档位。','Set defaults. A launch request can still specify another model or effort.')
 return `<div class="rulerow"><label>${I('lock',15)}${T('调度规则','Rules')}${ask('rules')}</label><small>${hint}</small><div class="select"><select id="policy" aria-label="${T('调度规则','Rules')}" ${dis(!cur.syncAllowed||!enabled())}>${Object.entries(choices).map(([v,name])=>`<option value="${v}" ${(migrate?'upgrade':mode)===v?'selected':''}>${name}</option>`).join('')}</select>${I('down',15)}</div></div>`
}
function modelPage(){
 const sub=enabled(),n=val(N),raw=size(),current=Math.min(32,Math.max(1,n||1)),mm=Math.min(cap(),Math.max(1000,raw||1000))
 const models=Object.fromEntries(Object.keys(data.catalog).map(k=>[k,modelName(k)])),levels=sub=>Object.fromEntries((info(sub).levels||Object.keys(tags())).map(k=>[k,tags()[k]||k]))
 const ticks=[1,8,16,24,32].map(x=>`<button data-act="setN" data-num="${x}" class="${x===n?'chosen':''}" style="left:${(x-1)/31*100}%" ${dis(!sub)}>${x}</button>`).join('')
 return `${prefs.hint?starter():''}<section class="panel hero">
 <div class="sectionHead"><div class="row"><h2>${I('layers',19)}${T('子代理并发上限','Subagent limit')}${ask('limit')}</h2><span class="divi"></span>${toggle(EN,sub,names()[EN])}${own(EN)!==undefined?reset(EN,T('还原开关','Reset switch'),true):''}</div>
 <div class="ops">${btn('presets',T('推荐预设','Presets'),'spark','btn smallBtn',tip(T('按任务规模选择子代理数量和推理强度。','Pick a subagent limit and effort for your workload.')))}${btn('preset','32 × Ultra','bolt','outline smallBtn',tip(T('暂选 32 个子代理名额和 Ultra 推理强度，预览后再保存。','Stage 32 subagent slots at Ultra effort. Review before saving.')))}</div></div>
 <small class="captionText limitIntro">${T('滑块只设上限。是否分工、派几个子代理，由 Codex 按任务决定。','This sets a ceiling. Codex decides how many subagents a task needs.')}</small>
 <div class="count ${sub?'':'off'}"><div class="stepper">${ico('less','minus',T('减少','Decrease'),dis(!sub||n===1))}<b id="nDisplay" class="${n?'':'auto'}">${esc(n||T('自动','Auto'))}</b>${ico('more','plus',T('增加','Increase'),dis(!sub||n>=32))}</div>
 <div class="range"><input type="range" min="1" max="32" id="parallel" data-range="n" aria-label="${names()[N]}" value="${current}" style="--pct:${100*(current-1)/31}%" ${dis(!sub)}><div class="ticks rail">${ticks}</div></div></div>
 <div class="hint"><span id="nHint">${nHint()}</span><div class="row">${reset(N,T('还原上限','Reset limit'))}<span class="divi"></span>${btn('prompt',T('调度指令','Prompt'),'copy','txt',tip(T('生成可以粘贴到 Codex 的分工说明。','Create delegation instructions to paste into Codex.'))+' '+dis(!sub))}</div></div>
 </section>
 <section class="panel"><div class="grid">
 <h2>${T('模型分配','Agents')}${ask('agents')}</h2><div class="col">${T('使用模型','Model')}</div><div class="col">${T('推理强度','Reasoning effort')}${ask('effort')}</div>
 <div class="role">${I('chip',19)}<div>${T('主代理','Primary')}<small>${T('分配任务，检查结果','Plans and reviews')}</small></div></div>${selection(M,models)}${selection(E,levels(false))}
 <div class="role sub">${I('users',19)}<div>${T('子代理','Subagents')}<small>${T('分头处理独立任务','Work in parallel')}</small></div></div>${selection(SM,models,!sub)}${selection(SE,levels(true),!sub)}
 </div><small class="captionText modelIntro">${T('刚开始可以让子代理跟随主代理。推理档位越高，通常越费时间和额度。','Start with the same model for both. Higher effort usually takes longer and uses more quota.')}</small>${checkPanel()}${rules()}</section>
 <section class="panel"><div class="sectionHead"><h2>${I('window',19)}${T('上下文窗口','Context window')}${ask('context')}</h2>
 <div class="ops windowOps">${reset(W)}<span class="divi"></span>${btn('calculate',T('按可用量换算','Convert usable tokens'),'','txt',dis(!rawAvailable()))}<span class="divi"></span>${btn('maxWindow',T('使用上限','Use max'),'','txt',dis(!info(false).maximum))}</div></div>
 <small class="captionText">${T('右侧填写原始 token 数。想得到指定可用量，点「按可用量换算」。','Enter the raw token count or convert a usable target. Choose Use max for the largest window.')}</small>
 <div class="context"><div class="range"><input type="range" data-range="w" id="winrange" aria-label="${names()[W]}" min="1000" max="${cap()}" step="1000" value="${mm}" style="--pct:${100*(mm-1000)/Math.max(1,cap()-1000)}%" ${dis(!info(false).maximum)}>
 <div class="ticks"><span>1K</span>${info(false).window?btn('defWindow',T('模型默认 ','Default ')+short(info(false).window),'',''):''}<span>${info(false).maximum?short(cap()):'—'}</span></div></div>${number(W,raw)}</div>
 <div class="hint"><span id="effective">${effective()}</span>${btn('compact',T('自动压缩','Auto-compact')+' · '+(val(C)?short(val(C)):T('默认','Default')),advanced?'down':'right','quiet')}</div>
 ${advanced?`<div class="compact between"><small>${T('达到这个用量时，Codex 会压缩早期对话，给新内容留空间。留空用默认值。','Codex summarizes earlier messages at this token count. Leave blank for the default.')}</small><div class="ops">${reset(C)}${number(C,val(C))}</div></div>`:''}</section>
 <div id="warnings" ${issues().length?'':'hidden'}>${issues().map(s=>msg(s)).join('')}</div>`
}
function filesPage(){
 const item=(label,note,control)=>`<div class="setting"><div><h3>${esc(label)}</h3><p>${esc(note)}</p></div>${control}</div>`
 const full=val(SB)==='danger-full-access',free=full&&val(AP)==='never',work=val(SB)==='workspace-write'
 const action=free?chip(T('完全访问 · 从不询问','Full access · Never ask'),'caution'):btn('full',T('设为完全访问','Set full access'),'','btn smallBtn',dis(cur.customApproval||cur.profile))
 const sub=work?T('需要安装依赖或访问外部服务时再开启。','Turn this on to install packages or reach external services.'):full?T('完全访问已允许联网，不能在这里单独关闭。','Full access includes networking. This switch cannot turn it off.'):T('选择「工作区读写」后，才能单独设置联网。','Only available in workspace write mode.')
 const extra=cur.fixedfiles?T('项目已有保存规则，助手会保留原文。','Custom file rules are preserved.'):!cur.dirsAllowed?T('这里已有自定义路径或覆盖文件，助手会保留现有设置。','Existing paths or overrides are preserved.'):T('让 Codex 把新成果放进 outputs，草稿放进 work，临时文件放进 work\\tmp。','Ask Codex to put results in outputs, drafts in work and temporary files in work\\tmp.')
 return `<section class="panel"><div class="sectionHead"><h2>${I('shield',19)}${T('执行权限','Execution permissions')}${ask('access')}</h2>${action}</div>
 ${!free?`<small class="captionText">${cur.profile||cur.customApproval?T('这里已有自定义权限。助手会保留现有规则。','Custom access rules are already in place. They will be preserved.'):T('点「设为完全访问」会同时允许修改项目外文件、联网，并将命令审批改为「从不询问」。确认保存后生效。','Set full access allows edits outside the project and network access. It also selects Never ask. Review before saving.')}</small>`:''}
 ${item(T('文件与命令','Files and commands'),T('只看代码选「只读」。让 Codex 改项目文件，选「工作区读写」。','Choose Read only to inspect code, or Workspace write to edit project files.'),selection(SB,sand(),cur.profile))}
 ${item(T('命令审批','Command approvals'),T('「按需审批」会在需要时请你确认。「从不询问」仍受文件权限限制。','On request lets Codex ask when needed. Never ask keeps the same file restrictions.'),selection(AP,approvals(),cur.customApproval))}
 ${item(T('工作区联网','Network access'),sub,`<div class="row">${reset(NET)}${toggle(NET,full||work&&!!val(NET),names()[NET],!work||cur.profile)}</div>`)}
 ${full?msg(T('完全访问允许修改项目外的文件并联网。Windows 授权、插件确认和 Hook 信任仍需单独处理。','Full access permits networking and changes outside this project. The OS, plugins and hooks may still require approval.')):''}</section>
 <section class="panel"><div class="sectionHead"><h2>${I('folder',19)}${T('文件与目录','Project files')}</h2>${btn('folder',T('打开目录','Open folder'),'open','txt')}</div>
 ${global()?msg(T('先在左侧选一个项目，就能指定它的成果和临时文件放在哪里。','Select a project on the left to set its output and temporary folders.'),'info'):
 item(T('保存在本项目','Keep files in this project'),extra,toggle('folders',dirs,T('项目内保存','Project folders'),!cur.dirsAllowed))+
 `<div class="pathBox"><code>${esc(entry.path)}</code><small>${dirs?T('成果　outputs　 ·　草稿　work　 ·　临时文件　work\\tmp','Results in outputs　·　Drafts in work　·　Temp files in work\\tmp'):cur.temp?T('原临时目录 ','Temp folder ')+esc(cur.temp):T('沿用现有保存位置','Keep existing locations')}</small></div>
 <p class="note" style="margin-top:12px">${T('这条规则只影响今后创建的文件。原文件留在原处，完全访问时也允许写到项目外。','Existing files stay where they are. This guides new work, and full access still allows writes outside the project.')}</p>`}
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
 <small class="captionText">${T('这里会标出项目是否受信任、读到了哪些配置，以及需要你处理的问题。','Check project trust, the files that were loaded and any problems that need your attention.')}</small>
 <div class="pillrow">${entry.sources.map(x=>chip(localize(x),'grey')).join('')}${global()?chip(T('全局默认','Global defaults')):entry.trust==='trusted'?chip(T('已信任项目','Trusted project'),'good'):chip(T('需核对信任','Check trust'),'caution')}${chip(cur.hasConfig?T('已读取 TOML','TOML loaded'):T('无独立配置','No local file'),'grey')}${cur.lock.length?chip(T('已保存检查 · ','Saved hook · ')+cur.lock[1].toUpperCase()+' / '+cur.guardKind,'grey'):''}${cur.guideFile?chip('AGENTS.md','grey'):''}</div>
 ${all.length?all.map(t=>msg(t)).join(''):msg(T('没发现配置冲突。对话里手动选的模型或工作区策略仍可能优先生效。','No known conflicts. Workspace policies and session choices may still override these settings.'),'info')}
 <div class="checkLine checkPanel">${forecasts()}${quotaButton()}</div>
 ${cur.roles.length?`<div class="pillrow">${T('自定义角色','Custom roles')} ${cur.roles.map(x=>chip(x,'grey')).join(' ')}</div>`:''}
 </section><section class="panel"><div class="sectionHead"><h2>${I('layers',19)}${T('各项设置来自哪里','Setting sources')}</h2><small>${T('包含刚才改动、还没保存的值','Includes pending changes')}</small></div>
 <table class="table"><thead><tr><th>${T('参数','Setting')}</th><th>${T('当前值','Current value')}</th><th>${T('来源','Source')}</th></tr></thead><tbody>${trs}</tbody></table></section>`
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
    modal('deep',T('扫描文件夹','Scan a folder'),`<div class="empty"><span class="loader"></span><span id="progress">${T('请先选择包含项目的文件夹。','Select a folder containing projects.')}</span></div><p>${T('助手会在所选目录里查找项目配置、AGENTS.md 和 Git 仓库，跳过系统目录、链接和依赖文件夹。','Looks for project configurations, instruction files and Git repositories. Skips system folders, links and dependencies.')}</p>`,btn('stop',T('停止扫描','Stop scanning'),'','ghost'),false)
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
 modal('overview',T('项目总览','All projects'),`<p>${T('共 '+arr.length+' 个目录。这里只列出各项目单独保存的值。点项目名就能修改。',arr.length+' folders. Only saved project overrides appear here. Pick a row to edit it.')}</p>${head}${rows||`<div class="empty">${T('请添加项目。','Add a project to get started.')}</div>`}`,backBtn())
}
function history(){
 const rows=cur.backups.map(v=>`<div class="historyRow"><div><b>${esc(v.time)}</b>　${v.kind==='restore'?T('恢复前','Before restore'):T('保存前','Before save')}<small>${esc(v.files.join(' · '))}</small></div>${v.canRestore?btn('restore',T('预览恢复','Preview restore'),'reset','btn smallBtn',`data-id="${v.id}"`):chip(T('版本不同','Different version'),'grey')}</div>`).join('')
 modal('history',T('备份与恢复','Backup history'),`<p>${T('这里只列出当前目录的备份。如果保存后有人改过文件，助手会暂停恢复，以免覆盖新改动。','These backups belong to the selected folder. Restore is blocked if the files have changed since that save.')}</p>${rows||`<div class="empty">${I('clock',27)}<h3>${T('还没有备份','No backups yet')}</h3>${T('第一次保存前，助手会备份即将改动的文件。','Saving for the first time creates a backup.')}</div>`}`,(rows?btn('backupFolder',T('打开备份目录','Open backups'),'open','ghost'):'')+backBtn())
}
function explain(key){
 const topics={
 limit:[T('并发上限是什么？','What does the limit do?'),T('比如要检查 4 个模块，主代理可以分给 4 个子代理做。上限填 4，最多就是 1 个主代理加 4 个子代理。','Subagents can handle independent work in parallel. A limit of 4 means up to 4 subagents plus 1 primary. Setting a limit starts no tasks.'),T('刚开始用，建议先选 2 到 4 个。保存设置不会启动任务。','Start with 2–4. Workload and effort affect time and usage.')],
 agents:[T('主代理和子代理','Primary and subagents'),T('主代理接收你的要求，分配任务并检查结果。例如审查代码时，可以让不同的子代理各看一个模块。','The primary agent plans the work and reviews results. Subagents handle assigned parts, such as reading different files.'),T('子代理可以沿用主代理的模型，也可以单独选。右边一列用来调推理强度。','If unsure, match the primary model. Choose a different effort on the right when needed.')],
 effort:[T('怎么选推理强度？','Which effort should I pick?'),T('改小段代码可以先用 Medium 或 High。遇到难定位的问题，再试 Max 或 Ultra。档位越高，处理时间和额度消耗通常也会增加。','Try Medium or High for small edits. For a hard bug, consider Max or Ultra. Higher effort usually takes longer and uses more quota.'),T('可选档位来自本机的模型列表。主代理和子代理可以分开选，能否使用还取决于账号和客户端。','Options reflect the local model catalog. Subagents have independent settings, subject to client and account limits.')],
 context:[T('上下文窗口怎么算？','Understanding context'),T('每次请求能带上多少聊天记录、文件和代码，取决于上下文窗口。假如模型窗口是 872,000 tokens，有效比例为 95%，预计就能用 828,400 tokens。','The context window limits how much information fits in a request. Usable context is estimated from the model catalog. For example, 872,000 × 95% = 828,400.'),T('调大窗口不会让回复变快。长对话快装满时，Codex 会压缩早期内容，压缩时机可以先用默认值。','A larger window does not guarantee faster replies. Keep automatic compaction on its default unless you need a custom threshold.')],
 rules:[T('哪种调度规则适合我？','Which delegation rule?'),T('选「仅默认值」，助手只改配置文件。启动时仍可临时指定其他参数。','Defaults only edits the config file. Explicit parameters can override it.'),T('选「同步项目指令」，助手会把分工方式、独立上下文和推理档位写进 AGENTS.md。','Sync project guide adds delegation settings to AGENTS.md, including the effort and isolated context.'),T('选「严格锁定」，本机 Hook 会拦下不符合要求的启动请求。改过规则后，请在 Codex 的 /hooks 里重新审核。旧版可以单独换用内置的 Python 检查程序。','Strict pin checks spawn requests. Review any updated rule in Codex using /hooks. Use the bundled Python option to migrate an older hook.')],
 access:[T('权限范围','Permission scope'),T('只读适合查看资料。工作区读写适合日常编辑。完全访问可以在项目之外读写，请仅用于可信目录。','Read only is for inspection. Workspace write covers normal editing. Full access can modify files outside the project. Use it only in trusted folders.'),T('从不询问控制命令审批。系统和插件可有各自的授权要求。','Never ask applies to command approvals. Your operating system or plugins may still require permissions.')]
 }
 const [heading,...parts]=topics[key]||topics.limit
 modal('explain',heading,parts.map(t=>`<p>${esc(t)}</p>`).join(''),gotIt())
}
function help(){
 const s=[
 ['1',T('选项目或全局设置','Choose what to change'),T('只改一个项目，点左侧的项目名。想给多个项目设默认值，点「全局设置」。各项目已单独设置的值会保留。','Choose a project in the sidebar to edit just that folder. Global defaults apply where there is no local override.')],
 ['2',T('选预设，或自己调整','Choose a preset or adjust controls'),T('先试「日常协作」，最多同时用 4 个子代理。回到主界面后，还能单独调整模型、推理强度和权限。','Try Everyday first. The slider sets an upper limit. Model, effort and permissions remain independent.')],
 ['3',T('看清差异再保存','Review before saving'),T('点「预览并保存」，对照每个文件的原值和新值。确认后助手会先备份再保存。想撤回时，点右上角「备份记录」。','Review the affected files and values. A backup is created before writing. Use Backups to undo a save.')],
 ['4',T('回到 Codex 新建对话','Start a new Codex chat'),T('Codex 只读取已信任项目的配置。改过启动检查，还要到 /hooks 审核。旧对话可能继续用原设置。','Make sure Codex trusts the project. Review changed hooks with /hooks. Existing chats may retain their settings.')],
 ['5',T('想随时看进度？打开桌宠','Check progress from the desktop'),T('点左下角「桌宠与启动」，勾选「显示桌宠」并保存。把鼠标移到白龙娘身上，就能看各个对话的进度和用量。','Choose Pet & startup, turn on Show desktop pet and save. Hover over the dragon to check each conversation and its usage.')],
 ['6',T('调整外观和字号','Adjust colors and text size'),T('点右上角「外观」选配色。默认跟随 Windows，也可以固定浅色或深色。旁边的百分比可以调大文字和控件。','Open Appearance to pick a palette. Follow Windows or choose Light or Dark. Use the percentage button to resize text and controls.')]
 ]
 modal('help',T('新手指南','Quick start guide'),`<div class="steps">${s.map(([n,h,p])=>`<div><div class="stepno">${n}</div><div><h3>${h}</h3><p>${p}</p></div></div>`).join('')}</div><div class="pathBox">${T('快捷键','Shortcuts')}<small>Ctrl + F　${T('查找','Find')}　 ·　 Ctrl + S　${T('预览','Review')}　 ·　 F5　${T('扫描','Refresh')}</small><small>Ctrl + / −　${T('界面缩放','Zoom')}　 ·　 Ctrl + 0　${T('还原','Reset')}</small></div><p class="note">${T('扫描和保存都在本机完成，不会向模型发送任务。','Scanning and saving happen locally and do not start model tasks.')}</p>`,(prefs.hint?'':btn('showHint',T('显示步骤提示','Show steps'),'guides','ghost'))+backBtn()+btn('helpPreset',T('看看预设','See presets'),'arrow','primary',dis(!cur)))
}
const zooms=[90,100,110,125,140,150]
function zoomBox(){
 modal('size',T('显示大小','Display size'),`<p>${T('看不清小字时，试试 110% 或 125%。这里只改助手的显示大小，不影响 Windows 和 Codex。','Try 110% or 125% for larger text. This changes only the manager, leaving Windows and Codex as they are.')}</p>
 <div class="sizeList">${zooms.map(v=>btn('zoom',v+'%','','btn '+(prefs.zoom===v?'chosen':''),`data-z="${v}"`)).join('')}</div>
 <div class="pathBox"><b>${T('预览 · 主代理与子代理','Preview · Primary & subagents')}</b><small>GPT-6.3 Astra　·　828,400 tokens</small></div>`,btn('zoom',T('还原 100%','Reset to 100%'),'reset','ghost','data-z="100"')+btn('close',T('完成','Done'),'check','primary'))
}
function presets(){
 const items=[
 [2,'medium','gauge',T('轻量起步','Light'),T('改小段代码，或第一次试用子代理。','For a small edit or a first try with subagents.')],
 [4,'high','users',T('日常协作','Everyday'),T('适合分头看代码、整理资料和日常开发。','Read code and organize notes across a few files.')],
 [8,'max','layers',T('深度分析','In-depth'),T('排查跨模块的问题，再让不同代理复核。用量较高。','Investigate a cross-module bug and review the findings. Uses more quota.')],
 [32,'ultra','bolt',T('高并发','High concurrency'),T('适合能拆开的批量任务。先确认剩余额度，避免很快用完。','For a large batch of independent tasks. Check your remaining quota first.')]
 ]
 modal('presets',T('从合适的规模开始','Choose a starting point'),`<p>${T('预设会选好子代理模型、推理强度和并发上限。选完还能改。保存前请核对项目指令，主代理、权限和目录保持原样。','Presets choose a subagent model, effort and limit. Review project instructions before saving. The primary model, access and folders stay unchanged.')}</p>
 ${items.map(([n,e,i,h,p])=>`<button class="preset" data-act="choosePreset" data-num="${n}" data-effort="${e}" ${dis(!modelFor(e)&&!info(true).levels?.length)}><span class="softIcon">${I(i,20)}</span><span class="details"><strong>${h}</strong> ${n===4?chip(T('推荐','Suggested'),'good'):''}<small>${p}</small><small>${modelFor(e)?esc(modelName(modelFor(e))):T('当前模型不支持','No supported model')}</small></span><b>${n} × ${e[0].toUpperCase()+e.slice(1)}</b>${I('right',15)}</button>`).join('')}`,backBtn())
}
function promptBox(){
 const m=model(true),e=effort(true),n=val(N)
 const args=['fork_turns="none"',m?'model="'+m+'"':'',e?'reasoning_effort="'+e+'"':''].filter(Boolean).join(', ')
 const s=T(`请将任务拆成独立部分，${n?'最多同时启用 '+n+' 个子代理':'按需使用子代理'}，由主代理统一分工、等待和复核。每次调用 spawn_agent 时传入 ${args}。为每个子代理明确目标、背景、工作范围和验收标准，避免同时修改同一文件。子代理不要再派生其他代理。`,`Divide the task into independent parts. ${n?'Use at most '+n+' concurrent subagents.':'Use subagents as needed.'} The primary agent plans and reviews all results. For spawn_agent use ${args}. Provide each agent with context, objectives, ownership and acceptance criteria. Avoid overlapping file edits. Subagents should not delegate further.`)
 modal('prompt',T('调度指令','Delegation prompt'),`<p>${T('复制后粘贴到 Codex，接着写清楚要做什么。只有你发送消息后，Codex 才会收到任务。','Copy this into a Codex chat and add your task. This does not launch agents.')}</p><textarea readonly id="promptText">${esc(s)}</textarea>`,backBtn()+btn('copy',T('复制指令','Copy prompt'),'copy','primary'))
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
  modal('preview',id?T('确认恢复','Review restore'):T('预览更改','Review changes'),`<div class="pathBox"><b>${esc(title(entry))}</b>　${chip(global()?T('全局','Global'):T('项目','Project'))}<code>${esc(entry.path)}</code></div>${rows}${!id&&[M,E,SM,SE,W,V2].some(changed)?`<div class="measure">${forecasts()}${changed(W)||changed(M)?`<div>${effective().split('<button')[0]}</div>`:''}</div>`:''}${warnings.map(s=>msg(s)).join('')}`,`<small>${T('确认后先备份，再写入文件','Back up files before saving')}</small>`+btn('close',T('取消','Cancel'),'','ghost')+btn('apply',id?T('确认恢复','Restore'):T('确认保存','Save changes'),'check','primary'))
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
  if(afterCheck)modal('hookSaved',T('已保存，下一步检查 Hook','Saved. Check the hook in Codex'),`<p>${T('在这个项目里新建 Codex 对话，输入 /hooks，审核刚改过的规则。没有信任的规则不会运行。','Open a new Codex chat in this project. Use /hooks to review added or updated checks. Untrusted hooks are skipped.')}</p><div class="pathBox"><small>${T('自动备份','Backup')}</small><code>${esc(a.backup)}</code></div>`,gotIt())
  else toast(T('已保存。请在 Codex 里新建对话，使用刚才的设置。','Saved. Start a new Codex chat to use these settings.'))
 }finally{op=false}
}
function field(k,v){
 if((cur.local[k]??null)===(v??null))delete changes[k]
 else changes[k]=v??null
}
function modelFor(e){
 return [model(true),model(false),...Object.keys(data.catalog)].find(m=>data.catalog[m]?.levels?.includes(e))
}
function preset(n,e,approved=''){
 const k=approved||modelFor(e)
 if(!approved&&model(true)&&model(true)!==k&&(k||info(true).levels?.length))return confirmModel(n,e,k)
 if(!k||!data.catalog[k]?.levels.includes(e))throw new Error(T('模型列表没有提供该档位。','No local model offers that effort level.'))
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
     toast(T('新模型不支持原来的推理强度，已选用它的默认档位。','The old effort is unavailable. Selected the new model’s default.'))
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
    setPolicy(el.value);return
 }
 if(el.type==='number'&&k){if(!el.value)el.value=val(k)??(k===W?info(false).window??'':'');refreshControl(k);return}
 if(k&&el.tagName==='SELECT')edit(k,el.value===''?null:el.value)
})
async function action(b){
 const a=b.dataset.act,k=b.dataset.field
 if(spin||b.disabled||op&&!['stop','stopCheck'].includes(a))return
 switch(a){
 case 'drawer':$('desk').classList.add('showSide');break
 case 'hideSide':$('desk').classList.remove('showSide');break
 case 'theme':Appearance.open();break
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
 case 'toggle':if(k==='folders'){dirs=!dirs;content()}else if(k==='pin'){togglePin()}else edit(k,k===EN?!enabled():!val(k));break
 case 'compact':advanced=!advanced;content();if(advanced)document.querySelector('.compact')?.scrollIntoView({block:'nearest'});break
 case 'full':field(SB,'danger-full-access');field(AP,'never');content();break
 case 'keepPreset':close();preset(Number(b.dataset.num),b.dataset.effort,model(true));break
 case 'swapPreset':{const k=$('changeModel').value;close();preset(Number(b.dataset.num),b.dataset.effort,k);break}
 case 'exactMax':edit(b.dataset.role==='sub'?SE:E,'max');break
 case 'planCheck':await planCheck();break
 case 'runCheck':await runCheck();break
 case 'stopCheck':b.disabled=true;await call('cancelCheck');break
 case 'calculate':calculate();break
 case 'useTarget':{const v=Number(b.dataset.raw);if(Number.isInteger(v)&&v>0&&v<=cap()){close();edit(W,v)}break}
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
 if(!e.ctrlKey||dialogType==='appearance')return
 if(k==='s'){e.preventDefault();if(!dlg.open&&count())preview().catch(failed)}
 if(!dlg.open&&k==='f'){e.preventDefault();if($('desk').classList.contains('mini'))$('desk').classList.add('showSide');$('search')?.focus();$('search')?.select()}
 if(['=','+','-','0'].includes(k)&&entry){
    e.preventDefault();if(k==='0')setSize(100);else adjustSize(k==='-'?-1:1)
 }
})
dlg.addEventListener('cancel',e=>{if(op)e.preventDefault();else{if(dialogType==='appearance')Appearance.revert();dialogType=''}})
window.addEventListener('dragover',e=>e.preventDefault())
window.addEventListener('drop',e=>e.preventDefault())
window.addEventListener('resize',scaleUI)
let lastWheel=0
window.addEventListener('wheel',e=>{
 if(!e.ctrlKey||!entry||dialogType==='appearance')return
 e.preventDefault()
 if(Date.now()-lastWheel>145){adjustSize(e.deltaY<0?1:-1);lastWheel=Date.now()}
},{passive:false})
async function init(){
 if(boot||!window.pywebview?.api?.dispatch)return
 boot=true
 try{
    prefs=await call('prefs')
    Appearance.watch()
    scaleUI()
    await scan()
 }catch(e){failed(e)}
}
window.addEventListener('pywebviewready',init)
init();setTimeout(init,1000)
