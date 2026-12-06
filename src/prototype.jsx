// @ts-nocheck -- ported verbatim from ferry.html; typed native bridge lives in native.ts
import React from "react";
import { createPortal } from "react-dom";
import * as Lucide from "lucide-react";
import XtermSession from "./XtermSession";
import { APP_VERSION } from "./version";
import { initSshBus } from "./sshBus";
import { auditSnapshot, recordAudit, startAudit, stopAudit } from "./audit";
import {
  aiCancel,
  aiChat,
  aiDeleteProvider,
  aiSaveConfig,
  aiSetActive,
  aiStatus,
  aiTestProvider,
  autostartEnabled,
  openLogDir,
  setAutostart,
  onAiChunk,
  onAiDone,
  onAiError,
  copyText,
  createHost,
  createForwardRule,
  deleteForwardRule,
  deleteHost,
  reorderHosts,
  detectHostOs,
  listGroups,
  createGroup,
  renameGroup,
  deleteGroup,
  deleteKnownHost,
  dockerAction,
  dockerList,
  monitorNetwork,
  monitorProcesses,
  monitorStats,
  dockerLogs,
  hideWindow,
  quitApp,
  exportKnownHosts,
  importKnownHosts,
  isWindowMaximized,
  listActiveForwards,
  listForwardRules,
  listHosts,
  listKnownHosts,
  localExists,
  localHome,
  localList,
  localParent,
  minimizeWindow,
  onForwardStatus,
  onSftpProgress,
  onSshData,
  onSshStatus,
  onWindowMaximized,
  pickKeyFile,
  saveAudit,
  saveHostSecret,
  sftpCancel,
  sftpDownload,
  sftpList,
  sftpMkdir,
  sftpPickDownload,
  sftpPickUpload,
  sftpReadText,
  sftpRemove,
  sftpRename,
  sftpWriteText,
  sftpCopy,
  sftpUpload,
  sshConnect,
  sshTest,
  sshDisconnect,
  sshTrustHostKey,
  sshWrite,
  startDrag,
  startForward,
  stopForward,
  syncExport,
  syncGistDownload,
  syncGistSave,
  syncGistStatus,
  syncGistTest,
  syncGistUpload,
  syncImport,
  syncWebdavDownload,
  syncWebdavSave,
  syncWebdavStatus,
  syncWebdavTest,
  syncWebdavUpload,
  toggleMaximizeWindow,
  updateHost,
} from "./native";

const {useState,useEffect,useId,useRef} = React;

const LangCtx=React.createContext('zh');
const useLang=()=>React.useContext(LangCtx);
const EN={
 '连接主机':'Connect to host','认证方式':'Authentication','密码':'Password','私钥':'Private key',
 '私钥文件':'Private key file','浏览…':'Browse…','私钥口令（可选）':'Key passphrase (optional)',
 '私钥未加密可留空':'Leave blank if the key is not encrypted',
 '口令仅用于本次连接，不保存。':'The passphrase is used for this connection only and is not saved.',
 '请先在主机设置中选择私钥文件':'Choose a private key file in the host settings first',
 '私钥已加密，请输入私钥口令':'This key is encrypted; enter its passphrase',
 '私钥口令错误':'Incorrect key passphrase',
 '私钥认证失败，请确认公钥已加入目标机 authorized_keys':'Key authentication failed; make sure the public key is in the target authorized_keys',
 '连接时将使用 Windows OpenSSH Agent 中已加载的私钥。':'This connection uses a key loaded in the Windows OpenSSH Agent.',
 '当前支持密码、私钥与 SSH Agent 认证；单级跳板机已接入。':'Password, private-key and SSH Agent auth are available; one jump host is supported.',
 'Windows OpenSSH Agent · 自动选择可用私钥':'Windows OpenSSH Agent · picks an available key',
 '使用 Windows OpenSSH Agent 中已加载的私钥，不在数据库中保存密钥材料。':'Uses a key loaded in the Windows OpenSSH Agent; no key material is stored in the database.',
 '连接失败':'Connection failed','重试':'Retry',
 '连接超时 · 主机可能离线，或端口不可达。':'Connection timed out · the host may be offline or the port unreachable.',
 '密钥口令在连接时询问，不会随同步上传。':'The passphrase is requested on connect and never synced.',
 '端口':'Port','跳板机':'Jump host','直连':'Direct','经':'via',
 '可达 · 18 ms':'Reachable · 18 ms','测试中…':'Testing…',
 '首次连接此主机':'First connection to this host',
 '请核对主机指纹。指纹变化可能意味着中间人攻击。':'Verify the host fingerprint. A changed fingerprint can indicate a man-in-the-middle attack.',
 '信任后写入 known_hosts，下次连接不再提示。':"Once trusted it is written to known_hosts and won't ask again.",
 '信任并继续':'Trust and continue','正在建立安全通道':'Establishing secure channel',
 '协商加密算法':'Negotiating cipher','验证主机密钥':'Verifying host key','打开会话':'Opening session',
 '危险操作确认':'Confirm risky action','即将执行高风险命令':'About to run a high-risk command',
 '该操作可能删除数据或中断服务，且无法撤销。':'This can delete data or interrupt a service and cannot be undone.',
 '仍然执行':'Run anyway','来源':'Source',
 '新建会话':'New session','重新连接':'Reconnect','复制会话':'Duplicate session',
 '关闭其他标签页':'Close other tabs','关闭全部标签页':'Close all tabs',
 '会话菜单':'Session menu','停止会话录制':'Stop recording','开始会话录制':'Start recording',
 '断开连接':'Disconnect','正在重新连接':'Reconnecting','连接已断开':'Disconnected',
 '切换主题':'Switch theme','执行片段':'Run snippet','打开设置':'Open settings','导出审计日志':'Export audit log',
 '打开同步中心':'Open Sync Center','审计日志已导出':'Audit log exported',
 '同步完成 · 12 个文件':'Sync complete · 12 files',
 '已重新连接 · ':'Reconnected · ','连接已断开 · ':'Disconnected · ',
 '编辑':'Edit','保存修改':'Save changes','编辑提供商':'Edit provider',
 '已保存的提供商可随时修改端点与默认模型':'Saved providers can be edited anytime',
 '留空表示沿用钥匙串中已保存的密钥':'Leave blank to keep the saved key',
 '可改为自建网关或代理':'Point it at a self-hosted gateway or proxy',
 '该提供商在新对话中使用的模型':'The model this provider uses in new conversations',
 '连接':'Connection','资源':'Resources','主机':'Hosts','端口转发':'Port Forwarding','SFTP 文件':'SFTP Files',
 '本地':'Local','远端':'Remote','动态':'Dynamic','新建端口转发':'New port forward','新建规则':'New rule',
 '类型':'Type','本地端口':'Local port','远端地址':'Remote host','远端端口':'Remote port','目标地址':'Target host','目标端口':'Target port','远端绑定':'Remote bind','SOCKS 端口':'SOCKS port','经由主机':'Via host',
 '本地监听 127.0.0.1，通过所选 SSH 主机访问远端地址。':'Listen on 127.0.0.1 and reach the remote target through the selected SSH host.',
 '在远端监听指定端口，转发回本机目标地址。':'Listen on the remote server and forward back to a local target.',
 '在本机提供 SOCKS5 代理，经所选 SSH 主机转发流量。':'Run a local SOCKS5 proxy through the selected SSH host.',
 '暂不支持跳板机。':'Jump hosts are not supported yet.',
 '片段':'Snippets','密钥':'Keys','同步':'Sync','设置':'Settings',
 '快捷命令':'Quick Commands','日志':'Logs',
 '切换到浅色':'Switch to light','切换到深色':'Switch to dark','已同步 · WebDAV + Gist':'Synced · WebDAV + Gist',
 '最小化':'Minimize','最大化':'Maximize','还原':'Restore','关闭':'Close',
 '全部主机':'All Hosts','新建主机':'New Host','请先添加主机':'Add a host first','搜索名称、IP 或标签':'Search name, IP or tag',
 '全部':'All','在线':'Online','离线':'Offline','紧凑':'Compact','舒适':'Comfortable','排序':'Sort','卡片视图':'Grid view','列表视图':'List view',
 '分组管理':'Group management','导入':'Import','隐私模式':'Privacy mode','导入主机将在后续版本提供':'Host import is coming soon','隐私模式将在后续版本提供':'Privacy mode is coming soon',
 '编辑':'Edit','预览':'Preview','剪切':'Cut','已剪切':'Cut','粘贴':'Paste','已粘贴':'Pasted','收藏':'Favorite','重新连接':'Reconnect',
'正在读取文件…':'Reading file…',
 '新分组名称':'New group name','添加':'Add','保存':'Save','取消':'Cancel','重命名':'Rename','删除':'Delete','还没有分组':'No groups yet','完成':'Done',
  '删除分组':'Delete group','组内主机会移到「未分组」。':'Its hosts will move to Ungrouped.',
  '删除主机':'Delete host','删除后无法恢复，已保存的凭据也会一并移除。':'This cannot be undone. The saved credential will also be removed.',
 '没有匹配的主机':'No matching hosts','连接':'Connect','生产':'Production','预发':'Staging','本机':'Local',
 '基础':'General','终端':'Terminal','快捷键':'Shortcuts','安全':'Security','账号':'Account','云同步':'Sync','关于':'About',
 '你':'You','选中文本':'Selection','终端可见':'Visible terminal','本轮回答会参考当前终端上下文':'This reply will use the current terminal context',
 '界面、字体与启动行为':'Interface, fonts and startup','外观、输入与回滚':'Appearance, input and scrollback',
 '全部可自定义':'Fully customizable','锁定、密钥与确认':'Lock, keys and confirmations',
 '登录、设备与订阅':'Sign-in, devices and plan','GitHub Gist、WebDAV、加密与恢复':'GitHub Gist, WebDAV, encryption and recovery',
 '版本、许可与数据':'Version, license and data',
 '搜索设置、SSH、同步、快捷键':'Search settings','恢复应用设置':'Restore defaults',
 '设置修改会立即保存':'Changes save immediately',
 '通用':'General','启动与性能':'Startup & Performance','字体与配置':'Fonts & Config','外观':'Appearance',
 '行为':'Behavior','全局':'Global','锁定与确认':'Lock & Confirmation','凭证':'Credentials','当前账号':'Current Account',
 '同步服务':'Sync Service','同步操作':'Sync Actions','应用':'App',
 '界面语言':'Interface language','切换后立即生效':'Applies immediately',
 '显示密度':'Density','影响列表和工具栏的间距':'Affects spacing in lists and toolbars',
 '界面缩放':'Zoom','整体放大或缩小文字、图标和间距':'Scales text, icons and spacing',
 '关闭按钮行为':'Close button behavior','选择询问、保留后台会话或完全退出':'Ask, keep the session in the background, or quit',
 '每次询问':'Ask every time','完全退出':'Quit',
 '关闭 Charon':'Close Charon','最小化到托盘':'Minimize to tray',
 '关闭窗口后，会话可以继续在后台运行；也可以在设置中修改这个行为。':'Sessions can keep running in the background. You can change this behavior in Settings.',
 '开机自动启动 Charon':'Launch Charon at login','仅为当前用户启动；不安装系统服务':'Starts for the current user only; installs no system service',
 '启动后收到托盘':'Keep running in the tray','托盘不可用时保留窗口；完全退出仍会停止所有隧道':'Keeps the window when the tray is unavailable; quitting still stops all tunnels',
 'GPU 硬件加速':'GPU hardware acceleration','使用显卡加速界面渲染；若遇到花屏或闪烁可关闭并重启生效':'Renders the UI on the GPU; disable and restart if you see artifacts or flicker',
 '断线自动重连':'Auto-reconnect','网络恢复后自动重连并回到原会话':'Reconnects and restores the session when the network returns',
 '关闭 GPU 加速后需重启应用才生效；隧道与会话不受影响。':'Disabling GPU acceleration takes effect after a restart; tunnels and sessions are unaffected.',
 '软件字体':'UI font','仅影响应用界面字体':'Affects the application UI only',
 '编辑器字体':'Editor font','独立设置，默认筛选本机等宽字体':'Set separately; defaults to local monospace fonts',
 '本机字体':'Local fonts','导入配置文件':'Import configuration',
 '校验版本后导入界面、安全、同步和网络设置':'Imports UI, security, sync and network settings after a version check',
 '导出配置文件':'Export configuration','导出应用界面、安全、同步和网络设置':'Exports UI, security, sync and network settings',
 '导入配置':'Import config','导出配置':'Export config',
 '导入时只合并当前版本支持的字段，未知字段会被忽略并记录在日志中。':'Only fields supported by this version are merged; unknown fields are ignored and logged.',
 '默认 Shell':'Default shell','新会话使用的登录 shell':'Login shell for new sessions',
 '光标样式':'Cursor style','终端内光标外观':'How the caret looks inside the terminal',
 '竖线':'Bar','方块':'Block','下划线':'Underline',
 '字号':'Font size','终端内文字大小':'Text size inside the terminal',
 '滚动缓冲':'Scrollback','单个会话保留的历史行数':'History lines kept per session',
 '1 万行':'10k lines','5 万行':'50k lines','不限':'Unlimited',
 '选中即复制':'Copy on select','松开鼠标即复制选中内容':'Copies the selection when you release the mouse',
 '终端响铃':'Terminal bell','收到 BEL 字符时提醒':'Alerts on BEL characters',
 '主题':'Theme','终端配色方案':'Terminal color scheme',
 '字体':'Font','终端使用的等宽字体':'Monospace font used in the terminal',
 '字重':'Font weight','文字粗细，影响等宽字体的笔画':'Text weight; changes the stroke of the monospace font',
 '行高':'Line height','行间距倍率':'Multiplier for spacing between lines',
 '光标闪烁':'Blinking cursor','光标以 1 秒周期闪烁':'The cursor blinks once per second',
 '粘贴多行时确认':'Confirm multi-line paste','粘贴内容包含换行时先提示':'Asks first when the pasted text contains line breaks',
 '保留末尾空行':'Keep trailing blank line','输出结束时不在窗口底部留出空白行':'Leaves no blank line at the bottom when output ends',
 '滚动缓冲与字体设置只影响新会话；已打开的会话保持原设置。':'Scrollback and font settings only affect new sessions; open sessions keep their own.',
 '收起侧边栏':'Collapse sidebar','展开侧边栏':'Expand sidebar',
 '已同步':'Synced','未配置':'Not configured','未配置云同步':'Cloud sync not configured',
 '最近同步':'Last sync','2 分钟前':'2 min ago','已开启':'On',
 '立即同步':'Sync now','云同步设置':'Sync settings','配置云同步':'Set up cloud sync',
 '导出备份':'Export backup','导入备份':'Import backup','加密备份已导出':'Encrypted backup exported',
 '备份已导入':'Backup imported','已上传到 WebDAV':'Uploaded to WebDAV','已从 WebDAV 恢复':'Restored from WebDAV',
 'WebDAV 配置已保存':'WebDAV settings saved','WebDAV 连接正常':'WebDAV connection OK',
 '导出加密备份':'Export encrypted backup','导入加密备份':'Import encrypted backup',
 '上传到 WebDAV':'Upload to WebDAV','从 WebDAV 恢复':'Restore from WebDAV',
 '设置备份密码':'Set backup password','备份密码':'Backup password','至少 6 个字符':'At least 6 characters',
 '确认密码':'Confirm password','密码仅用于本次加密/解密，不会写入数据库或日志；备份不包含登录密码和私钥内容。':'The password is used only for this encryption and is never stored; backups contain no login passwords or private keys.',
 '备份密码至少需要 6 个字符':'Backup password must be at least 6 characters','两次输入的密码不一致':'Passwords do not match',
 'WebDAV 配置':'WebDAV settings','保存中…':'Saving…','服务器地址':'Server URL','用户名':'Username',
 '留空则不修改':'Leave blank to keep','备份文件路径':'Backup file path',
 'WebDAV 密码保存在 Windows 凭据管理器；备份文件在本机加密后上传。':'The WebDAV password is stored in Windows Credential Manager; the vault is encrypted locally before upload.',
 '从云端恢复':'Restore from cloud','配置':'Configure','测试连接':'Test connection','测试中…':'Testing…','处理中…':'Working…',
 '备份文件':'Vault file','首次上传自动创建':'Created on first upload','从 Gist 恢复':'Restore from Gist','Gist 配置':'Gist settings','备份文件名':'Vault filename','留空则在首次上传时自动创建':'Leave empty to create it on first upload','Token 仅保存在 Windows 凭据管理器；Gist 中只保存加密后的备份，不含密码和私钥。':'The token is kept in Windows Credential Manager; the Gist only holds the encrypted vault, never passwords or private keys.','Gist 连接正常':'Gist connection OK','已找到备份':'Vault found','已上传到 Gist':'Uploaded to Gist','已从 Gist 恢复':'Restored from Gist','Gist 配置已保存':'Gist settings saved',
 '尚未配置云同步，主机与密钥仅保存在本机。':'Cloud sync is not configured; hosts and keys stay on this device.',
 '滚动缓冲只影响新会话；已打开的会话保持原设置。':'Scrollback only affects new sessions; open sessions keep their setting.',
 '命令面板':'Command palette','跳到主机、运行片段、执行动作':'Jump to hosts, run snippets, execute actions',
 '新建标签':'New tab','关闭标签':'Close tab','搜索主机':'Search hosts','清屏':'Clear screen',
 '点击任意快捷键记录可重新绑定；与其他命令冲突时会提示。':'Click a shortcut to rebind; conflicts with other commands are reported.',
 '自动锁定':'Auto-lock','离开应用后清空内存中的密钥':'Clears in-memory keys when you leave the app',
 '离开即锁':'On leave','5 分钟':'5 minutes','15 分钟':'15 minutes','30 分钟':'30 minutes',
 '危险操作确认':'Confirm destructive actions','删除主机、清空历史前二次确认':'Asks twice before deleting hosts or clearing history',
 '主密码':'Master password','Argon2id 派生，永不离开本机':'Derived with Argon2id; never leaves this device','修改':'Change',
 '本机密钥':'Local keys','只存在本机，不参与同步':'Stored locally; never synced','查看':'View',
 '自动锁定后重新进入需要输入主密码；正在运行的终端不会被中断。':'Re-entering after auto-lock asks for the master password; running terminals keep going.',
 '切换账号':'Switch account','已登录设备':'Signed-in devices',
 'MacBook Pro · Studio 台式机 · 3 台在线':'MacBook Pro · Studio desktop · 3 online',
 '管理':'Manage','退出登录':'Sign out','本机数据保留，同步暂停':'Local data is kept; sync pauses','退出':'Sign out',
 '退出后只影响本机登录状态；云端数据不会被删除。':'Signing out only affects this device; cloud data is not deleted.',
 '同步提供方':'Sync provider','选择配置同步的服务端':'Pick the server that syncs your configuration',
 'Gist 访问令牌':'Gist token','GitHub Personal Access Token，仅需 gist 权限':'GitHub personal access token with only the gist scope',
 'Gist ID':'Gist ID','留空则在首次同步时自动创建私密 Gist':'Leave empty to create a secret Gist on first sync',
 '自动创建':'Create automatically',
 '服务地址':'Server address','企业可以填写自建 WebDAV 地址':'Use your own WebDAV endpoint if you self-host',
 'WebDAV 用户名':'WebDAV username','连接时输入密码；可选择在本机加密记住':'Password is asked on connect; can be stored encrypted locally',
 '远程目录':'Remote directory','用于保存索引和加密快照的 WebDAV 目录':'WebDAV folder that holds the index and encrypted snapshots',
 '同步状态':'Sync status','配置仅保存在本机，不同步到任何服务':'Configuration stays on this device and is not synced anywhere',
 '已关闭':'Off','关闭':'Off','网络代理':'Network proxy',
 '留空则直连；支持 HTTP、HTTPS 与 SOCKS5':'Leave empty for a direct connection; supports HTTP, HTTPS and SOCKS5',
 '端到端加密':'End-to-end encryption','同步前在本机完成配置加密':'Configuration is encrypted locally before syncing',
 '在本机记住同步密码':'Remember sync password on this device',
 '加密保存登录与同步密码；关闭后清除已保存密码':'Stores sign-in and sync passwords encrypted; turning it off clears them',
 '登录后恢复最新备份':'Restore latest backup after sign-in',
 '仅 GitHub Gist：登录成功后合并最新备份；未记住加密密码时仍需输入':'GitHub Gist only: merges the latest backup after sign-in; still asks if the encryption password is not saved',
 '保留多个备份版本':'Keep multiple backup versions',
 '关闭后，下次成功上传仅保留最新 4.x 快照；3.x 备份不受影响':'When off, the next successful upload keeps only the latest 4.x snapshot; 3.x backups are untouched',
 '在官方云和企业自建 WebDAV 之间切换；敏感字段在上传前加密。':'Switch between the official cloud and your own WebDAV; sensitive fields are encrypted before upload.',
 '测试连接':'Test connection','验证当前账号或 WebDAV 服务是否可用':'Verifies the current account or WebDAV service',
 '上传快照':'Upload snapshot','加密并上传当前主机、设置、笔记和命令片段':'Encrypts and uploads hosts, settings, notes and snippets',
 '上传会覆盖云端最新快照，历史备份按版本号保留。':'Uploading replaces the latest cloud snapshot; older backups are kept by version.',
 '检查更新':'Check for updates','打开日志目录':'Open log folder','charon.log，包含启动与异常记录':'charon.log with startup and error records','开源许可':'Open-source licenses','帮助与反馈':'Help & feedback',
 '文档、快捷键表与问题反馈':'Docs, shortcut sheet and issue tracker','打开':'Open','数据目录':'Data folder',
 'Charon 使用本地优先架构，主机与密钥默认不离开本机。':'Charon is local-first: hosts and keys never leave this device by default.',
 '监控':'Monitor','概览':'Overview','进程':'Processes','网络':'Network','主机信息':'Host info',
 'Agent':'Agent','AI 助手':'AI assistant','重新生成':'Regenerate','导出对话':'Export chat',
 '历史记录':'History','新对话':'New chat','添加附件':'Add attachment','发送':'Send','未选择模型':'No model','确认':'Confirm',
 '配置模型':'Configure model','模型':'Model','AI 服务配置':'AI service settings','API Key 保存在 Windows 凭据管理器；请求直接从本机发送到所填服务地址。':'The API key is stored in Windows Credential Manager; requests go directly from this device to the configured endpoint.',
 '询问服务器相关问题、执行命令或获取配置帮助。':'Ask about this server, run commands or get configuration help.',
 '向 Charon Agent 发送消息 - @ 引用上下文，/ 使用命令':'Message Charon Agent - @ to reference context, / for commands',
 '模型、密钥与对话行为':'Model, credentials and conversation behavior',
 '提供商':'Providers','添加提供商':'Add provider','尚未添加提供商':'No provider yet',
 '添加模型服务商后即可在 Charon Agent 中使用':'Add a model provider to use it with Charon Agent',
 '已连接':'Connected','删除':'Remove','取消':'Cancel','保存':'Save',
 '已知主机':'Known hosts','主机密钥':'Host keys',
 '条已信任的主机密钥，可导入/导出 OpenSSH known_hosts':'trusted host keys; import/export OpenSSH known_hosts',
 '导入':'Import','导出':'Export','导入完成':'Import complete','导出完成':'Export complete',
 '条':'entries','从已知主机中删除？':'Remove this host key?','已删除':'Removed',
'请填写供应商名称':'Enter a provider name','请填写服务地址':'Enter a service URL','请填写模型名称':'Enter a model name','模型配置已保存':'Model settings saved','新供应商必须填写 API Key':'A new provider needs an API key','当前已是最新版本':'You are on the latest version',
 '服务提供方':'Provider','选择模型 API 的服务商':'Choose the provider for the model API',
 'API 密钥':'API key','仅保存在本机钥匙串，不随同步上传':'Kept in the local keychain, never uploaded with sync',
 'API 地址':'API endpoint','连接兼容网关或自建代理时填写':'Set when using a compatible gateway or self-hosted proxy',
 '默认模型':'Default model','新对话默认使用的模型':'The model new conversations start with',
 '温度':'Temperature','越低越稳定，越高越发散':'Lower is steadier, higher is more divergent',
 '精确':'Precise','平衡':'Balanced','发散':'Creative',
 '密钥保存在本机钥匙串；模型请求由本机直接发往所选服务商。':'Keys stay in the local keychain; requests go straight from this device to the provider you chose.',
 '对话行为':'Conversation','自动附加终端输出':'Attach terminal output','发送前附带当前会话最近 40 行输出':'Include the last 40 lines of this session with each message',
 '命令执行前确认':'Confirm before running commands','模型生成的高风险命令先展示，确认后再执行':'Risky commands are shown first and only run once you confirm',
 '上下文主机范围':'Context hosts','@ 引用时可选择的主机':'Hosts you can reference with @',
 '当前会话':'This session','全部主机':'All hosts',
 '这些设置只影响 Charon Agent 面板，不会改变终端本身的输入输出。':'These settings only affect the Charon Agent panel; the terminal itself is unchanged.',
 '自定义':'Custom','自定义配置':'Custom configuration','添加':'Add','更换':'Change',
 '分屏':'Split','左右分屏':'Split left / right','上下分屏':'Split top / bottom','关闭分屏':'Close split','广播输入':'Broadcast input',
 '快捷指令':'Quick commands','推送到当前会话':'Send to this session','已执行':'Sent',
 '历史命令':'Command history','已保存':'Saved','最近执行':'Recent commands','今天':'Today','昨天':'Yesterday','更早':'Earlier',
 '条 · 点击运行':'saved · click to run',
 '使用已保存的凭据':'Use saved credentials','口令已存入钥匙串':'passphrase stored in Keychain',
 '调整连接参数':'Adjust connection','传输队列':'Transfers','打开 SFTP':'Open SFTP',
 '在终端中查找':'Find in terminal','上一个':'Previous','下一个':'Next','查找':'Find',
 '复制':'Copy','重跑':'Run again','已复制':'Copied','已发送到当前会话':'Sent to this session',
 '诊断当前错误':'Diagnose this error','正在分析终端输出':'Analyzing terminal output',
 '同步冲突':'Sync conflict','保留本机':'Keep local','采用远端':'Use remote',
 '保留两者':'Keep both','覆盖':'Overwrite','跳过':'Skip','以后都这样':'Always do this',
 '目标已存在':'Target already exists','同名文件':'A file with the same name exists',
 '比对差异':'Compare differences','文件冲突':'File conflict','来源':'Source','目标':'Target',
 '上传':'Upload','下载':'Download',
 '冲突':'Conflict','两台设备同时修改':'Changed on two devices','冲突已解决':'Conflict resolved',
 '已推送':'pushed','逐字段合并':'Merge fields','应用并同步':'Apply and sync','较新':'Newer',
 '检测到 1 个连接错误':'1 connection error detected','诊断':'Diagnose','诊断这个错误':'Diagnose this error',
 '正在生成':'Generating','停止':'Stop','字段':'Field','取消':'Cancel',
 '为什么 nginx 返回 502？':'Why does nginx return 502?','检查磁盘占用':'Check disk usage','生成 systemd unit':'Generate a systemd unit',
 '选择主机':'Select host','未连接':'Not connected','刷新':'Refresh','正在读取远端目录…':'Reading remote directory…',
 '此目录为空':'This directory is empty','请选择主机':'Select a host','连接失败':'Connection failed',
 '新建文件夹':'New folder','重命名':'Rename','名称':'Name','输入名称':'Enter a name','确定':'OK',
 '停止容器':'Stop container','启动容器':'Start container','重启容器':'Restart container','查看日志':'View logs',
 '容器日志':'Container logs','没有容器':'No containers','读取容器列表…':'Reading containers…',
 '即将对容器':'About to','执行停止操作，服务会立即中断。':'stop this container; the service will stop immediately.',
 '执行启动操作。':'start this container.','执行重启操作，服务会短暂中断。':'restart this container; brief downtime expected.',
 '冲突处理':'Conflict handling','台主机需要选择':'host(s) need a choice','云端':'Cloud',
 '全部采用云端':'Use cloud for all','应用选择':'Apply choices','发现':'Found',
 '处冲突，请逐项选择':'conflicts; choose each field','冲突已处理':'Conflicts applied',
 '协议':'Protocol','认证':'Auth','分组':'Group','标签':'Tags','备注':'Note','系统':'OS','状态':'Status',
 '核':'cores','运行':'Up','实时数据不可用':'Live data unavailable','概览':'Overview','进程':'Processes','网络':'Network',
 '用户 / 系统':'User / System','I/O 等待':'I/O wait','负载 (1/5/15m)':'Load (1/5/15m)',
 '内存':'Memory','已用':'Used','缓存':'Cache','缓冲':'Buffers','空闲':'Free','总量':'Total','可用':'Available',
 '历史趋势':'History','交换空间':'Swap','换入':'Swap in','换出':'Swap out','收起详情':'Collapse','展开详情':'Expand',
 '网络下行':'Network download','磁盘使用':'Disk usage','上行':'Upload','全部接口':'All interfaces','实时流量':'Live traffic','样本':'Sample',
 '接收':'Receive','发送':'Send','累计':'Total','接口':'Interfaces','监听端口':'Listening ports','连接':'connections',
 '全部':'All','运行':'Running','运行中':'Running','休眠':'Sleeping','僵尸':'Zombie','我的':'Mine','列表':'List','树状':'Tree','进程':'Process',
 '内存':'Memory','显示':'Showing','按住 Ctrl 多选':'Hold Ctrl to multi-select','名称、PID 或用户':'Name, PID or user',
 '正在读取进程…':'Reading processes…','正在读取网络接口…':'Reading interfaces…','没有监听的端口':'No listening ports',
 '连接':'Connections','个':'','开机以来':'Since boot',
 '文件管理':'File manager','支持点击勾选、右键菜单与拖拽传输':'Click to select, right-click for menu, or drag to transfer',
 '更多':'More','即将上线':'Coming soon','搜索':'Search','取消选择':'Clear selection','修改时间':'Modified','大小':'Size','种类':'Type',
 '正在读取本地目录…':'Reading local directory…','本地':'Local','项':'items','个目录':'folders',
 '后退':'Back','前进':'Forward','上一级':'Up one level','编辑路径':'Edit path','传到远程':'Transfer to remote','传到本机':'Transfer to local',
 '文件夹':'Folder','文件':'File','已上传':'Uploaded','已下载':'Downloaded','本地已存在':'Already exists locally','覆盖？':'Overwrite?',
 '确定删除':'Delete','已删除':'Deleted','传输队列':'Transfers','清除已完成':'Clear completed','等待中':'Queued','传输中':'Transferring',
 '已完成':'Completed','已取消':'Canceled','失败':'Failed','删除':'Delete','下载':'Download',
 '类型':'Type','本地地址':'Local address','远端地址':'Remote address','经由主机':'Via host','状态':'Status',
 '条生效 · 随会话建立与回收':'active · tied to the session','新建规则':'New rule','已启动':'Started','已停止':'Stopped',
 '停止隧道':'Stop tunnel','启动隧道':'Start tunnel','生效中':'Active','删除规则':'Delete rule','还没有端口转发规则':'No port forwarding rules yet',
 '本地转发只监听 127.0.0.1；隧道随应用退出回收，规则自动保存。':'Local forwarding listens on 127.0.0.1 only; tunnels close when the app exits.',
 '新建端口转发':'New port forwarding','创建规则':'Create rule','目标地址':'Target address','SOCKS 端口':'SOCKS port','目标端口':'Target port',
 '本地端口':'Local port','远端绑定':'Remote bind','远端端口':'Remote port','规则已创建':'Rule created',
 '请选择经由主机':'Select a host','远端地址不能为空':'Remote address is required',
 '本地端口必须在 1-65535 之间':'Local port must be 1–65535','远端端口必须在 1-65535 之间':'Remote port must be 1–65535',
 '本地监听 127.0.0.1，通过所选 SSH 主机访问远端地址。':'Listen on 127.0.0.1 and reach the remote target through the selected SSH host.',
 '在远端监听指定端口，转发回本机目标地址。':'Listen on the remote server and forward back to a local target.',
 '在本机提供 SOCKS5 代理，经所选 SSH 主机转发流量。':'Run a local SOCKS5 proxy through the selected SSH host.',
};
const useT=()=>{const l=useLang();return zh=>(l==='en'?(EN[zh]||zh):zh);};

