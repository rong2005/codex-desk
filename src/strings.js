'use strict'
let prefs={lang:'zh',theme:'system',palette:'gold',customColor:'#AC7745',zoom:100,hint:true}
const ENGLISH=()=>prefs.lang==='en'
const T=(zh,en)=>ENGLISH()?en:zh
// Localized diagnostics returned by the Python configuration layer.
// User-supplied paths, model IDs and project names are kept literal.
const errors={
'无效选项。':'Invalid option.',
'启动路径太长，请把程序放到较短的固定目录。':'The startup path is too long. Move the program to a shorter, permanent path.',
'已有其他启动项，请核对后再试。':'Another startup entry already uses this name. Check it before saving.',
'请选择本机本地文件夹。':'Choose a folder on a local drive.',
'全局配置读取失败。':'Could not read global settings. ',
'桌面端项目索引不可用，已使用其他来源。':'The desktop project index was unavailable. Other sources were used.',
'目录索引读取失败。':'The directory index could not be read.',
'部分工作树不可读。':'Some worktrees could not be read.',
'项目已变化，请重新扫描。':'The project list changed. Refresh and try again.',
'此目录已移动、被删除或暂时不可用。':'This folder has moved, been removed or is temporarily unavailable.',
'上级配置是链接，无法安全合并。':'A parent configuration is a link. Choose the physical folder.',
'此项目明确未受信任，Codex 会跳过项目配置。请在 Codex 内自行核对项目。':'Codex skips settings for this untrusted project. Check its trust status in Codex.',
'未找到该目录的直接信任记录。Codex 只加载受信任项目的本地设置。':'No direct trust record found. Make sure Codex trusts this project before using its settings.',
'存在上级项目配置。已按目录层级估算继承值，请注意实际工作区根目录。':'A parent configuration was found. Inherited values are estimated from folder order.',
'检测到多条固定规则，已停用自动同步。':'Several fixed rules were found. Automatic updates are disabled.',
'项目已有其他 Hook，可能影响子代理。助手会保留这些规则。':'Other hooks may affect subagents. Those hooks are preserved.',
'AGENTS.override.md 优先于 AGENTS.md，请手动核对指令。':'AGENTS.override.md takes priority over AGENTS.md. Check its instructions.',
'调度标记不完整，已禁止自动修改调度规则。':'Instruction markers are incomplete. Automatic updates are disabled.',
'AGENTS.md 有自定义代理指令，保存时将保留原文。':'Existing custom subagent instructions in AGENTS.md will be preserved.',
'检测到命名权限配置。为避免冲突，此范围不直接改写沙箱模式。':'A named permission profile controls sandbox settings here.',
'检测到旧版 max_threads，调整并发上限时会转换为新版键。':'Changing the limit will migrate the old max_threads key.',
'用户级 AGENTS.md 包含调度指令，可能叠加生效。':'Instructions in the user-level AGENTS.md may also affect delegation.',
'检测到细分审批策略。该策略保留原样。':'Your granular approval policy will be preserved.',
'自定义角色可覆盖默认模型或推理设置。':'Custom roles may override the default model or reasoning effort.',
'启动检查程序缺失，请重新生成。':'The hook executable is missing. Rebuild it under Rules.',
'旧检查需要 py -3，可换用内置 Python 检查。':'This legacy hook needs py -3. Switch to the bundled Python hook.',
'项目已有自定义文件保存规则。现有规则保留原样。':'Custom project file rules will be preserved.',
'磁盘上的文件已更改，请重新扫描再编辑。':'A file changed on disk. Refresh before editing.',
'已有细分权限策略，已保留原配置。':'A granular policy already exists and was preserved.',
'已有命名权限配置。':'A named permission profile is active.',
'无效选项。':'Invalid selection.',
'仅项目可生成调度指令。':'Delegation instructions can only be added to a project.',
'已有目录规则，无法自动覆盖。':'Custom folder settings cannot be overwritten automatically.',
'无法无损编辑此 TOML 文件。':'The TOML file cannot be edited safely. Check its syntax.',
'全局存在固定代理规则。为避免改写跨项目指令，需手工核对规则。':'Global delegation rules already exist. Review them before changing defaults.',
'存在重复或不完整的代理规则，请先手动核对。':'Review duplicate or incomplete subagent rules first.',
'发现 AGENTS.override.md。请保留为仅配置模式，或在项目里处理指令优先级。':'AGENTS.override.md takes priority. Use defaults only or review the override.',
'请先明确选择可用的子代理模型与推理档位。':'Select an available subagent model and reasoning level first.',
'当前模型不支持选择的子代理档位。':'This model does not support the chosen subagent effort.',
'保存时会安装内置 Python 检查程序。':'Saving will install the bundled Python hook in your local app data folder.',
'启动检查已更改。保存后在 Codex 的 /hooks 中审核并信任，未信任时该检查会被跳过。':'Review and trust the updated rule in Codex with /hooks. Codex skips it until trusted.',
'将移除本工具识别的固定启动检查，创建时可以覆盖默认值。':'This removes the recognized hook. Explicit spawn values may override defaults.',
'调度指令使用当前模型与档位的固定值。以后修改全局设置时，请复查本项目指令。':'The guide will record the current model and effort. Review it after changing global defaults.',
'变更值校验未通过。':'The new values did not pass verification.',
'序列化验证失败，未写入。':'The generated file failed validation. No changes were written.',
'完全访问允许读写项目外文件、执行命令和联网。请仅用于你信任的工作区。':'Full access allows commands, network access and file changes outside the project. Use only in trusted workspaces.',
'高并发和 Ultra 可能快速消耗额度。保存只设置上限，不会创建子代理。':'High concurrency and Ultra can consume your quota quickly. Saving does not start any agents.',
'影响所有沿用这些默认值的本地会话。明确的项目设置和当前会话选择可能优先。':'This affects all local sessions using these defaults. Explicit project or session choices take priority.',
'当前没有需要写入的变化。':'No settings have changed.',
'当前文件已被其他操作修改，不能直接恢复该版本。':'This backup no longer matches the current files. Nothing was overwritten.',
'备份不完整或校验失败。':'The backup is incomplete or failed verification.',
'文件状态已变化。':'The file changed. Refresh your settings.',
'仅恢复本次备份包含的文件。当前版本也将备份，恢复后请复查权限与 Hook 信任状态。':'Only files from this backup will be restored. The current version will be backed up first. Check permissions and hook trust afterwards.',
'预览已失效，请重新预览。':'This preview expired. Review the changes again.',
'检测到其他程序改动，请重新扫描。没有覆盖文件。':'Another program edited the files. Refresh and try again. Nothing was overwritten.',
'备份校验失败，原文件保持不变。':'Backup verification failed. No changes were written.',
'文件已变化，已停止保存。':'The file changed during the save. Saving stopped.',
'回读校验失败。':'Reading back the file failed.',
'目标超出所选目录。':'The target is outside the selected folder.',
'目标包含链接或重解析点，请直接选择真实目录。':'A link or junction is present. Choose the physical directory.',
'目标是硬链接，已停止写入。':'Writing stopped because the target is a hard link.',
'文件超过 4 MB，建议手动检查。':'This file exceeds 4 MB. Inspect it manually.',
'文件编码不是 UTF-8，请检查编码。':'Use a UTF-8 encoded file.',
'固定规则需要明确的模型和档位。':'The fixed rule requires an explicit model and effort.',
'压缩阈值超过上下文窗口。请调整阈值或恢复默认。':'The threshold exceeds the context window. Lower it or reset to the default.',
'配置字段无效。':'Unsupported configuration field.',
'这个目录暂时不可用。':'This directory is unavailable.',
'此操作不可用。':'Action unavailable.',
'检查程序路径含不支持的字符，请选择项目指令模式。':'The hook path contains unsupported characters. Use the project guide instead.',
'未找到内置检查包，请重新构建。':'The bundled hook package is missing. Rebuild the application.',
'检查程序文件不完整。':'The bundled hook is incomplete.',
'检查程序校验失败，请检查已有文件。':'The installed hook failed validation. Check the existing files.',
'请保留自定义 Hook 的原始表结构。':'The custom hook table cannot be rewritten automatically.',
'检查程序':'Hook','启动检查 Hook':'Launch hook','子代理调度指令':'Delegation guide','已有规则':'Existing rules','未管理':'Unmanaged','移除托管段落':'Remove managed section','命令临时目录':'Command temp folder','成果保存规则':'Output rule','项目目录':'Project folder','outputs 与 work':'outputs and work','无':'None','未设置':'Not set','默认':'Default','开启':'On','关闭':'Off','恢复整个文件':'Restore file','当前版本':'Current version','保存前不存在，将撤销创建':'Remove newly created file','已登记':'Registered','桌面端':'Desktop','会话目录':'Session folder','工作树':'Worktree','手动添加':'Added manually','父目录':'Parent','用户配置':'User settings','全局':'Global','上级项目':'Parent project','检查子代理':'Check subagents','自动':'Auto',
'模型列表缺失或已变化，请在 Codex 刷新模型后重新扫描。':'The catalog is missing or changed. Refresh models in Codex and rescan.',
'请先启用子代理。':'Enable subagents first.',
'请先选择可用的主模型、子模型和推理档位。':'Select available primary and subagent models and efforts first.',
'请先启用新版调度，再运行子代理自检。':'Enable the new dispatcher before checking this primary.',
'自检确认已失效，请重新开始。':'The confirmation expired. Start the check again.',
'新版子代理调度':'New agent dispatcher',
'当前配置禁用了 Hook，请先在 Codex 中核对设置。':'Hooks are disabled in this configuration. Check the setting in Codex first.',
'上级固定规则与所选模型或档位冲突，请先统一两处设置。':'An inherited hook pins a different model or effort. Match both rules before saving.',
'新版调度将在新对话中生效。建议保存后执行一次子代理自检。':'New chats will use the new dispatcher. Run a subagent check after saving.',
'主模型使用旧版调度，可能无法派发子代理。可在模型分配中启用新版调度。':'This primary uses the legacy dispatcher and may not start agents. Enable the new dispatcher under Agents.',
'主代理模型':'Primary model','主代理推理':'Primary effort','上下文窗口':'Context window','自动压缩阈值':'Compaction threshold','启用子代理':'Subagents','并发上限':'Concurrency limit','子代理模型':'Subagent model','子代理推理':'Subagent effort','沙箱范围':'Sandbox','审批策略':'Approvals','工作区联网':'Workspace network'
}
function localize(value){
 const s=String(value??'')
 if(!ENGLISH())return s
 if(Object.hasOwn(errors,s))return errors[s]
 if(!/[\u3400-\u9fff]/u.test(s))return s
 if(/^[A-Za-z]:[\\/]/.test(s))return s
 if(s.startsWith('TOML 语法'))return 'Invalid TOML. Fix the syntax before editing. '+(s.match(/line \d+, column \d+/)?.[0]||'')
 if(s.startsWith('检测到其他程序'))return 'The files changed. Refresh before saving.'
 if(s.startsWith('文件访问失败'))return 'File access failed. Check permissions and whether another app has locked the file.'
 if(s.startsWith('全局配置读取失败。'))return errors['全局配置读取失败。']+localize(s.slice(9))
 if(s.startsWith('未完成保存，已回滚写入。'))return 'Changes were rolled back. '+localize(s.split('。').slice(1).join('。'))
 if(s.startsWith('部分回滚失败'))return 'Rollback was incomplete. Check the backup at '+s.split(' ').slice(1).join(' ')
 if(s.startsWith('恢复至 '))return 'Restore '+s.slice(4)
 if(s.includes(' · 上限 '))return s.replace(' · 上限 ',' · Limit ').replace('自动','Auto')
 if(s.startsWith('请检查「'))return 'Invalid value for '+localize(s.split('「')[1].split('」')[0])+'.'
 if(s.includes(' tokens，请调整'))return 'The maximum context window is '+s.match(/[\d,]+ tokens/)[0]+'.'
 if(s.includes(' 不支持 '))return s.split(' 不支持 ')[0]+' does not support '+s.split(' 不支持 ')[1].split('。')[0]+'. Choose a different effort.'
 if(s.includes('已检查 ')){const m=s.match(/[\d,]+/g)||[];return 'Folders checked '+m[0]+' · Projects found '+m[1]}
 if(s.includes('目录索引读取'))return 'Could not read the folder index.'
 return 'Could not complete this action. Check the settings, refresh, and try again.'
}