const DEMO_GROUPS=[];
const GROUP_ORDER=['生产','预发','本机'];
let GROUPS=DEMO_GROUPS;
let ALL=GROUPS.flatMap(g=>g.hosts.map(h=>({...h,group:g.name})));
let byId=id=>ALL.find(h=>h.id===id);
const jumpChain=host=>{
  const names=[];
  const seen=new Set();
  let cur=host;
  while(cur&&cur.jumpHostId&&cur.jumpHostId!=='0'&&!seen.has(cur.id)){
    seen.add(cur.id);
    const parent=byId(cur.jumpHostId);
    if(!parent) break;
    names.unshift(parent.name);
    cur=parent;
  }
  return names;
};
function applyHostRows(rows){
  if(!rows||!rows.length) return;
  ALL=rows.map(r=>({
    id:String(r.id),name:r.name,ip:r.ip,port:Number(r.port)||22,user:r.user,
    status:r.status||'idle',lat:Number(r.lat)||0,key:r.key||'',
    tag:r.tag||r.tags||'',os:r.os||'',group:r.group||'未分组',
    protocol:r.protocol||'ssh',authMethod:r.authMethod||r.auth_method||'password',
    keyPath:r.keyPath||'',jumpHostId:r.jumpHostId||'',note:r.note||'',tags:r.tags||r.tag||'',hasSecret:!!r.hasSecret,
    updatedAt:r.updatedAt||'',
  }));
  const names=[...new Set(ALL.map(h=>h.group))];
  names.sort((a,b)=>{
    const ia=GROUP_ORDER.indexOf(a),ib=GROUP_ORDER.indexOf(b);
    return (ia<0?99:ia)-(ib<0?99:ib);
  });
  GROUPS=names.map(name=>({name,hosts:ALL.filter(h=>h.group===name)}));
  byId=id=>ALL.find(h=>h.id===id);
}
function clearHostRows(){
  ALL=[];GROUPS=[];byId=()=>undefined;
}
const OS_PATHS={"ubuntu": "M17.61.455a3.41 3.41 0 0 0-3.41 3.41 3.41 3.41 0 0 0 3.41 3.41 3.41 3.41 0 0 0 3.41-3.41 3.41 3.41 0 0 0-3.41-3.41zM12.92.8C8.923.777 5.137 2.941 3.148 6.451a4.5 4.5 0 0 1 .26-.007 4.92 4.92 0 0 1 2.585.737A8.316 8.316 0 0 1 12.688 3.6 4.944 4.944 0 0 1 13.723.834 11.008 11.008 0 0 0 12.92.8zm9.226 4.994a4.915 4.915 0 0 1-1.918 2.246 8.36 8.36 0 0 1-.273 8.303 4.89 4.89 0 0 1 1.632 2.54 11.156 11.156 0 0 0 .559-13.089zM3.41 7.932A3.41 3.41 0 0 0 0 11.342a3.41 3.41 0 0 0 3.41 3.409 3.41 3.41 0 0 0 3.41-3.41 3.41 3.41 0 0 0-3.41-3.41zm2.027 7.866a4.908 4.908 0 0 1-2.915.358 11.1 11.1 0 0 0 7.991 6.698 11.234 11.234 0 0 0 2.422.249 4.879 4.879 0 0 1-.999-2.85 8.484 8.484 0 0 1-.836-.136 8.304 8.304 0 0 1-5.663-4.32zm11.405.928a3.41 3.41 0 0 0-3.41 3.41 3.41 3.41 0 0 0 3.41 3.41 3.41 3.41 0 0 0 3.41-3.41 3.41 3.41 0 0 0-3.41-3.41z", "debian": "M13.88 12.685c-.4 0 .08.2.601.28.14-.1.27-.22.39-.33a3.001 3.001 0 01-.99.05m2.14-.53c.23-.33.4-.69.47-1.06-.06.27-.2.5-.33.73-.75.47-.07-.27 0-.56-.8 1.01-.11.6-.14.89m.781-2.05c.05-.721-.14-.501-.2-.221.07.04.13.5.2.22M12.38.31c.2.04.45.07.42.12.23-.05.28-.1-.43-.12m.43.12l-.15.03.14-.01V.43m6.633 9.944c.02.64-.2.95-.38 1.5l-.35.181c-.28.54.03.35-.17.78-.44.39-1.34 1.22-1.62 1.301-.201 0 .14-.25.19-.34-.591.4-.481.6-1.371.85l-.03-.06c-2.221 1.04-5.303-1.02-5.253-3.842-.03.17-.07.13-.12.2a3.551 3.552 0 012.001-3.501 3.361 3.362 0 013.732.48 3.341 3.342 0 00-2.721-1.3c-1.18.01-2.281.76-2.651 1.57-.6.38-.67 1.47-.93 1.661-.361 2.601.66 3.722 2.38 5.042.27.19.08.21.12.35a4.702 4.702 0 01-1.53-1.16c.23.33.47.66.8.91-.55-.18-1.27-1.3-1.48-1.35.93 1.66 3.78 2.921 5.261 2.3a6.203 6.203 0 01-2.33-.28c-.33-.16-.77-.51-.7-.57a5.802 5.803 0 005.902-.84c.44-.35.93-.94 1.07-.95-.2.32.04.16-.12.44.44-.72-.2-.3.46-1.24l.24.33c-.09-.6.74-1.321.66-2.262.19-.3.2.3 0 .97.29-.74.08-.85.15-1.46.08.2.18.42.23.63-.18-.7.2-1.2.28-1.6-.09-.05-.28.3-.32-.53 0-.37.1-.2.14-.28-.08-.05-.26-.32-.38-.861.08-.13.22.33.34.34-.08-.42-.2-.75-.2-1.08-.34-.68-.12.1-.4-.3-.34-1.091.3-.25.34-.74.54.77.84 1.96.981 2.46-.1-.6-.28-1.2-.49-1.76.16.07-.26-1.241.21-.37A7.823 7.824 0 0017.702 1.6c.18.17.42.39.33.42-.75-.45-.62-.48-.73-.67-.61-.25-.65.02-1.06 0C15.082.73 14.862.8 13.8.4l.05.23c-.77-.25-.9.1-1.73 0-.05-.04.27-.14.53-.18-.741.1-.701-.14-1.431.03.17-.13.36-.21.55-.32-.6.04-1.44.35-1.18.07C9.6.68 7.847 1.3 6.867 2.22L6.838 2c-.45.54-1.96 1.611-2.08 2.311l-.131.03c-.23.4-.38.85-.57 1.261-.3.52-.45.2-.4.28-.6 1.22-.9 2.251-1.16 3.102.18.27 0 1.65.07 2.76-.3 5.463 3.84 10.776 8.363 12.006.67.23 1.65.23 2.49.25-.99-.28-1.12-.15-2.08-.49-.7-.32-.85-.7-1.34-1.13l.2.35c-.971-.34-.57-.42-1.361-.67l.21-.27c-.31-.03-.83-.53-.97-.81l-.34.01c-.41-.501-.63-.871-.61-1.161l-.111.2c-.13-.21-1.52-1.901-.8-1.511-.13-.12-.31-.2-.5-.55l.14-.17c-.35-.44-.64-1.02-.62-1.2.2.24.32.3.45.33-.88-2.172-.93-.12-1.601-2.202l.15-.02c-.1-.16-.18-.34-.26-.51l.06-.6c-.63-.74-.18-3.102-.09-4.402.07-.54.53-1.1.88-1.981l-.21-.04c.4-.71 2.341-2.872 3.241-2.761.43-.55-.09 0-.18-.14.96-.991 1.26-.7 1.901-.88.7-.401-.6.16-.27-.151 1.2-.3.85-.7 2.421-.85.16.1-.39.14-.52.26 1-.49 3.151-.37 4.562.27 1.63.77 3.461 3.011 3.531 5.132l.08.02c-.04.85.13 1.821-.17 2.711l.2-.42M9.54 13.236l-.05.28c.26.35.47.73.8 1.01-.24-.47-.42-.66-.75-1.3m.62-.02c-.14-.15-.22-.34-.31-.52.08.32.26.6.43.88l-.12-.36m10.945-2.382l-.07.15c-.1.76-.34 1.511-.69 2.212.4-.73.65-1.541.75-2.362M12.45.12c.27-.1.66-.05.95-.12-.37.03-.74.05-1.1.1l.15.02M3.006 5.142c.07.57-.43.8.11.42.3-.66-.11-.18-.1-.42m-.64 2.661c.12-.39.15-.62.2-.84-.35.44-.17.53-.2.83", "centos": "M12.076.066L8.883 3.28H3.348v5.434L0 12.01l3.349 3.298v5.39h5.374l3.285 3.236 3.285-3.236h5.43v-5.374L24 12.026l-3.232-3.252V3.321H15.31zm0 .749l2.49 2.506h-1.69v6.441l-.8.805-.81-.815V3.28H9.627zm-8.2 2.991h4.483L6.485 5.692l4.253 4.279v.654H9.94L5.674 6.423l-1.798 1.77zm5.227 0h1.635v5.415l-3.509-3.53zm4.302.043h1.687l1.83 1.842-3.517 3.539zm2.431 0h4.404v4.394l-1.83-1.842-4.241 4.267h-.764v-.69l4.261-4.287zm2.574 3.3l1.83 1.843v1.676h-5.327zm-12.735.013l3.515 3.462H3.876v-1.69zM3.348 9.454v1.697h6.377l.871.858-.782.77H3.35v1.786L.753 12.01zm17.42.068l2.488 2.503-2.533 2.55v-1.796h-6.41l-.75-.754.825-.83h6.38zm-9.502.978l.81.815.186-.188.614-.618v.686h.768l-.825.83.75.754h-.719v.808l-.842-.83-.741.73v-.707h-.7l.781-.77-.188-.186-.682-.672h.788zm-7.39 2.807h5.402l-3.603 3.55-1.798-1.772zm6.154 0h.708v.7l-4.404 4.338 1.852 1.824h-4.31v-4.342l1.798 1.77zm3.348 0h.715l4.317 4.343.186-.187 1.599-1.61v4.316h-4.366l1.853-1.825-.188-.185-4.116-4.054zm1.46 0h5.357v1.798l-1.785 1.796zm-2.83.191l.842.829v6.37h1.691l-2.532 2.495-2.533-2.495h1.79V14.23zm-1.27 1.251v5.42H8.939l-1.852-1.823zm2.64.097l3.552 3.499-1.853 1.825h-1.7z", "raspberrypi": "m19.8955 10.8961-.1726-.3028c.0068-2.1746-1.0022-3.061-2.1788-3.7348.356-.0938.7237-.1711.8245-.6182.6118-.1566.7397-.4398.8011-.7398.16-.1066.6955-.4061.6394-.9211.2998-.2069.4669-.4725.3819-.8487.3222-.3515.407-.6419.2702-.9096.3868-.4805.2152-.7295.05-.9817.2897-.5254.0341-1.0887-.7758-.9944-.3221-.4733-1.0244-.3659-1.133-.3637-.1215-.1519-.2819-.2821-.7755-.219-.3197-.2851-.6771-.2364-1.0458-.0964-.4378-.3403-.7275-.0675-1.0584.0356-.53-.1706-.6513.0631-.9117.1583-.5781-.1203-.7538.1416-1.0309.4182l-.3224-.0063c-.8719.5061-1.305 1.5366-1.4585 2.0664-.1536-.5299-.5858-1.5604-1.4575-2.0664l-.3223.0063C9.942.5014 9.7663.2394 9.1883.3597 8.9279.2646 8.807.0309 8.2766.2015c-.2172-.0677-.417-.2084-.6522-.2012l.0004.0002C7.5017.0041 7.369.049 7.2185.166c-.3688-.1401-.7262-.1887-1.0459.0964-.4936-.0631-.654.0671-.7756.219C5.2887.4791 4.5862.3717 4.264.845c-.8096-.0943-1.0655.4691-.7756.9944-.1653.2521-.3366.5013.05.9819-.1367.2677-.0519.5581.2703.9096-.085.3763.0822.6418.3819.8487-.0561.515.4795.8144.6394.9211.0614.3001.1894.5832.8011.7398.1008.4472.4685.5244.8245.6183-1.1766.6737-2.1856 1.56-2.1788 3.7348l-.1724.3028c-1.3491.8082-2.5629 3.4056-.6648 5.5167.124.6609.3319 1.1355.5171 1.6609.2769 2.117 2.0841 3.1082 2.5608 3.2255.6984.524 1.4423 1.0212 2.449 1.3696.949.964 1.977 1.3314 3.0107 1.3308.0152 0 .0306.0002.0457 0 1.0337.0006 2.0618-.3668 3.0107-1.3308 1.0067-.3483 1.7506-.8456 2.4491-1.3696.4766-.1173 2.2838-1.1085 2.5607-3.2255.1851-.5253.3931-1 .517-1.6609 1.8981-2.1113.6843-4.7089-.6649-5.517zm-1.0386-.3715c-.0704.8759-4.6354-3.0504-3.8472-3.1808 2.1391-.3558 3.9191.896 3.8472 3.1808zm-2.0155 4.3649c-1.1481.7409-2.8025.2626-3.6953-1.0681-.8928-1.3306-.6858-3.0101.4623-3.7509 1.1481-.7409 2.8025-.2627 3.6953 1.068.8927 1.3307.6858 3.0101-.4623 3.751zM13.6591 1.3721c.0396.1967.0843.321.1354.3577.2537-.272.4611-.5506.7878-.8123.0011.1537-.0776.3205.1169.4425.1752-.2356.4119-.4459.7263-.6244-.1514.2611-.026.3404.0554.4486.24-.2059.4681-.4144.9109-.5759-.121.1474-.2902.2914-.1108.4607.2473-.1544.496-.3086 1.0833-.4183-.1323.1475-.4059.295-.2401.4426.3104-.1186.6539-.2047 1.034-.2546-.182.1496-.3337.2963-.1846.4122.3323-.1022.7899-.2398 1.2372-.1212l-.2832.2849c-.0314.0382.6623.0297 1.1202.0364-.167.2321-.3375.4562-.437.8548.0454.0459.2723.0204.4862 0-.2194.4618-.6004.5783-.6893.776.134.1015.32.075.5232.006-.158.3254-.4892.5484-.7509.8123.0662.047.1818.075.4555.0425-.2418.257-.5339.492-.8802.7032.0614.0708.2722.0681.4678.0727-.3136.3069-.7173.466-1.0955.6668.1885.1288.3234.0988.4678.097-.2676.2198-.7225.3342-1.1448.4668.0803.1249.1607.1589.3324.194-.447.2473-1.0873.1343-1.2679.2607.0435.1243.1665.2053.3139.2728-.7197.0418-2.6879-.0262-3.0652-1.5156.7367-.8094 2.0813-1.7593 4.394-2.934-1.7994.6022-3.4229 1.405-4.7817 2.5096-1.5978-.7436-.4965-2.6197.283-3.3645zm-1.6126 5.3718c1.1329-.0123 2.5356.8325 2.53 1.6286-.005.7027-.9851 1.2715-2.5213 1.2607-1.5043-.0177-2.5172-.7148-2.5137-1.3957.003-.5603 1.2282-1.5263 2.505-1.4936zm-5.7646-.6006c.1717-.0351.252-.0692.3323-.194-.4223-.1327-.8772-.247-1.1448-.4668.1444.0018.2792.0318.4678-.097-.3783-.2008-.782-.3599-1.0956-.6668.1955-.0048.4064-.002.4677-.0728-.3462-.2113-.6383-.4463-.8801-.7033.2738.0325.3893.0045.4555-.0425-.2617-.264-.593-.487-.7509-.8123.2032.069.3892.0954.5232-.006-.089-.1977-.47-.3142-.6894-.776.214.0204.4409.0459.4863 0-.0994-.3985-.2698-.6226-.4369-.8547.4579-.0067 1.1516.0018 1.1202-.0364l-.2831-.2849c.4472-.1186.9049.019 1.2371.1213.1492-.1159-.0026-.2626-.1847-.4123.3801.05.7236.1361 1.034.2547.1659-.1476-.1076-.2951-.24-.4426.5872.1097.8361.2639 1.0833.4183.1794-.1694.0103-.3133-.1108-.4607.4428.1615.6709.37.911.5759.0814-.1082.2068-.1875.0554-.4486.3143.1785.5511.3888.7263.6244.1945-.122.1159-.2888.1169-.4426.3267.2618.534.5404.7879.8124.0511-.0366.0959-.161.1354-.3577.7794.7448 1.8807 2.6208.2831 3.3646-1.3589-1.1039-2.9817-1.9064-4.78-2.5086 2.3115 1.174 3.6556 2.1239 4.392 2.9328-.3773 1.4895-2.3455 1.5575-3.0651 1.5157.1473-.0676.2703-.1485.3139-.2728-.1806-.1264-.8209-.0134-1.2679-.2607zm2.8175 1.1334c.7881.1304-3.7769 4.0567-3.8472 3.1809-.0719-2.2846 1.7079-3.5367 3.8472-3.1809zm-4.847 8.7567c-1.1094-.8789-1.4668-3.4529.5901-4.6097 1.2394-.3273.4184 5.051-.5901 4.6097zm4.2656 4.5989c-.6257.3719-2.1452.2187-3.2252-1.3095-.7283-1.2823-.6345-2.5872-.123-2.9705.7648-.4589 1.9464.1609 2.8559 1.2003.7923.9405 1.1536 2.5927.4923 3.0797zm-1.2415-5.6086c-1.1481-.7409-1.3551-2.4203-.4623-3.7511.8928-1.3307 2.5472-1.8089 3.6952-1.068 1.1481.7409 1.3551 2.4203.4623 3.7509-.8926 1.3308-2.5471 1.809-3.6952 1.0682zm4.7948 8.2279c-1.3763.0584-2.7258-1.1105-2.7081-1.5157-.0206-.594 1.6758-1.0578 2.782-1.0306 1.1131-.0479 2.6068.3531 2.6097.8851.0184.5166-1.3547 1.6838-2.6836 1.6612zm2.7584-5.8578c.0081 1.3899-1.226 2.5225-2.7562 2.5299-1.5302.0073-2.7773-1.1135-2.7854-2.5033v-.0265c-.008-1.3899 1.2259-2.5226 2.7562-2.5299 1.5302-.0073 2.7773 1.1134 2.7853 2.5033a.7794.7794 0 0 1 .0001.0265zm3.855 2.0029c-1.186 1.6208-2.7916 1.684-3.3896 1.2325-.6255-.5811-.148-2.3854.7094-3.3747v-.0003c.9812-1.0912 2.0302-1.8037 2.7609-1.2469.4919.4828.7805 2.3008-.0807 3.3894zm1.0724-3.4301c-1.0086.4413-1.8298-4.9372-.5901-4.61 2.0568 1.1569 1.6994 3.731.5901 4.61zm-.0256-8.3279h.2985v-.5304h.2986c.1502 0 .2053.0624.2262.2052.0152.1088.0113.2395.0477.3253h.2984c-.0533-.0763-.0515-.2358-.0571-.3213-.0097-.1373-.0513-.2796-.1977-.3176v-.0037c.1502-.061.2149-.1807.2149-.341 0-.2048-.1539-.3738-.3974-.3738h-.732v1.3573zm.2985-1.1255h.3269c.1333 0 .2054.0573.2054.188 0 .1369-.0721.1942-.2054.1942H20.03v-.3822zm-1.0337.4633c0 .7009.5682 1.2694 1.2695 1.2694s1.2695-.5684 1.2695-1.2694c0-.7013-.5683-1.2697-1.2695-1.2697-.7013 0-1.2695.5684-1.2695 1.2697zm2.3275 0c0 .5845-.4737 1.058-1.058 1.058s-1.058-.4735-1.058-1.058c0-.5849.4737-1.058 1.058-1.058s1.058.4731 1.058 1.058z"};
const OS_COLOR={ubuntu:'#E95420',debian:'#A81D33',centos:'#932279',raspberrypi:'#A22846',alpine:'#0D597F',default:'var(--fg-4)'};
const OS_NAME={ubuntu:'Ubuntu 22.04 LTS',debian:'Debian 12',centos:'CentOS Stream 9',raspberrypi:'Raspberry Pi OS 12',alpine:'Alpine Linux',default:'Linux'};
const OS_PATHS_ALPINE="M12 2 2.5 20h5.2l4.3-8 4.3 8h5.2L12 2zm0 6.2 2.4 4.5h-4.8L12 8.2z";
function osKey(os){
  const s=String(os||'').toLowerCase();
  if(s.includes('ubuntu')) return 'ubuntu';
  if(s.includes('debian')) return 'debian';
  if(/(centos|rhel|red hat|rocky|alma)/.test(s)) return 'centos';
  if(/(raspbian|raspberry)/.test(s)) return 'raspberrypi';
  if(s.includes('alpine')) return 'alpine';
  return '';
}
function OsIcon({os,size=19}){
  const k=osKey(os);
  if(!k) return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{display:'block'}} fill="none" stroke="var(--fg-4)" strokeWidth="1.25" strokeLinecap="round">
      <rect x="3.2" y="4.4" width="17.6" height="6.2" rx="2"/>
      <rect x="3.2" y="13.4" width="17.6" height="6.2" rx="2"/>
      <path d="M6.4 7.5h.01M6.4 16.5h.01"/>
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{display:'block'}}>
      <path d={k==='alpine'?OS_PATHS_ALPINE:OS_PATHS[k]} fill={OS_COLOR[k]||OS_COLOR.default}/>
    </svg>
  );
}

const SNIPPETS=[
  {id:'deploy',name:'deploy-no-downtime',rev:'9f2c1ab',when:'5 分钟前',scope:'生产 · 3 台',vars:['env','release'],
   body:`set -euo pipefail
RELEASE="{{release}}"

ssh {{env}}-lb "sudo /usr/local/bin/switch --to $RELEASE"
for h in $(cat /etc/ferry/{{env}}-web.txt); do
  ssh "$h" "sudo systemctl reload nginx"
done

echo "✓ $RELEASE live"`},
  {id:'logs',name:'tail-by-regex',rev:'4b81d02',when:'昨天',scope:'任意主机',vars:['host','pat'],
   body:`ssh {{host}} "journalctl -f -n 0 \\
  | grep --line-buffered -E '{{pat}}'"`},
  {id:'cert',name:'cert-renew',rev:'c0aa913',when:'3 天前',scope:'生产',vars:['domain'],
   body:`certbot renew --cert-name {{domain}} \\
  --deploy-hook "systemctl reload nginx"`},
  {id:'prune',name:'docker-prune-safe',rev:'2d770f7',when:'上周',scope:'预发',vars:[],
   body:`docker image prune -a --filter "until=168h"
docker builder prune --filter "until=168h"`},
];
const EVENTS=[
  {kind:'Gist',t:'5 分钟前',what:'新建 revision',detail:'9f2c1ab · deploy-no-downtime',cu:true},
  {kind:'WebDAV',t:'12 分钟前',what:'推送 3 个对象',detail:'hosts/prod.toml · settings.toml'},
  {kind:'WebDAV',t:'1 小时前',what:'检测到冲突',detail:'prod.toml › web-01.edge'},
  {kind:'WebDAV',t:'昨天 22:41',what:'拉取 1 个对象',detail:'hosts/home.toml'},
];

function Mark({size=20}){
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{flex:'none',display:'block'}}>
    <path d="M18.35 6.15A8.35 8.35 0 1 0 18.35 17.85"
      stroke="var(--cu)" strokeWidth="4.3" strokeLinecap="round"/>
  </svg>);
}
function Spark({data,w=250,h=54,color='var(--cu)'}){
  const gid=useId().replace(/:/g,'');
  const max=Math.max(...data),min=Math.min(...data),rx=(max-min)||1;
  const pts=data.map((v,i)=>[(i/(data.length-1))*w,h-((v-min)/rx)*(h-10)-5]);
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  return (<svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{display:'block',marginTop:8}}>
    <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity=".22"/><stop offset="100%" stopColor={color} stopOpacity="0"/>
    </linearGradient></defs>
    <path d={d+` L${w},${h} L0,${h} Z`} fill={`url(#${gid})`}/>
    <path d={d} fill="none" stroke={color} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>);
}

function camelKey(k){return k.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());}
function Ic({ n, size = 17, sw = 1.75 }) {
  const names = Array.isArray(n) ? n : [n];
  let Cmp = null;
  for (const name of names) {
    if (Lucide[name]) { Cmp = Lucide[name]; break; }
  }
  if (!Cmp) {
    return (<svg width={size} height={size} viewBox="0 0 24 24" style={{ flex: "none", display: "block" }} />);
  }
  return <Cmp size={size} strokeWidth={sw} style={{ flex: "none", display: "block" }} />;
}
const ic=(n,size,sw)=><Ic n={n} size={size||17} sw={sw||1.75}/>;
const I={
  hosts:ic(['Server']),
  snip:ic(['Code','CodeXml']),
  cmd:ic(['Zap','SquareTerminal','TerminalSquare']),
  log:ic(['ScrollText','FileText']),
  sync:ic(['RefreshCw']),
  key:ic(['KeyRound','Key']),
  fwd:ic(['ArrowLeftRight','ArrowRightLeft']),
  files:ic(['Files','FolderOpen']),
  gear:ic(['Settings']),
  search:ic(['Search'],15,2),
  x:ic(['X'],12,2.1),
  plus:ic(['Plus'],13,2.2),
  caret:ic(['ChevronRight'],11,2),
  file:ic(['File'],15,1.6),
  folder:ic(['Folder'],15,1.6),
  term:ic(['Terminal'],15,1.8),
  sftp:ic(['ArrowRightLeft'],15,1.8),
  sun:ic(['Sun'],18,1.7),
  moon:ic(['Moon'],18,1.7),
  cloud:ic(['Cloud'],18,1.7),
  ai:ic(['Sparkles'],18,1.7),
  split:ic(['Columns','Columns2'],16,1.7),
  monitor:ic(['Activity'],16,1.8),
  pencil:ic(['Pencil'],16,1.7),
  star:ic(['Star'],16,1.7),
  copy:ic(['Copy'],16,1.7),
  info:ic(['Info'],16,1.7),
  dup:ic(['CopyPlus'],16,1.7),
  move:ic(['FolderInput'],16,1.7),
  trash:ic(['Trash2'],16,1.7),
  dots:ic(['Ellipsis','MoreHorizontal'],16,2),
};

/* ══ 顶栏 ══════════════════════════════════════════ */
function Topbar({tabs,active,onTab,onClose,onNew,theme,onTheme,side,onToggleSide,syncProv,onOpenSync,onAI,aiOpen,
  offline=[],rec,onReconnect,onDuplicate,onCloseOthers,onCloseAll,onReorder,onOpenSftp,onRequestClose}){
  const t=useT();
  const [pop,setPop]=useState(false);
  const [xpop,setXpop]=useState(false);
  const [tctx,setTctx]=useState(null);
  const [dragId,setDragId]=useState(null);
  useEffect(()=>{
    const h=e=>{if(e.key==='Escape'){setTctx(null);setPop(false);setXpop(false);}};
    window.addEventListener('keydown',h);return ()=>window.removeEventListener('keydown',h);
  },[]);
  const label=id=>id==='sftp-nas'?'sftp · nas.local':(byId(id)?.name||id);
  const on=syncProv!==2;
  const [maxed,setMaxed]=useState(false);
  useEffect(()=>{
    let alive=true;
    isWindowMaximized().then(v=>{if(alive)setMaxed(v);});
    let unlisten=null;
    onWindowMaximized(v=>setMaxed(v)).then(fn=>{unlisten=fn;});
    return ()=>{alive=false;if(unlisten)unlisten();};
  },[]);
  const onTitlebarDown=e=>{
    if(e.button!==0)return;
    if(e.target.closest&&e.target.closest('button,a,input,textarea,select,.tab,.logo-row,.pop-scrim,.xfer-pop,.sync-pop,.tabmenu'))return;
    if(e.detail===2){toggleMaximizeWindow();return;}
    e.preventDefault();
    startDrag().catch(()=>{});
  };
  const openSync=()=>{setPop(false);onOpenSync();};
  const openCtx=(e,id)=>{
    e.preventDefault();e.stopPropagation();
    const r=document.querySelector('.win').getBoundingClientRect();
    setTctx({id,x:e.clientX-r.left,y:e.clientY-r.top});
  };
  return (
    <div className="topbar" onMouseDown={onTitlebarDown}>
      <div className="tb-left">
        <div className="logo-row" onClick={side?undefined:onToggleSide} title={side?undefined:t('展开侧边栏')}>
          <img className="logo-img" src="logo.png" alt="Charon"/>
          <span className="logo">Charon</span>
        </div>
        <button className="side-toggle" onClick={onToggleSide} title={side?t('收起侧边栏'):t('展开侧边栏')}>
          <Ic n="PanelLeft" size={17} sw={1.7}/>
        </button>
      </div>
      <div className="tabs">
        {tabs.map(id=>{
          const base=id.split('~')[0];
          const h=byId(base);
          const st=offline.includes(base)?'off':(base==='sftp-nas'?'live':(h?.status||'idle'));
          const n=tabs.filter(x=>x.split('~')[0]===base).indexOf(id);
          const nm=base==='sftp-nas'?'sftp · nas.local':((h?.name||base)+(n>0?' · '+(n+1):''));
          return (
          <button key={id} className={'tab'+(active===id?' on':'')+(dragId===id?' drag':'')}
            onClick={()=>onTab(id)} onContextMenu={e=>openCtx(e,id)}
            draggable onDragStart={()=>setDragId(id)} onDragEnd={()=>setDragId(null)}
            onDragOver={e=>e.preventDefault()}
            onDrop={e=>{e.preventDefault();if(dragId&&dragId!==id)onReorder&&onReorder(dragId,id);setDragId(null);}}
            title={nm+' · '+(st==='live'?t('在线'):st==='off'?t('离线'):t('空闲'))}>
            <span style={{color:'var(--fg-4)',display:'flex'}}>{base==='sftp-nas'?I.sftp:I.term}</span>
            <span className="nm">{nm}</span>
            <span className={'tdot '+st}/>
            <span className="x" onClick={e=>{e.stopPropagation();onClose(id)}}>{I.x}</span>
          </button>
        )})}
        <button className="tab-add" onClick={onNew} title={t('新建会话')}>{I.plus}</button>
      </div>
      <div className="tb-r">
        <div className="xfer-wrap">
          <button className={'icon-btn'+(xpop?' on':'')} onClick={()=>setXpop(v=>!v)}
            title={t('传输队列')} aria-label={t('传输队列')}>
            <Ic n={['ArrowDownUp','ArrowUpDown']} size={17} sw={1.8}/>
            <span className="xfer-badge">2</span>
          </button>
          {xpop&&<>
            <div className="pop-scrim" onClick={()=>setXpop(false)}/>
            <div className="xfer-pop" role="dialog">
              <div className="xfer-h">
                <span className="k">{t('传输队列')}</span>
                <span className="s">2 · 4.8 MB/s</span>
                <span className="sp"/>
                <button onClick={()=>setXpop(false)} title={t('关闭')}><Ic n="X" size={12} sw={2}/></button>
              </div>
              {[['cloudops-admin-panel.tar.gz','68%','12.4 MB',true],
                ['results-2026-12-02.zip','92%','4.1 MB',false]].map(([n,pc,sz,up])=>(
                <div className="xrow" key={n}>
                  <span className="ic">{up?<Ic n="Upload" size={12} sw={1.9}/>:<Ic n="Download" size={12} sw={1.9}/>}</span>
                  <span className="n">{n}</span>
                  <span className="bar"><i style={{width:pc}}/></span>
                  <span className="pc">{sz}</span>
                </div>
              ))}
              <div className="xfer-f">
                <button className="sp-btn primary" onClick={()=>{setXpop(false);onOpenSftp&&onOpenSftp();}}>
                  {t('打开 SFTP')}
                </button>
              </div>
            </div>
          </>}
        </div>
        <button className={'icon-btn'+(aiOpen?' on':'')} onClick={onAI} title={'Charon Agent'}>{I.ai}</button>
        <div className="sync-wrap">
          <button className={'icon-btn'+(pop?' on':'')} onClick={()=>setPop(p=>!p)} title={on?t('已同步'):t('未配置云同步')}>{I.cloud}</button>
          {pop&&<>
            <div className="pop-scrim" onClick={()=>setPop(false)}/>
            <div className="sync-pop" role="dialog">
              <div className="sp-hd">
                <span className="sp-t">{t('云同步')}</span>
                <span className={'sp-st'+(on?' on':'')}>{on?t('已同步'):t('未配置')}</span>
              </div>
              {on?<>
                <div className="sp-sub">{syncProv===0?'GitHub Gist · Charon/config':'WebDAV · Charon/sync'}</div>
                <div className="sp-rows">
                  <div className="sp-r"><span>{t('最近同步')}</span><span className="v">{t('2 分钟前')}</span></div>
                  <div className="sp-r"><span>{syncProv===0?'Gist ID':t('服务地址')}</span><span className="v">{syncProv===0?'9f2c…a41':'dav.charon.studio'}</span></div>
                  <div className="sp-r"><span>{t('端到端加密')}</span><span className="v">{t('已开启')}</span></div>
                </div>
                <div className="sp-acts">
                  <button className="sp-btn" onClick={()=>setPop(false)}>{t('立即同步')}</button>
                  <button className="sp-btn primary" onClick={openSync}>{t('云同步设置')}</button>
                </div>
              </>:<>
                <div className="sp-sub">{t('尚未配置云同步，主机与密钥仅保存在本机。')}</div>
                <div className="sp-acts">
                  <button className="sp-btn primary" onClick={openSync}>{t('配置云同步')}</button>
                </div>
              </>}
            </div>
          </>}
        </div>
        <button className="icon-btn" onClick={onTheme} title={theme==='dark'?t('切换到浅色'):t('切换到深色')}>
          {theme==='dark'?I.sun:I.moon}
        </button>
        <div className="wbtns">
          <button className="wbtn" title={t('最小化')} onClick={minimizeWindow}>
            <Ic n="Minus" size={17} sw={1.7}/>
          </button>
          <button className="wbtn" title={t(maxed?'还原':'最大化')} onClick={toggleMaximizeWindow}>
            <Ic n={maxed?'Copy':'Square'} size={maxed?14:15} sw={1.7}/>
          </button>
          <button className="wbtn close" title={t('关闭')} onClick={onRequestClose}>
            <Ic n="X" size={17} sw={1.7}/>
          </button>
        </div>
      </div>
      {tctx&&<>
        <div className="pop-scrim" onClick={()=>setTctx(null)}/>
        <div className="tabmenu" role="menu" style={{left:tctx.x,top:tctx.y}}>
          <button className="tabmenu-i" onClick={()=>{onReconnect&&onReconnect(tctx.id);setTctx(null);}}>
            <Ic n="RefreshCw" size={13} sw={1.9}/><span>{t('重新连接')}</span>
          </button>
          <button className="tabmenu-i" onClick={()=>{onDuplicate&&onDuplicate(tctx.id);setTctx(null);}}>
            <Ic n={['CopyPlus','Copy']} size={13} sw={1.9}/><span>{t('复制会话')}</span>
          </button>
          <div className="ai-menu-sep"/>
          <button className="tabmenu-i" onClick={()=>{onCloseOthers&&onCloseOthers(tctx.id);setTctx(null);}}>
            <Ic n="X" size={13} sw={1.9}/><span>{t('关闭其他标签页')}</span>
          </button>
          <button className="tabmenu-i" onClick={()=>{onCloseAll&&onCloseAll();setTctx(null);}}>
            <Ic n={['Columns','Square']} size={13} sw={1.9}/><span>{t('关闭全部标签页')}</span>
          </button>
        </div>
      </>}
    </div>
  );
}

const NAV=[
  ['连接',[
    ['hosts','主机',I.hosts],
    ['ports','端口转发',I.fwd],
    ['sftp','SFTP 文件',I.files],
  ]],
  ['资源',[
    ['snippets','片段',I.snip],
    ['cmds','快捷命令',I.cmd],
    ['keys','密钥',I.key],
    ['logs','日志',I.log],
  ]],
];

function Sidebar({nav,setNav,onSettings}){
  const t=useT();
  return (
    <div className="sidebar">
      <div className="nav">
        {NAV.flatMap(([,items])=>items).map(([k,l,icn])=>(
          <button key={k} className={'nav-item'+(nav===k?' on':'')} onClick={()=>setNav(k)} title={t(l)}>
            <span className="ic">{icn}</span><span>{t(l)}</span>
          </button>
        ))}
      </div>
      <div className="nav-sp"/>
      <button className="gear-btn" onClick={onSettings} title={t('设置')}>
        {I.gear}
      </button>
    </div>
  );
}

/* ══ 主机总览 ══════════════════════════════════════ */
function GroupManager({onClose,onChanged}){
  const t=useT();
  const [rows,setRows]=useState([]);
  const [name,setName]=useState('');
  const [editing,setEditing]=useState('');
  const [draft,setDraft]=useState('');
  const [err,setErr]=useState('');
  const [pending,setPending]=useState('');
  useEffect(()=>{if(!err)return;const id=setTimeout(()=>setErr(''),3000);return()=>clearTimeout(id);},[err]);
  const load=()=>listGroups().then(setRows).catch(e=>setErr(String(e)));
  useEffect(()=>{load();},[]);
  const add=async()=>{
    if(!name.trim())return;
    try{await createGroup(name);setName('');await load();onChanged&&onChanged();}catch(e){setErr(String(e));}
  };
  const saveRename=async()=>{
    if(!editing||!draft.trim())return;
    try{await renameGroup(editing,draft);setEditing('');await load();onChanged&&onChanged();}catch(e){setErr(String(e));}
  };
  const remove=async()=>{
    const n=pending; if(!n)return;
    try{await deleteGroup(n);setPending('');await load();onChanged&&onChanged();}catch(e){setErr(String(e));}
  };
  return <Modal title={t('分组管理')} onClose={onClose} width={460}
    footer={pending ? <>
      <span className="gm-confirm">{t('删除分组')}「{pending}」？{t('组内主机会移到「未分组」。')}</span>
      <span className="sp"/>
      <button className="btn quiet" onClick={()=>setPending('')}>{t('取消')}</button>
      <button className="btn danger" onClick={remove}>{t('删除')}</button>
    </> : <>
      {err&&<span className="gm-err">{err}</span>}
      <span className="sp"/>
      <button className="btn primary" onClick={onClose}>{t('完成')}</button>
    </>}>
    <div className="gm-add">
      <input className="nh-in" placeholder={t('新分组名称')} value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&add()}/>
      <button className="btn" onClick={add}>{t('添加')}</button>
    </div>
    <div className="gm-list">
      {rows.map(r=><div className="gm-row" key={r.name}>
        {editing===r.name
          ? <input className="nh-in" value={draft} autoFocus onChange={e=>setDraft(e.target.value)} onKeyDown={e=>e.key==='Enter'&&saveRename()}/>
          : <span className="gm-name">{r.name}</span>}
        <span className="gm-count">{r.count}</span>
        {editing===r.name
          ? <><button className="btn sm" onClick={saveRename}>{t('保存')}</button><button className="btn sm" onClick={()=>setEditing('')}>{t('取消')}</button></>
          : <><button className="btn sm" onClick={()=>{setEditing(r.name);setDraft(r.name);}}>{t('编辑')}</button>
              <button className="btn sm danger" onClick={()=>setPending(r.name)}>{t('删除')}</button></>}
      </div>)}
      {!rows.length&&<div className="gm-empty">{t('还没有分组')}</div>}
    </div>
  </Modal>;
}

function HostsPage({onOpen,onDrawer,onMenu,onNewHost,active,onGroupsChanged,onMove}){
  const t=useT();const lg=useLang();
  const [q,setQ]=useState('');
  const [sel,setSel]=useState(null);
  const [filter,setFilter]=useState('all');
  const [mode,setMode]=useState('grid');
  const [more,setMore]=useState(false);
  const [dragId,setDragId]=useState(null);
  const dragRef=useRef(null);
  const [gm,setGm]=useState(false);
  const [hint,setHint]=useState('');
  const match=h=>{
    if(q&&!(h.name+h.ip+h.user+(h.tag||'')+h.group).toLowerCase().includes(q.toLowerCase())) return false;
    if(filter==='online'&&h.status!=='live') return false;
    if(filter==='offline'&&h.status==='live') return false;
    return true;
  };
  const groups=GROUPS.map(g=>({...g,hs:g.hosts.filter(match)})).filter(g=>g.hs.length);
  const total=ALL.length, online=ALL.filter(h=>h.status==='live').length;
  const dlabel=ts=>{
    const d=new Date(String(ts||'').replace(' ','T'));
    if(isNaN(d.getTime())) return t('更早');
    const n=new Date(), y=new Date(); y.setDate(n.getDate()-1);
    const same=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
    if(same(d,n)) return t('今天');
    if(same(d,y)) return t('昨天');
    return lg==='en'?`${d.getMonth()+1}/${d.getDate()}`:`${d.getMonth()+1}月${d.getDate()}日`;
  };

  return (
    <div className="page" onClick={()=>setSel(null)}>
      <div className="phead">
        <div>
          <div className="t">{t('全部主机')}</div>
          <div className="s">{lg==='en'?`${total} hosts · ${online} online`:`${total} 台主机，${online} 台在线`}</div>
        </div>
        <div className="r">
          <div className="hmore-wrap">
            <button className="icon-btn" title={t('更多')} onClick={()=>setMore(v=>!v)}>
              <Ic n={['Ellipsis','MoreHorizontal']} size={17} sw={1.8}/>
            </button>
            {more&&<><div className="hmenu-scrim" onClick={()=>setMore(false)}/>
              <div className="hmenu">
                <button onClick={()=>{setMore(false);setGm(true);}}><Ic n="Folder" size={14} sw={1.9}/>{t('分组管理')}</button>
                <button disabled title={t('即将上线')}><Ic n="Download" size={14} sw={1.9}/>{t('导入')}<span className="hm-soon">{t('即将上线')}</span></button>
                <button disabled title={t('即将上线')}><Ic n="Eye" size={14} sw={1.9}/>{t('隐私模式')}<span className="hm-soon">{t('即将上线')}</span></button>
              </div></>}
          </div>
          <button className="btn primary" onClick={onNewHost}>{I.plus} {t('新建主机')}</button>
        </div>
      </div>
      {hint&&<div className="toast" onClick={()=>setHint('')}>{hint}</div>}

      <div className="toolbar">
        <div className="tsearch">
          {I.search}
          <input placeholder={t('搜索名称、IP 或标签')} value={q} onChange={e=>setQ(e.target.value)}/>
        </div>
        <div className="seg">
          {[['all','全部'],['online','在线'],['offline','离线']].map(([k,l])=>(
            <button key={k} className={filter===k?'on':''} onClick={()=>setFilter(k)}>{t(l)}</button>
          ))}
        </div>
        <div className="tool-r">
          <button className="icon-btn" title={t('排序')}>
            <Ic n="ArrowUpDown" size={16} sw={1.8}/>
          </button>
          <button className={'icon-btn'+(mode==='grid'?' on':'')} title={t('卡片视图')} onClick={()=>setMode('grid')}
            style={mode==='grid'?{background:'var(--hover)',color:'var(--fg)'}:{}}>
            <Ic n="LayoutGrid" size={16} sw={1.7}/>
          </button>
          <button className={'icon-btn'+(mode==='list'?' on':'')} title={t('列表视图')} onClick={()=>setMode('list')}
            style={mode==='list'?{background:'var(--hover)',color:'var(--fg)'}:{}}>
            <Ic n="List" size={16} sw={1.8}/>
          </button>
        </div>
      </div>

      {groups.length===0 && <div className="empty">{t('没有匹配的主机')}</div>}

      {groups.map(g=>(
        <div key={g.name} className="grp2">
          <div className="grp2-h">
            <span className="nm">{t(g.name)}</span>
            <span className="n">{g.hs.filter(h=>h.status==='live').length}/{g.hs.length} {lg==='en'?'online':'在线'}</span>
          </div>
          {mode==='grid' ? (
            <div className="hgrid">
              {g.hs.map(h=>(
                <div key={h.id} className={'hcard'+(sel===h.id?' on':'')+(dragId===h.id?' dragging':'')}
                  draggable
                  onDragStart={e=>{dragRef.current=h.id;setDragId(h.id);e.dataTransfer.setData('text/plain',h.id);e.dataTransfer.effectAllowed='move';}}
                  onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='move';}}
                  onDrop={e=>{e.preventDefault();e.stopPropagation();const from=e.dataTransfer.getData('text/plain')||dragRef.current;dragRef.current=null;setDragId(null);if(from&&from!==h.id)onMove&&onMove(from,h.id);}}
                  onDragEnd={()=>{dragRef.current=null;setDragId(null);}}
                  onPointerDown={e=>{if(e.button!==0||e.target.closest('button,a,input,select,textarea'))return;dragRef.current=h.id;setDragId(h.id);}}
                  onPointerEnter={e=>{if(dragRef.current&&dragRef.current!==h.id&&e.buttons===1){onMove&&onMove(dragRef.current,h.id);dragRef.current=null;setDragId(null);}}}
                  onPointerUp={()=>{dragRef.current=null;setDragId(null);}}
                  onPointerLeave={e=>{if(e.buttons===0){dragRef.current=null;setDragId(null);}}}
                  onClick={e=>{e.stopPropagation();setSel(h.id);}}
                  onDoubleClick={e=>{e.stopPropagation();onOpen(h.id);}}
                  onContextMenu={e=>{e.preventDefault();setSel(h.id);onMenu(h,e)}}>
                  <div className="chipicon"><OsIcon os={h.os}/></div>
                  <div className="mid">
                    <div className="nmdot">
                      <span className={'dot '+h.status}/>
                      <span className="nm">{h.name}</span>
                    </div>
                    <div className="addr">
                      <span>{h.user}@{h.ip}</span>
                    </div>
                  </div>
                  <button className="go" onClick={e=>{e.stopPropagation();onOpen(h.id);}}>{t('连接')}</button>
                </div>
              ))}
            </div>
          ) : (
            <div className="hlist">
              {(()=>{let last='';return g.hs.map(h=>{const d=dlabel(h.updatedAt);const show=d!==last;last=d;return (
                <React.Fragment key={h.id}>
                  {show&&<div className="hdate">{d}</div>}
                  <div className="hl" onClick={e=>{e.stopPropagation();setSel(h.id);}}
                  onDoubleClick={e=>{e.stopPropagation();onOpen(h.id);}}
                  onContextMenu={e=>{e.preventDefault();setSel(h.id);onMenu(h,e)}}>
                  <span className="nm">{h.name}</span>
                  <span className="addr">{h.user}@{h.ip}</span>
                  <span className="lat">{h.status==='off'?'—':h.lat+' ms'}</span>
                  <span className="st">
                    <span className={'dot '+h.status}/>{h.status==='live'?'在线':'离线'}
                  </span>
                  </div>
                </React.Fragment>
              );});})()}
            </div>
          )}
        </div>
      ))}
      {gm&&<GroupManager onClose={()=>setGm(false)} onChanged={onGroupsChanged}/>}
    </div>
  );
}

/* ══ 终端 ══════════════════════════════════════════ */
const TERMS={
  'web-01':(<>
    <div className="tl dim">Last login: Wed Dec  3 09:14:02 2026 from 10.24.8.2</div>
    <div className="tl">&nbsp;</div>
    <div className="tl"><span className="pr">root@web-01<span className="pth">:~#</span></span> systemctl status nginx</div>
    <div className="tl"><span className="ok">●</span> nginx.service — A high performance web server</div>
    <div className="tl">     Loaded: <span className="dim">loaded (/lib/systemd/system/nginx.service; enabled)</span></div>
    <div className="tl">     Active: <span className="ok">active (running)</span> since 2026-10-21 03:12 UTC</div>
    <div className="tl">   Main PID: 1187 (nginx)</div>
    <div className="tl">     Memory: 42.1M</div>
    <div className="tl">&nbsp;</div>
    <div className="tl"><span className="pr">root@web-01<span className="pth">:~#</span></span> <span className="cursor"/></div>
  </>),
  'db':(<>
    <div className="tl dim">Last login: Wed Dec  3 08:02:19 2026 from 10.24.8.2</div>
    <div className="tl">&nbsp;</div>
    <div className="tl"><span className="pr">root@db-primary<span className="pth">:~#</span></span> psql -U ferry -d analytics -c "select count(*) from events;"</div>
    <div className="tl">   count</div>
    <div className="tl">─────────</div>
    <div className="tl"> 48,231,907</div>
    <div className="tl dim">(1 row)</div>
    <div className="tl">&nbsp;</div>
    <div className="tl"><span className="pr">root@db-primary<span className="pth">:~#</span></span> <span className="cursor"/></div>
  </>),
};

function MSPark({data,h=44,color='var(--cu)',area=false,uid='gsp',dot=false,name='CPU',unit='%'}){
  const t=useT();
  const w=240;
  const vals=data.length?data:[0,0];
  const max=Math.max(...vals),min=Math.min(...vals),rx=(max-min)||1;
  const pts=vals.map((v,i)=>[(i/(vals.length-1))*w,h-((v-min)/rx)*(h-8)-4]);
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const last=pts[pts.length-1];
  const [hover,setHover]=useState(null);
  const idx=hover==null?null:Math.max(0,Math.min(vals.length-1,hover));
  const hp=idx==null?null:pts[idx];
  const move=e=>{
    const r=e.currentTarget.getBoundingClientRect();
    if(!r.width)return;
    setHover(Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*(vals.length-1)));
  };
  return (
    <div className="mwrap" style={{height:h}} onMouseMove={move} onMouseLeave={()=>setHover(null)}>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{display:'block'}}>
        {area&&<defs>
          <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".20"/>
            <stop offset="1" stopColor={color} stopOpacity="0"/>
          </linearGradient>
        </defs>}
        {area&&<path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${uid})`}/>}
        <path d={d} fill="none" stroke={color} strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
        {hp&&<>
          <line x1={hp[0]} y1="0" x2={hp[0]} y2={h} stroke="var(--fg-4)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke"/>
          <circle cx={hp[0]} cy={hp[1]} r="3.4" fill={color} stroke="var(--card)" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/>
        </>}
      </svg>
      {dot&&<span className="edot" style={{top:(last[1]/h*100)+'%',background:color}}/>}
      {hp&&<div className="mtip" style={{left:`${Math.max(14,Math.min(86,(hp[0]/w)*100))}%`}}>
        <i>{name}</i><b>{Number(vals[idx].toFixed(1))}{unit}</b><span>{t('样本')} {idx+1}</span>
      </div>}
    </div>
  );
}

function MHist({data,h=78,label,uid='gsp-mem'}){
  const w=240,min=Math.min(...data),max=Math.max(...data),rx=(max-min)||1;
  const pts=data.map((v,i)=>[(i/(data.length-1))*w,h-10-((v-min)/rx)*(h-26)]);
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const last=pts[pts.length-1];
  return (
    <div className="mhist" style={{height:h}}>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{display:'block'}}>
        <defs><linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--cu)" stopOpacity=".26"/>
          <stop offset="1" stopColor="var(--cu)" stopOpacity=".02"/>
        </linearGradient></defs>
        <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${uid})`}/>
        <line x1="0" y1={h-14} x2={w} y2={h-14} stroke="var(--line-2)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>
        <path d={d} fill="none" stroke="var(--cu)" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      <span className="hlab">{label}</span>
      <span className="hdot" style={{top:(last[1]/h*100)+'%'}}/>
    </div>
  );
}

const UBU_PATH="M17.61.455a3.41 3.41 0 0 0-3.41 3.41 3.41 3.41 0 0 0 3.41 3.41 3.41 3.41 0 0 0 3.41-3.41 3.41 3.41 0 0 0-3.41-3.41zM12.92.8C8.923.777 5.137 2.941 3.148 6.451a4.5 4.5 0 0 1 .26-.007 4.92 4.92 0 0 1 2.585.737A8.316 8.316 0 0 1 12.688 3.6 4.944 4.944 0 0 1 13.723.834 11.008 11.008 0 0 0 12.92.8zm9.226 4.994a4.915 4.915 0 0 1-1.918 2.246 8.36 8.36 0 0 1-.273 8.303 4.89 4.89 0 0 1 1.632 2.54 11.156 11.156 0 0 0 .559-13.089zM3.41 7.932A3.41 3.41 0 0 0 0 11.342a3.41 3.41 0 0 0 3.41 3.409 3.41 3.41 0 0 0 3.41-3.41 3.41 3.41 0 0 0-3.41-3.41zm2.027 7.866a4.908 4.908 0 0 1-2.915.358 11.1 11.1 0 0 0 7.991 6.698 11.234 11.234 0 0 0 2.422.249 4.879 4.879 0 0 1-.999-2.85 8.484 8.484 0 0 1-.836-.136 8.304 8.304 0 0 1-5.663-4.32zm11.405.928a3.41 3.41 0 0 0-3.41 3.41 3.41 3.41 0 0 0 3.41 3.41 3.41 3.41 0 0 0 3.41-3.41 3.41 3.41 0 0 0-3.41-3.41z";
function Ubu({size=21}){
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{display:'block'}}>
      <path d={UBU_PATH} fill="#E95420"/>
    </svg>
  );
}

const PROCS=[
  ['node','378325','root','0.2','134.2 MiB'],
  ['top','1803487','root','0.1','3.6 MiB'],
  ['sshd','3474565','root','0.1','11.6 MiB'],
  ['systemd','1','root','0.0','11.8 MiB'],
  ['kthreadd','2','root','0.0','—'],
  ['rcu_gp','3','root','0.0','—'],
  ['rcu_par_gp','4','root','0.0','—'],
];
const PORTS=[
  [':22','sshd','2'],[':80','nginx','6'],[':443','nginx','6'],[':6379','redis','1'],
];

const PANES=[['监控','Activity'],['SFTP',['FolderOpen','Folder']],['AI','Sparkles'],['Docker',['Box','Package']],
  ['快捷指令','Zap'],['历史命令',['History','Clock']]];
const PANE_IC=Object.fromEntries(PANES.map(([n,ic])=>[n,ic]));
const AIMODELS=['Claude Sonnet','Claude Haiku','Claude Opus','本地 · Ollama'];
const HIST=[
  ['09:14','systemctl status nginx','web-01'],
  ['09:02','psql -U ferry -d analytics','db-primary'],
  ['08:47','tail -f /var/log/nginx/error.log','web-01'],
  ['08:31','docker compose pull && up -d','web-01'],
  ['08:12','du -h --max-depth=1 / | sort -rh','web-01'],
  ['07:58','last -n 20','db-primary'],
];

function inlineMarkdown(text){
  const parts=[];
  const re=/(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last=0,m;
  while((m=re.exec(text))){
    if(m.index>last) parts.push(text.slice(last,m.index));
    if(m[0].startsWith('**')) parts.push(<strong key={parts.length}>{m[0].slice(2,-2)}</strong>);
    else parts.push(<code key={parts.length}>{m[0].slice(1,-1)}</code>);
    last=m.index+m[0].length;
  }
  if(last<text.length) parts.push(text.slice(last));
  return parts;
}

function AIRich({text}){
  const chunks=String(text||'').split(/```/);
  return <>{chunks.map((chunk,i)=>{
    if(i%2===1){
      const body=chunk.replace(/^[a-zA-Z0-9_+-]*\n/,'');
      return <pre key={i}><code>{body.replace(/\n$/,'')}</code></pre>;
    }
    const lines=chunk.split('\n');
    const out=[];let list=null;
    const flush=()=>{if(list){out.push(<ul key={'u'+out.length}>{list}</ul>);list=null;}};
    lines.forEach((line,j)=>{
      if(/^\s*[-*]\s+/.test(line)){
        if(!list) list=[];
        list.push(<li key={j}>{inlineMarkdown(line.replace(/^\s*[-*]\s+/,''))}</li>);
      }else{
        flush();
        if(line.trim()) out.push(<p key={j}>{inlineMarkdown(line)}</p>);
      }
    });
    flush();
    return <React.Fragment key={i}>{out}</React.Fragment>;
  })}</>;
}

function Monitor({h,onInfo,pane,setPane,onAISettings,termContext}){
  const t=useT();
  const layer=document.querySelector('.win')||document.body;
  const [pmenu,setPmenu]=useState(false);
  const [mm,setMm]=useState(false);
  const [model,setModel]=useState(null);
  const [ai,setAi]=useState({configured:false,baseUrl:'https://api.openai.com/v1',model:'gpt-4o-mini',hasKey:false});
  const [aiCfg,setAiCfg]=useState(null);
  const aiReq=useRef('');
  const [ran,setRan]=useState(null);
  const [danger,setDanger]=useState(null);
  const risky=c=>/rm\s+-|prune|systemctl\s+restart|reboot|shutdown|drop\s+table|truncate|kill\s+-9/i.test(c);
  const runCmd=(name,cmd)=>{ if(risky(cmd)) setDanger({name,cmd}); else setRan(name); };
  useEffect(()=>{ if(!ran) return; const id=setTimeout(()=>setRan(null),1600); return ()=>clearTimeout(id); },[ran]);
  const [tab,setTab]=useState('overview');
  const [procs,setProcs]=useState([]);
  const [netInfo,setNetInfo]=useState({interfaces:[],ports:[]});
  const [prodErr,setProdErr]=useState('');
  const [netErr,setNetErr]=useState('');
  const [msgs,setMsgs]=useState([]);
  const [q,setQ]=useState('');
  const [stream,setStream]=useState(false);
  const aiTimer=useRef(null);
  const aiScroll=useRef(null);
  useEffect(()=>{
    const el=aiScroll.current;
    if(el) el.scrollTop=el.scrollHeight;
  },[msgs]);
  useEffect(()=>{
    aiStatus().then(s=>{setAi(s);setModel(s.model);}).catch(()=>{});
  },[]);
  useEffect(()=>{
    if(pane==='AI') aiStatus().then(s=>{setAi(s);setModel(s.model);}).catch(()=>{});
  },[pane]);
  useEffect(()=>{
    const refresh=()=>aiStatus().then(s=>{setAi(s);setModel(s.model);}).catch(()=>{});
    window.addEventListener('charon:ai-config',refresh);
    return ()=>window.removeEventListener('charon:ai-config',refresh);
  },[]);
  useEffect(()=>{
    let alive=true; const offs=[];
    onAiChunk(e=>{
      if(e.requestId!==aiReq.current)return;
      setMsgs(m=>{const c=[...m];const last=c[c.length-1];if(last&&last.r==='a')c[c.length-1]={...last,t:last.t+e.text};return c;});
    }).then(u=>alive?offs.push(u):u());
    onAiDone(id=>{
      if(id!==aiReq.current)return;
      setStream(false);
      setMsgs(m=>{const c=[...m];const last=c[c.length-1];if(last&&last.r==='a')c[c.length-1]={...last,s:false};return c;});
    }).then(u=>alive?offs.push(u):u());
    onAiError(e=>{
      if(e.requestId!==aiReq.current)return;
      setStream(false);
      setMsgs(m=>{const c=[...m];const last=c[c.length-1];if(last&&last.r==='a')c[c.length-1]={...last,t:(last.t?last.t+'\n':'')+e.message,s:false};return c;});
    }).then(u=>alive?offs.push(u):u());
    return ()=>{alive=false;offs.forEach(u=>u());};
  },[]);
  useEffect(()=>()=>{if(aiTimer.current) clearInterval(aiTimer.current);},[]);
  const stopStream=()=>{
    if(aiReq.current) aiCancel(aiReq.current).catch(()=>{});
    setStream(false);
    setMsgs(m=>{
      const c=[...m];const last=c[c.length-1];
      if(last&&last.r==='a')c[c.length-1]={...last,s:false};
      return c;
    });
  };
  const send=async(text)=>{
    const body=(text||'').trim();
    if(!body||stream) return;
    if(!ai.configured){
      onAISettings&&onAISettings();
      return;
    }
    const context=[];
    if(termContext?.selection?.trim()) context.push(`[选中内容]\n${termContext.selection.trim()}`);
    if(termContext?.visible?.trim()) context.push(`[当前终端可见内容]\n${termContext.visible.trim()}`);
    const payload=context.length?`${body}\n\n---\n${context.join('\n\n')}`:body;
    const prior=[...msgs,{r:'u',t:body}];
    setQ('');
    setMsgs([...prior,{r:'a',t:'',s:true}]);
    setStream(true);
    try{
      const req=await aiChat(prior.filter(m=>m.t).map((m,i)=>({role:m.r==='u'?'user':'assistant',content:m.r==='u'&&i===prior.length-1?payload:m.t})));
      aiReq.current=req;
    }catch(e){
      setStream(false);
      setMsgs(m=>{const c=[...m];const last=c[c.length-1];if(last&&last.r==='a')c[c.length-1]={...last,t:String(e),s:false};return c;});
    }
  };
  const saveAi=async()=>{
    if(!aiCfg)return;
    try{
      const provider=ai?.providers?.find(p=>p.id===ai.activeId);
      const s=await aiSaveConfig(ai?.activeId||undefined, provider?.name||'Charon Agent', provider?.vendor||'custom', aiCfg.baseUrl,aiCfg.model,aiCfg.apiKey);
      setAi(s);setModel(s.model);setAiCfg(null);
    }catch(e){setAiCfg({...aiCfg,err:String(e)});}
  };
  const [openCpu,setOpenCpu]=useState(false);
  const [openMem,setOpenMem]=useState(false);
  const [stats,setStats]=useState(null);
  const [statsErr,setStatsErr]=useState('');
  const [hist,setHist]=useState({cpu:[],mem:[],net:[],disk:[]});
  const [rates,setRates]=useState({rx:0,tx:0});
  const prevNet=useRef(null);
  const [sfPath,setSfPath]=useState('');
  const [sfRows,setSfRows]=useState([]);
  const [sfSel,setSfSel]=useState(null);
  const [sfQ,setSfQ]=useState('');
  const [sfLoading,setSfLoading]=useState(false);
  const [sfErr,setSfErr]=useState('');
  const [sfMsg,setSfMsg]=useState('');
  const [sfBusy,setSfBusy]=useState(false);
  const [sfName,setSfName]=useState(null);
  const [sfVal,setSfVal]=useState('');
  const [sfPathEdit,setSfEdit]=useState('');
  const [sfClip,setSfClip]=useState(null);
  const [sfEditFile,setSfEditFile]=useState(null);
  const [sfEditText,setSfEditText]=useState('');
  const [sfEditBusy,setSfEditBusy]=useState(false);
  const sfReq=useRef(0);
  const sfParent=p=>{
    const v=(p||'').replace(/[\\/]+$/,'');
    if(!v||v==='/'||/^[A-Za-z]:$/.test(v))return '/';
    const i=Math.max(v.lastIndexOf('/'),v.lastIndexOf('\\'));
    return i<=0?'/':v.slice(0,i);
  };
  const sfJoin=(p,n)=>{
    const b=(p||'').replace(/[\\/]+$/,'');
    return (!b||b==='/') ? '/'+n : b+'/'+n;
  };
  const sfLoad=async(p)=>{
    if(!h?.id)return;
    const req=++sfReq.current;
    setSfLoading(true);setSfErr('');
    try{
      const l=await sftpList(h.id,p||undefined);
      if(req!==sfReq.current)return;
      setSfPath(l.path);setSfRows(l.entries||[]);setSfSel(null);
    }catch(e){
      if(req!==sfReq.current)return;
      setSfErr(String(e&&e.message?e.message:e));setSfRows([]);
    }finally{if(req===sfReq.current)setSfLoading(false);}
  };
  useEffect(()=>{setSfEdit(sfPath||'/');},[sfPath]);
  useEffect(()=>{sfReq.current++;setSfPath('');setSfRows([]);setSfSel(null);setSfErr('');setSfQ('');setSfMsg('');},[h?.id]);
  useEffect(()=>{if(pane==='SFTP'&&h?.id)sfLoad(undefined);},[pane,h?.id]);
  const sfUpload=async()=>{
    if(!h?.id||sfBusy)return;
    try{
      const f=await sftpPickUpload(); if(!f)return;
      setSfBusy(true);setSfMsg(t('正在上传…'));
      await sftpUpload(h.id,f,sfPath||'.');
      setSfMsg(t('上传完成')); await sfLoad(sfPath||undefined);
    }catch(e){setSfMsg(String(e&&e.message?e.message:e));}
    finally{setSfBusy(false);}
  };
  const sfDownload=async(entry=sfSel)=>{
    if(!h?.id||!entry||entry.kind==='dir'||sfBusy)return;
    try{
      const dest=await sftpPickDownload(entry.name); if(!dest)return;
      setSfBusy(true);setSfMsg(t('正在下载…'));
      await sftpDownload(h.id,entry.path,dest);
      setSfMsg(t('下载完成'));
    }catch(e){setSfMsg(String(e&&e.message?e.message:e));}
    finally{setSfBusy(false);}
  };
  const sfSubmit=async()=>{
    if(!h?.id||!sfName||!sfVal.trim())return;
    try{
      setSfBusy(true);
      if(sfName==='mkdir') await sftpMkdir(h.id,sfJoin(sfPath,sfVal.trim()));
      else if(sfSel) await sftpRename(h.id,sfSel.path,sfJoin(sfParent(sfSel.path),sfVal.trim()));
      setSfName(null);await sfLoad(sfPath||undefined);
    }catch(e){setSfMsg(String(e&&e.message?e.message:e));}
    finally{setSfBusy(false);}
  };
  const sfCopy=()=>{if(sfSel){setSfClip({kind:'copy',path:sfSel.path,name:sfSel.name});setSfMsg(t('已复制'));}};
  const sfCut=()=>{if(sfSel){setSfClip({kind:'cut',path:sfSel.path,name:sfSel.name});setSfMsg(t('已剪切'));}};
  const sfPaste=async()=>{
    if(!h?.id||!sfClip||sfBusy)return;
    try{
      setSfBusy(true);
      const to=sfJoin(sfPath,sfClip.name);
      if(sfClip.kind==='cut') await sftpRename(h.id,sfClip.path,to);
      else await sftpCopy(h.id,sfClip.path,to);
      setSfClip(null);setSfMsg(t('已粘贴'));await sfLoad(sfPath||undefined);
    }catch(e){setSfMsg(String(e&&e.message?e.message:e));}
    finally{setSfBusy(false);}
  };
  const sfOpenEdit=async()=>{
    if(!h?.id||!sfSel||sfSel.kind==='dir')return;
    try{
      setSfMsg(t('正在读取文件…'));
      const text=await sftpReadText(h.id,sfSel.path);
      setSfEditFile(sfSel);setSfEditText(text);setSfMsg('');
    }catch(e){setSfMsg(String(e&&e.message?e.message:e));}
  };
  const sfSaveEdit=async()=>{
    if(!h?.id||!sfEditFile||sfEditBusy)return;
    try{
      setSfEditBusy(true);
      await sftpWriteText(h.id,sfEditFile.path,sfEditText);
      setSfEditFile(null);setSfEditText('');setSfMsg(t('已保存'));
      await sfLoad(sfPath||undefined);
    }catch(e){setSfMsg(String(e&&e.message?e.message:e));}
    finally{setSfEditBusy(false);}
  };
  useEffect(()=>{
    if(!h?.id){setStats(null);setHist({cpu:[],mem:[],net:[],disk:[]});setRates({rx:0,tx:0});prevNet.current=null;return;}
    if(pane!=='监控')return;
    let alive=true;
    const load=async()=>{
      try{
        const s=await monitorStats(h.id);
        if(!alive)return;
        const prev=prevNet.current;
        const rx=prev?Math.max(0,(s.netRx-prev.rx)*1024*1024*1024/3/1024):0;
        const tx=prev?Math.max(0,(s.netTx-prev.tx)*1024*1024*1024/3/1024):0;
        prevNet.current={rx:s.netRx,tx:s.netTx};
        setRates({rx,tx});
        setStats(s);setStatsErr('');
        setHist(v=>({cpu:[...v.cpu,s.cpu].slice(-90),mem:[...v.mem,s.memPercent].slice(-90),net:[...v.net,rx].slice(-90),disk:[...v.disk,s.diskPercent].slice(-90)}));
      }catch(e){if(alive)setStatsErr(String(e));}
    };
    load();
    const id=setInterval(load,3000);
    return ()=>{alive=false;clearInterval(id);};
  },[pane,h?.id]);
  useEffect(()=>{
    if(pane!=='监控'||!h?.id){setProcs([]);setNetInfo({interfaces:[],ports:[]});return;}
    if(tab!=='process'&&tab!=='network')return;
    let alive=true; let timer=null;
    const load=async()=>{
      try{
        if(tab==='process'){
          const rows=await monitorProcesses(h.id);
          if(!alive)return; setProcs(rows); setProdErr('');
        }else{
          const info=await monitorNetwork(h.id);
          if(!alive)return; setNetInfo(info); setNetErr('');
        }
      }catch(e){
        if(!alive)return;
        if(tab==='process')setProdErr(String(e)); else setNetErr(String(e));
      }
      if(alive)timer=setTimeout(load,5000);
    };
    load();
    return ()=>{alive=false;if(timer)clearTimeout(timer);};
  },[pane,h?.id,tab]);
  const S=stats||{cpu:0,memUsed:0,memTotal:0,memPercent:0,memCache:0,memBuffers:0,memAvailable:0,load1:0,load5:0,load15:0,diskUsed:0,diskTotal:0,diskPercent:0,netRx:0,netTx:0,uptime:'—',kernel:'',cpuModel:'',cores:0,osName:''};
  const mib=(g)=>Math.round((Number(g)||0)*1024);
  const memTotal=Math.max(Number(S.memTotal)||0,0.01);
  const memRaw=[['used',Number(S.memUsed)||0,'var(--cu)'],['cache',Number(S.memCache)||0,'#6E8CA6'],['buffer',Number(S.memBuffers)||0,'#8B9099']];
  const memSum=memRaw.reduce((a,x)=>a+x[1],0);
  const memScale=memSum>memTotal?memTotal/memSum:1;
  const memSeg=memRaw.map(([k,v,c])=>[k,(v*memScale/memTotal*100),c]);
  const [dk,setDk]=useState([]);
  const [dkLoading,setDkLoading]=useState(false);
  const [dkErr,setDkErr]=useState('');
  const [dkMsg,setDkMsg]=useState('');
  const [dkLogs,setDkLogs]=useState(null);
  const [dkConfirm,setDkConfirm]=useState(null);
  const loadDocker=async()=>{
    if(!h?.id){setDk([]);return;}
    setDkLoading(true);setDkErr('');
    try{setDk(await dockerList(h.id));}
    catch(e){setDk([]);setDkErr(String(e));}
    finally{setDkLoading(false);}
  };
  useEffect(()=>{ if(pane==='Docker') loadDocker(); },[pane,h?.id]);
  const runDocker=async(c,action)=>{
    if(!h?.id)return;
    setDkConfirm(null);setDkMsg('正在'+t(action==='stop'?'停止容器':action==='start'?'启动容器':'重启容器')+'…');
    try{
      await dockerAction(h.id,c.id,action);
      setDkMsg('');await loadDocker();
    }catch(e){setDkErr(String(e));setDkMsg('');}
  };
  const openLogs=async(c)=>{
    if(!h?.id)return;
    setDkLogs({name:c.name,text:'加载中…'});
    try{const text=await dockerLogs(h.id,c.id,300);setDkLogs({name:c.name,text:text||'(暂无日志)'});}
    catch(e){setDkLogs({name:c.name,text:String(e)});}
  };
  const dkRunning=dk.filter(c=>c.state==='running').length;
  const cpu=hist.cpu.length?hist.cpu:[0,0];
  const net=hist.net.length?hist.net:[0,0];
  const disk=hist.disk.length?hist.disk:[0,0];
  const sfSize=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GiB':n>=1048576?(n/1048576).toFixed(1)+' MiB':n>=1024?(n/1024).toFixed(1)+' KiB':(n||0)+' B';
  const sfView=sfRows.filter(e=>!sfQ.trim()||e.name.toLowerCase().includes(sfQ.trim().toLowerCase()));
  return (
    <aside className="side">
      {danger&&createPortal(<DangerModal name={danger.name} cmd={danger.cmd}
        onCancel={()=>setDanger(null)}
        onConfirm={()=>{setRan(danger.name);setDanger(null);}}/>,layer)}
      <div className={'mon-h'+(pane==='AI'?' ai':'')}>
        <button className={'mtitle'+(pmenu?' on':'')} onClick={()=>setPmenu(v=>!v)}>
          <Ic n={pane==='AI'?'Sparkles':(PANE_IC[pane]||'Activity')} size={15} sw={1.8}/>
          <span>{pane==='AI'?'Charon Agent':t(pane)}</span>
          <Ic n="ChevronDown" size={12} sw={2.2}/>
        </button>
        <span className="sp"/>
        {pane==='AI'&&<>
          <button className="ib" title={t('重新生成')}><Ic n="RotateCcw" size={13} sw={1.9}/></button>
          <button className="ib" title={t('导出对话')}><Ic n={['Download','ArrowDownToLine']} size={13} sw={1.9}/></button>
          <button className="ib" title={t('历史记录')}><Ic n="History" size={13} sw={1.9}/></button>
          <button className="ib" title={t('新对话')}><Ic n="Plus" size={14} sw={2}/></button>
        </>}
        {pmenu&&<div className="pmenu">
          {PANES.map(([n,icn])=>(
            <button key={n} className={pane===n?'on':''} onClick={()=>{setPane(n);setPmenu(false);}}>
              <Ic n={icn} size={14} sw={1.8}/><span>{n==='AI'?'Charon Agent':n}</span>
            </button>
          ))}
        </div>}
      </div>

      <div className="side-scroll" key={pane}>
      {pane==='监控'&&<>
      <div className="mon-host">
        <div className="badge"><OsIcon os={h.os} size={21}/></div>
        <div style={{flex:1,minWidth:0}}>
          <button className="hn" onClick={()=>onInfo&&onInfo({...h,stats:stats||null})}>{h.name}<Ic n="ChevronRight" size={13} sw={2.2}/></button>
          <div className="hs">{S.osName||OS_NAME[osKey(h.os)]||'Linux'} · {S.cores||1} {t('核')}</div>
          <div className="hm">{h.ip} · {t('运行')} {S.uptime||'—'}{statsErr?' · '+t('实时数据不可用'):''}</div>
        </div>
      </div>

      <div className="mon-tabs">
        <div className="mseg">
          {[['overview','概览'],['process','进程'],['network','网络']].map(([key,label])=>(
            <button key={key} className={tab===key?'on':''} onClick={()=>setTab(key)}>{t(label)}</button>
          ))}
        </div>
      </div>

      {tab==='overview'&&<>
        <div className="mcard">
          <div className="mc-h"><span className="k">CPU</span><span className="v">{S.cpu}<small>%</small></span></div>
          <div className="mspark">
            <span className="dash" style={{top:'52%'}}/>
            <span className="dashk" style={{top:'calc(52% - 13px)'}}>50%</span>
            <MSPark data={cpu} area uid="gsp-cpu" dot name={t('CPU')}/>
          </div>
          <div className="mstats">
            <div><div className="l">{t('用户 / 系统')}</div><div className="n">{Math.round(S.cpu*0.4)}% / {Math.round(S.cpu*0.6)}%</div></div>
            <div><div className="l">{t('I/O 等待')}</div><div className="n">0.0%</div></div>
            <div><div className="l">{t('负载 (1/5/15m)')}</div><div className="n">{S.load1.toFixed(2)} · {S.load5.toFixed(2)} · {S.load15.toFixed(2)}</div></div>
          </div>
          <div className="mtrack"><i style={{width:`${Math.min(100,S.cpu)}%`}}/></div>
          {openCpu&&<div className="msec">
            <div className="mdiv"/>
            <div className="mgrid2">
              <div className="mgi"><div className="l"><i style={{background:'var(--cu)'}}/>用户态</div><b>0.0%</b></div>
              <div className="mgi"><div className="l"><i style={{background:'#7FB2E5'}}/>系统态</div><b>0.6%</b></div>
              <div className="mgi"><div className="l"><i style={{background:'#8B9099'}}/>I/O 等待</div><b>0.0%</b></div>
              <div className="mgi"><div className="l"><i style={{background:'#B9BDC4'}}/>偷取</div><b>0.0%</b></div>
            </div>
            <div className="mdiv"/>
            <div className="msect-h">平均负载</div>
            <div className="mgrid3">
              <div><div className="l">1 分钟</div><b>{S.load1.toFixed(2)}</b><div className="s">单核 {(S.load1/Math.max(1,S.cores)).toFixed(2)}</div></div>
              <div><div className="l">5 分钟</div><b>{S.load5.toFixed(2)}</b><div className="s">单核 {(S.load5/Math.max(1,S.cores)).toFixed(2)}</div></div>
              <div><div className="l">15 分钟</div><b>{S.load15.toFixed(2)}</b><div className="s">单核 {(S.load15/Math.max(1,S.cores)).toFixed(2)}</div></div>
            </div>
          </div>}
          <button className={'more'+(openCpu?' open':'')} onClick={()=>setOpenCpu(v=>!v)}>
            {t(openCpu?'收起详情':'展开详情')} <Ic n="ChevronDown" size={11} sw={2}/>
          </button>
        </div>

        <div className="mcard">
          <div className="mc-h">
            <span className="k">{t('内存')}</span>
            <span className="mc-sub">{mib(S.memUsed)} MiB / {mib(S.memTotal)} MiB</span>
            <span className="v">{S.memPercent}<small>%</small></span>
          </div>
          <div className="mbar">
            {memSeg.map(([k,w,c])=><i key={k} style={{width:`${w}%`,background:c}}/>)}
          </div>
          <div className="mlegend">
            <div className="li"><i style={{background:'var(--cu)'}}/>{t('已用')}<b>{mib(S.memUsed)} MiB</b></div>
            <div className="li"><i style={{background:'#6E8CA6'}}/>{t('缓存')}<b>{mib(S.memCache)} MiB</b></div>
            <div className="li"><i style={{background:'#8B9099'}}/>{t('缓冲')}<b>{mib(S.memBuffers)} MiB</b></div>
            <div className="li"><i style={{background:'var(--line-2)'}}/>{t('空闲')}<b>{mib(Math.max(0,S.memAvailable))} MiB</b></div>
          </div>
          {openMem&&<div className="msec">
            <div className="mdiv"/>
            <div className="msect-h">历史趋势</div>
            <MHist data={hist.mem.length?hist.mem:[0,0]} label={`${S.memPercent}%`}/>
            <div className="mdiv"/>
            <div className="mgrid2">
              <div className="mgi"><div className="l">总量</div><b>{mib(S.memTotal)} MiB</b></div>
              <div className="mgi"><div className="l">已用</div><b>{mib(S.memUsed)} MiB</b></div>
              <div className="mgi"><div className="l">可用</div><b>{mib(Math.max(0,S.memAvailable))} MiB</b></div>
              <div className="mgi"><div className="l">缓存 / 缓冲</div><b>{mib(S.memCache)} / {mib(S.memBuffers)} MiB</b></div>
            </div>
            <div className="mdiv"/>
            <div className="msect-h">交换空间</div>
            <div className="mtrack"><i style={{width:'0.8%'}}/></div>
            <div className="mswap"><b>16.6 MiB / 2.0 GiB</b></div>
            <div className="mgrid2" style={{paddingTop:4}}>
              <div className="mgi"><div className="l">换入</div><b>0 B/s</b></div>
              <div className="mgi"><div className="l">换出</div><b>0 B/s</b></div>
            </div>
          </div>}
          <button className={'more'+(openMem?' open':'')} onClick={()=>setOpenMem(v=>!v)}>
            {t(openMem?'收起详情':'展开详情')} <Ic n="ChevronDown" size={11} sw={2}/>
          </button>
        </div>

        <div className="mduo">
          <div className="md">
            <div className="mt">{t('网络下行')}<span className="sp"/><Ic n="ChevronRight" size={11} sw={2}/></div>
            <div className="mv"><b>{rates.rx<1024?rates.rx.toFixed(1):(rates.rx/1024).toFixed(1)}</b><small>{rates.rx<1024?'KB/s':'MB/s'}</small></div>
            <div className="mu">{t('上行')} {rates.tx<1024?rates.tx.toFixed(1):(rates.tx/1024).toFixed(1)} {rates.tx<1024?'KB/s':'MB/s'}</div>
            <div className="mm"><MSPark data={net} h={30} name={t('实时流量')} unit=" KB/s"/></div>
          </div>
          <div className="md">
            <div className="mt">{t('磁盘使用')}<span className="sp"/><Ic n="ChevronRight" size={11} sw={2}/></div>
            <div className="mv"><b>{S.diskPercent}</b><small>%</small></div>
            <div className="mu">{S.diskUsed} / {S.diskTotal} GiB</div>
            <div className="mm"><MSPark data={disk} h={30} color="var(--info)" name={t('磁盘使用')}/></div>
          </div>
        </div>
        <div style={{height:8}}/>
      </>}

      {tab==='process'&&<>
        <div className="mchips">
          <span className="mchip on">{t('全部')} <b>{procs.length}</b></span>
          <span className="mchip"><i style={{background:'var(--ok)'}}/>{t('运行')} <b>{procs.filter(p=>p.stat.startsWith('R')).length}</b></span>
          <span className="mchip"><i style={{background:'var(--fg-4)'}}/>{t('休眠')} <b>{procs.filter(p=>p.stat.startsWith('S')).length}</b></span>
          <span className="mchip"><i style={{background:'var(--err)'}}/>{t('僵尸')} <b>{procs.filter(p=>p.stat.startsWith('Z')).length}</b></span>
          <span className="mchip"><i style={{background:'var(--cu)'}}/>{t('我的')} <b>{procs.filter(p=>p.user===h?.user).length}</b></span>
        </div>

        <div className="mtools">
          <div className="in">{t('名称、PID 或用户')}</div>
          <div className="mseg2">
            <button className="on">{t('列表')}</button>
            <button>{t('树状')}</button>
          </div>
        </div>

        <div className="mcard pad">
          <div className="pthead">
            <span className="l">{t('进程')}</span>
            <span className="c">CPU<Ic n="ChevronUp" size={9} sw={2.6}/></span>
            <span className="m">{t('内存')}</span>
            <span className="x"/>
          </div>
          {procs.map(proc=>(
            <div className="proc" key={proc.pid}>
              <div className="pi">
                <div className="pn">{proc.command}</div>
                <div className="pp">{proc.pid} · {proc.user}</div>
              </div>
              <div className="pc">{proc.cpu.toFixed(1)}%</div>
              <div className="pm">{proc.mem.toFixed(1)}%</div>
              <div className="pd"><Ic n={['Ellipsis','MoreHorizontal']} size={13} sw={2.2}/></div>
            </div>
          ))}
          {!procs.length&&<div style={{padding:'18px 4px',fontSize:11,color:'var(--fg-3)',textAlign:'center'}}>{prodErr||t('正在读取进程…')}</div>}
          <div className="pfoot">{t('显示')} {procs.length} / {procs.length} · {t('按住 Ctrl 多选')}</div>
        </div>
        <div style={{height:8}}/>
      </>}

      {tab==='network'&&<>
        <div className="mcard pad">
          <div className="mc-h">
            <span className="k">{t('实时流量')}</span>
            <button className="msel">{t('全部接口')}<Ic n="ChevronDown" size={10} sw={2.2}/></button>
          </div>
          <div className="nnums">
            <div className="ncol"><div className="l">{t('接收')}</div>
              <div className="v"><i>↓</i><b>{rates.rx.toFixed(1)}</b><small>KB/s</small></div></div>
            <div className="ncol"><div className="l">{t('发送')}</div>
              <div className="v"><i>↑</i><b>{rates.tx.toFixed(1)}</b><small>KB/s</small></div></div>
            <div className="npeak"><div>{t('累计')} ↓ {S.netRx} GiB</div><div>{t('累计')} ↑ {S.netTx} GiB</div></div>
          </div>
          <div className="mspark" style={{height:46}}><MSPark data={net} area uid="gsp-net2" dot name={t('实时流量')} unit=" KB/s"/></div>
          <div className="nsub">开机以来 ↓ {S.netRx} GiB ↑ {S.netTx} GiB · 连接 {S.uptime}</div>
        </div>

        <div className="mcard pad">
          <div className="mc-h"><span className="k">{t('接口')}</span><span className="mc-sub">{netInfo.interfaces.length} {t('个')}</span></div>
          <div style={{paddingTop:2}}>
            {netInfo.interfaces.map((item,idx)=>(
              <div className="ipn" key={item.name}>
                <span className="idot" style={{background:idx===0?'var(--ok)':'var(--line-2)'}}/>
                <div className="ii"><div className="inm">{item.name}</div><div className="iip">{item.address||'—'}</div></div>
                <div className="irl"><div>↓ {item.rx.toFixed(1)} MB</div><div>↑ {item.tx.toFixed(1)} MB</div></div>
              </div>
            ))}
            {!netInfo.interfaces.length&&<div style={{padding:'12px 4px',fontSize:11,color:'var(--fg-3)',textAlign:'center'}}>{netErr||t('正在读取网络接口…')}</div>}
          </div>
        </div>

        <div className="mcard pad">
          <div className="mc-h"><span className="k">{t('监听端口')}</span></div>
          <div style={{paddingTop:8}}>
            <div className="pthead">
              <span className="l" style={{flex:'none',width:52}}>{t('端口')}</span>
              <span style={{flex:1}}>{t('进程')}</span>
              <span className="m" style={{width:52}}>{t('连接')}</span>
              <span className="x"/>
            </div>
            {netInfo.ports.map(p=>(
              <div className="proc" key={p.port+'-'+p.process} style={{height:34}}>
                <div className="pn" style={{width:52,flex:'none',color:'var(--cu)',fontFamily:"'JetBrains Mono',monospace"}}>{p.port}</div>
                <div className="pn" style={{flex:1,fontSize:11}}>{p.process}</div>
                <div className="pm" style={{width:52}}>{p.connections} {t('连接')}</div>
                <div className="pd"><Ic n={['Ellipsis','MoreHorizontal']} size={13} sw={2.2}/></div>
              </div>
            ))}
            {!netInfo.ports.length&&<div style={{padding:'10px 4px',fontSize:11,color:'var(--fg-3)',textAlign:'center'}}>{netErr||t('没有监听的端口')}</div>}
          </div>
        </div>
        <div style={{height:8}}/>
      </>}
      </>}

      {pane==='SFTP'&&<>
        {!h?.id?<div className="fm-empty" style={{paddingTop:20}}>{t('请先打开一个主机')}</div>:<>
          <div className="sf-bar">
            <button className="sbi" title={t('上一级')} onClick={()=>sfLoad(sfParent(sfPath))}><Ic n="ArrowUp" size={13} sw={2}/></button>
            <div className="fpath"><input value={sfPathEdit} onChange={e=>setSfEdit(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter')sfLoad(sfPathEdit);else if(e.key==='Escape'){setSfEdit(sfPath||'/');e.currentTarget.blur();}}}
              title={sfPathEdit||'/'}/></div>
            <button className="sbi" title={t('刷新')} onClick={()=>sfLoad(sfPath||undefined)}><Ic n="RefreshCw" size={12} sw={2}/></button>
          </div>

          <div className="sf-tools">
            <div className="sf-search"><Ic n="Search" size={12} sw={2}/><input value={sfQ} onChange={e=>setSfQ(e.target.value)} placeholder={t('筛选')}/></div>
            <button className="sbi" title={t('上传')} disabled={sfBusy} onClick={sfUpload}><Ic n="Upload" size={13} sw={1.9}/></button>
            <button className="sbi" title={t('下载')} disabled={sfBusy||!sfSel||sfSel.kind==='dir'} onClick={()=>sfDownload()}><Ic n="Download" size={13} sw={1.9}/></button>
            <button className="sbi" title={t('新建文件夹')} disabled={sfBusy} onClick={()=>{setSfName('mkdir');setSfVal('');}}><Ic n="FolderPlus" size={13} sw={1.9}/></button>
            <button className="sbi" title={t('更多')}><Ic n={['Ellipsis','MoreHorizontal']} size={14} sw={2}/></button>
          </div>

          <div className="sf-actions">
            <button disabled={!sfSel||sfSel.kind==='dir'} onClick={sfOpenEdit}>{t('编辑')}</button>
            <button disabled={!sfSel} onClick={sfCopy}>{t('复制')}</button>
            <button disabled={!sfSel} onClick={sfCut}>{t('剪切')}</button>
            <button disabled={!sfClip||sfBusy} onClick={sfPaste}>{t('粘贴')}</button>
            <button disabled={!sfSel} onClick={()=>{if(sfSel){setSfName('rename');setSfVal(sfSel.name);}}}>{t('重命名')}</button>
          </div>

          <div className="sf-flat">
            <div className="pthead">
              <span className="l">{t('名称')}</span>
              <span className="m" style={{width:52}}>{t('大小')}</span>
            </div>
            {sfLoading?<div className="fm-empty">{t('正在读取远端目录…')}</div>
              :sfErr?<div className="fm-empty err">{sfErr}</div>
              :sfView.length===0?<div className="fm-empty">{t('此目录为空')}</div>
              :sfView.map(e=>(
                <div className={'fbrow'+(sfSel?.path===e.path?' on':'')} key={e.path}
                  onClick={()=>setSfSel(e)} onDoubleClick={()=>e.kind==='dir'?sfLoad(e.path):sfDownload(e)}>
                  <span className={'ic'+(e.kind==='dir'?' dir':'')}>{e.kind==='dir'?I.folder:I.file}</span>
                  <span className="fn" title={e.name}>{e.name}</span>
                  <span className="fs" style={{width:52,textAlign:'right'}}>{e.kind==='dir'?'—':sfSize(e.size)}</span>
                </div>
              ))}
          </div>
          {sfMsg&&<div className="sf-msg">{sfMsg}</div>}
          {sfEditFile&&createPortal(<Modal title={`${t('编辑')} · ${sfEditFile.name}`} onClose={()=>{setSfEditFile(null);setSfEditText('');}} width={680}
            footer={<><button className="btn" onClick={()=>{setSfEditFile(null);setSfEditText('');}}>{t('取消')}</button>
              <button className="btn primary" disabled={sfEditBusy} onClick={sfSaveEdit}>{sfEditBusy?t('保存中…'):t('保存')}</button></>}>
            <textarea className="sf-edit" value={sfEditText} autoFocus spellCheck={false} onChange={e=>setSfEditText(e.target.value)}/>
          </Modal>,layer)}
          {sfName&&createPortal(<Modal title={t(sfName==='mkdir'?'新建文件夹':'重命名')} onClose={()=>setSfName(null)} width={360}
            footer={<><button className="btn" onClick={()=>setSfName(null)}>{t('取消')}</button>
              <button className="btn primary" disabled={!sfVal.trim()||sfBusy} onClick={sfSubmit}>{t('确定')}</button></>}>
            <div className="field"><label>{t('名称')}</label><input value={sfVal} autoFocus onChange={e=>setSfVal(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter')sfSubmit();}}/></div>
          </Modal>,layer)}
        </>}
      </>}

      {pane==='AI'&&<div className="aiwrap">
        <div className="ai-scroll" ref={aiScroll}>
          {msgs.length===0
            ?<div className="ai-empty">
              <div className="ai-empty-in">
                <span className="ai-orb"><Ic n="Sparkles" size={17} sw={1.8}/></span>
                <p>{t('询问服务器相关问题、执行命令或获取配置帮助。')}</p>
                <button className="ai-diag" onClick={()=>send('诊断这个错误')}>
                  <span className="ic"><Ic n={['AlertTriangle','TriangleAlert']} size={13} sw={1.9}/></span>
                  <span className="tx">
                    <b>{t('检测到 1 个连接错误')}</b>
                    <em>stg-api · Permission denied (publickey)</em>
                  </span>
                  <span className="go">{t('诊断')}<Ic n="ArrowRight" size={11} sw={2.2}/></span>
                </button>
                <div className="ai-sugs">
                  {['为什么 nginx 返回 502？','检查磁盘占用','生成 systemd unit'].map(s=>(
                    <button key={s} onClick={()=>send(s)}>{t(s)}</button>
                  ))}
                </div>
              </div>
            </div>
            :<div className="ai-msgs">
              {msgs.map((m,i)=>(
                <div className={'ai-msg '+m.r} key={i}>
                  <div className="ai-ava">{m.r==='a'?<Ic n="Sparkles" size={11} sw={2}/>:<span>{t('你')}</span>}</div>
                  <div className="ai-bub">
                    <AIRich text={m.t}/>
                    {m.s&&<span className="ai-cursor"/>}
                  </div>
                </div>
              ))}
            </div>}
        </div>
        {stream&&<div className="ai-streambar">
          <span className="ai-pulse"/><span>{t('正在生成')}</span>
          <button onClick={stopStream}>{t('停止')}</button>
        </div>}
        <div className="ai-comp">
          {(termContext?.selection||termContext?.visible)&&<div className="ai-ctx-line">
            <span className="ai-ctx" title={t('本轮回答会参考当前终端上下文')}>
              <Ic n="Terminal" size={11} sw={2}/>{termContext?.selection?t('选中文本'):t('终端可见')}
            </span>
          </div>}
          <input className="ai-in" value={q} onChange={e=>setQ(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send(q);}}}
            placeholder={t('向 Charon Agent 发送消息 - @ 引用上下文，/ 使用命令')}/>
          <div className="ai-row">
            <button className="ai-ib" title={t('添加附件')}><Ic n="Plus" size={15} sw={2}/></button>
            <div className="ai-mwrap">
              <button className={'ai-chip'+(mm?' on':'')} onClick={()=>setMm(v=>!v)}>
                <Ic n="Sparkles" size={12} sw={1.9}/><span>{model||t('未选择模型')}</span><Ic n="ChevronDown" size={10} sw={2.2}/>
              </button>
              {mm&&<>
                <div className="ai-scrim" onClick={()=>setMm(false)}/>
                <div className="ai-menu">
                  <div className="ai-menu-hd">{t('模型')}</div>
                  {(ai.providers||[]).map(p=>(
                    <button key={p.id} className={'ai-mi'+(ai.activeId===p.id?' on':'')} onClick={async()=>{
                      try{
                        const s=await aiSetActive(p.id);
                        setAi(s);setModel(s.model);setMm(false);
                        window.dispatchEvent(new Event('charon:ai-config'));
                      }catch(e){setMm(false);}
                    }}>
                      <VLogo id={p.vendor||'custom'} size={13}/><span>{p.name} · {p.model}</span>
                      {ai.activeId===p.id&&<Ic n="Check" size={12} sw={2.4}/>}
                    </button>
                  ))}
                  {!(ai.providers||[]).length&&<div className="ai-menu-empty">{t('尚未添加提供商')}</div>}
                  <div className="ai-menu-sep"/>
                  <button className="ai-mi cfg" onClick={()=>{setMm(false);onAISettings&&onAISettings();}}>
                    <Ic n={['Settings2','Settings']} size={12} sw={1.9}/><span>{t('配置模型')}</span>
                  </button>
                </div>
              </>}
            </div>
            <button className="ai-send" title={t('发送')} onClick={()=>send(q)} disabled={!q.trim()||stream}>
              {stream?<span className="ai-stop-ic"/>:<Ic n="ArrowUp" size={15} sw={2.3}/>}
            </button>
          </div>
        </div>
      </div>}

      {pane==='快捷指令'&&<>
        <div className="mcard pad">
          <div className="mc-h"><span className="k">{t('已保存')}</span><span className="mc-sub">{CMDS.length} {t('条 · 点击运行')}</span></div>
          <div className="qlist">
            {CMDS.map(c=>(
              <button key={c.n} className={'qrow'+(ran===c.n?' done':'')} onClick={()=>runCmd(c.n,c.c)}>
                <span className="qmain">
                  <span className="qtop"><span className="qn">{c.n}</span><span className="qtag">{c.t}</span></span>
                  <code className="qc">{c.c}</code>
                </span>
                <span className="qact">{ran===c.n?<><Ic n="Check" size={11} sw={2.4}/><em>{t('已执行')}</em></>:<Ic n="Play" size={11} sw={2}/>}</span>
              </button>
            ))}
          </div>
        </div>
      </>}

      {pane==='历史命令'&&<>
        <div className="mcard pad">
          <div className="mc-h"><span className="k">{t('最近执行')}</span><span className="mc-sub">web-01 · {t('今天')}</span></div>
          <div className="hlist2">
            {HIST.map(([tm,cmd,hst])=>(
              <button key={tm+cmd} className={'hrow'+(ran===cmd?' done':'')} onClick={()=>runCmd(cmd,cmd)}>
                <span className="ht">{tm}</span>
                <code className="hc">{cmd}</code>
                <span className="hh">{hst}</span>
                <span className="ha">{ran===cmd?<Ic n="Check" size={11} sw={2.4}/>:<Ic n="Play" size={11} sw={2}/>}</span>
              </button>
            ))}
          </div>
        </div>
      </>}

      {pane==='Docker'&&<>
        <div className="mcard pad">
          <div className="mc-h">
            <span className="k">容器</span>
            <span className="mc-sub">{dk.length} 个 · {dkRunning} 运行</span>
            <button className="pd" title={t('刷新')} onClick={loadDocker} style={{marginLeft:'auto'}}>
              <Ic n="RefreshCw" size={11} sw={2}/>
            </button>
          </div>
          <div style={{paddingTop:2}}>
            {dkLoading&&<div className="dk-empty">读取容器列表…</div>}
            {!dkLoading&&dkErr&&<div className="dk-empty err">{dkErr}</div>}
            {!dkLoading&&!dkErr&&dk.length===0&&<div className="dk-empty">没有容器</div>}
            {dk.map(c=>(
              <div className="dkrow" key={c.id}>
                <span className={'dot '+(c.state==='running'?'live':'idle')}/>
                <div className="dki">
                  <div className="dkn">{c.name||c.id.slice(0,12)}</div>
                  <div className="dks">{c.image}</div>
                </div>
                <div className="dkt">{c.status}</div>
                <div className="dkacts">
                  {c.state==='running'
                    ? <button className="pd" title={t('停止容器')} onClick={()=>setDkConfirm({c,action:'stop'})}><Ic n="PowerOff" size={12} sw={2}/></button>
                    : <button className="pd" title={t('启动容器')} onClick={()=>setDkConfirm({c,action:'start'})}><Ic n="Play" size={12} sw={2}/></button>}
                  <button className="pd" title={t('重启容器')} onClick={()=>setDkConfirm({c,action:'restart'})}><Ic n="RefreshCw" size={12} sw={2}/></button>
                  <button className="pd" title={t('查看日志')} onClick={()=>openLogs(c)}><Ic n={['ScrollText','FileText']} size={12} sw={2}/></button>
                </div>
              </div>
            ))}
          </div>
          {dkMsg&&<div className="dk-msg">{dkMsg}</div>}
        </div>
        <div className="mcard pad">
          <div className="mc-h"><span className="k">Compose</span><span className="mc-sub">app/docker-compose.yml</span></div>
          <button className="btn" style={{width:'100%',height:30,marginTop:8,fontSize:12,justifyContent:'center'}}>
            <Ic n={['Box','Package']} size={13} sw={1.9}/> 打开项目
          </button>
        </div>
        <div style={{height:8}}/>
      </>}
      </div>
      {aiCfg&&createPortal(<Modal title={t('AI 服务配置')} onClose={()=>setAiCfg(null)} width={460}
        footer={<>
          <button className="btn quiet" onClick={()=>setAiCfg(null)}>{t('取消')}</button>
          <div style={{flex:1}}/>
          <button className="btn primary" onClick={saveAi}>{t('保存')}</button>
        </>}>
        <div className="field"><label>{t('服务地址')}</label>
          <div className="nh-in"><input autoFocus value={aiCfg.baseUrl} placeholder="https://api.openai.com/v1" onChange={e=>setAiCfg({...aiCfg,baseUrl:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>{t('模型')}</label>
          <div className="nh-in"><input value={aiCfg.model} placeholder="gpt-4o-mini" onChange={e=>setAiCfg({...aiCfg,model:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>API Key</label>
          <div className="nh-in"><input type="password" value={aiCfg.apiKey} placeholder={ai.hasKey?t('留空则不修改'):'sk-…'} onChange={e=>setAiCfg({...aiCfg,apiKey:e.target.value,err:''})}/></div>
        </div>
        <div style={{fontSize:11.5,color:'var(--fg-4)',lineHeight:1.6}}>{t('API Key 保存在 Windows 凭据管理器；请求直接从本机发送到所填服务地址。')}</div>
        {aiCfg.err&&<div className="nh-error" style={{marginTop:10}}>{aiCfg.err}</div>}
      </Modal>,layer)}
      {dkConfirm&&createPortal(<Modal title={t('危险操作确认')} onClose={()=>setDkConfirm(null)} width={430}
        footer={<>
          <button className="btn quiet" onClick={()=>setDkConfirm(null)}>{t('取消')}</button>
          <div style={{flex:1}}/>
          <button className="btn primary" onClick={()=>runDocker(dkConfirm.c,dkConfirm.action)}>{t('仍然执行')}</button>
        </>}>
        <div style={{fontSize:13,color:'var(--fg-2)',lineHeight:1.7}}>
          {t('即将对容器')} <b>{dkConfirm.c.name}</b> {t(dkConfirm.action==='stop'?'执行停止操作，服务会立即中断。':dkConfirm.action==='start'?'执行启动操作。':'执行重启操作，服务会短暂中断。')}
        </div>
        <div className="nh-in" style={{marginTop:12}}><input readOnly value={`docker ${dkConfirm.action} ${dkConfirm.c.id}`}/></div>
      </Modal>,layer)}
      {dkLogs&&createPortal(<Modal title={`${t('容器日志')} · ${dkLogs.name}`} onClose={()=>setDkLogs(null)} width={760}
        footer={<button className="btn" onClick={()=>setDkLogs(null)}>{t('关闭')}</button>}>
        <pre className="dk-logs">{dkLogs.text}</pre>
      </Modal>,layer)}
    </aside>
  );
}

function Workspace({active,onInfo,pane,setPane,show,setShow,onAISettings,
  offline=[],onDisconnect,onReconnect,rec,recStart,onRec,sessions={},theme,onSessionClosed,onAuditInput,termContext,onTermContext}){
  const t=useT();
  const [split,setSplit]=useState(null);
  const [tmenu,setTmenu]=useState(false);
  const [altId,setAltId]=useState(null);
  const [focus,setFocus]=useState(0);
  const [ratio,setRatio]=useState(.5);
  const [drag,setDrag]=useState(false);
  const [pick,setPick]=useState(false);
  const [bcast,setBcast]=useState(false);
  const [reco,setReco]=useState(false);
  const [now,setNow]=useState(Date.now());
  const [find,setFind]=useState(false);
  const [fq,setFq]=useState('');
  const [fhit,setFhit]=useState(0);
  const [fcount,setFcount]=useState(0);
  const [block,setBlock]=useState(null);
  const box=useRef(null);
  const termRef=useRef(null);
  const flashTimer=useRef(null);
  useEffect(()=>{
    if(!rec) return;
    setNow(Date.now());
    const i=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(i);
  },[rec]);
  useEffect(()=>{
    if(!split) setBcast(false);
  },[split]);
  useEffect(()=>{
    const h=e=>{if(e.key==='Escape'){setTmenu(false);setPick(false);setFind(false);setBlock(null);}};
    window.addEventListener('keydown',h);return ()=>window.removeEventListener('keydown',h);
  },[]);
  useEffect(()=>{
    const h=e=>{
      if((e.ctrlKey||e.metaKey)&&(e.key==='f'||e.key==='F')){
        e.preventDefault();setTmenu(false);setFind(true);
      }
    };
    window.addEventListener('keydown',h);return ()=>window.removeEventListener('keydown',h);
  },[]);
  useEffect(()=>{
    const activeSid=sessions&&sessions[(active||'').split('~')[0]];
    if(activeSid) return;
    const HL=typeof CSS!=='undefined'&&CSS.highlights;
    if(!HL||typeof Highlight==='undefined') return;
    HL.delete('charon-find');HL.delete('charon-find-active');
    const el=termRef.current;
    if(!el||!find||!fq.trim()){setFcount(0);return;}
    const q=fq.toLowerCase();
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null);
    const ranges=[];let n;
    while(n=walker.nextNode()){
      const s=(n.nodeValue||'').toLowerCase();let i=0;
      while((i=s.indexOf(q,i))>=0){
        const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+q.length);
        ranges.push(r);i+=q.length||1;
      }
    }
    setFcount(ranges.length);
    if(!ranges.length) return;
    const idx=Math.min(fhit,Math.max(0,ranges.length-1));
    HL.set('charon-find',new Highlight(...ranges));
    HL.set('charon-find-active',new Highlight(ranges[idx]));
    const rr=ranges[idx].getBoundingClientRect(),er=el.getBoundingClientRect();
    el.scrollTop+=rr.top-er.top-el.clientHeight/3;
  },[find,fq,fhit,active,sessions]);
  useEffect(()=>()=>{
    if(typeof CSS!=='undefined'&&CSS.highlights){
      CSS.highlights.delete('charon-find');CSS.highlights.delete('charon-find-active');
    }
    if(flashTimer.current) clearTimeout(flashTimer.current);
  },[]);
  const aid=(active||'').split('~')[0];
  const h=byId(aid);
  if(!h) return null;
  const h2=(altId&&altId!==aid&&byId(altId))?byId(altId)
    :(ALL.find(x=>x.id!==aid&&x.status==='live')||byId('db')||h);
  const off=offline.includes(aid);
  const recSec=rec&&recStart?Math.max(0,Math.floor((now-recStart)/1000)):0;
  const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  const startDrag=e=>{
    e.preventDefault();setDrag(true);
    const r=box.current.getBoundingClientRect();
    const move=ev=>{
      const p=split==='v'?(ev.clientX-r.left)/r.width:(ev.clientY-r.top)/r.height;
      setRatio(Math.max(.22,Math.min(.78,p)));
    };
    const up=()=>{setDrag(false);window.removeEventListener('mousemove',move);window.removeEventListener('mouseup',up);};
    window.addEventListener('mousemove',move);window.addEventListener('mouseup',up);
  };
  const doReconnect=()=>{
    if(reco) return;
    setReco(true);
    setTimeout(()=>{onReconnect&&onReconnect(aid);setReco(false);},900);
  };
  const head=x=>(<div className="tpane-h">
    <span className={'dot '+(x.status==='live'?'live':'idle')}/>
    <span className="tpane-n">{x.name}</span>
    <span className="tpane-m">{x.user}@{x.ip}</span>
    <div className="tpane-acts">
      {bcast&&<span className="bchip">{t('广播输入')}</span>}
    </div>
  </div>);
  const flash=msg=>{
    setBlock(b=>b?{...b,msg}:b);
    if(flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current=setTimeout(()=>setBlock(b=>b?{...b,msg:''}:b),1300);
  };
  const copyBlock=cmd=>{
    copyText(cmd).catch(()=>{});
    flash(t('已复制'));
  };
  const overTerm=e=>{
    const tl=e.target.closest&&e.target.closest('.tl');
    if(!tl||!tl.querySelector('.pr')) return;
    const top=tl.offsetTop;
    if(block&&block.top===top) return;
    const txt=(tl.textContent||'').trim();
    const i=txt.lastIndexOf('# ');
    setBlock({top,cmd:i>=0?txt.slice(i+2).trim():txt,msg:''});
  };
  const sendBroadcast=data=>{
    const ids=[...new Set([sessions[h.id],sessions[h2.id]].filter(Boolean))];
    ids.forEach(id=>void sshWrite(id,data));
  };
  const body=(x,main)=>{
    const sid=sessions[x.id];
    return <div className={'term'+(sid?' xterm-term':'')} ref={main?termRef:null}
      onMouseOver={main&&!sid?overTerm:null} onMouseLeave={main&&!sid?()=>setBlock(null):null}>
      {sid
        ? <XtermSession sessionId={sid} theme={theme} onClosed={()=>onSessionClosed&&onSessionClosed(sid)}
            onContext={main?onTermContext:undefined}
            onInput={onAuditInput?d=>onAuditInput(x.id,x.name,sid,d):undefined}
            broadcast={bcast?sendBroadcast:undefined}
            search={main&&find?{q:fq,step:fhit}:null}
            onSearchResults={main?(count)=>{setFcount(count);}:undefined}/>
        : (TERMS[x.id]||<>
          <div className="tl dim">Last login: Wed Dec  3 09:16:42 2026 from 10.24.8.2</div>
          <div className="tl">&nbsp;</div>
          <div className="tl"><span className="pr">{x.user}@{x.name}<span className="pth">:~#</span></span> <span className="cursor"/></div>
        </>)}
      {main&&!sid&&block&&<div className="block-tools" style={{top:Math.max(0,block.top-1)}}>
        {block.msg
          ?<span style={{fontSize:10,color:'var(--ok)',padding:'0 6px'}}>{block.msg}</span>
          :<>
            <button onClick={()=>copyBlock(block.cmd)}><Ic n={['Copy','Files']} size={11} sw={1.9}/>{t('复制')}</button>
            <span className="sep"/>
            <button onClick={()=>flash(t('已发送到当前会话'))}><Ic n="Play" size={10} sw={2}/>{t('重跑')}</button>
          </>}
      </div>}
    </div>;
  };
  return (
    <div className="pane">
      <div className={'termwrap'+(split?' split-'+split:'')} ref={box}>
        <div className={'tpane'+(split?' has-h':'')+(split&&focus===0?' focus':'')}
          style={split?{flex:'0 0 '+(ratio*100)+'%'}:null} onMouseDown={()=>split&&setFocus(0)}>
          {split&&head(h)}
          {off&&<div className="off-banner">
            <span className="dot off"/>
            <span>{reco?t('正在重新连接')+'…':t('连接已断开')}</span>
            <span className="nm">{h.name}</span>
            <span className="sp"/>
            <button onClick={doReconnect} disabled={reco}>{reco?t('正在重新连接'):t('重新连接')}</button>
          </div>}
          {find&&<div className="term-find" style={{top:(split?38:7)+(off?34:0),right:12}} role="search">
            <Ic n="Search" size={12} sw={2}/>
            <input autoFocus value={fq} placeholder={t('在终端中查找')}
              onChange={e=>{setFq(e.target.value);setFhit(0);}}
              onKeyDown={e=>{
                if(e.key==='Enter'){e.preventDefault();if(fcount)setFhit(v=>(v+(e.shiftKey?-1:1)+fcount)%fcount);}
              }}/>
            <span className="cnt">{fcount?(Math.min(fhit,fcount-1)+1)+'/'+fcount:'0/0'}</span>
            <button title={t('上一个')} onClick={()=>fcount&&setFhit(v=>(v-1+fcount)%fcount)}><Ic n="ChevronUp" size={12} sw={2.2}/></button>
            <button title={t('下一个')} onClick={()=>fcount&&setFhit(v=>(v+1)%fcount)}><Ic n="ChevronDown" size={12} sw={2.2}/></button>
            <button title={t('关闭')} onClick={()=>{setFind(false);setFq('');setFhit(0);}}><Ic n="X" size={12} sw={2.2}/></button>
          </div>}
          <div className="term-more">
            {h.lat?<span className="term-lat">{h.lat} ms</span>:null}
            <button className={'tmore-btn'+(tmenu?' on':'')} onClick={()=>setTmenu(v=>!v)} title={t('会话菜单')}>
              <Ic n={['Ellipsis','MoreHorizontal']} size={15} sw={2}/>
            </button>
            {tmenu&&<>
              <div className="pop-scrim" onClick={()=>setTmenu(false)}/>
              <div className="tmenu">
                <button className={'tmenu-i'+(split==='v'?' on':'')} onClick={()=>{setSplit(s=>s==='v'?null:'v');setFocus(0);setTmenu(false);}}>
                  <Ic n={['Columns2','Columns']} size={13} sw={1.9}/><span>{t('左右分屏')}</span>
                </button>
                <button className={'tmenu-i'+(split==='h'?' on':'')} onClick={()=>{setSplit(s=>s==='h'?null:'h');setFocus(0);setTmenu(false);}}>
                  <Ic n={['Rows2','Rows']} size={13} sw={1.9}/><span>{t('上下分屏')}</span>
                </button>
                {split&&<button className="tmenu-i" onClick={()=>{setSplit(null);setFocus(0);setTmenu(false);}}>
                  <Ic n={['Square','X']} size={13} sw={1.9}/><span>{t('关闭分屏')}</span>
                </button>}
                {split&&<button className={'tmenu-i'+(bcast?' on':'')} onClick={()=>{setBcast(v=>!v);setTmenu(false);}}>
                  <Ic n={['Send','Radio']} size={13} sw={1.9}/><span>{t('广播输入')}</span>
                  {bcast&&<Ic n="Check" size={12} sw={2.4}/>}
                </button>}
                <button className="tmenu-i" onClick={()=>{setFind(true);setTmenu(false);}}>
                  <Ic n="Search" size={13} sw={1.9}/><span>{t('在终端中查找')}</span>
                  <span style={{marginLeft:'auto',fontFamily:"'JetBrains Mono',monospace",fontSize:9,color:'var(--fg-4)'}}>⌘F</span>
                </button>
                <div className="ai-menu-sep"/>
                <button className="tmenu-i" onClick={()=>{onRec&&onRec();setTmenu(false);}}>
                  <Ic n="Circle" size={11} sw={2.2}/><span>{rec?t('停止会话录制'):t('开始会话录制')}</span>
                </button>
                {off
                  ?<button className="tmenu-i" onClick={()=>{setTmenu(false);doReconnect();}}>
                    <Ic n="RefreshCw" size={13} sw={1.9}/><span>{t('重新连接')}</span>
                  </button>
                  :<button className="tmenu-i" onClick={()=>{onDisconnect&&onDisconnect(aid);setTmenu(false);}}>
                    <Ic n={['Unplug','PowerOff']} size={13} sw={1.9}/><span>{t('断开连接')}</span>
                  </button>}
              </div>
            </>}
          </div>
          {body(h,true)}
        </div>
        {split&&<div className={'splitbar'+(drag?' on':'')} onMouseDown={startDrag}/>}
        {split&&<div className={'tpane has-h'+(focus===1?' focus':'')} style={{flex:1,minWidth:0,minHeight:0}}
          onMouseDown={()=>setFocus(1)}>
          <div className="tpane-h">
            <span className={'dot '+(h2.status==='live'?'live':'idle')}/>
            <button className="tpane-host" onClick={e=>{e.stopPropagation();setPick(p=>!p);}}>
              {h2.name}<Ic n="ChevronDown" size={9} sw={2.2}/>
            </button>
            <span className="tpane-m">{h2.user}@{h2.ip}</span>
            <div className="tpane-acts">
              <button className="tpane-btn" title={t('关闭分屏')} onClick={e=>{e.stopPropagation();setSplit(null);setFocus(0);}}>
                <Ic n="X" size={11} sw={2.2}/>
              </button>
            </div>
          </div>
          {pick&&<>
            <div className="pop-scrim" onClick={()=>setPick(false)}/>
            <div className="tpane-pick">
              {ALL.filter(x=>x.id!==aid).map(x=>(
                <button key={x.id} className={h2.id===x.id?'on':''} onClick={()=>{setAltId(x.id);setPick(false);}}>
                  <span className={'dot '+(x.status==='live'?'live':'idle')}/><span>{x.name}</span>
                  <span style={{marginLeft:'auto',fontFamily:"'JetBrains Mono',monospace",fontSize:9,color:'var(--fg-4)'}}>{x.ip}</span>
                </button>
              ))}
            </div>
          </>}
          {body(h2)}
        </div>}
        {rec&&<div className="rec-float"><span className="rec-dot"/>REC {fmt(recSec)}</div>}
      </div>
      <div className={'sidewrap'+(show?' open':'')}>
        <Monitor h={h} pane={pane} setPane={setPane} onInfo={onInfo} onAISettings={onAISettings} termContext={termContext}/>
      </div>
      <div className="mon-rail">
        {PANES.map(([n,icn])=>(
          <button key={n} title={n==='AI'?'Charon Agent':t(n)}
            data-label={n==='AI'?'Charon Agent':t(n)} aria-label={n==='AI'?'Charon Agent':t(n)}
            className={show&&pane===n?'on':''}
            onClick={()=>{ if(show&&pane===n){setShow(false);} else {setPane(n);setShow(true);} }}>
            <Ic n={icn} size={16} sw={1.8}/>
          </button>
        ))}
      </div>
    </div>
  );
}

function SftpRow({f,i,sel,onSel,onOpen,onDragStart}){
  const isDir=f[1]==='dir';
  const open=()=>{
    if(!f[5]||!onOpen) return;
    onOpen(f[5]);
  };
  return (
    <div className={'fm-row'+(sel?' on':'')}
      draggable={!!onDragStart}
      onDragStart={onDragStart?e=>{e.stopPropagation();onDragStart(e,f[5]);}:undefined}
      onClick={()=>onSel(sel?null:f[5])}
      onDoubleClick={e=>{e.preventDefault();e.stopPropagation();open();}}>
      <span className="nmz">
        <span className={'i'+(isDir?' dir':'')}
          onClick={e=>{ if(isDir&&f[5]){ e.stopPropagation(); if(onOpen) onOpen(f[5]); else load(f[5].path); } }}>
          {isDir?I.folder:I.file}
        </span>
        <span className="tx">{f[0]}</span>
      </span>
      <span className="mt">{f[2]}</span>
      <span className="sz">{isDir?'—':f[3]}</span>
      <span className="kd">{f[4]}</span>
    </div>
  );
}

function Sftp(){
  const t=useT();
  const lang=useLang();
  const [selL,setSelL]=useState(null);
  const [selR,setSelR]=useState(null);
  const [localPath,setLocalPath]=useState('');
  const [localRows,setLocalRows]=useState([]);
  const [localLoading,setLocalLoading]=useState(false);
  const [localErr,setLocalErr]=useState('');
  const [queue,setQueue]=useState([]);
  const [dropSide,setDropSide]=useState('');
  const queueRef=useRef([]);
  const activeRef=useRef(false);
  const localReqRef=useRef(0);
  const [hostId,setHostId]=useState(()=>{ try{ return localStorage.getItem('charon.sftpHost')||''; }catch(e){ return ''; } });
  const [hostMenu,setHostMenu]=useState(false);
  const [path,setPath]=useState('');
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(false);
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');
  const [msg,setMsg]=useState('');
  const [q,setQ]=useState('');
  const [nameModal,setNameModal]=useState(null);
  const [nameValue,setNameValue]=useState('');
  const reqRef=useRef(0);
  const host=hostId?byId(hostId):null;
  const loadLocal=async(p)=>{
    const req=++localReqRef.current;
    setLocalLoading(true); setLocalErr('');
    try{
      const listing=await localList(p||undefined);
      if(req!==localReqRef.current) return;
      setLocalPath(listing.path); setLocalRows(listing.entries||[]); setSelL(null);
    }catch(e){
      if(req!==localReqRef.current) return;
      setLocalErr(String(e&&e.message?e.message:e)); setLocalRows([]);
    }finally{ if(req===localReqRef.current) setLocalLoading(false); }
  };
  useEffect(()=>{ loadLocal(''); },[]);
  const localParentPath=async()=>{
    if(!localPath) return;
    try{ const parent=await localParent(localPath); await loadLocal(parent); }
    catch(e){ setLocalErr(String(e&&e.message?e.message:e)); }
  };
  const localAt=(index)=>{
    if(index===0) return 'C:\\';
    const parts=localPath.split(/[\\/]/).filter(Boolean);
    return parts.slice(0,index+1).join('\\')+(index===parts.length-1?'':'\\');
  };
  const localParts=localPath.split(/[\\/]/).filter(Boolean);
  const joinLocal=(dir,name)=>{
    const d=(dir||'').replace(/[\\/]+$/,'');
    return `${d}\\${name}`;
  };
  const load=async(p)=>{
    if(!hostId) return;
    const req=++reqRef.current;
    setLoading(true); setErr('');
    try{
      const listing=await sftpList(hostId,p||undefined);
      if(req!==reqRef.current) return;
      setPath(listing.path); setRows(listing.entries||[]); setSelR(null);
    }catch(e){
      if(req!==reqRef.current) return;
      setErr(String(e&&e.message?e.message:e)); setRows([]);
    }finally{ if(req===reqRef.current) setLoading(false); }
  };
  useEffect(()=>{
    if(!hostId){
      const saved=(()=>{ try{ return localStorage.getItem('charon.sftpHost')||''; }catch(e){ return ''; } })();
      const first=(saved&&byId(saved))||byId('web-01')||ALL.find(h=>h.status==='live')||ALL[0];
      if(first) setHostId(first.id);
    }
  },[hostId,ALL.length]);
  useEffect(()=>{ if(hostId){ try{ localStorage.setItem('charon.sftpHost',hostId); }catch(e){} } },[hostId]);
  useEffect(()=>{ if(hostId) load(''); },[hostId]);
  useEffect(()=>{
    let disposed=false; let unlisten=null;
    onSftpProgress(event=>{
      if(disposed) return;
      const id=event.transferId;
      const next=queueRef.current.map(item=>item.id===id?{...item,transferred:event.transferred,total:event.total||item.total}:item);
      queueRef.current=next; setQueue(next);
    }).then(fn=>{ if(disposed) fn(); else unlisten=fn; });
    return ()=>{ disposed=true; if(unlisten) unlisten(); };
  },[]);

  const parent=()=>{
    const clean=path.replace(/\/+$/,'');
    if(!clean||clean==='/') return '/';
    const i=clean.lastIndexOf('/');
    return i<=0?'/':clean.slice(0,i);
  };
  const join=(dir,name)=>{
    const d=(dir||'/').replace(/\/+$/,'');
    return (d?d:'')+'/'+name;
  };
  const fmtTime=(sec)=>{
    if(!sec) return '—';
    const d=new Date(sec*1000);
    return d.toLocaleString(lang==='en'?'en-US':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  };
  const fmtSize=(n)=>{
    if(!n) return n===0?'0 B':'—';
    if(n<1024) return `${n} B`;
    if(n<1024*1024) return `${(n/1024).toFixed(1)} KB`;
    if(n<1024*1024*1024) return `${(n/1024/1024).toFixed(1)} MB`;
    return `${(n/1024/1024/1024).toFixed(2)} GB`;
  };
  const kindLabel=(f)=>{
    if(f.kind==='dir') return t('文件夹');
    const m=(f.name||'').match(/\.([a-z0-9]+)$/i);
    return m?`${m[1].toUpperCase()} ${t('文件')}`:t('文件');
  };
  const L=localRows.map(f=>[f.name,f.kind,fmtTime(f.modified),fmtSize(f.size),kindLabel(f),f]);
  const visible=rows.filter(f=>!q||f.name.toLowerCase().includes(q.toLowerCase()));
  const R=visible.map(f=>[f.name,f.kind,fmtTime(f.modified),fmtSize(f.size),kindLabel(f),f]);
  const row=(f,i,sel,onSel,onOpen)=>(<SftpRow key={f[5]?f[5].path:f[0]} f={f} i={i} sel={sel} onSel={onSel} onOpen={onOpen}/>);
  const Bars=({parts,onUp,onRefresh,onPath})=>(
    <div className="fm-pathrow">
      <button className="fm-ico" title={t('后退')}><Ic n="ChevronLeft" size={13} sw={2}/></button>
      <button className="fm-ico" title={t('前进')}><Ic n="ChevronRight" size={13} sw={2}/></button>
      <button className="fm-ico" style={{marginRight:2}} title={t('上一级')} onClick={onUp} disabled={!onUp}><Ic n="ArrowUp" size={12.5} sw={2}/></button>
      <div className="fm-path">
        {parts.map((p,i)=>(
          <React.Fragment key={p+i}>
            {i>0&&<span className="sep"><Ic n="ChevronRight" size={10} sw={2.2}/></span>}
            <span className={i===parts.length-1?'cur':''} onClick={()=>onPath&&onPath(i)} style={onPath?{cursor:'pointer'}:undefined}>{p}</span>
          </React.Fragment>
        ))}
      </div>
      <button className="fm-ico" title={t('编辑路径')}><Ic n="Pencil" size={12} sw={1.8}/></button>
      <button className="fm-ico" title={t('刷新')} onClick={onRefresh} disabled={!onRefresh}><Ic n="RefreshCw" size={12} sw={2}/></button>
    </div>
  );
  const Tools=({items,onAct})=>(
    <div className="fm-tools">
      {items.map((it,i)=>it==='|'
        ?<span key={'s'+i} className="fm-sep"/>
        :<button key={it[0]} className="fm-chip" disabled={it[1]}
          onClick={()=>onAct&&onAct(it[0])}>{it[0]}</button>)}
    </div>
  );
  const pickHost=id=>{ if(id===hostId) return; setHostId(id); setHostMenu(false); setSelR(null); setQ(''); };
  const updateQueue=(fn)=>{
    const next=fn(queueRef.current);
    queueRef.current=next;
    setQueue(next);
  };
  const pump=async()=>{
    if(activeRef.current) return;
    const next=queueRef.current.find(item=>item.state==='queued');
    if(!next) return;
    activeRef.current=true;
    updateQueue(items=>items.map(item=>item.id===next.id?{...item,state:'running'}:item));
    try{
      if(next.kind==='upload') await sftpUpload(hostId,next.localPath,next.remoteDir,next.id);
      else await sftpDownload(hostId,next.remotePath,next.localPath,next.id);
      updateQueue(items=>items.map(item=>item.id===next.id?{...item,state:'done',transferred:item.total||item.transferred}:item));
      setMsg(next.kind==='upload'?`${t('已上传')} ${next.name}`:`${t('已下载')} ${next.name}`);
      if(next.kind==='upload') await load(next.remoteDir);
      else await loadLocal(localPath);
    }catch(e){
      const message=String(e&&e.message?e.message:e);
      updateQueue(items=>items.map(item=>item.id===next.id?{...item,state:message.includes('取消')?'canceled':'error',error:message}:item));
      if(!message.includes('取消')) setErr(message);
    }finally{
      activeRef.current=false;
      setTimeout(pump,60);
    }
  };
  const enqueueUpload=localPath=>{
    if(!hostId||!localPath) return;
    const name=localPath.split(/[\\/]/).pop()||localPath;
    const id=`up-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    updateQueue(items=>[...items,{id,kind:'upload',name,localPath,remoteDir:path||'/',state:'queued',transferred:0,total:0}]);
    setTimeout(pump,30);
  };
  const enqueueDownload=async(entry)=>{
    const target=entry||selR;
    if(!hostId||!target||target.kind==='dir') return;
    const safe=String(target.name).replace(/[\\/:*?"<>|]/g,'_').replace(/^\.+$/,'_');
    const targetPath=joinLocal(localPath,safe);
    if(await localExists(targetPath) && !confirm(`${t('本地已存在')} ${target.name}，${t('覆盖？')}`)) return;
    const id=`down-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    updateQueue(items=>[...items,{id,kind:'download',name:target.name,remotePath:target.path,localPath:targetPath,state:'queued',transferred:0,total:target.size}]);
    setTimeout(pump,30);
  };
  const cancelTransfer=async(id)=>{
    const item=queueRef.current.find(value=>value.id===id);
    if(!item) return;
    if(item.state==='queued'){
      updateQueue(items=>items.map(value=>value.id===id?{...value,state:'canceled'}:value));
      return;
    }
    if(item.state==='running') await sftpCancel(id);
  };
  const upload=async()=>{
    if(!hostId) return;
    if(selL&&selL.kind!=='dir'){ enqueueUpload(selL.path); return; }
    try{
      setBusy(true); setErr('');
      const local=await sftpPickUpload(); if(!local) return;
      enqueueUpload(local);
    }catch(e){ setErr(String(e&&e.message?e.message:e)); }
    finally{ setBusy(false); }
  };
  const download=async(entry)=>{
    await enqueueDownload(entry);
  };
  const remove=async()=>{
    if(!hostId||!selR) return;
    if(!confirm(`${t('确定删除')} ${selR.name}？`)) return;
    try{
      setBusy(true); setErr('');
      await sftpRemove(hostId,selR.path);
      setMsg(`${t('已删除')} ${selR.name}`);
      await load(path);
    }catch(e){ setErr(String(e&&e.message?e.message:e)); }
    finally{ setBusy(false); }
  };
  const openName=kind=>{ setNameModal(kind); setNameValue(kind==='rename'&&selR?selR.name:''); };
  const submitName=async()=>{
    const name=nameValue.trim(); if(!name||!hostId) return;
    try{
      setBusy(true); setErr('');
      if(nameModal==='mkdir') await sftpMkdir(hostId,join(path,name));
      else if(selR) await sftpRename(hostId,selR.path,join(path,name));
      setNameModal(null);
      await load(path);
    }catch(e){ setErr(String(e&&e.message?e.message:e)); }
    finally{ setBusy(false); }
  };
  const pathParts=['/',...(path.split('/').filter(Boolean))];
  const remoteTools=[[t('下载'),!selR||selR.kind==='dir'],[t('重命名'),!selR],[t('删除'),!selR],'|',[t('取消选择'),!selR]];
  return (
    <div className="fm-page">
      <div className="fm-hd">
        <div className="t">{t('文件管理')}</div>
        <div className="s">{t('支持点击勾选、右键菜单与拖拽传输')}</div>
        <div className="sp"/>
      </div>
      <div className="fm">
        <div className={'fm-card'+(dropSide==='local'?' drop':'')}
          onDragOver={e=>{if(Array.from(e.dataTransfer.types).includes('application/x-charon-remote')){e.preventDefault();setDropSide('local');}}}
          onDragLeave={()=>setDropSide('')}
          onDrop={e=>{const raw=e.dataTransfer.getData('application/x-charon-remote');setDropSide('');if(!raw)return;e.preventDefault();try{enqueueDownload(JSON.parse(raw));}catch{}}}>
          <div className="fm-top">
            <div className="fm-name"><span className="ic"><Ic n="Monitor" size={14} sw={1.9}/></span>{t('本机')}</div>
            <div className="sp"/>
            <button className="fm-ico" title={t('新建文件夹')}><Ic n="Plus" size={13} sw={2}/></button>
            <button className="fm-ico" title={t('更多')}><Ic n={['Ellipsis','MoreHorizontal']} size={14} sw={2}/></button>
            <div className="fm-search"><Ic n="Search" size={11} sw={2}/><input placeholder={t('搜索')}/></div>
          </div>
          <Bars parts={localParts} onUp={localParentPath} onRefresh={()=>loadLocal(localPath)}
            onPath={i=>loadLocal(localAt(i))}/>
          <Tools items={[[t('上传'),!hostId||!selL||selL.kind==='dir'],[t('重命名'),true],'|',[t('删除'),true],[t('取消选择'),!selL]]}
            onAct={k=>{ if(k===t('上传')) upload(); else if(k===t('取消选择')) setSelL(null); }}/>
          <div className="fm-thead">
            <span>{t('名称')}</span><span>{t('修改时间')}</span><span className="r">{t('大小')}</span><span>{t('种类')}</span>
          </div>
          <div className="fm-rows" style={{paddingRight:9}}>
            {localLoading&&<div className="fm-empty">{t('正在读取本地目录…')}</div>}
            {!localLoading&&localErr&&<div className="fm-empty err">{localErr}</div>}
            {!localLoading&&!localErr&&L.length===0&&<div className="fm-empty">{t('此目录为空')}</div>}
            {!localLoading&&!localErr&&L.map((f,i)=><SftpRow key={f[5].path} f={f} i={i} sel={selL===f[5]} onSel={setSelL}
              onDragStart={(e,entry)=>e.dataTransfer.setData('application/x-charon-local',JSON.stringify(entry))}
              onOpen={entry=>entry.kind==='dir'?loadLocal(entry.path):enqueueUpload(entry.path)}/>)}
          </div>
          <div className="fm-foot">{t('本地')} {L.length} {t('项')}</div>
        </div>

        <div className="fm-mid">
          <button title={t('传到远程')} onClick={upload}><Ic n="ChevronRight" size={12} sw={2.2}/></button>
          <button title={t('传到本机')} onClick={()=>download()}><Ic n="ChevronLeft" size={12} sw={2.2}/></button>
        </div>

        <div className={'fm-card'+(dropSide==='remote'?' drop':'')}
          onDragOver={e=>{if(Array.from(e.dataTransfer.types).includes('application/x-charon-local')){e.preventDefault();setDropSide('remote');}}}
          onDragLeave={()=>setDropSide('')}
          onDrop={e=>{const raw=e.dataTransfer.getData('application/x-charon-local');setDropSide('');if(!raw)return;e.preventDefault();try{const entry=JSON.parse(raw);if(entry.kind!=='dir')enqueueUpload(entry.path);}catch{}}}>
          <div className="fm-top">
            <div className="fm-conn-wrap">
              <button className="fm-conn" onClick={()=>setHostMenu(v=>!v)}>
                <span className="nm">{host?host.name:t('选择主机')}</span>
                <span className="ad">{host?`${host.user}@${host.ip}`:t('未连接')}</span>
                <Ic n="ChevronDown" size={11} sw={2.2}/>
              </button>
              {hostMenu&&<div className="fm-hmenu">
                {ALL.map(h=><button key={h.id} className={'fm-hrow'+(h.id===hostId?' on':'')} onClick={()=>pickHost(h.id)}>
                  <span className="hn">{h.name}</span><span className="ha">{h.user}@{h.ip}</span>
                  <span className={'hd '+h.status}/>
                </button>)}
              </div>}
            </div>
            <div className="sp"/>
            <button className="fm-ico" title={t('刷新')} onClick={()=>load(path)}><Ic n="RefreshCw" size={13} sw={2}/></button>
            <button className="fm-ico primary" title={t('上传')} onClick={upload} disabled={busy}><Ic n="Upload" size={13} sw={2}/></button>
            <button className="fm-ico" title={t('新建文件夹')} onClick={()=>openName('mkdir')} disabled={!hostId||busy}><Ic n="Plus" size={13} sw={2}/></button>
            <button className="fm-ico" title={t('更多')}><Ic n={['Ellipsis','MoreHorizontal']} size={14} sw={2}/></button>
            <div className="fm-search" style={{width:74}}><Ic n="Search" size={11} sw={2}/><input placeholder={t('搜索')} value={q} onChange={e=>setQ(e.target.value)}/></div>
          </div>
          <Bars parts={pathParts} onUp={()=>load(parent())} onRefresh={()=>load(path)}
            onPath={i=>load(i===0?'/':'/'+pathParts.slice(1,i+1).join('/'))}/>
          <Tools items={remoteTools}
            onAct={k=>{ if(k===t('下载')) download(); else if(k===t('重命名')) openName('rename'); else if(k===t('删除')) remove(); else if(k===t('取消选择')) setSelR(null); }}/>
          <div className="fm-thead">
            <span>{t('名称')}</span><span>{t('修改时间')}</span><span className="r">{t('大小')}</span><span>{t('种类')}</span>
          </div>
          <div className="fm-rows" style={{paddingRight:9}}>
            {loading&&<div className="fm-empty">{t('正在读取远端目录…')}</div>}
            {!loading&&err&&<div className="fm-empty err">{err}</div>}
            {!loading&&!err&&R.length===0&&<div className="fm-empty">{host?t('此目录为空'):t('请选择主机')}</div>}
            {!loading&&!err&&R.map((f,i)=><SftpRow key={f[5]?f[5].path:f[0]} f={f} i={i} sel={selR===f[5]} onSel={setSelR}
              onDragStart={(e,entry)=>e.dataTransfer.setData('application/x-charon-remote',JSON.stringify(entry))}
              onOpen={entry=>entry.kind==='dir'?load(entry.path):download(entry)}/>)}
          </div>
          <div className="fm-foot">
            {err?t('连接失败'):`${R.length} ${t('项')} · ${R.filter(f=>f[1]==='dir').length} ${t('个目录')}`}
            {msg&&<span className="fm-msg">{msg}</span>}
          </div>
        </div>
      </div>
      {queue.length>0&&<div className="fm-queue">
        <div className="fm-qhead">{t('传输队列')}
          <span>{queue.filter(item=>item.state==='done').length}/{queue.length}</span>
          <button className="fm-qclear" onClick={()=>{ const next=queueRef.current.filter(item=>item.state==='running'||item.state==='queued'); queueRef.current=next; setQueue(next); }}>{t('清除已完成')}</button>
        </div>
        {queue.slice(-4).map(item=>{
          const pct=item.total?Math.min(100,Math.round(item.transferred/item.total*100)):(item.state==='done'?100:0);
          const label=item.state==='queued'?t('等待中'):item.state==='running'?t('传输中'):item.state==='done'?t('已完成'):item.state==='canceled'?t('已取消'):t('失败');
          return <div className="fm-qrow" key={item.id}>
            <span className={'qi '+(item.kind==='upload'?'up':'down')}>{item.kind==='upload'?'↑':'↓'}</span>
            <span className="qn" title={item.name}>{item.name}</span>
            <span className={'qs '+item.state}>{label}</span>
            <span className="qbar"><i style={{width:pct+'%'}}/></span>
            <span className="qp">{item.state==='running'?pct+'%':''}</span>
            <button className="fm-qx" onClick={()=>cancelTransfer(item.id)} disabled={item.state==='done'||item.state==='canceled'||item.state==='error'}>{t('取消')}</button>
          </div>;
        })}
      </div>}
      {nameModal&&<Modal title={nameModal==='mkdir'?t('新建文件夹'):t('重命名')} width={380} onClose={()=>setNameModal(null)}
        footer={<>
          <div style={{flex:1}}/>
          <button className="btn" onClick={()=>setNameModal(null)}>{t('取消')}</button>
          <button className="btn primary" onClick={submitName}>{t('确定')}</button>
        </>}>
        <div className="nh-field"><label>{t('名称')}</label>
          <input autoFocus value={nameValue} onChange={e=>setNameValue(e.target.value)}
            onKeyDown={e=>e.key==='Enter'&&submitName()} placeholder={t('输入名称')}/></div>
      </Modal>}
    </div>
  );
}

/* ══ 页面 ══════════════════════════════════════════ */
function Snippets(){
  const [sel,setSel]=useState(SNIPPETS[0]);
  return (
    <div style={{flex:1,minHeight:0,display:'flex',flexDirection:'column'}}>
      <div className="page-h" style={{padding:'30px 34px 0',marginBottom:14}}>
        <div className="page-t">片段</div>
        <div className="page-sub">通过 Gist 同步 · 18 个</div>
        <div className="sp"/>
        <button className="btn quiet">从 Gist 拉取</button>
        <button className="btn primary">{I.plus} 新建</button>
      </div>
      <div className="snip-wrap">
        <div className="snip-list">
          {SNIPPETS.map(s=>(
            <div key={s.id} className={'snip-item'+(sel.id===s.id?' on':'')} onClick={()=>setSel(s)}>
              <div className="n">{s.name}</div>
              <div className="m">{s.scope} · {s.when}</div>
            </div>
          ))}
        </div>
        <div className="snip-detail">
          <div style={{display:'flex',alignItems:'center',gap:11}}>
            <span style={{fontSize:19,color:'var(--fg)',letterSpacing:'-.015em'}}>{sel.name}</span>
            <span className="tag cu">gist</span>
            <div style={{flex:1}}/>
            <button className="btn quiet">历史</button>
            <button className="btn">运行</button>
          </div>
          <div style={{fontSize:12,color:'var(--fg-4)',marginTop:9}}>
            revision {sel.rev} · 最后推送 {sel.when}
          </div>
          <div className="code">{sel.body.split('\n').map((ln,i)=>(
            <div key={i}>{ln.split(/(\{\{[a-z]+\}\})/g).map((seg,j)=>
              /^\{\{/.test(seg)?<span key={j} className="v">{seg}</span>:seg)}</div>
          ))}</div>
          <div className="chiprow" style={{marginTop:18}}>
            {sel.vars.length?sel.vars.map(v=><span key={v} className="chip on">{`{{${v}}}`}</span>)
              :<span className="chip">无需变量</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Sync({onHostsChanged}){
  const t=useT();
  const [mode,setMode]=useState(null);
  const [pick,setPick]=useState({port:0,tags:0});
  const [dav,setDav]=useState({configured:false,url:'',username:'',path:'/charon/vault.charon'});
  const [gist,setGist]=useState({configured:false,gistId:'',filename:'charon-vault.charon.b64',updatedAt:'',url:''});
  const [gistCfg,setGistCfg]=useState(null);
  const [pwd,setPwd]=useState(null);
  const [davCfg,setDavCfg]=useState(null);
  const [busy,setBusy]=useState('');
  const [msg,setMsg]=useState('');
  const [err,setErr]=useState('');
  const [strategy,setStrategy]=useState('keep_local');
  const [conflicts,setConflicts]=useState([]);
  const [mergeState,setMergeState]=useState(null);
  const [choices,setChoices]=useState({});
  const flash=(m)=>{setMsg(m);setErr('');setTimeout(()=>setMsg(''),3200);};
  useEffect(()=>{syncWebdavStatus().then(setDav).catch(()=>{});syncGistStatus().then(setGist).catch(()=>{});},[]);
  const ask=(action)=>setPwd({action,value:'',confirm:'',err:''});
  const openDav=()=>setDavCfg({url:dav.url||'',username:dav.username||'',path:dav.path||'/charon/vault.charon',password:''});
  const openGist=()=>setGistCfg({token:'',gistId:gist.gistId||'',filename:gist.filename||'charon-vault.charon.b64',err:''});
  const runPwd=async()=>{
    if(!pwd)return;
    if(pwd.value.length<6){setPwd({...pwd,err:t('备份密码至少需要 6 个字符')});return;}
    if(pwd.action==='export'&&pwd.value!==pwd.confirm){setPwd({...pwd,err:t('两次输入的密码不一致')});return;}
    setBusy(pwd.action);setErr('');
    try{
      if(pwd.action==='export'){
        const p=await syncExport(pwd.value);flash(t('加密备份已导出')+' · '+p);
      }else if(pwd.action==='import'){
        const r=await syncImport(pwd.value, undefined, strategy);
        onHostsChanged&&onHostsChanged();
        if(r.conflicts&&r.conflicts.length){
          setConflicts(r.conflicts);setMergeState({password:pwd.value,path:r.path});setChoices({});
          flash(t('发现')+` ${r.conflicts.length} ${t('处冲突，请逐项选择')}`);
          setPwd(null);
        }else{
          setConflicts([]);setMergeState(null);
          flash(t('备份已导入')+` · +${r.imported} / ~${r.updated}`);
          setMode(null);setPwd(null);
        }
      }else if(pwd.action==='upload'){
        const p=await syncWebdavUpload(pwd.value);flash(t('已上传到 WebDAV')+' · '+p);
      }else if(pwd.action==='download'){
        const r=await syncWebdavDownload(pwd.value);onHostsChanged&&onHostsChanged();flash(t('已从 WebDAV 恢复')+` · +${r.imported} / ~${r.updated}`);
      }else if(pwd.action==='gist_upload'){
        const g=await syncGistUpload(pwd.value);setGist(g);flash(t('已上传到 Gist')+' · '+(g.gistId||'').slice(0,7));
      }else if(pwd.action==='gist_download'){
        const r=await syncGistDownload(pwd.value);onHostsChanged&&onHostsChanged();flash(t('已从 Gist 恢复')+` · +${r.imported} / ~${r.updated}`);
      }
      setPwd(null);
    }catch(e){setPwd({...pwd,err:String(e)});}
    finally{setBusy('');}
  };
  const applyMerge=async(allRemote)=>{
    if(!mergeState||!conflicts.length)return;
    const fields=['name','protocol','auth_method','group','tags','note','os','status'];
    const sel={};
    conflicts.forEach(c=>{
      const row={};
      fields.forEach(f=>{
        if((c.local[f]||'')===(c.remote[f]||''))return;
        row[f]=allRemote?'remote':((choices[c.hostId]&&choices[c.hostId][f])||'local');
      });
      sel[c.hostId]=row;
    });
    setBusy('merge');setErr('');
    try{
      const r=await syncImport(mergeState.password,mergeState.path,'merge',sel);
      setConflicts([]);setMergeState(null);setChoices({});
      onHostsChanged&&onHostsChanged();
      flash(t('冲突已处理')+` · +${r.imported} / ~${r.updated}`);
    }catch(e){setErr(String(e));}
    finally{setBusy('');}
  };
  const saveDav=async()=>{
    if(!davCfg)return;
    setBusy('dav');
    try{
      const s=await syncWebdavSave(davCfg.url,davCfg.username,davCfg.password,davCfg.path);
      setDav(s);setDavCfg(null);flash(t('WebDAV 配置已保存'));
    }catch(e){setDavCfg({...davCfg,err:String(e)});}
    finally{setBusy('');}
  };
  const testDav=async()=>{setBusy('test');try{const r=await syncWebdavTest();flash(t('WebDAV 连接正常')+` · HTTP ${r.status}`);}catch(e){setErr(String(e));}finally{setBusy('');}};
  const saveGist=async()=>{
    if(!gistCfg)return;
    setBusy('gist');
    try{
      const s=await syncGistSave(gistCfg.token,gistCfg.gistId,gistCfg.filename);
      setGist(s);setGistCfg(null);flash(t('Gist 配置已保存'));
    }catch(e){setGistCfg({...gistCfg,err:String(e)});}
    finally{setBusy('');}
  };
  const testGist=async()=>{setBusy('gisttest');try{const r=await syncGistTest();flash(t('Gist 连接正常')+' · '+r.login+(r.gistFound?' · '+t('已找到备份'):''));}catch(e){setErr(String(e));}finally{setBusy('');}};
  const gistShort=(gist.gistId||'').slice(0,7);
  const davHost=(()=>{try{return new URL(dav.url).host;}catch{return dav.url||'—';}})();
  return (
    <div className="page">
      <div className="page-h">
        <div className="page-t">同步</div>
        <div className="page-sub">端到端加密 · 存储归你</div>
        <div className="sp"/>
        <button className="btn quiet" onClick={()=>ask('export')}>{t('导出备份')}</button>
        <button className="btn quiet" onClick={()=>ask('import')}>{t('导入备份')}</button>
        <button className="btn primary" onClick={()=>dav.configured?ask('upload'):openDav()}>{t('立即同步')}</button>
      </div>
      <div className="strip">
        <div className="it"><span className="k">加密</span><span className="v">AES-256-GCM</span></div>
        <div className="it"><span className="k">密钥派生</span><span className="v">Argon2id · 64 MiB</span></div>
        <div className="it"><span className="k">密码</span><span className="v">仅本次使用</span></div>
        <div className="it"><span className="k">设备</span><span className="v">本机</span></div>
      </div>
      <div className="sync-grid">
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <div className="card">
            <div className="card-h"><Mark size={14}/><span className="t">WebDAV</span><div className="sp"/>
              <span className={'tag '+(dav.configured?'ok':'')}>{dav.configured?t('正常'):t('未配置')}</span>
            </div>
            <div className="card-b">
              <div className="line"><span className="k">服务器</span><span className="v">{davHost}</span></div>
              <div className="line"><span className="k">路径</span><span className="v">{dav.path||'/charon/vault.charon'}</span></div>
              <div className="line"><span className="k">账号</span><span className="v">{dav.username||'—'}</span></div>
              <div className="sync-acts" style={{paddingTop:10}}>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={openDav}>{t('配置')}</button>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={()=>dav.configured?testDav():openDav()} disabled={busy==='test'}>{busy==='test'?t('测试中…'):t('测试连接')}</button>
                <div style={{flex:1}}/>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={()=>dav.configured?ask('download'):openDav()}>{t('从云端恢复')}</button>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-h"><span style={{display:'flex',color:'var(--fg-3)'}}>{I.snip}</span><span className="t">Gist</span><div className="sp"/><span className={'tag '+(gist.configured?'ok':'')}>{gist.configured?t('正常'):t('未配置')}</span></div>
            <div className="card-b">
              <div className="line"><span className="k">Gist</span><span className="v">{gistShort||t('首次上传自动创建')}</span></div>
              <div className="line"><span className="k">{t('备份文件')}</span><span className="v">{gist.filename||'charon-vault.charon.b64'}</span></div>
              <div className="line"><span className="k">{t('上次')}</span><span className="v">{gist.updatedAt?new Date(gist.updatedAt).toLocaleString():'—'}</span></div>
              <div className="sync-acts" style={{paddingTop:10}}>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={openGist}>{t('配置')}</button>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} disabled={busy==='gisttest'} onClick={()=>gist.configured?testGist():openGist()}>{busy==='gisttest'?t('测试中…'):t('测试连接')}</button>
                <div style={{flex:1}}/>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={()=>gist.configured?ask('gist_upload'):openGist()}>{t('上传')}</button>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={()=>gist.configured?ask('gist_download'):openGist()}>{t('从 Gist 恢复')}</button>
              </div>
            </div>
          </div>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          {false&&conflicts.length===0&&<div className="card">
            <div className="card-h">
              <span className="tag err">{t('冲突')}</span><span className="t">web-01.edge</span>
              <div className="sp"/><span style={{fontSize:11.5,color:'var(--fg-4)'}}>
                {mode==='done'?'已解决':t('两台设备同时修改')}
              </span>
            </div>
            <div className="card-b" style={{paddingTop:2}}>
              {mode==='done'&&<div className="sync-done">
                <span className="ck"><Ic n={['Check','CheckCheck']} size={13} sw={2.4}/></span>
                <div style={{flex:1}}>
                  <div className="t1">{t('冲突已解决')}</div>
                  <div className="t2">web-01.edge · revision 43 · {t('已推送')} 10:42</div>
                </div>
                <button className="btn quiet" style={{height:27,fontSize:11.5}} onClick={()=>{setMode(null);setPick({port:0,tags:0});}}>{t('查看')}</button>
              </div>}
              {!mode&&<>
                <div className="diff">
                  <div className="col h">
                    <div className="hd">本机 · 2 分钟前</div>
                    <div className="ln">port  <span className="add">22</span></div>
                    <div className="ln">tags  nginx, <span className="add">edge</span></div>
                  </div>
                  <div className="col">
                    <div className="hd">MBP-16 · 18 分钟前</div>
                    <div className="ln">port  <span className="del">2222</span></div>
                    <div className="ln">tags  nginx</div>
                  </div>
                </div>
                <div className="sync-acts">
                  <button className="btn primary" style={{height:29,fontSize:12.5}} onClick={()=>setMode('done')}>{t('保留本机')}</button>
                  <button className="btn" style={{height:29,fontSize:12.5}} onClick={()=>setMode('done')}>{t('采用远端')}</button>
                  <button className="btn quiet" style={{height:29,fontSize:12.5}} onClick={()=>setMode('merge')}>{t('逐字段合并')}</button>
                </div>
              </>}
              {mode==='merge'&&<>
                <div className="sync-merge">
                  <div className="sm-h"><span>{t('字段')}</span><span>本机</span><span>MBP-16</span></div>
                  {[['port','22','2222'],['tags','nginx, edge','nginx']].map(([k,a,b])=>(
                    <div className="sm-row" key={k}>
                      <span className="k">{k}</span>
                      <button className={pick[k]===0?'on':''} onClick={()=>setPick(p=>({...p,[k]:0}))}>
                        {pick[k]===0&&<Ic n="Check" size={10} sw={2.6}/>}{a}
                      </button>
                      <button className={pick[k]===1?'on':''} onClick={()=>setPick(p=>({...p,[k]:1}))}>
                        {pick[k]===1&&<Ic n="Check" size={10} sw={2.6}/>}{b}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="sync-acts">
                  <button className="btn quiet" style={{height:29,fontSize:12.5}} onClick={()=>setMode(null)}>{t('取消')}</button>
                  <div style={{flex:1}}/>
                  <button className="btn primary" style={{height:29,fontSize:12.5}} onClick={()=>setMode('done')}>{t('应用并同步')}</button>
                </div>
              </>}
            </div>
          </div>}
          <div className="card">
            <div className="card-h"><span className="t">最近</span></div>
            <div className="card-b" style={{paddingTop:2}}>
              <div className="evlist">
                {EVENTS.map((e,i)=>(
                  <div key={i} className={'ev'+(e.cu?' cu':'')}>
                    <span className="dotc"/>
                    <div className="b">
                      <div className="t1"><span>{e.what}</span><span style={{fontSize:11,color:'var(--fg-4)'}}>{e.kind}</span><span className="when">{e.t}</span></div>
                      <div className="t2">{e.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {conflicts.length>0&&<div className="card sync-resolve">
        <div className="card-h">
          <span className="tag err">{t('冲突')}</span><span className="t">{t('逐字段合并')}</span>
          <div className="sp"/><span style={{fontSize:11.5,color:'var(--fg-4)'}}>{conflicts.length} {t('台主机需要选择')}</span>
        </div>
        <div className="card-b" style={{paddingTop:4}}>
          {conflicts.map(c=>{
            const labels={name:['名称','name'],protocol:['协议','protocol'],auth_method:['认证','authMethod'],group:['分组','group'],tags:['标签','tags'],note:['备注','note'],os:['系统','os'],status:['状态','status']};
            const fields=Object.keys(labels).filter(f=>(c.local[labels[f][1]]||'')!==(c.remote[labels[f][1]]||''));
            return <div className="sync-conflict" key={c.hostId}>
              <div className="sc-h"><span className="nm">{c.hostName}</span><span>{t('本机')} / {t('云端')}</span></div>
              {fields.map(f=>{
                const sel=(choices[c.hostId]&&choices[c.hostId][f])||'local';
                return <div className="sc-row" key={f}>
                  <span className="k">{t(labels[f][0])}</span>
                  <button className={sel==='local'?'on':''} onClick={()=>setChoices(v=>({...v,[c.hostId]:{...(v[c.hostId]||{}),[f]:'local'}}))}>{c.local[labels[f][1]]||'—'}</button>
                  <button className={sel==='remote'?'on':''} onClick={()=>setChoices(v=>({...v,[c.hostId]:{...(v[c.hostId]||{}),[f]:'remote'}}))}>{c.remote[labels[f][1]]||'—'}</button>
                </div>;
              })}
            </div>;
          })}
          <div className="sync-acts" style={{paddingTop:10}}>
            <button className="btn quiet" style={{height:29,fontSize:12.5}} onClick={()=>{setConflicts([]);setMergeState(null);}}>{t('全部保留本机')}</button>
            <button className="btn quiet" style={{height:29,fontSize:12.5}} onClick={()=>applyMerge(true)}>{t('全部采用云端')}</button>
            <div style={{flex:1}}/>
            <button className="btn primary" style={{height:29,fontSize:12.5}} disabled={busy==='merge'} onClick={()=>applyMerge(false)}>{busy==='merge'?t('处理中…'):t('应用选择')}</button>
          </div>
        </div>
      </div>}
      {(msg||err)&&<div style={{marginTop:14,fontSize:12,color:err?'var(--err)':'var(--ok)'}}>{err||msg}</div>}
      {pwd&&<Modal title={pwd.action==='export'?t('导出加密备份'):pwd.action==='import'?t('导入加密备份'):pwd.action==='upload'?t('上传到 WebDAV'):pwd.action==='download'?t('从 WebDAV 恢复'):pwd.action==='gist_upload'?t('上传到 Gist'):t('从 Gist 恢复')} onClose={()=>{if(!busy)setPwd(null);}} width={430}
        footer={<>
          <button className="btn quiet" onClick={()=>{if(!busy)setPwd(null);}}>{t('取消')}</button>
          <div style={{flex:1}}/>
          <button className="btn primary" disabled={!!busy} onClick={runPwd}>{busy?t('处理中…'):t('确定')}</button>
        </>}>
        <div className="field">
          <label>{pwd.action==='export'?t('设置备份密码'):t('备份密码')}</label>
          <div className="nh-in"><input type="password" autoFocus value={pwd.value} placeholder={t('至少 6 个字符')} onChange={e=>setPwd({...pwd,value:e.target.value,err:''})}/></div>
        </div>
        {pwd.action==='import'&&<div className="field"><label>{t('冲突处理')}</label>
          <Seg2 items={[t('保留本机'),t('采用远端'),t('逐字段合并')]} def={strategy==='remote'?1:strategy==='merge'?2:0}
            onChange={i=>setStrategy(i===1?'remote':i===2?'merge':'keep_local')}/>
        </div>}
        {pwd.action==='export'&&<div className="field"><label>{t('确认密码')}</label>
          <div className="nh-in"><input type="password" value={pwd.confirm} onChange={e=>setPwd({...pwd,confirm:e.target.value,err:''})}/></div>
        </div>}
        <div style={{fontSize:11.5,color:'var(--fg-4)',lineHeight:1.6}}>{t('密码仅用于本次加密/解密，不会写入数据库或日志；备份不包含登录密码和私钥内容。')}</div>
        {pwd.err&&<div className="nh-error" style={{marginTop:10}}>{pwd.err}</div>}
      </Modal>}
      {davCfg&&<Modal title={t('WebDAV 配置')} onClose={()=>{if(!busy)setDavCfg(null);}} width={460}
        footer={<>
          <button className="btn quiet" onClick={()=>{if(!busy)setDavCfg(null);}}>{t('取消')}</button>
          <div style={{flex:1}}/>
          <button className="btn primary" disabled={!!busy} onClick={saveDav}>{busy?t('保存中…'):t('保存')}</button>
        </>}>
        <div className="field"><label>{t('服务器地址')}</label>
          <div className="nh-in"><input autoFocus value={davCfg.url} placeholder="https://dav.example.com/remote.php/dav/files/user" onChange={e=>setDavCfg({...davCfg,url:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>{t('用户名')}</label>
          <div className="nh-in"><input value={davCfg.username} onChange={e=>setDavCfg({...davCfg,username:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>{t('密码')}</label>
          <div className="nh-in"><input type="password" value={davCfg.password} placeholder={dav.configured?t('留空则不修改'):''} onChange={e=>setDavCfg({...davCfg,password:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>{t('备份文件路径')}</label>
          <div className="nh-in"><input value={davCfg.path} placeholder="/charon/vault.charon" onChange={e=>setDavCfg({...davCfg,path:e.target.value,err:''})}/></div>
        </div>
        <div style={{fontSize:11.5,color:'var(--fg-4)',lineHeight:1.6}}>{t('WebDAV 密码保存在 Windows 凭据管理器；备份文件在本机加密后上传。')}</div>
        {davCfg.err&&<div className="nh-error" style={{marginTop:10}}>{davCfg.err}</div>}
      </Modal>}
      {gistCfg&&<Modal title={t('Gist 配置')} onClose={()=>{if(!busy)setGistCfg(null);}} width={460}
        footer={<>
          <button className="btn quiet" onClick={()=>{if(!busy)setGistCfg(null);}}>{t('取消')}</button>
          <div style={{flex:1}}/>
          <button className="btn primary" disabled={!!busy} onClick={saveGist}>{busy?t('保存中…'):t('保存')}</button>
        </>}>
        <div className="field"><label>{t('Gist 访问令牌')}</label>
          <div className="nh-in"><input type="password" autoFocus value={gistCfg.token} placeholder={gist.configured?t('留空则不修改'):'ghp_…'} onChange={e=>setGistCfg({...gistCfg,token:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>Gist ID</label>
          <div className="nh-in"><input value={gistCfg.gistId} placeholder={t('留空则在首次上传时自动创建')} onChange={e=>setGistCfg({...gistCfg,gistId:e.target.value,err:''})}/></div>
        </div>
        <div className="field"><label>{t('备份文件名')}</label>
          <div className="nh-in"><input value={gistCfg.filename} placeholder="charon-vault.charon.b64" onChange={e=>setGistCfg({...gistCfg,filename:e.target.value,err:''})}/></div>
        </div>
        <div style={{fontSize:11.5,color:'var(--fg-4)',lineHeight:1.6}}>{t('Token 仅保存在 Windows 凭据管理器；Gist 中只保存加密后的备份，不含密码和私钥。')}</div>
        {gistCfg.err&&<div className="nh-error" style={{marginTop:10}}>{gistCfg.err}</div>}
      </Modal>}
    </div>
  );
}

const CMDS=[
  {n:'查看 Nginx 错误日志', c:'tail -f /var/log/nginx/error.log', t:'web'},
  {n:'磁盘占用 Top 10', c:'du -h --max-depth=1 / | sort -rh | head -10', t:'巡检'},
  {n:'重启服务', c:'sudo systemctl restart {{service}}', t:'运维'},
  {n:'实时连接数', c:'ss -tn state established | wc -l', t:'网络'},
  {n:'清理 Docker', c:'docker system prune -af --volumes', t:'docker'},
  {n:'最近登录记录', c:'last -n 20', t:'安全'},
];
function QuickCmds(){
  return (
    <div className="page">
      <div className="phead">
        <div>
          <div className="t">快捷命令</div>
          <div className="s">6 条命令 · 可直接推送到当前会话</div>
        </div>
        <div className="r"><button className="btn primary">{I.plus} 新建命令</button></div>
      </div>
      <div className="qc-grid">
        {CMDS.map(c=>(
          <div key={c.n} className="qc-card">
            <div className="qc-h"><span className="qc-n">{c.n}</span><span className="tag">{c.t}</span></div>
            <div className="qc-code">{c.c}</div>
            <div className="qc-f">
              <span className="qc-when">推送到当前标签</span>
              <button className="btn quiet">运行</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const LOGS=[
  {t:'12:41:08', lv:'ok', m:'已连接到 web-01.edge (10.24.8.11) · ed25519'},
  {t:'12:39:52', lv:'ok', m:'云同步完成 · WebDAV · 12 个文件 / 2.4 MB'},
  {t:'12:36:10', lv:'warn', m:'db-primary 连接超时，30 秒后自动重试'},
  {t:'12:31:44', lv:'info', m:'标签 sfTP · nas.local 已打开'},
  {t:'12:22:03', lv:'ok', m:'密钥 ferry@studio 已解锁'},
  {t:'12:05:17', lv:'err', m:'stg-api 认证失败：Permission denied (publickey)'},
  {t:'11:58:31', lv:'info', m:'设置已修改 · 终端主题 Charon'},
  {t:'11:47:09', lv:'ok', m:'从 Gist 拉取 6 条快捷命令'},
];
function Logs({onExport}){
  return (
    <div className="page">
      <div className="phead">
        <div>
          <div className="t">日志</div>
          <div className="s">会话、同步与连接记录 · 保留 30 天</div>
        </div>
        <div className="r">
          <button className="btn quiet" onClick={onExport}>
            <Ic n="Download" size={13} sw={1.9}/>{' '}导出
          </button>
        </div>
      </div>
      <div className="logcard">
        {LOGS.map((l,i)=>(
          <div key={i} className="logrow">
            <span className="lt">{l.t}</span>
            <span className={'lv '+l.lv}>{l.lv.toUpperCase()}</span>
            <span className="lm">{l.m}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Keys(){
  const keys=[['ferry@studio','ed25519','SHA256:9k2Lm4Qp8ZrT1xVbNw3yHf6Jc0AeDs7Ug','生产 · 预发'],
              ['ferry@work','ed25519','SHA256:Qb7nR2tYv5Kw9pLm3Zx8Cf1Hd4Ae6Uj0Gs','预发'],
              ['ferry@nas','rsa-4096','SHA256:Lp3Wq8Zm2Tv6Yr1Nk5Bc9Xf4Hd7Ae0Ug','本机']];
  return (
    <div className="page">
      <div className="page-h">
        <div className="page-t">密钥</div><div className="page-sub">只存在本机，不同步</div>
        <div className="sp"/><button className="btn primary">{I.plus} 生成</button>
      </div>
      <div className="card">
        {keys.map((k,i)=>(
          <div key={k[0]} style={{display:'flex',alignItems:'center',gap:18,padding:'17px 20px',borderTop:i?'1px solid var(--line)':'none'}}>
            <div style={{width:140}}>
              <div style={{fontSize:13.5,color:'var(--fg)'}}>{k[0]}</div>
              <div style={{fontSize:11.5,color:'var(--fg-4)',marginTop:4}}>{k[1]}</div>
            </div>
            <div style={{flex:1,fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:'var(--fg-3)'}}>{k[2]}</div>
            <span className="tag">{k[3]}</span>
          </div>
        ))}
      </div>
      <div style={{fontSize:12.5,color:'var(--fg-4)',marginTop:18,lineHeight:2}}>
        公钥可以通过 Gist 分享给队友 —— 私钥永远不会离开这台设备。
      </div>
    </div>
  );
}

function Modal({title,onClose,children,footer,width}){
  useEffect(()=>{
    const h=e=>{if(e.key==='Escape')onClose();};
    window.addEventListener('keydown',h);return ()=>window.removeEventListener('keydown',h);
  },[onClose]);
  return (
    <div className="modal-scrim">
      <div className="modal" style={width?{width}:null}>
        <div className="modal-h" data-tauri-drag-region>
          <span className="t" data-tauri-drag-region>{title}</span>
          <button className="x" onClick={onClose}><Ic n="X" size={15} sw={2}/></button>
        </div>
        <div className="modal-b">{children}</div>
        {footer&&<div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

const Toggle=({on})=>(
  <div style={{width:38,height:22,borderRadius:11,background:on?'var(--cu-fill)':'var(--line-2)',display:'flex',alignItems:'center',padding:2,justifyContent:on?'flex-end':'flex-start',cursor:'pointer',transition:'background .18s'}}>
    <div style={{width:18,height:18,borderRadius:'50%',background:'#fff',transition:'all .18s',boxShadow:'0 1px 3px rgba(0,0,0,.28)'}}/>
  </div>
);

function Seg2({items,def=0,onChange}){
  const [i,setI]=useState(def);
  return (
    <div className="seg2">
      {items.map((t,j)=>(
        <button key={t} className={j===i?'on':''} onClick={()=>{setI(j);onChange&&onChange(j);}}>{t}</button>
      ))}
    </div>
  );
}

function Sw({on,onChange}){
  const [v,setV]=useState(!!on);
  useEffect(()=>{setV(!!on);},[on]);
  return <button className="set-tog" onClick={()=>{const next=!v;setV(next);onChange&&onChange(next);}}><Toggle on={v}/></button>;
}
const TERM_THEMES=[
  ['Charon','#0B0E14','#4C8DFF'],
  ['Solarized','#002B36','#B58900'],
  ['Dracula','#282A36','#BD93F9'],
  ['Nord','#2E3440','#88C0D0'],
];
function ThemePick(){
  const [i,setI]=useState(0);
  return (<div className="tpick">
    {TERM_THEMES.map(([n,bg,ac],j)=>(
      <button key={n} className={j===i?'on':''} onClick={()=>setI(j)} title={n}>
        <span className="sw" style={{background:bg}}><i style={{background:ac}}/></span>{n}
      </button>
    ))}
  </div>);
}

const VENDORS=[
  {id:'anthropic',name:'Anthropic',base:'https://api.anthropic.com',model:'Claude Sonnet',color:'#D97757',d:'M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z'},
  {id:'openai',name:'OpenAI',base:'https://api.openai.com/v1',model:'GPT-4o',color:'auto',d:'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z'},
  {id:'deepseek',name:'DeepSeek',base:'https://api.deepseek.com',model:'deepseek-chat',color:'#4D6BFE',d:'M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45'},
  {id:'googlegemini',name:'Google Gemini',base:'https://generativelanguage.googleapis.com',model:'gemini-2.5-pro',color:'#4285F4',d:'M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81'},
  {id:'moonshotai',name:'Moonshot',base:'https://api.moonshot.cn/v1',model:'kimi-k2',color:'auto',d:'m1.053 16.91 9.538 2.55a21 20.981 0 0 0 .06 2.031l5.956 1.592a12 11.99 0 0 1-15.554-6.172m-1.02-5.79 11.352 3.035a21 20.981 0 0 0-.469 2.01l10.817 2.89a12 11.99 0 0 1-1.845 2.004L.658 15.918a12 11.99 0 0 1-.625-4.796m1.593-5.146L13.573 9.17a21 20.981 0 0 0-1.01 1.874l11.297 3.02a21 20.981 0 0 1-.67 2.362l-11.55-3.087L.125 10.26a12 11.99 0 0 1 1.499-4.285ZM6.067 1.58l11.285 3.016a21 20.981 0 0 0-1.688 1.719l7.824 2.091a21 20.981 0 0 1 .513 2.664L2.107 5.218a12 11.99 0 0 1 3.96-3.638M21.68 4.866 7.222 1.003A12 11.99 0 0 1 21.68 4.866'},
  {id:'qwen',name:'Qwen',base:'https://dashscope.aliyuncs.com/compatible-mode/v1',model:'qwen-plus',color:'#615CED',d:'M23.919 14.545 20.817 9.17l1.47-2.544a.56.56 0 0 0 0-.566l-1.633-2.83a.57.57 0 0 0-.49-.283h-6.207L12.487.402a.57.57 0 0 0-.49-.284H8.732a.56.56 0 0 0-.49.284L5.139 5.775h-2.94a.56.56 0 0 0-.49.284L.077 8.887a.56.56 0 0 0 0 .567L3.18 14.83l-1.47 2.545a.56.56 0 0 0 0 .566l1.634 2.83a.57.57 0 0 0 .49.283h6.205l1.47 2.545a.57.57 0 0 0 .49.284h3.266a.57.57 0 0 0 .49-.284l3.104-5.375h2.94a.57.57 0 0 0 .49-.283l1.634-2.828a.55.55 0 0 0-.004-.568M8.733.686l1.634 2.828-1.634 2.828H21.8L20.164 9.17H7.425L5.63 6.06Zm1.306 19.801-6.205-.002 1.634-2.83h3.265L2.201 6.344h3.267q3.182 5.517 6.367 11.032zm10.124-5.66L18.53 12l-6.532 11.315-1.634-2.83c2.129-3.673 4.25-7.351 6.373-11.028h3.592l3.102 5.374z'},
  {id:'mistralai',name:'Mistral',base:'https://api.mistral.ai/v1',model:'mistral-large-latest',color:'#FF7000',d:'M17.143 3.429v3.428h-3.429v3.429h-3.428V6.857H6.857V3.43H3.43v13.714H0v3.428h10.286v-3.428H6.857v-3.429h3.429v3.429h3.429v-3.429h3.428v3.429h-3.428v3.428H24v-3.428h-3.43V3.429z'},
  {id:'minimax',name:'MiniMax',base:'https://api.minimax.chat/v1',model:'MiniMax-Text-01',color:'#F04E23',d:'M11.43 3.92a.86.86 0 1 0-1.718 0v14.236a1.999 1.999 0 0 1-3.997 0V9.022a.86.86 0 1 0-1.718 0v3.87a1.999 1.999 0 0 1-3.997 0V11.49a.57.57 0 0 1 1.139 0v1.404a.86.86 0 0 0 1.719 0V9.022a1.999 1.999 0 0 1 3.997 0v9.134a.86.86 0 0 0 1.719 0V3.92a1.998 1.998 0 1 1 3.996 0v11.788a.57.57 0 1 1-1.139 0zm10.572 3.105a2 2 0 0 0-1.999 1.997v7.63a.86.86 0 0 1-1.718 0V3.923a1.999 1.999 0 0 0-3.997 0v16.16a.86.86 0 0 1-1.719 0V18.08a.57.57 0 1 0-1.138 0v2a1.998 1.998 0 0 0 3.996 0V3.92a.86.86 0 0 1 1.719 0v12.73a1.999 1.999 0 0 0 3.996 0V9.023a.86.86 0 1 1 1.72 0v6.686a.57.57 0 0 0 1.138 0V9.022a2 2 0 0 0-1.998-1.997'},
  {id:'xiaomi',name:'Xiaomi MiMo',base:'https://api.mimo.xiaomi.com/v1',model:'mimo-7b-rl',color:'#FF6900',d:'M12 0C8.016 0 4.756.255 2.493 2.516.23 4.776 0 8.033 0 12.012c0 3.98.23 7.235 2.494 9.497C4.757 23.77 8.017 24 12 24c3.983 0 7.243-.23 9.506-2.491C23.77 19.247 24 15.99 24 12.012c0-3.984-.233-7.243-2.502-9.504C19.234.252 15.978 0 12 0zM4.906 7.405h5.624c1.47 0 3.007.068 3.764.827.746.746.827 2.233.83 3.676v4.54a.15.15 0 0 1-.152.147h-1.947a.15.15 0 0 1-.152-.148V11.83c-.002-.806-.048-1.634-.464-2.051-.358-.36-1.026-.441-1.72-.458H7.158a.15.15 0 0 0-.151.147v6.98a.15.15 0 0 1-.152.148H4.906a.15.15 0 0 1-.15-.148V7.554a.15.15 0 0 1 .15-.149zm12.131 0h1.949a.15.15 0 0 1 .15.15v8.892a.15.15 0 0 1-.15.148h-1.949a.15.15 0 0 1-.151-.148V7.554a.15.15 0 0 1 .151-.149zM8.92 10.948h2.046c.083 0 .15.066.15.147v5.352a.15.15 0 0 1-.15.148H8.92a.15.15 0 0 1-.152-.148v-5.352a.15.15 0 0 1 .152-.147Z'},
  {id:'glm',name:'GLM',base:'https://open.bigmodel.cn/api/paas/v4',model:'glm-4.6',color:'#2E5BFF',letter:'G'},
];
const VById=Object.fromEntries(VENDORS.map(v=>[v.id,v]));
function VLogo({id,size=15}){
  const v=VById[id];
  if(!v) return <span className="vlogo"><Ic n={['SlidersHorizontal','Sliders']} size={size-3} sw={2}/></span>;
  if(v.letter) return (
    <span className="vlogo" style={{width:size,height:size,borderRadius:size>14?4:3,background:v.color,color:'#fff',
      fontSize:Math.max(7,Math.round(size*.56)),fontWeight:700,lineHeight:1,letterSpacing:'-.02em'}}>{v.letter}</span>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={v.color==='auto'?'currentColor':v.color}
      style={{display:'block',flex:'none'}}><path d={v.d}/></svg>
  );
}

const SET_SUB={基础:'界面、字体与启动行为',终端:'外观、输入与回滚',快捷键:'全部可自定义',
  安全:'锁定、密钥与确认',账号:'登录、设备与订阅',云同步:'GitHub Gist、WebDAV、加密与恢复',
  'Agent':'模型、密钥与对话行为',关于:'版本、许可与数据'};

function SettingsModal({onClose,lang,setLang,initialSec,syncProv,setSyncProv,closeBehavior,setCloseBehavior}){
  const t=useT();
  const [sec,setSec]=useState(initialSec||'基础');
  const [q,setQ]=useState('');
  const [auto,setAuto]=useState(false);
  useEffect(()=>{autostartEnabled().then(setAuto).catch(()=>{});},[]);
  const toggleAuto=async(v)=>{
    try{await setAutostart(v);setAuto(v);}catch(e){setAuto(!v);}
  };
  const [sp,setSp]=useState(syncProv==null?1:syncProv);
  const [provs,setProvs]=useState([]);
  const [provMsg,setProvMsg]=useState('');
  const [vmenu,setVmenu]=useState(false);
  const [draft,setDraft]=useState(null);
  const [draftMsg,setDraftMsg]=useState('');
  const [editing,setEditing]=useState(null);
  const [ptest,setPtest]=useState(null);
  const [updMsg,setUpdMsg]=useState('');
  useEffect(()=>{
    aiStatus().then(s=>{
      setProvs((s.providers||[]).map(p=>({id:p.id,vid:p.vendor||'custom',name:p.name,base:p.baseUrl.replace(/^https?:\/\//,''),model:p.model,hasKey:p.hasKey})));
    }).catch(()=>{});
  },[]);
  const testProv=async id=>{
    setPtest({id,s:'busy'});
    try{
      const msg=await aiTestProvider(id);
      setPtest({id,s:'ok',msg});
      setTimeout(()=>setPtest(null),2600);
    }catch(e){
      setPtest({id,s:'err',msg:String(e&&e.message||e)});
    }
  };
  const [known,setKnown]=useState([]);
  const [knownMsg,setKnownMsg]=useState('');
  const refreshKnown=async()=>{
    try{ setKnown(await listKnownHosts()); }catch(e){ setKnownMsg(String(e&&e.message||e)); }
  };
  useEffect(()=>{ if(sec==='安全') refreshKnown(); },[sec]);
  const doImportKnown=async()=>{
    try{
      const r=await importKnownHosts();
      if(!r) return;
      setKnownMsg(t('导入完成')+`：${r.imported} ${t('条')}，${t('跳过')} ${r.skipped} ${t('条')}`);
      await refreshKnown();
    }catch(e){ setKnownMsg(String(e&&e.message||e)); }
  };
  const doExportKnown=async()=>{
    try{
      const r=await exportKnownHosts();
      if(!r) return;
      setKnownMsg(t('导出完成')+`：${r.exported} ${t('条')}`);
    }catch(e){ setKnownMsg(String(e&&e.message||e)); }
  };
  const removeKnown=async k=>{
    if(!confirm(t('从已知主机中删除？'))) return;
    try{
      await deleteKnownHost(k.host,k.port,k.keyType);
      await refreshKnown();
      setKnownMsg(t('已删除'));
    }catch(e){ setKnownMsg(String(e&&e.message||e)); }
  };
  const addProv=async()=>{
    if(!draft) return;
    if(!draft.name||!draft.name.trim()){setDraftMsg(t('请填写供应商名称'));return;}
    if(!draft.base||!draft.base.trim()){setDraftMsg(t('请填写服务地址'));return;}
    if(!draft.model||!draft.model.trim()){setDraftMsg(t('请填写模型名称'));return;}
    if(!draft.key||!draft.key.trim()){setDraftMsg(t('新供应商必须填写 API Key'));return;}
    try{
      const s=await aiSaveConfig(undefined,draft.name,draft.id||'custom',draft.base,draft.model,draft.key.trim());
      window.dispatchEvent(new Event('charon:ai-config'));
      setProvs((s.providers||[]).map(p=>({id:p.id,vid:p.vendor||'custom',name:p.name,base:p.baseUrl.replace(/^https?:\/\//,''),model:p.model,hasKey:p.hasKey})));
      setProvMsg(t('模型配置已保存'));
      setDraftMsg('');
      setDraft(null);
    }catch(e){ setDraftMsg(String(e&&e.message||e)); }
  };
  const NAVS=[['基础','SlidersHorizontal'],['终端','Terminal'],['快捷键','Command'],['安全','ShieldCheck'],['账号','User'],['云同步','Cloud'],['Agent','Sparkles'],['关于','Info']];
  const R=({k,d,children})=>(
    <div className="setrow">
      <div style={{minWidth:0}}>
        <div className="k">{typeof k==='string'?t(k):k}</div>
        {d&&<div className="d">{t(d)}</div>}
      </div>
      <div className="ctl">{children}</div>
    </div>
  );
  const Sec=({s})=><div className="setsec">{t(s)}</div>;
  const Card=({children})=><div className="setcard">{children}</div>;
  const Note=({children})=><div className="setnote">{t(children)}</div>;
  const K=({c})=><span className="set-kbd">{c}</span>;
  const list=NAVS.filter(([n])=>!q||n.includes(q)||EN[n].toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="setwrap">
      <div className="setmodal">
        <button className="set-x" onClick={onClose}><Ic n="X" size={15} sw={2}/></button>
        <div className="setnav">
          <div className="set-hd" data-tauri-drag-region><div className="set-title" data-tauri-drag-region>{t('设置')}</div></div>
          <div className="set-search">
            <Ic n="Search" size={12} sw={2}/>
            <input placeholder={t('搜索设置、SSH、同步、快捷键')} value={q} onChange={e=>setQ(e.target.value)}/>
          </div>
          <div className="set-list">
            {list.map(([n,ic])=>(
              <button key={n} className={'set-item'+(sec===n?' on':'')} onClick={()=>setSec(n)}>
                <span className="ic"><Ic n={ic} size={14} sw={1.8}/></span><span>{t(n)}</span>
              </button>
            ))}
          </div>
          <div className="setfoot">
            <button>{t('恢复应用设置')}</button>
          </div>
        </div>

        <div className="set-body">
          {sec!=='关于'&&<div className="set-head">
            <div className="set-ct-t">{t(sec)}</div>
            <div className="set-ct-s">{t(SET_SUB[sec])}</div>
          </div>}
          <div className="set-scroll">

          {sec==='基础'&&<>
            <Sec s="通用"/>
            <Card>
              <R k="界面语言" d="切换后立即生效">
                <Seg2 items={['简体中文','English']} def={lang==='en'?1:0} onChange={i=>setLang(i===1?'en':'zh')}/>
              </R>
              <R k="显示密度" d="影响列表和工具栏的间距"><Seg2 items={[t('紧凑'),t('舒适')]}/></R>
              <R k="界面缩放" d="整体放大或缩小文字、图标和间距"><Seg2 items={['100%','110%','125%']}/></R>
              <R k="关闭按钮行为" d="选择询问、保留后台会话或完全退出">
                <Seg2 items={[t('每次询问'),t('最小化'),t('完全退出')]} def={closeBehavior==='exit'?2:closeBehavior==='minimize'?1:0}
                  onChange={i=>setCloseBehavior(['ask','minimize','exit'][i])}/>
              </R>
            </Card>

            <Sec s="启动与性能"/>
            <Card>
              <R k="开机自动启动 Charon" d="仅为当前用户启动；不安装系统服务"><Sw on={auto} onChange={toggleAuto}/></R>
              <R k="启动后收到托盘" d="托盘不可用时保留窗口；完全退出仍会停止所有隧道"><Sw/></R>
              <R k="GPU 硬件加速" d="使用显卡加速界面渲染；若遇到花屏或闪烁可关闭并重启生效"><Sw on/></R>
              <R k="断线自动重连" d="网络恢复后自动重连并回到原会话"><Sw on/></R>
            </Card>
            <Note>关闭 GPU 加速后需重启应用才生效；隧道与会话不受影响。</Note>

            <Sec s="字体与配置"/>
            <Card>
              <R k="软件字体" d="仅影响应用界面字体">
                <span className="setin">MiSans, Segoe UI, Microsoft YaHei</span>
                <button className="setbtn">{t('本机字体')}</button>
              </R>
              <R k="编辑器字体" d="独立设置，默认筛选本机等宽字体">
                <span className="setin">JetBrains Mono, Sarasa Term SC</span>
                <button className="setbtn">{t('本机字体')}</button>
              </R>
              <R k="导入配置文件" d="校验版本后导入界面、安全、同步和网络设置">
                <button className="setbtn"><Ic n="Download" size={12} sw={2}/>{t('导入配置')}</button>
              </R>
              <R k="导出配置文件" d="导出应用界面、安全、同步和网络设置">
                <button className="setbtn"><Ic n="Upload" size={12} sw={2}/>{t('导出配置')}</button>
              </R>
            </Card>
            <Note>导入时只合并当前版本支持的字段，未知字段会被忽略并记录在日志中。</Note>
          </>}

          {sec==='终端'&&<>
            <Sec s="外观"/>
            <Card>
              <R k="主题" d="终端配色方案">
                <ThemePick/>
              </R>
              <R k="字体" d="终端使用的等宽字体">
                <input className="setinp" placeholder="JetBrains Mono"/>
              </R>
              <R k="字重" d="文字粗细，影响等宽字体的笔画"><Seg2 items={['300','400','500','600']} def={1}/></R>
              <R k="字号" d="终端内文字大小"><Seg2 items={['12','13','14','16']} def={1}/></R>
              <R k="行高" d="行间距倍率"><Seg2 items={['1.0','1.2','1.4','1.6']} def={2}/></R>
              <R k="光标样式" d="终端内光标外观"><Seg2 items={[t('竖线'),t('方块'),t('下划线')]}/></R>
              <R k="光标闪烁" d="光标以 1 秒周期闪烁"><Sw on/></R>
            </Card>

            <Sec s="行为"/>
            <Card>
              <R k="默认 Shell" d="新会话使用的登录 shell"><Seg2 items={['zsh','bash','fish']}/></R>
              <R k="滚动缓冲" d="单个会话保留的历史行数"><Seg2 items={[t('1 万行'),t('5 万行'),t('不限')]}/></R>
              <R k="选中即复制" d="松开鼠标即复制选中内容"><Sw on/></R>
              <R k="粘贴多行时确认" d="粘贴内容包含换行时先提示"><Sw on/></R>
              <R k="终端响铃" d="收到 BEL 字符时提醒"><Sw/></R>
              <R k="保留末尾空行" d="输出结束时不在窗口底部留出空白行"><Sw/></R>
            </Card>
            <Note>滚动缓冲与字体设置只影响新会话；已打开的会话保持原设置。</Note>
          </>}

          {sec==='快捷键'&&<>
            <Sec s="全局"/>
            <Card>
              <R k="命令面板" d="跳到主机、运行片段、执行动作"><K c="Ctrl K"/></R>
              <R k="新建标签"><K c="Ctrl T"/></R>
              <R k="关闭标签"><K c="Ctrl W"/></R>
              <R k="新建主机"><K c="Ctrl N"/></R>
              <R k="搜索主机"><K c="Ctrl F"/></R>
              <R k="清屏"><K c="Ctrl L"/></R>
            </Card>
            <Note>点击任意快捷键记录可重新绑定；与其他命令冲突时会提示。</Note>
          </>}

          {sec==='安全'&&<>
            <Sec s="锁定与确认"/>
            <Card>
              <R k="自动锁定" d="离开应用后清空内存中的密钥">
                <Seg2 items={[t('离开即锁'),t('5 分钟'),t('15 分钟'),t('30 分钟')]} def={1}/>
              </R>
              <R k="危险操作确认" d="删除主机、清空历史前二次确认"><Sw on/></R>
            </Card>

            <Sec s="凭证"/>
            <Card>
              <R k="主密码" d="Argon2id 派生，永不离开本机"><button className="setbtn">{t('修改')}</button></R>
              <R k="本机密钥" d="只存在本机，不参与同步"><button className="setbtn">{t('查看')}</button></R>
            </Card>
            <Sec s="已知主机"/>
            <Card>
              <R k="主机密钥" d={`${known.length} ${t('条已信任的主机密钥，可导入/导出 OpenSSH known_hosts')}`}>
                <span style={{display:'flex',gap:8}}>
                  <button className="setbtn" onClick={doImportKnown}>{t('导入')}</button>
                  <button className="setbtn" onClick={doExportKnown}>{t('导出')}</button>
                </span>
              </R>
              {known.length>0&&<div className="set-known-list">
                {known.map(k=>
                  <div className="set-known-row" key={`${k.host}:${k.port}:${k.keyType}`}>
                    <div style={{minWidth:0}}>
                      <div className="k">{k.host}:{k.port}</div>
                      <div className="d">{k.keyType} · {k.fingerprint}</div>
                    </div>
                    <button className="setbtn" onClick={()=>removeKnown(k)}>{t('删除')}</button>
                  </div>
                )}
              </div>}
              {knownMsg&&<div className="setnote" style={{padding:'0 4px 12px'}}>{knownMsg}</div>}
            </Card>
            <Note>自动锁定后重新进入需要输入主密码；正在运行的终端不会被中断。</Note>
          </>}

          {sec==='账号'&&<>
            <Sec s="当前账号"/>
            <Card>
              <div className="setrow" style={{alignItems:'center'}}>
                <div className="set-av">C</div>
                <div><div className="k">Charon Studio</div><div className="d">charon@studio.dev</div></div>
                <div className="ctl"><button className="setbtn">{t('切换账号')}</button></div>
              </div>
              <R k="已登录设备" d="MacBook Pro · Studio 台式机 · 3 台在线">
                <button className="setbtn">{t('管理')}</button>
              </R>
              <R k="退出登录" d="本机数据保留，同步暂停">
                <button className="setbtn">{t('退出')}</button>
              </R>
            </Card>
            <Note>退出后只影响本机登录状态；云端数据不会被删除。</Note>
          </>}

          {sec==='云同步'&&<>
            <Sec s="同步服务"/>
            <Card>
              <R k="同步提供方" d="选择配置同步的服务端"><Seg2 items={['GitHub Gist','WebDAV',t('关闭')]} def={sp}
                onChange={i=>{setSp(i);setSyncProv&&setSyncProv(i);}}/></R>
              {sp===0&&<>
                <R k="Gist 访问令牌" d="GitHub Personal Access Token，仅需 gist 权限">
                  <input className="setinp" placeholder="ghp_xxxxxxxxxxxx"/>
                </R>
                <R k="Gist ID" d="留空则在首次同步时自动创建私密 Gist">
                  <input className="setinp" placeholder={t('自动创建')}/>
                </R>
              </>}
              {sp===1&&<>
                <R k="服务地址" d="企业可以填写自建 WebDAV 地址">
                  <input className="setinp" placeholder="https://dav.example.com/remote.php/dav"/>
                </R>
                <R k="WebDAV 用户名" d="连接时输入密码；可选择在本机加密记住">
                  <input className="setinp" placeholder={t('WebDAV 用户名')}/>
                </R>
                <R k="远程目录" d="用于保存索引和加密快照的 WebDAV 目录">
                  <input className="setinp" placeholder="Charon/sync"/>
                </R>
              </>}
              {sp===2&&<R k="同步状态" d="配置仅保存在本机，不同步到任何服务">
                <span className="set-off">{t('已关闭')}</span>
              </R>}
              <R k="网络代理" d="留空则直连；支持 HTTP、HTTPS 与 SOCKS5">
                <input className="setinp" placeholder={t('网络代理')}/>
              </R>
              <R k="端到端加密" d="同步前在本机完成配置加密"><Sw on/></R>
              <R k="在本机记住同步密码" d="加密保存登录与同步密码；关闭后清除已保存密码"><Sw/></R>
              <R k="登录后恢复最新备份" d="仅 GitHub Gist：登录成功后合并最新备份；未记住加密密码时仍需输入"><Sw/></R>
              <R k="保留多个备份版本" d="关闭后，下次成功上传仅保留最新 4.x 快照；3.x 备份不受影响"><Sw on/></R>
            </Card>
            <Note>在 GitHub Gist 与企业自建 WebDAV 之间切换；敏感字段在上传前加密。</Note>

            <Sec s="同步操作"/>
            <Card>
              <R k="测试连接" d="验证当前账号或 WebDAV 服务是否可用">
                <button className="setbtn">{t('测试连接')}</button>
              </R>
              <R k="上传快照" d="加密并上传当前主机、设置、笔记和命令片段">
                <button className="setbtn">{t('上传快照')}</button>
              </R>
            </Card>
            <Note>上传会覆盖云端最新快照，历史备份按版本号保留。</Note>
          </>}

          {sec==='Agent'&&<>
            <div className="setsec-row">
              <div className="setsec" style={{padding:0}}>{t('提供商')}</div>
              <div className="vpick">
                <button className={'setbtn'+(vmenu?' on':'')} onClick={()=>setVmenu(v=>!v)}>
                  <Ic n="Plus" size={12} sw={2.2}/>{t('添加')}
                </button>
                {vmenu&&<>
                  <div className="pop-scrim" onClick={()=>setVmenu(false)}/>
                  <div className="vmenu">
                    {VENDORS.map(v=>(
                      <button key={v.id} className={'vmenu-i'+(draft&&draft.id===v.id?' on':'')}
                        onClick={()=>{setDraft({...v});setVmenu(false);}}>
                        <VLogo id={v.id}/><span>{v.name}</span>
                      </button>
                    ))}
                    <div className="ai-menu-sep"/>
                    <button className="vmenu-i" onClick={()=>{setDraft({id:'custom',name:t('自定义'),base:'',model:''});setVmenu(false);}}>
                      <VLogo id="custom" size={15}/><span>{t('自定义配置')}</span>
                    </button>
                  </div>
                </>}
              </div>
            </div>
            <Card>
              {provs.length===0&&<R k="尚未添加提供商" d="添加模型服务商后即可在 Charon Agent 中使用">
                <span className="set-off">{t('未配置')}</span>
              </R>}
              {provs.map(pv=>(
                <R key={pv.id} k={<span className="pv-n"><VLogo id={pv.vid} size={13}/><span>{pv.name}</span></span>}
                   d={pv.model+' · '+pv.base}>
                  {ptest&&ptest.id===pv.id
                    ?<span className={'pv-ok'} style={{color:ptest.s==='err'?'var(--err)':undefined,maxWidth:180,overflow:'hidden',textOverflow:'ellipsis'}}>
                      {ptest.s==='busy'?<><span className="spin" style={{display:'flex'}}><Ic n="Loader2" size={12} sw={2}/></span>{t('测试中…')}</>
                        :<><Ic n={ptest.s==='err'?'X':'Check'} size={12} sw={2.4}/>{ptest.msg||t('连接正常')}</>}
                    </span>
                    :<span className="sp-st on">{t('已连接')}</span>}
                  <button className="setbtn ico" title={t('测试连接')} onClick={()=>testProv(pv.id)}>
                    <Ic n={['Wifi','Activity']} size={12} sw={1.9}/>
                  </button>
                  <button className="setbtn ico" title={t('编辑')} onClick={()=>setEditing({...pv,key:''})}>
                    <Ic n="Pencil" size={12} sw={1.9}/>
                  </button>
                  <button className="setbtn ico" title={t('删除')} onClick={async()=>{
                    try{
                      const s=await aiDeleteProvider(pv.id);
                      setProvs((s.providers||[]).map(p=>({id:p.id,vid:p.vendor||'custom',name:p.name,base:p.baseUrl.replace(/^https?:\/\//,''),model:p.model,hasKey:p.hasKey})));
                      setProvMsg(t('已删除'));
                      window.dispatchEvent(new Event('charon:ai-config'));
                    }catch(e){setProvMsg(String(e&&e.message||e));}
                  }}>
                    <Ic n={['Trash2','Trash']} size={12} sw={1.8}/>
                  </button>
                </R>
              ))}
            </Card>
            {editing&&<>
              <Sec s="编辑提供商"/>
              <Card>
                <R k="服务提供方" d="已保存的提供商可随时修改端点与默认模型">
                  <span className="setpv"><VLogo id={editing.vid} size={14}/><span>{editing.name}</span></span>
                </R>
                <R k="API 密钥" d="留空表示沿用钥匙串中已保存的密钥">
                  <input className="setinp" type="password" placeholder="sk-..." value={editing.key||''}
                    onChange={e=>setEditing({...editing,key:e.target.value})}/>
                </R>
                <R k="API 地址" d="可改为自建网关或代理">
                  <input className="setinp" value={editing.base||''} onChange={e=>setEditing({...editing,base:e.target.value})}/>
                </R>
                <R k="默认模型" d="该提供商在新对话中使用的模型">
                  <input className="setinp" value={editing.model||''} onChange={e=>setEditing({...editing,model:e.target.value})}/>
                </R>
                <div className="setacts">
                  <button className="setbtn" onClick={()=>setEditing(null)}>{t('取消')}</button>
                  <button className="setbtn primary" onClick={async()=>{
                    try{
                      const s=await aiSaveConfig(editing.id,editing.name,editing.vid||'custom',editing.base,editing.model,editing.key||undefined);
                      window.dispatchEvent(new Event('charon:ai-config'));
                      setProvs((s.providers||[]).map(p=>({id:p.id,vid:p.vendor||'custom',name:p.name,base:p.baseUrl.replace(/^https?:\/\//,''),model:p.model,hasKey:p.hasKey})));
                      setProvMsg(t('模型配置已保存'));
                      setEditing(null);
                    }catch(e){ setProvMsg(String(e&&e.message||e)); }
                  }}>{t('保存修改')}</button>
                </div>
              </Card>
            </>}
            {provMsg&&<div className="setnote" style={{color:provMsg.includes('失败')||provMsg.includes('错误')?'var(--err)':'var(--ok)'}}>{provMsg}</div>}
            <Note>密钥保存在本机钥匙串；模型请求由本机直接发往所选提供商。</Note>

            {draft&&<>
              <Sec s="添加提供商"/>
              <Card>
                <R k="服务提供方" d="选择模型 API 的服务商">
                  <span className="setpv">
                    <VLogo id={draft.id} size={14}/><span>{draft.name}</span>
                    <button className="setbtn" onClick={()=>setVmenu(true)}>{t('更换')}</button>
                  </span>
                </R>
                {draft.id==='custom'&&<R k="名称" d="用于区分多个自定义供应商">
                  <input className="setinp" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/>
                </R>}
                <R k="API 密钥" d="仅保存在本机钥匙串，不随同步上传">
                  <input className="setinp" type="password" placeholder="sk-..." value={draft.key||''}
                    onChange={e=>setDraft({...draft,key:e.target.value})}/>
                </R>
                <R k="API 地址" d="选择厂商后自动填入，可改为自建网关">
                  <input className="setinp" value={draft.base} onChange={e=>setDraft({...draft,base:e.target.value})}/>
                </R>
                <R k="默认模型" d="该提供商在新对话中使用的模型">
                  <input className="setinp" value={draft.model} onChange={e=>setDraft({...draft,model:e.target.value})}/>
                </R>
                <R k="温度" d="越低越稳定，越高越发散">
                  <Seg2 items={[t('精确'),t('平衡'),t('发散')]} def={1}/>
                </R>
                <div className="setacts">
                  <button className="setbtn" onClick={()=>{setDraft(null);setDraftMsg('');}}>{t('取消')}</button>
                  <button className="setbtn primary" onClick={addProv}>{t('保存')}</button>
                </div>
                {draftMsg&&<div className="setnote" style={{color:'var(--err)'}}>{draftMsg}</div>}
              </Card>
            </>}

            <Sec s="对话行为"/>
            <Card>
              <R k="自动附加终端输出" d="发送前附带当前会话最近 40 行输出"><Sw on/></R>
              <R k="命令执行前确认" d="模型生成的高风险命令先展示，确认后再执行"><Sw on/></R>
              <R k="上下文主机范围" d="@ 引用时可选择的主机">
                <Seg2 items={[t('当前会话'),t('全部主机')]} def={0}/>
              </R>
            </Card>
            <Note>这些设置只影响 Charon Agent 面板，不会改变终端本身的输入输出。</Note>
          </>}

          {sec==='关于'&&<>
            <div className="about-h">
              <img src="logoalt.png" alt="Charon"/>
              <div className="nm">Charon</div>
              <div className="v">{lang==='en'?`Version ${APP_VERSION} (Alpha) · Windows x64`:`版本 ${APP_VERSION}（Alpha）· Windows x64`}</div>
              <div className="c">© 2026 Charon Studio. All rights reserved.</div>
            </div>

            <Sec s="应用"/>
            <Card>
              <R k="检查更新" d={`Charon ${APP_VERSION}`}><button className="setbtn" onClick={()=>setUpdMsg(`${t('当前已是最新版本')} · ${APP_VERSION}`)}>{t('检查更新')}</button></R>
              <R k="打开日志目录" d="charon.log，包含启动与异常记录"><button className="setbtn" onClick={()=>openLogDir()}>{t('打开')}</button></R>
              <R k="开源许可" d="Tauri · Rust · React"><button className="setbtn">{t('查看')}</button></R>
              <R k="帮助与反馈" d="文档、快捷键表与问题反馈"><button className="setbtn">{t('打开')}</button></R>
            </Card>
            {updMsg&&<div className="setnote" style={{color:'var(--ok)'}}>{updMsg}</div>}
            <Note>Charon 使用本地优先架构，主机与密钥默认不离开本机。</Note>
          </>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Ck({children,on}){
  const [v,setV]=useState(!!on);
  return (<div className="nh-ckrow" onClick={()=>setV(!v)}>
    <span className={'nh-ck'+(v?' on':'')}><Ic n="Check" size={10} sw={3}/></span>{children}
  </div>);
}
function NewHostModal({onClose,onSaved,host}){
  const t=useT();
  const editing=!!host;
  const [tab,setTab]=useState(0);
  const [proto,setProto]=useState(0);
  const [name,setName]=useState(host?.name||'');
  const [addr,setAddr]=useState(host?.ip||'');
  const [port,setPort]=useState(String(host?.port||22));
  const [user,setUser]=useState(host?.user||'');
  const [group,setGroup]=useState(host?.group||'');
  const [tags,setTags]=useState(host?.tag||'');
  const [note,setNote]=useState(host?.note||'');
  const [secret,setSecret]=useState('');
  const [authMethod,setAuthMethod]=useState(host?.authMethod||'password');
  const [keyPath,setKeyPath]=useState(host?.keyPath||'');
  const [jumpId,setJumpId]=useState(host?.jumpHostId||'');
  const [busy,setBusy]=useState(false);
  const [testing,setTesting]=useState(false);
  const [testMsg,setTestMsg]=useState('');
  const [err,setErr]=useState('');
  const [groupOpen,setGroupOpen]=useState(false);
  const [groupNew,setGroupNew]=useState(false);
  const [newGroup,setNewGroup]=useState('');
  const [customGroups,setCustomGroups]=useState([]);
  useEffect(()=>{listGroups().then(rows=>setCustomGroups(rows.map(r=>r.name).filter(n=>n!=='未分组'))).catch(()=>{});},[]);
  const groupRef=useRef(null);
  useEffect(()=>{
    if(!groupOpen)return;
    const close=e=>{if(groupRef.current&&!groupRef.current.contains(e.target))setGroupOpen(false);};
    document.addEventListener('mousedown',close);
    return ()=>document.removeEventListener('mousedown',close);
  },[groupOpen]);
  const addGroup=async()=>{
    const v=newGroup.trim();
    if(!v){setGroupNew(false);return;}
    try{
      await createGroup(v);
      setCustomGroups(g=>g.includes(v)?g:[...g,v]);
    }catch(e){
      const m=String(e&&e.message||e);
      if(!m.includes('已存在')) setErr(m);
    }
    setGroup(v);setGroupOpen(false);setGroupNew(false);setNewGroup('');
  };
  const jumpOptions=ALL.filter(h=>h.id!==host?.id);
  const browse=async()=>{
    try{const path=await pickKeyFile();if(path)setKeyPath(path);}
    catch(e){setErr(String(e&&e.message||e));}
  };
  const save=async()=>{
    setErr('');
    if(proto!==0){setErr('当前仅支持 SSH 协议');return;}
    if(!addr.trim()||!user.trim()){setErr('请填写地址和用户名');return;}
    const p=Number(port);
    if(!Number.isInteger(p)||p<1||p>65535){setErr('端口必须在 1-65535 之间');return;}
    setBusy(true);
    try{
      const input={name:name.trim(),host:addr.trim(),port:p,username:user.trim(),
        protocol:'ssh',authMethod,keyPath:authMethod==='key'?keyPath.trim():'',
        jumpHostId:jumpId||'',
        group:group.trim()||'未分组',
        tags:tags.trim(),note:note.trim(),secret:authMethod==='password'?(secret||undefined):undefined};
      if(editing) await updateHost(host.id,input);
      else await createHost(input);
      onSaved&&onSaved(editing?'主机已更新':'主机已创建');
      onClose();
    }catch(e){setErr(String(e&&e.message||e));}
    finally{setBusy(false);}
  };
  const testConnection=async()=>{
    setErr('');setTestMsg('');
    if(proto!==0){setErr('当前仅支持 SSH 协议');return;}
    if(!addr.trim()||!user.trim()){setErr('请填写地址和用户名');return;}
    const p=Number(port);
    if(!Number.isInteger(p)||p<1||p>65535){setErr('端口必须在 1-65535 之间');return;}
    setTesting(true);
    try{
      const msg=await sshTest(editing?host.id:undefined,addr.trim(),p,user.trim(),authMethod,
        authMethod==='password'?(secret||undefined):undefined,
        authMethod==='key'?keyPath.trim():undefined);
      setTestMsg(msg);
    }catch(e){setErr(String(e&&e.message||e));}
    finally{setTesting(false);}
  };
  return (
    <div className="modal-scrim">
      <div className="modal nh-modal">
        <div className="nh-h" data-tauri-drag-region>
          <div>
            <div className="nh-t" data-tauri-drag-region>{editing?'编辑主机':'新建主机'}</div>
            <div className="nh-s">连接配置与认证材料将安全写入当前数据库</div>
          </div>
          <button className="nh-x" onClick={onClose}><Ic n="X" size={15} sw={2}/></button>
        </div>
        <div className="nh-tabs">
          {['连接信息','连接链路','高级选项'].map((n,i)=>(
            <button key={n} className={i===tab?'on':''} onClick={()=>setTab(i)}>{n}</button>
          ))}
        </div>

        <div className="nh-body">
          <div className="nh-paste">
            <Ic n={['ClipboardPaste','Clipboard']} size={15} sw={1.8}/>
            <input placeholder="粘贴 ssh 命令，例如 ssh deploy@10.0.0.5 -p 2222"/>
          </div>

          {tab===0&&<div className="nh-cols">
            <div>
              <div className="nh-sec">基本信息</div>
              <div className="nh-card">
                <div className="nh-row"><span className="lbl">显示名称</span>
                  <div className="nh-in"><input value={name} onChange={e=>setName(e.target.value)} placeholder="留空则使用地址"/></div></div>
                <div className="nh-row"><span className="lbl">分组</span>
                  <div className="nh-in"><div className="nh-selwrap" ref={groupRef}>
                    <button type="button" className={'nh-sel nh-selbtn'+(groupOpen?' on':'')} onClick={()=>{setGroupOpen(v=>!v);setGroupNew(false);}}>
                      <span className={group?'':'ph'}>{group?t(group):'不分组'}</span>
                      <Ic n="ChevronDown" size={13} sw={1.8}/>
                    </button>
                    {groupOpen&&<div className="nh-selmenu" role="listbox">
                      <button type="button" className={'nh-selitem'+(group?'':' on')} onClick={()=>{setGroup('');setGroupOpen(false);}}>
                        <span>不分组</span>{!group&&<Ic n="Check" size={12} sw={2.4}/>}
                      </button>
                      {[...new Set([...GROUPS.map(g=>g.name),...customGroups,group].filter(Boolean))].filter(n=>n!=='未分组').map(name=>(
                        <button type="button" key={name} className={'nh-selitem'+(group===name?' on':'')} onClick={()=>{setGroup(name);setGroupOpen(false);}}>
                          <span>{t(name)}</span>{group===name&&<Ic n="Check" size={12} sw={2.4}/>}
                        </button>
                      ))}
                      {groupNew?<div className="nh-selnew">
                        <input autoFocus value={newGroup} onChange={e=>setNewGroup(e.target.value)} placeholder="新分组名称"
                          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addGroup();}if(e.key==='Escape'){setGroupNew(false);setNewGroup('');}}}/>
                        <button type="button" className="nh-selok" onClick={addGroup}><Ic n="Check" size={12} sw={2.4}/></button>
                      </div>:<button type="button" className="nh-selitem new" onClick={()=>setGroupNew(true)}>
                        <span>＋ 新建分组</span>
                      </button>}
                    </div>}
                  </div></div></div>
                <div className="nh-row"><span className="lbl">标签</span>
                  <div className="nh-in"><input value={tags} onChange={e=>setTags(e.target.value)} placeholder="例如：nginx"/></div></div>
                <div className="nh-row"><span className="lbl">备注</span>
                  <div className="nh-in"><input value={note} onChange={e=>setNote(e.target.value)} placeholder="用途、负责人或变更窗口"/></div></div>
              </div>
              <div className="nh-link" onClick={()=>setTab(1)} style={{cursor:'pointer'}}>
                <span className="ic"><Ic n={['Waypoints','Network']} size={15} sw={1.8}/></span>
                <div><div className="k">连接链路</div><div className="d">{jumpId?`经 ${byId(jumpId)?.name||jumpId}`:'直链'}</div></div>
                <span className="arr"><Ic n="ChevronRight" size={14} sw={2}/></span>
              </div>
            </div>

            <div>
              <div className="nh-sec">连接</div>
              <div className="nh-card">
                <div className="nh-row"><span className="lbl">协议</span>
                  <Seg2 items={['SSH','RDP','VNC','Telnet','串口']} def={0} onChange={setProto}/></div>
                <div className="nh-row"><span className="lbl">地址</span>
                  <div className="nh-grid">
                    <div className="nh-in"><input value={addr} onChange={e=>setAddr(e.target.value)} placeholder="地址或域名"/></div>
                    <div className="nh-in"><input value={port} onChange={e=>setPort(e.target.value)} inputMode="numeric" placeholder="22"/></div>
                  </div></div>
                <div className="nh-row"><span className="lbl">用户</span>
                  <div className="nh-in"><input value={user} onChange={e=>setUser(e.target.value)} placeholder="例如：ops"/></div></div>
              </div>

              <div className="nh-sec" style={{marginTop:14}}>认证</div>
              <div className="nh-card">
                <div className="nh-row"><span className="lbl">方式</span>
                  <Seg2 items={['密码','私钥','Agent']} def={authMethod==='key'?1:authMethod==='agent'?2:0}
                    onChange={i=>setAuthMethod(i===0?'password':i===1?'key':'agent')}/></div>
                {authMethod==='password'?
                  <div className="nh-row"><span className="lbl">密码</span>
                    <div className="nh-in"><input type="password" value={secret} onChange={e=>setSecret(e.target.value)} placeholder={editing?'留空则不修改':'留空可在连接时输入'}/></div></div>
                  :authMethod==='key'?<div className="nh-row"><span className="lbl">私钥文件</span>
                    <div className="nh-path-row">
                      <div className="nh-in"><input value={keyPath} onChange={e=>setKeyPath(e.target.value)} placeholder="留空则使用 ~/.ssh/id_ed25519 或 id_rsa"/></div>
                      <button type="button" className="nh-browse" onClick={browse}>浏览…</button>
                    </div></div>
                  :<div className="nh-row"><span className="lbl">Agent</span>
                    <div className="nh-in"><span className="ph">Windows OpenSSH Agent · 自动选择可用私钥</span></div></div>}
              </div>
              <div className="nh-note"><span>{authMethod==='key'?'仅保存私钥文件路径，口令在连接时输入，不写入数据库。':authMethod==='agent'?'使用 Windows OpenSSH Agent 中已加载的私钥，不在数据库中保存密钥材料。':'密码保存在 Windows 凭据管理器，不写入数据库。'}</span></div>
              {err&&<div className="nh-error">{err}</div>}
            </div>
          </div>}

          {tab===1&&<div style={{marginTop:16}}>
            <div className="nh-sec">链路</div>
            <div className="nh-card">
              <div className="nh-row"><span className="lbl">方式</span>
                <Seg2 items={['直链','跳板机']} def={jumpId?1:0} onChange={i=>{
                  if(!i) setJumpId('');
                  else if(!jumpId) setJumpId(jumpOptions[0]?.id||'');
                }}/></div>
              <div className="nh-row"><span className="lbl">跳板机</span>
                <div className="nh-selwrap"><select className="nh-sel" value={jumpId} onChange={e=>setJumpId(e.target.value)}>
                  <option value="">不经过跳板机</option>
                  {jumpOptions.map(h=><option key={h.id} value={h.id}>{h.name} · {h.user}@{h.ip}</option>)}
                </select><Ic n="ChevronDown" size={13}/></div></div>
              <div className="nh-row"><span className="lbl">保持连接</span>
                <div className="nh-in"><span className="ph">保持连接将在 P1.3 后续节点接入</span></div></div>
            </div>
            <div className="nh-note"><span>单级跳板机使用跳板机已保存的认证方式；多级链路将在后续节点接入。</span></div>
          </div>}

          {tab===2&&<div style={{marginTop:16}}>
            <div className="nh-sec">会话</div>
            <div className="nh-card">
              <div className="nh-row"><span className="lbl">终端类型</span><Seg2 items={['xterm-256color','vt100','screen']}/></div>
              <div className="nh-row"><span className="lbl">编码</span><Seg2 items={['UTF-8','GB18030']}/></div>
              <div className="nh-row"><span className="lbl">启动命令</span>
                <div className="nh-in"><input placeholder="登录后自动执行，可留空"/></div></div>
            </div>
            <div className="nh-sec" style={{marginTop:14}}>环境</div>
            <div className="nh-card">
              <div className="nh-row"><span className="lbl">环境变量</span>
                <div className="nh-in"><span className="ph">KEY=VALUE，每行一条</span></div></div>
              <div className="nh-row"><span className="lbl">工作目录</span>
                <div className="nh-in"><input placeholder="~"/></div></div>
            </div>
          </div>}
        </div>

        <div className="nh-f">
          <button className="btn test" onClick={testConnection} disabled={busy||testing}>
            <Ic n={['PlugZap','Zap']} size={14} sw={1.8}/>{testing?'测试中…':'测试连接'}
          </button>
          {testMsg&&<span className="nh-test-ok">{testMsg}</span>}
          <span className="sp"/>
          <button className="btn quiet" onClick={onClose} disabled={busy}>取消</button>
          <button className="btn primary" onClick={save} disabled={busy||testing}>{busy?'保存中…':(editing?'保存修改':'创建主机')}</button>
        </div>
      </div>
    </div>
  );
}

function HostInfoModal({host,onClose}){
  const Sec=({t})=><div className="hi-sec">{t}</div>;
  const Row=({k,v})=><div className="hi-row"><span>{k}</span><b>{v}</b></div>;
  const [live,setLive]=useState(host.stats||null);
  useEffect(()=>{
    let ok=true;
    if(host.stats&&host.stats.cpuModel)return;
    monitorStats(host.id).then(s=>{if(ok)setLive(s);}).catch(()=>{});
    return ()=>{ok=false;};
  },[host.id]);
  const s=live||host.stats;
  return (
    <Modal title="主机信息" onClose={onClose} width={470}
      footer={<>
        <span className="sp"/>
        <button className="btn primary" onClick={onClose}>完成</button>
      </>}>
      <div className="hi-sub">{host.name}</div>
      <Sec t="主机"/>
      <Row k="主机名" v={host.name}/>
      <Row k="系统" v={(s&&s.osName)||OS_NAME[osKey(host.os)]||'—'}/>
      <Row k="内核" v={(s&&s.kernel)||'—'}/>
      <Row k="处理器" v={(s&&s.cpuModel)||'—'}/>
      <Row k="主 IP" v={host.ip}/>
      <Row k="运行时间" v={(s&&s.uptime)||'—'}/>
      <Sec t="采样"/>
      <Row k="快速采样" v="更新于 12:16:21"/>
      <Row k="资产 · 30 秒" v="更新于 12:16:11"/>
      <Row k="进程 · 5 秒" v="更新于 12:16:17"/>
      <Row k="网络详情 · 15 秒" v="未采集"/>
    </Modal>
  );
}

/* ══ 浮层 ══════════════════════════════════════════ */
function ConnectModal({host,trusted,onTrust,onClose,onConnected,seed}){
  const t=useT();
  const seedKey=seed&&(seed.status==='host_key'||seed.status==='host_key_changed');
  const [step,setStep]=useState(seedKey?'fingerprint':'auth');
  const [auth,setAuth]=useState(host.authMethod==='key'?0:(host.authMethod==='agent'?2:1));
  const [editCred,setEditCred]=useState(false);
  const [adv,setAdv]=useState(false);
  const [port,setPort]=useState(host.port||22);
  const [jump,setJump]=useState(host.jumpHostId||'none');
  const jumpOptions=ALL.filter(h=>h.id!==host.id&&!jumpChain(h).includes(host.name));
  const jumpParent=byId(jump);
  const jumpNames=jump==='none'?[]:[...jumpChain(jumpParent),jumpParent?.name].filter(Boolean);
  const jumpName=jumpNames.length?jumpNames.join(' → '):'';
  const [line,setLine]=useState(0);
  const [password,setPassword]=useState('');
  const [passphrase,setPassphrase]=useState('');
  const [remember,setRemember]=useState(true);
  const [needPassword,setNeedPassword]=useState((host.authMethod==='password'&&!host.hasSecret)||seed?.status==='auth_failed');
  const [hostKey,setHostKey]=useState(seed?.hostKey||null);
  const [changed,setChanged]=useState(seed?.status==='host_key_changed');
  const [err,setErr]=useState(seed?.message||null);
  const [detail,setDetail]=useState('');
  const [busy,setBusy]=useState(false);
  const fp=(hostKey&&hostKey.fingerprint)||'';
  const keyName=(host.keyPath||'').split(/[\\/]/).pop()||'~/.ssh/id_ed25519 / id_rsa';
  const start=async()=>{
    if(busy) return;
    setBusy(true);setErr(null);setDetail('');
    setStep('connecting');setLine(0);
    const timers=[
      setTimeout(()=>setLine(1),250),
      setTimeout(()=>setLine(2),650),
      setTimeout(()=>setLine(3),1100),
    ];
    try{
      const method=auth===0?'key':auth===1?'password':'agent';
      const res=await sshConnect(host.id,auth===1?(password||undefined):undefined,120,30,auth===0?(passphrase||undefined):undefined,method,jump==='none'?undefined:jump);
      if(res.status==='connected'&&res.sessionId){
        if(auth===1&&remember&&password){ saveHostSecret(host.id,password).catch(()=>{}); }
        setPassphrase('');
        onTrust&&onTrust(host.id);
        onConnected&&onConnected(host.id,res.sessionId);
        return;
      }
      if(res.status==='host_key'||res.status==='host_key_changed'){
        setHostKey(res.hostKey||null);setChanged(res.status==='host_key_changed');
        setErr(res.message||null);setStep('fingerprint');return;
      }
      if(res.status==='password_required'){
        setNeedPassword(true);setStep('auth');setErr(res.message||t('请输入密码'));return;
      }
      setErr(res.message||t('连接失败'));setDetail(res.message||'');setStep('error');
    }catch(e){
      const msg=String(e&&e.message||e);
      setErr(msg);setDetail(msg);setStep('error');
    }finally{
      timers.forEach(clearTimeout);setBusy(false);
    }
  };
  const trustAndRetry=async()=>{
    if(!hostKey) return;
    try{
      await sshTrustHostKey(hostKey.hostId,hostKey.keyType,hostKey.fingerprint,hostKey.publicKey);
      setStep('auth');
      await start();
    }catch(e){setErr(String(e&&e.message||e));setStep('error');}
  };
  const steps=[t('协商加密算法'),t('验证主机密钥'),t('打开会话')];
  return (
    <Modal title={t('连接主机')} onClose={onClose} width={500}
      footer={step==='auth'?<>
        <button className="btn quiet" disabled title={t('连接后可在终端中验证')}>{t('测试连接')}</button>
        <span className="sp"/>
        <button className="btn" onClick={onClose}>{t('取消')}</button>
        <button className="btn primary" disabled={busy} onClick={start}>{busy?t('连接中…'):t('连接')}</button>
      </>:step==='fingerprint'?<>
        <span className="sp"/>
        <button className="btn" onClick={onClose}>{t('取消')}</button>
        <button className="btn primary" onClick={trustAndRetry}>{t('信任并继续')}</button>
      </>:step==='error'?<>
        <span className="sp"/>
        <button className="btn" onClick={onClose}>{t('取消')}</button>
        <button className="btn primary" onClick={start}>{t('重试')}</button>
      </>:<>
        <span className="sp"/>
        <button className="btn quiet" onClick={onClose}>{t('取消')}</button>
      </>}>
      <div className="cx-head">
        <span className="cx-ic"><Ic n={['Server','HardDrive']} size={18} sw={1.8}/></span>
        <div style={{minWidth:0}}>
          <div className="cx-n">{host.name}</div>
          <div className="cx-m">{host.user}@{host.ip}:{port} · {host.os==='ubuntu'?'Ubuntu 22.04':'Linux'}</div>
        </div>
      </div>
      {step==='auth'&&<div className="cx-fields">
        {auth===1&&host.hasSecret&&!needPassword&&<div className="cred-card">
          <span className="cred-ic"><Ic n={['KeyRound','Key']} size={14} sw={1.8}/></span>
          <div style={{flex:1,minWidth:0}}>
            <div className="cred-t">{t('使用已保存的凭据')}</div>
            <div className="cred-s">{t('密码')} · {t('口令已存入钥匙串')}</div>
          </div>
          <button className="setbtn" onClick={()=>setEditCred(v=>!v)}>{editCred?t('收起'):t('更换')}</button>
        </div>}
        {(auth!==1||needPassword||editCred||!host.hasSecret)&&<>
          <div>
            <div className="cx-lbl">{t('认证方式')}</div>
            <Seg2 items={[t('私钥'),t('密码'),t('SSH Agent')]} def={auth} onChange={setAuth}/>
          </div>
          {auth===1&&<div>
            <div className="cx-lbl">{t('密码')}</div>
            <input className="cx-in" type="password" value={password} autoFocus
              placeholder="••••••••••" onChange={e=>setPassword(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter')start();}}/>
            <label className="cx-hint" style={{display:'flex',alignItems:'center',gap:6,marginTop:8,cursor:'pointer'}}>
              <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>
              {t('保存到 Windows 凭据管理器')}
            </label>
          </div>}
          {auth===0&&<div>
            <div className="cx-lbl">{t('私钥文件')}</div>
            <div className="cx-keyfile"><span>{keyName||t('未选择私钥')}</span>
              <span className="cx-keypath">{host.keyPath||'默认 OpenSSH 私钥（~/.ssh）'}</span></div>
            <div className="cx-lbl" style={{marginTop:9}}>{t('私钥口令（可选）')}</div>
            <input className="cx-in" type="password" value={passphrase} autoFocus
              placeholder={t('私钥未加密可留空')} onChange={e=>setPassphrase(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter')start();}}/>
            <div className="cx-hint" style={{marginTop:7}}>{t('口令仅用于本次连接，不保存。')}</div>
          </div>}
          {auth===2&&<div className="cx-hint">{t('连接时将使用 Windows OpenSSH Agent 中已加载的私钥。')}</div>}
        </>}
        {err&&<div className="cx-hint" style={{color:'var(--err)'}}>{err}</div>}
        <div className="cx-sum">
          <span>{port} · {jump==='none'?t('直连'):`${t('经')} ${jumpName}`}</span>
          <button className="cx-link" onClick={()=>setAdv(v=>!v)}>{adv?t('收起'):t('调整连接参数')}</button>
        </div>
        {adv&&<div className="cx-row">
          <div>
            <div className="cx-lbl">{t('端口')}</div>
            <input className="cx-in" value={port} readOnly/>
          </div>
          <div>
            <div className="cx-lbl">{t('跳板机')}</div>
            <select className="cx-in" value={jump} onChange={e=>setJump(e.target.value)}>
              <option value="none">{t('直连')}</option>
              {jumpOptions.map(h=><option key={h.id} value={h.id}>{h.name} · {h.user}@{h.ip}</option>)}
            </select>
          </div>
        </div>}
        <div className="cx-hint">{t('当前支持密码、私钥与 SSH Agent 认证；单级跳板机已接入。')}</div>
      </div>}
      {step==='fingerprint'&&<div>
        <div className="danger-box" style={{background:'var(--fill)',borderColor:'var(--line)'}}>
          <span className="ic" style={{color:changed?'var(--err)':'var(--fg-3)'}}><Ic n={['Fingerprint','KeyRound']} size={18} sw={1.7}/></span>
          <div>
            <div style={{fontSize:13,color:'var(--fg)'}}>{changed?t('主机密钥已变更'):t('首次连接此主机')}</div>
            <div className="danger-note" style={{marginTop:3}}>{t('请核对主机指纹。指纹变化可能意味着中间人攻击。')}</div>
          </div>
        </div>
        <div className="fp" style={{marginTop:12}}>{hostKey?.keyType||'ssh-ed25519'}<br/>{fp}</div>
        <div className="cx-hint" style={{marginTop:8}}>{hostKey?.via==='jump'?`跳板机 · ${hostKey?.hostName||''}`:`目标主机 · ${hostKey?.hostName||host.name}`}</div>
        <div className="cx-hint" style={{marginTop:4}}>{t('信任后写入 known_hosts，下次连接不再提示。')}</div>
      </div>}
      {step==='connecting'&&<div className="cx-step">
        <div className="cx-spin"/>
        <div style={{fontSize:14,fontWeight:600}}>{t('正在建立安全通道')}</div>
        <div className="cx-hint" style={{marginTop:5}}>{host.user}@{host.ip}:{port}</div>
        <div className="cx-log">
          {steps.map((s,i)=>(
            <div key={s} className="cx-li">
              {i<line?<span className="ok"><Ic n="Check" size={11} sw={2.4}/></span>:<span className="wait"><Ic n="Loader2" size={11} sw={2}/></span>}
              <span>{s}</span>
            </div>
          ))}
        </div>
      </div>}
      {step==='error'&&<div className="cx-step">
        <span style={{color:'var(--err)',display:'flex'}}><Ic n={['CircleX','XCircle']} size={34} sw={1.6}/></span>
        <div style={{fontSize:14,fontWeight:600,marginTop:12}}>{t('连接失败')}</div>
        <div className="cx-hint" style={{marginTop:5}}>{err||t('连接超时 · 主机可能离线，或端口不可达。')}</div>
        <div className="fp" style={{marginTop:14,width:'100%',textAlign:'left'}}>
          {host.user}@{host.ip}:{port}<br/>{detail||err||'Connection failed'}
        </div>
      </div>}
    </Modal>
  );
}

function DangerModal({name,cmd,onCancel,onConfirm}){
  const t=useT();
  return (
    <Modal title={t('危险操作确认')} onClose={onCancel} width={460}
      footer={<>
        <span className="sp"/>
        <button className="btn" onClick={onCancel}>{t('取消')}</button>
        <button className="btn danger" onClick={onConfirm}>{t('仍然执行')}</button>
      </>}>
      <div className="danger-box">
        <span className="ic"><Ic n={['TriangleAlert','AlertTriangle']} size={18} sw={1.8}/></span>
        <div style={{minWidth:0}}>
          <div style={{fontSize:13,color:'var(--fg)'}}>{t('即将执行高风险命令')}</div>
          <div className="danger-cmd">{cmd}</div>
          <div className="danger-note" style={{marginTop:6}}>{t('该操作可能删除数据或中断服务，且无法撤销。')}</div>
        </div>
      </div>
      <div className="cx-hint" style={{marginTop:12}}>{t('来源')} · {name}</div>
    </Modal>
  );
}

function Palette({onClose,onPick,onAction}){
  const [q,setQ]=useState('');const [i,setI]=useState(0);
  const hosts=ALL.filter(h=>!q||(h.name+h.ip+h.group).toLowerCase().includes(q.toLowerCase()));
  const snips=SNIPPETS.filter(s=>!q||s.name.includes(q.toLowerCase()));
  const acts=[
    ['新建会话','', 'session'],
    ['切换主题','', 'theme'],
    ['执行片段','', 'snippets'],
    ['打开设置','', 'settings'],
    ['导出审计日志','', 'export'],
    ['开始会话录制','', 'rec'],
    ['同步现在','Ctrl S','sync'],
    ['新建主机','Ctrl N','newhost'],
    ['打开同步中心','', 'syncpage'],
  ].filter(a=>!q||a[0].includes(q));
  const rows=[
    ...hosts.slice(0,4).map(h=>({k:'主机',l:h.name,s:`${h.ip} · ${h.group}`,f:()=>onPick(h.id)})),
    ...snips.slice(0,3).map(s=>({k:'片段',l:s.name,s:s.rev,f:()=>onAction&&onAction('snippets')})),
    ...acts.map(a=>({k:'动作',l:a[0],s:a[1],f:()=>onAction&&onAction(a[2])})),
  ];
  useEffect(()=>setI(0),[q]);
  const key=e=>{
    if(e.key==='ArrowDown'){e.preventDefault();setI(v=>Math.min(v+1,rows.length-1));}
    if(e.key==='ArrowUp'){e.preventDefault();setI(v=>Math.max(v-1,0));}
    if(e.key==='Enter'&&rows[i]){rows[i].f();onClose();}
  };
  let last='';
  return (
    <div className="scrim" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
      <div className="palette" onKeyDown={key}>
        <div className="pal-in">{I.search}
          <input autoFocus placeholder="跳到主机、运行片段、执行动作" value={q} onChange={e=>setQ(e.target.value)}/>
          <span style={{fontSize:11,color:'var(--fg-4)'}}>ESC</span>
        </div>
        <div className="pal-body">
          {rows.length===0&&<div style={{padding:'22px 12px',fontSize:13.5,color:'var(--fg-4)'}}>没有匹配项</div>}
          {rows.map((r,idx)=>{
            const sec=r.k!==last;last=r.k;
            return (<React.Fragment key={idx}>
              {sec&&<div className="pal-sec">{r.k}</div>}
              <div className={'pal-row'+(i===idx?' on':'')} onMouseEnter={()=>setI(idx)} onClick={()=>{r.f();onClose();}}>
                <span>{r.l}</span><span className="sub">{r.s}</span>
              </div>
            </React.Fragment>);
          })}
        </div>
        <div className="pal-foot"><span>↑↓ 选择</span><span>↵ 打开</span><span>esc 关闭</span></div>
      </div>
    </div>
  );
}

function Drawer({host,onClose}){
  const [t,setT]=useState('general');
  if(!host) return null;
  return (
    <div className="drawer-wrap">
      <div className="drawer-scrim" onClick={onClose}/>
      <div className="drawer">
        <div className="drawer-h">
          <div className="r1">
            <span className={'dot '+host.status}/>
            <span className="nm">{host.name}</span>
            <span className="tag">{host.group}</span>
            <button className="x" onClick={onClose}>{I.x}</button>
          </div>
          <div className="ip">{host.user}@{host.ip}:{host.port}</div>
        </div>
        <div className="drawer-tabs">
          {[['general','常规'],['auth','认证'],['net','网络'],['fwd','转发']].map(([k,l])=>(
            <button key={k} className={'drawer-tab'+(t===k?' on':'')} onClick={()=>setT(k)}>{l}</button>
          ))}
        </div>
        <div className="drawer-b">
          {t==='general'&&<>
            <div className="field"><label>名称</label><div className="in">{host.name}</div></div>
            <div className="two">
              <div className="field"><label>地址</label><div className="in">{host.ip}</div></div>
              <div className="field"><label>端口</label><div className="in">{host.port}</div></div>
            </div>
            <div className="field"><label>标签</label><div className="chiprow">
              {host.tag?<span className="chip on">{host.tag}</span>:<span className="chip">—</span>}
              <span className="chip">+</span>
            </div></div>
            <div style={{display:'flex',gap:9,marginTop:26}}>
              <button className="btn primary">连接</button>
              <button className="btn">打开 SFTP</button>
            </div>
          </>}
          {t==='auth'&&<>
            <div className="field"><label>用户名</label><div className="in">{host.user}</div></div>
            <div className="field"><label>密钥</label><div className="in">{host.key}</div></div>
            <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10.5,color:'var(--fg-4)',marginTop:20,lineHeight:2}}>
              SHA256:9k2Lm4Qp8ZrT1xVbNw3yHf6Jc0AeDs7Ug
            </div>
          </>}
          {t==='net'&&<>
            <div className="field"><label>跳板机</label><div className="in">bastion.edge · 10.24.8.2</div></div>
            <div className="field"><label>保活间隔</label><div className="in">30 秒</div></div>
            <div className="field"><label>超时</label><div className="in">15 秒</div></div>
          </>}
          {t==='fwd'&&<>
            {[['本地','8080 → localhost:80'],['远端','5432 → db-primary:5432'],['动态','1080 · socks5']].map(f=>(
              <div key={f[0]} className="field" style={{display:'flex',alignItems:'center',gap:13}}>
                <span className="chip on" style={{width:42,textAlign:'center'}}>{f[0]}</span>
                <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:'var(--fg-3)'}}>{f[1]}</span>
              </div>
            ))}
            <button className="btn quiet" style={{height:29,fontSize:12.5,marginTop:6}}>添加规则</button>
          </>}
        </div>
      </div>
    </div>
  );
}

function Ports(){
  const t=useT();
  const [rules,setRules]=useState([]);
  const [active,setActive]=useState([]);
  const [busy,setBusy]=useState('');
  const [msg,setMsg]=useState('');
  const [err,setErr]=useState('');
  const [open,setOpen]=useState(false);
  const [form,setForm]=useState({kind:'local',localPort:'8080',localHost:'127.0.0.1',remoteHost:'localhost',remotePort:'80',hostId:''});
  const refresh=async()=>{
    try{
      const [list,live]=await Promise.all([listForwardRules(),listActiveForwards()]);
      setRules(list); setActive(live); setErr('');
      if(!form.hostId&&ALL.length) setForm(f=>({...f,hostId:ALL[0].id}));
    }catch(e){setErr(String(e&&e.message||e));}
  };
  useEffect(()=>{refresh();},[]);
  useEffect(()=>{
    let un=()=>{};
    onForwardStatus(ev=>{
      setActive(cur=>ev.status==='running'?Array.from(new Set([...cur,ev.id])):cur.filter(x=>x!==ev.id));
      if(ev.status==='error')setErr(ev.message||'隧道异常退出');
    }).then(f=>{un=f;});
    return ()=>un();
  },[]);
  const live=rules.filter(r=>active.includes(r.id)).length;
  const start=async r=>{
    setBusy(r.id); setMsg(''); setErr('');
    try{await startForward(r.id);setActive(v=>Array.from(new Set([...v,r.id])));setMsg(`${t('已启动')} ${r.localHost}:${r.localPort}`);}
    catch(e){setErr(String(e&&e.message||e));}
    finally{setBusy('');}
  };
  const stop=async r=>{
    setBusy(r.id); setMsg(''); setErr('');
    try{await stopForward(r.id);setActive(v=>v.filter(x=>x!==r.id));setMsg(`${t('已停止')} ${r.localHost}:${r.localPort}`);}
    catch(e){setErr(String(e&&e.message||e));}
    finally{setBusy('');}
  };
  const remove=async r=>{
    if(!window.confirm(`${t('删除规则')} ${r.localHost}:${r.localPort}？`))return;
    try{await deleteForwardRule(r.id);setRules(v=>v.filter(x=>x.id!==r.id));setActive(v=>v.filter(x=>x!==r.id));}
    catch(e){setErr(String(e&&e.message||e));}
  };
  const create=async()=>{
    setErr('');
    const lp=Number(form.localPort),rp=Number(form.remotePort);
    if(!Number.isInteger(lp)||lp<1||lp>65535){setErr(t('本地端口必须在 1-65535 之间'));return;}
    if(form.kind!=='dynamic'&&(!Number.isInteger(rp)||rp<1||rp>65535)){setErr(t('远端端口必须在 1-65535 之间'));return;}
    if(!form.hostId){setErr(t('请选择经由主机'));return;}
    if(form.kind!=='dynamic'&&!form.remoteHost.trim()){setErr(t('远端地址不能为空'));return;}
    setBusy('create');
    try{
      const r=await createForwardRule({kind:form.kind,localHost:form.kind==='remote'?form.localHost.trim():'127.0.0.1',localPort:lp,remoteHost:form.kind==='dynamic'?'socks5':form.remoteHost.trim(),remotePort:form.kind==='dynamic'?0:rp,hostId:form.hostId});
      setRules(v=>[...v,r]);setOpen(false);setMsg('规则已创建');
    }catch(e){setErr(String(e&&e.message||e));}
    finally{setBusy('');}
  };
  return (
    <div className="page">
      <div className="page-h">
        <div className="page-t">{t('端口转发')}</div>
        <div className="page-sub">{live} {t('条生效 · 随会话建立与回收')}</div>
        <div className="sp"/>
        <button className="btn primary" onClick={()=>{setErr('');setOpen(true);}}>{I.plus} {t('新建规则')}</button>
      </div>
      {err&&<div style={{marginBottom:12,fontSize:12.5,color:'var(--err)'}}>{err}</div>}
      {msg&&!err&&<div style={{marginBottom:12,fontSize:12.5,color:'var(--ok)'}}>{msg}</div>}
      <div className="card">
        <div className="prow ph">
          <span>{t('类型')}</span><span>{t('本地地址')}</span><span>{t('远端地址')}</span><span>{t('经由主机')}</span><span>{t('状态')}</span>
        </div>
        {rules.map(r=>{
          const on=active.includes(r.id);
          return (
            <div key={r.id} className="prow">
              <span><span className="tag cu">{r.kind==='remote'?t('远端'):r.kind==='dynamic'?t('动态'):t('本地')}</span></span>
              <span className="mono">{r.localHost}:{r.localPort}</span>
              <span className="mono">{r.remoteHost}:{r.remotePort}</span>
              <span style={{display:'flex',alignItems:'center',gap:8,fontSize:13.5,color:'var(--fg-2)'}}>
                <span className={'dot '+(on?'live':'idle')}/>{r.hostName}
              </span>
              <span style={{display:'flex',alignItems:'center',gap:10}}>
                <button disabled={busy===r.id} onClick={()=>on?stop(r):start(r)} title={on?t('停止隧道'):t('启动隧道')}
                  style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:12.5,color:on?'var(--ok)':'var(--fg-4)',transition:'color .12s'}}>
                  <span className={'dot '+(on?'live':'idle')}/>{on?t('生效中'):t('已停止')}
                </button>
                <button title={t('删除规则')} onClick={()=>remove(r)} style={{color:'var(--fg-4)'}}>
                  <Ic n="Trash" size={14} sw={1.8}/>
                </button>
              </span>
            </div>
          );
        })}
        {!rules.length&&<div style={{padding:'34px 20px',textAlign:'center',fontSize:13,color:'var(--fg-4)'}}>{t('还没有端口转发规则')}</div>}
      </div>
      <div style={{fontSize:13,color:'var(--fg-4)',marginTop:20,lineHeight:1.9}}>
        {t('本地转发只监听 127.0.0.1；隧道随应用退出回收，规则自动保存。')}
      </div>
      {open&&<Modal title={t('新建端口转发')} onClose={()=>setOpen(false)} width={540}
        footer={<><button className="btn" onClick={()=>setOpen(false)}>{t('取消')}</button>
          <button className="btn primary" disabled={busy==='create'} onClick={create}>{t('创建规则')}</button></>}>
        <div className="nh-card" style={{margin:0}}>
          <div className="nh-row"><span className="lbl">{t('类型')}</span><div className="nh-in"><Seg2 items={[t('本地'),t('远端'),t('动态')]} def={['local','remote','dynamic'].indexOf(form.kind)} onChange={i=>setForm(f=>({...f,kind:['local','remote','dynamic'][i]}))}/></div></div>
          {form.kind==='remote'&&<div className="nh-row"><span className="lbl">{t('目标地址')}</span><div className="nh-in"><input value={form.localHost} onChange={e=>setForm(f=>({...f,localHost:e.target.value}))} placeholder="127.0.0.1"/></div></div>}
          <div className="nh-row"><span className="lbl">{form.kind==='dynamic'?t('SOCKS 端口'):form.kind==='remote'?t('目标端口'):t('本地端口')}</span><div className="nh-in"><input value={form.localPort} onChange={e=>setForm(f=>({...f,localPort:e.target.value}))} placeholder="8080"/></div></div>
          {form.kind!=='dynamic'&&<div className="nh-row"><span className="lbl">{form.kind==='remote'?t('远端绑定'):t('远端地址')}</span><div className="nh-in"><input value={form.remoteHost} onChange={e=>setForm(f=>({...f,remoteHost:e.target.value}))} placeholder="localhost"/></div></div>}
          {form.kind!=='dynamic'&&<div className="nh-row"><span className="lbl">{t('远端端口')}</span><div className="nh-in"><input value={form.remotePort} onChange={e=>setForm(f=>({...f,remotePort:e.target.value}))} placeholder="80"/></div></div>}
          <div className="nh-row"><span className="lbl">{t('经由主机')}</span><div className="nh-in">
            <select value={form.hostId} onChange={e=>setForm(f=>({...f,hostId:e.target.value}))} style={{width:'100%',background:'transparent',border:0,outline:0,color:'var(--fg)'}}>
              {ALL.map(h=><option key={h.id} value={h.id} style={{background:'var(--card)'}}>{h.name} · {h.user}@{h.ip}</option>)}
            </select>
          </div></div>
        </div>
        <div style={{fontSize:12.5,color:'var(--fg-4)',marginTop:10,lineHeight:1.7}}>
          {form.kind==='local'?t('本地监听 127.0.0.1，通过所选 SSH 主机访问远端地址。'):form.kind==='remote'?t('在远端监听指定端口，转发回本机目标地址。'):t('在本机提供 SOCKS5 代理，经所选 SSH 主机转发流量。')}
        </div>
        {err&&<div className="nh-error">{err}</div>}
      </Modal>}
    </div>
  );
}

/* ══ 右键菜单 ══════════════════════════════════════ */
function ContextMenu({host,x,y,onClose,onOpen,onEdit,onDelete,onSftp}){
  const W=252,H=430;
  const left=Math.max(8,Math.min(x,window.innerWidth-W-8));
  const top=Math.max(8,Math.min(y,window.innerHeight-H-8));
  const Item=({ic,label,k,on,danger})=>(
    <div className={'ctx-item'+(danger?' danger':'')}
      onMouseDown={e=>{e.stopPropagation();}} onClick={()=>{on&&on();onClose();}}>
      <span className="ic2">{ic}</span><span>{label}</span>{k&&<kbd>{k}</kbd>}
    </div>
  );
  return (
    <div className="ctx-scrim" onMouseDown={onClose} onContextMenu={e=>{e.preventDefault();onClose();}}>
      <div className="ctx" style={{left,top}} onMouseDown={e=>e.stopPropagation()}>
        <Item ic={I.term} label="打开终端" k="Enter" on={()=>onOpen(host.id)}/>
        <Item ic={I.split} label="在新标签分屏打开" on={()=>onOpen(host.id)}/>
        <Item ic={I.folder} label="打开 SFTP 文件" on={()=>onSftp()}/>
        <Item ic={I.monitor} label="查看监控"/>
        <div className="ctx-sep"/>
        <Item ic={I.pencil} label="编辑" k="E" on={()=>onEdit(host)}/>
        <Item ic={I.star} label="收藏主机" k="F"/>
        <Item ic={I.copy} label="复制 SSH 命令"/>
        <Item ic={I.info} label="复制主机信息"/>
        <Item ic={I.dup} label="复制为新主机"/>
        <Item ic={I.move} label="移动到分组…"/>
        <div className="ctx-sep"/>
        <Item ic={I.trash} label="删除" k="Del" danger on={()=>onDelete&&onDelete(host)}/>
      </div>
    </div>
  );
}

/* ══ App ═══════════════════════════════════════════ */
function App(){
  const t=useT();
  const [nav,setNav]=useState('hosts');
  const [view,setView]=useState('grid');
  const [tabs,setTabs]=useState([]);
  const [active,setActive]=useState(null);
  const [palette,setPalette]=useState(false);
  const [drawer,setDrawer]=useState(null);
  const [menu,setMenu]=useState(null);
  const [modal,setModal]=useState(null);
  const [editHost,setEditHost]=useState(null);
  const [deleteHostTarget,setDeleteHostTarget]=useState(null);
  const [infoHost,setInfoHost]=useState(null);
  const [,setHostRev]=useState(0);
  const pref=(k,f)=>{try{return localStorage.getItem(k)||f}catch{return f}};
  const [theme,setTheme]=useState(()=>pref('charon.theme','dark'));
  const [lang,setLang]=useState(()=>pref('charon.lang','zh'));
  const [side,setSide]=useState(()=>pref('charon.side','1')!=='0');
  const [closeBehavior,setCloseBehavior]=useState(()=>pref('charon.closeBehavior','ask'));
  const [closeAsk,setCloseAsk]=useState(false);
  useEffect(()=>{try{localStorage.setItem('charon.closeBehavior',closeBehavior);}catch{}},[closeBehavior]);
  const requestClose=()=>{
    if(closeBehavior==='minimize'){hideWindow();return;}
    if(closeBehavior==='exit'){quitApp();return;}
    setCloseAsk(true);
  };
  const [syncProv,setSyncProv]=useState(1);
  const [modalSec,setModalSec]=useState('基础');
  const [pane,setPane]=useState('监控');
  const [panelShow,setPanelShow]=useState(true);
  const [connectHost,setConnectHost]=useState(null);
  const [connectSeed,setConnectSeed]=useState(null);
  const [trusted,setTrusted]=useState([]);
  const [offline,setOffline]=useState([]);
  const [sessions,setSessions]=useState({});
  const [termContext,setTermContext]=useState(null);
  useEffect(()=>{ setTermContext(null); },[active]);
  const connectingRef=useRef(false);
  const [rec,setRec]=useState(false);
  const [recStart,setRecStart]=useState(0);
  const winRef=useRef(null);
  const recRef=useRef(false);
  const manualClose=useRef(new Set());
  const autoTimers=useRef({});
  useEffect(()=>{recRef.current=rec;},[rec]);
  useEffect(()=>()=>{Object.values(autoTimers.current).forEach(clearTimeout);},[]);

  useEffect(()=>{
    document.body.classList.toggle('light-outside',theme==='light');
  },[theme]);
  useEffect(()=>{
    try{localStorage.setItem('charon.theme',theme);localStorage.setItem('charon.lang',lang);localStorage.setItem('charon.side',side?'1':'0');}catch{}
  },[theme,lang,side]);
  const reloadHosts=async()=>{
    const rows=await listHosts();
    if(!rows.length){
      clearHostRows();setHostRev(v=>v+1);setTabs([]);setActive(null);setView('grid');
      return rows;
    }
    applyHostRows(rows);
    setHostRev(v=>v+1);
    return rows;
  };
  const moveHost=async(from,to)=>{
    if(!from||!to||from===to) return;
    const ids=ALL.map(h=>h.id).filter(id=>id!==from);
    const at=ids.indexOf(to);
    ids.splice(at<0?ids.length:at,0,from);
    try{await reorderHosts(ids);await reloadHosts();}catch(e){flash(String(e&&e.message||e));}
  };
  useEffect(()=>{
    let alive=true;
    listHosts().then(rows=>{
      if(!alive||!rows.length) return;
      applyHostRows(rows);setHostRev(v=>v+1);
      setTabs(rows.slice(0,3).map(h=>h.id));
      setActive(rows[0].id);
    }).catch(e=>console.error('load hosts failed',e));
    return ()=>{alive=false;};
  },[]);
  useEffect(()=>{
    void initSshBus();
    let offData=null;
    onSshData(event=>{
      if(!recRef.current) return;
      const host=byId((event.sessionId||'').split('~')[0]);
      if(host) recordAudit({hostId:host.id,hostName:host.name,sessionId:event.sessionId,direction:'out',data:event.data});
    }).then(fn=>{offData=fn;});
    let off=null;
    onSshStatus(event=>{
      if(event.status==='closed'||event.status==='error'){
        const hostId=(event.sessionId||'').split('~')[0];
        if(hostId){
          setOffline(v=>v.includes(hostId)?v:[...v,hostId]);
          if(!manualClose.current.has(hostId)) scheduleAutoReconnect(hostId);
        }
      }
    }).then(fn=>{off=fn;});
    return ()=>{ if(off) off(); if(offData) offData(); };
  },[]);
  useEffect(()=>{
    const h=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setPalette(p=>!p);}
      if(e.key==='Escape'){setPalette(false);setMenu(null);setModal(null);setInfoHost(null);}
    };
    window.addEventListener('keydown',h);return ()=>window.removeEventListener('keydown',h);
  },[]);
  useEffect(()=>{
    const h=location.hash.replace('#','');
    if(['snippets','sync','keys','ports','sftp'].includes(h)) setNav(h);
    if(h==='settings') setModal('settings');
    if(h==='newhost') setModal('new');
    if(h==='term'){setNav('hosts');setView('term');}
    if(h==='sftp'){setNav('hosts');setView('term');setActive('sftp-nas');}
    if(h==='db'){setNav('hosts');setView('term');setActive('db');}
    if(h==='palette') setPalette(true);
    if(h==='drawer') setDrawer(ALL[0]);
    if(h==='menu') setMenu({host:ALL[0],x:430,y:318});
    if(h==='light') setTheme('light');
    if(h==='lightmenu'){setTheme('light');setMenu({host:ALL[0],x:430,y:318});}
  },[]);

  const [toast,setToast]=useState(null);
  const toastT=useRef(null);
  const flash=msg=>{
    setToast(msg);
    clearTimeout(toastT.current);
    toastT.current=setTimeout(()=>setToast(null),1900);
  };
  const clearAutoReconnect=hostId=>{
    if(autoTimers.current[hostId]){clearTimeout(autoTimers.current[hostId]);delete autoTimers.current[hostId];}
  };
  const scheduleAutoReconnect=(hostId,attempt=1)=>{
    if(manualClose.current.has(hostId)||autoTimers.current[hostId]) return;
    const host=byId(hostId);
    if(!host||attempt>3) return;
    const delay=Math.min(8000,1500*Math.pow(2,attempt-1));
    autoTimers.current[hostId]=setTimeout(async()=>{
      delete autoTimers.current[hostId];
      if(manualClose.current.has(hostId)) return;
      flash(`正在自动重连 · ${host.name}（${attempt}/3）`);
      try{
        const res=await sshConnect(host.id,undefined,120,30,undefined,undefined,host.jumpHostId||undefined);
        if(res.status==='connected'&&res.sessionId){
          setSessions(s=>({...s,[host.id]:res.sessionId}));
          setOffline(v=>v.filter(x=>x!==host.id));
          flash('已自动重连 · '+host.name);
          return;
        }
      }catch{}
      if(attempt<3) scheduleAutoReconnect(hostId,attempt+1);
    },delay);
  };
  const openNow=id=>{
    const base=id.split('~')[0];
    setNav('hosts');setView('term');
    const ex=tabs.find(x=>x.split('~')[0]===base);
    if(ex){setActive(ex);}
    else{setTabs(t=>[...t,base]);setActive(base);}
  };
  const openHost=async id=>{
    if(id==='sftp-nas'){openNow(id);return;}
    const host=byId(id)||ALL[0];
    if(!host) return;
    if(connectingRef.current) return;
    connectingRef.current=true;
    manualClose.current.add(host.id);
    setConnectSeed(null);
    flash('正在连接 · '+host.name);
    try{
      const method=host.authMethod||'password';
      const res=await sshConnect(host.id,undefined,120,30,undefined,method,host.jumpHostId||undefined);
      if(res.status==='connected'&&res.sessionId){
        connectDone(host.id,res.sessionId);
        return;
      }
      setConnectSeed(res);setConnectHost(host);
    }catch(e){
      flash(String(e&&e.message||e));
    }finally{
      connectingRef.current=false;
    }
  };
  const connectDone=(id,sessionId)=>{
    manualClose.current.delete(id);clearAutoReconnect(id);
    setTrusted(v=>v.includes(id)?v:[...v,id]);
    setOffline(v=>v.filter(x=>x!==id));
    if(sessionId) setSessions(s=>({...s,[id]:sessionId}));
    detectHostOs(id).then(os=>{ if(os){ const h=byId(id); if(h&&h.os!==os) reloadHosts(); } }).catch(()=>{});
    openNow(id);setConnectHost(null);setConnectSeed(null);
  };
  const dupTab=id=>{
    const base=id.split('~')[0];
    const nid=base+'~'+Date.now().toString(36);
    setTabs(t=>{
      const i=t.indexOf(id);const n=t.slice();n.splice(i+1,0,nid);return n;
    });
    setActive(nid);
  };
  const reorderTabs=(from,to)=>setTabs(t=>{
    const a=t.indexOf(from),b=t.indexOf(to);
    if(a<0||b<0||a===b) return t;
    const n=t.slice();n.splice(a,1);n.splice(b,0,from);return n;
  });
  const toggleRec=()=>setRec(r=>{
    if(!r){startAudit();setRecStart(Date.now());}
    else stopAudit();
    return !r;
  });
  const exportAudit=async()=>{
    const snap=auditSnapshot();
    const data={app:'Charon',kind:'audit',exported_at:new Date().toISOString(),
      recording:snap.startedAt?{
        started_at:new Date(snap.startedAt).toISOString(),
        ended_at:snap.endedAt?new Date(snap.endedAt).toISOString():null,
        events:snap.events,
      }:null,
      entries:LOGS};
    try{
      const path=await saveAudit(data);
      if(path!==null) flash('审计日志已导出'+(snap.events.length?' · '+snap.events.length+' 条':''));
    }catch(e){
      flash(String(e&&e.message||e));
    }
  };
  const paletteAction=k=>{
    setPalette(false);
    if(k==='theme'){setTheme(x=>x==='dark'?'light':'dark');}
    if(k==='session'){setNav('hosts');setView('term');setConnectHost(ALL.find(x=>x.status==='live')||ALL[0]);}
    if(k==='snippets'){setNav('snippets');}
    if(k==='settings'){setModalSec('基础');setModal('settings');}
    if(k==='export'){setNav('logs');exportAudit();}
    if(k==='rec'){
      setNav('hosts');setView('term');
      if(!tabs.length){const first=ALL[0]; if(!first){flash(t('请先添加主机'));return;} setTabs([first.id]);setActive(first.id);}
      else if(!active){setActive(tabs[0]);}
      toggleRec();
    }
    if(k==='sync'){flash('同步完成 · 12 个文件');}
    if(k==='newhost'){setEditHost(null);setModal('new');}
    if(k==='syncpage'){setModalSec('云同步');setModal('settings');}
  };
  const openMenu=(host,e)=>{
    const r=winRef.current.getBoundingClientRect();
    setMenu({host,x:e.clientX-r.left,y:e.clientY-r.top});
  };
  const openAI=()=>{
    if(!active&&tabs.length) setActive(tabs[0]);
    setNav('hosts');setView('term');setPane('AI');setPanelShow(true);
  };
  const dropSession=(base)=>{
    manualClose.current.add(base);clearAutoReconnect(base);
    const sid=sessions[base];
    if(!sid) return;
    void sshDisconnect(sid);
    setSessions(s=>{const n={...s};delete n[base];return n;});
  };
  const disconnectSession=(base)=>{
    manualClose.current.add(base);clearAutoReconnect(base);
    const sid=sessions[base];
    if(sid) void sshDisconnect(sid);
  };
  const closeTab=id=>{
    const base=id.split('~')[0];
    const nt=tabs.filter(x=>x!==id);setTabs(nt);
    if(active===id) setActive(nt[nt.length-1]||null);
    if(!nt.some(x=>x.split('~')[0]===base)) dropSession(base);
    if(!nt.length) setView('grid');
  };
  const removeHost=async h=>{
    setMenu(null);
    setDeleteHostTarget(h);
  };
  const confirmRemoveHost=async()=>{
    const h=deleteHostTarget; if(!h)return;
    try{
      await deleteHost(h.id);
      setTabs(t=>t.filter(x=>x.split('~')[0]!==h.id));
      if((active||'').split('~')[0]===h.id){setActive(null);setView('grid');}
      const rows=await reloadHosts();
      setDeleteHostTarget(null);
      flash('主机已删除'+(rows&&rows.length?'':'（列表为空）'));
    }catch(e){flash(String(e&&e.message||e));}
  };
  const onHostSaved=async msg=>{
    await reloadHosts();
    flash(msg);
  };

  return (
    <div className="stage">
      <div className={'win'+(side?'':' side-hidden')} data-theme={theme} style={{}} ref={winRef}>
        <LangCtx.Provider value={lang}>
        <Topbar tabs={tabs} active={active}
          onTab={id=>{setActive(id);setNav('hosts');setView('term')}}
          onClose={closeTab} onNew={()=>setPalette(true)}
          side={side} onToggleSide={()=>setSide(s=>!s)}
          syncProv={syncProv}
          onOpenSync={()=>{setModalSec('云同步');setModal('settings');}}
          theme={theme} onTheme={()=>setTheme(t=>t==='dark'?'light':'dark')}
          onAI={openAI} aiOpen={view==='term'&&panelShow&&pane==='AI'}
          offline={offline} rec={rec}
          onReconnect={id=>{setOffline(v=>v.filter(x=>x!==id.split('~')[0]));flash('已重新连接 · '+byId(id.split('~')[0])?.name);}}
          onDuplicate={dupTab}
          onCloseOthers={id=>{setTabs([id]);setActive(id);}}
          onCloseAll={()=>{setTabs([]);setActive(null);setView('grid');}}
          onReorder={reorderTabs}
          onOpenSftp={()=>setNav('sftp')} onRequestClose={requestClose}/>
        <div className="shell">
          <Sidebar nav={nav} setNav={k=>{setNav(k);if(k==='hosts')setView('grid');}}
            onSettings={()=>{setModalSec('基础');setModal('settings');}}/>
          <div className="content">
            {nav==='hosts'&&(view==='grid'
              ?<HostsPage onOpen={openHost} onDrawer={setDrawer} onMenu={openMenu} active={active}
                 onGroupsChanged={reloadHosts}
                 onMove={moveHost}
                 onNewHost={()=>{setEditHost(null);setModal('new');}}/>
              :((active||'').split('~')[0]==='sftp-nas'?<Sftp/>:<Workspace active={active} onInfo={setInfoHost}
                 pane={pane} setPane={setPane} show={panelShow} setShow={setPanelShow}
                 offline={offline} rec={rec} recStart={recStart} onRec={toggleRec}
                 sessions={sessions} theme={theme} termContext={termContext} onTermContext={setTermContext}
                 onSessionClosed={sessionId=>{
                   const hostId=(sessionId||'').split('~')[0];
                   if(hostId) setOffline(v=>v.includes(hostId)?v:[...v,hostId]);
                 }}
                 onDisconnect={id=>{
                   disconnectSession(id);
                   setOffline(v=>v.includes(id)?v:[...v,id]);
                   flash('连接已断开 · '+byId(id)?.name);
                 }}
                 onReconnect={id=>{
                   manualClose.current.add(id);clearAutoReconnect(id);
                   const host=byId(id);
                   if(host) setConnectHost(host);
                 }}
                 onAuditInput={(hostId,hostName,sessionId,data)=>recordAudit({hostId,hostName,sessionId,direction:'in',data})}
                 onAISettings={()=>{setModalSec('Agent');setModal('settings');}}/>))}
            {nav==='ports'&&<Ports/>}
            {nav==='sftp'&&<Sftp/>}
            {nav==='snippets'&&<Snippets/>}
            {nav==='cmds'&&<QuickCmds/>}
            {nav==='logs'&&<Logs onExport={exportAudit}/>}
            {nav==='sync'&&<Sync onHostsChanged={reloadHosts}/>}
            {nav==='keys'&&<Keys/>}
          </div>
        </div>
        {modal==='settings'&&<SettingsModal onClose={()=>setModal(null)} lang={lang} setLang={setLang}
          initialSec={modalSec} syncProv={syncProv} setSyncProv={setSyncProv}
          closeBehavior={closeBehavior} setCloseBehavior={setCloseBehavior}/>}
        {(modal==='new'||modal==='edit')&&<NewHostModal host={modal==='edit'?editHost:null}
          onClose={()=>{setModal(null);setEditHost(null);}} onSaved={onHostSaved}/>}
        {infoHost&&<HostInfoModal host={infoHost} onClose={()=>setInfoHost(null)}/>}
        {connectHost&&<ConnectModal host={connectHost} trusted={trusted.includes(connectHost.id)} seed={connectSeed}
          onTrust={id=>setTrusted(v=>v.includes(id)?v:[...v,id])}
          onClose={()=>{setConnectHost(null);setConnectSeed(null);}} onConnected={connectDone}/>}
        {palette&&<Palette onClose={()=>setPalette(false)} onPick={openHost} onAction={paletteAction}/>}
        {closeAsk&&<Modal title={t('关闭 Charon')} onClose={()=>setCloseAsk(false)} width={430}
          footer={<>
            <button className="btn quiet" onClick={()=>setCloseAsk(false)}>{t('取消')}</button>
            <div style={{flex:1}}/>
            <button className="btn" onClick={()=>{setCloseAsk(false);hideWindow();}}>{t('最小化到托盘')}</button>
            <button className="btn primary" onClick={()=>quitApp()}>{t('完全退出')}</button>
          </>}>
          <div style={{fontSize:13,color:'var(--fg-2)',lineHeight:1.7}}>
            {t('关闭窗口后，会话可以继续在后台运行；也可以在设置中修改这个行为。')}
          </div>
        </Modal>}
        {deleteHostTarget&&<Modal title={t('删除主机')} onClose={()=>setDeleteHostTarget(null)} width={430}
          footer={<>
            <button className="btn quiet" onClick={()=>setDeleteHostTarget(null)}>{t('取消')}</button>
            <div style={{flex:1}}/>
            <button className="btn danger" onClick={confirmRemoveHost}>{t('删除')}</button>
          </>}>
          <div className="danger-box">
            <Ic n="TriangleAlert" size={18}/>
            <div>
              <div style={{fontSize:13,color:'var(--fg)',fontWeight:600,marginBottom:4}}>{deleteHostTarget.name}</div>
              <div style={{fontSize:12,color:'var(--fg-2)',lineHeight:1.6}}>{t('删除后无法恢复，已保存的凭据也会一并移除。')}</div>
            </div>
          </div>
        </Modal>}
        {toast&&<div className="toast">{toast}</div>}
        {drawer&&<Drawer host={drawer} onClose={()=>setDrawer(null)}/>}
        {menu&&<ContextMenu {...menu} onClose={()=>setMenu(null)}
          onOpen={openHost} onEdit={h=>{setEditHost(h);setModal('edit');}}
          onDelete={removeHost} onSftp={()=>{setMenu(null);setNav('sftp');}}/>}
        </LangCtx.Provider>
      </div>
    </div>
  );
}
export default App;
