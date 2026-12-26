import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";

export interface AuditPayload {
  app: "Charon";
  kind: "audit";
  exported_at: string;
  entries: unknown[];
}

export interface HostRecord {
  id: string;
  name: string;
  ip: string;
  port: number;
  user: string;
  protocol: string;
  authMethod: string;
  keyPath?: string;
  jumpHostId?: string;
  group: string;
  tags: string;
  tag: string;
  note: string;
  os: string;
  status: string;
  lat: number;
  key: string;
  hasSecret?: boolean;
  updatedAt?: string;
  lastConnectedAt?: string;
}

export interface SshHostKey {
  hostId: string;
  hostName: string;
  via: string;
  keyType: string;
  fingerprint: string;
  publicKey: string;
}

export interface SshConnectResult {
  status: "connected" | "host_key" | "host_key_changed" | "password_required" | "auth_failed" | "error";
  sessionId?: string;
  hostKey?: SshHostKey;
  message?: string;
}

export interface SshDataEvent {
  sessionId: string;
  data: string;
}

export interface SshStatusEvent {
  sessionId: string;
  status: "connected" | "closed" | "error";
  message?: string;
}

export interface HostInput {
  name?: string;
  host: string;
  port?: number;
  username?: string;
  protocol?: string;
  authMethod?: string;
  keyPath?: string;
  jumpHostId?: string;
  group?: string;
  tags?: string;
  note?: string;
  secret?: string;
}

export function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

export async function minimizeWindow(): Promise<void> {
  if (!isTauri()) return;
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeWindow(): Promise<void> {
  if (!isTauri()) return;
  await getCurrentWindow().toggleMaximize();
}

export async function closeWindow(): Promise<void> {
  if (!isTauri()) return;
  await getCurrentWindow().close();
}

export async function hideWindow(): Promise<void> {
  if (!isTauri()) return;
  const window = getCurrentWindow();
  // WebView2 on Windows can keep the frame visible after hide(); minimizing
  // guarantees the window leaves the desktop while the tray icon stays alive.
  await window.minimize();
  await window.hide();
}

export async function quitApp(): Promise<void> {
  if (!isTauri()) return;
  await invoke("quit_app");
}

export async function setAutostart(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  await invoke("set_autostart", { enabled });
}

export async function autostartEnabled(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("autostart_enabled");
}

export async function openLogDir(): Promise<string | null> {
  if (!isTauri()) return null;
  return invoke<string>("open_log_dir");
}

export async function startDrag(): Promise<void> {
  if (!isTauri()) return;
  await getCurrentWindow().startDragging();
}

export async function isWindowMaximized(): Promise<boolean> {
  if (!isTauri()) return false;
  return getCurrentWindow().isMaximized();
}

export async function isWindowMinimized(): Promise<boolean> {
  if (!isTauri()) return false;
  return getCurrentWindow().isMinimized();
}

export async function onWindowMaximized(
  handler: (maximized: boolean) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<boolean>("charon://maximized", (event) => handler(event.payload));
}

export async function copyText(text: string): Promise<void> {
  if (isTauri()) {
    await writeText(text);
    return;
  }
  await navigator.clipboard?.writeText(text);
}

export async function readClipboard(): Promise<string> {
  if (isTauri()) {
    return readText();
  }
  return (await navigator.clipboard?.readText()) ?? "";
}

export async function openExternal(url: string): Promise<void> {
  if (!isTauri()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await invoke("open_external", { url });
}

export async function listHosts(): Promise<HostRecord[]> {
  if (!isTauri()) return [];
  return invoke<HostRecord[]>("list_hosts");
}

export async function createHost(input: HostInput): Promise<HostRecord> {
  if (!isTauri()) throw new Error("主机数据库仅在桌面端可用");
  return invoke<HostRecord>("create_host", { input });
}

export async function updateHost(id: string, input: HostInput): Promise<HostRecord> {
  if (!isTauri()) throw new Error("主机数据库仅在桌面端可用");
  return invoke<HostRecord>("update_host", { id, input });
}

export async function deleteHost(id: string): Promise<void> {
  if (!isTauri()) throw new Error("主机数据库仅在桌面端可用");
  await invoke("delete_host", { id });
}

export async function reorderHosts(ids: string[]): Promise<void> {
  if (!isTauri()) throw new Error("主机数据库仅在桌面端可用");
  await invoke("reorder_hosts", { ids });
}

export interface GroupInfo {
  name: string;
  count: number;
}

export async function listGroups(): Promise<GroupInfo[]> {
  if (!isTauri()) return [];
  return invoke<GroupInfo[]>("list_groups");
}

export async function createGroup(name: string): Promise<void> {
  if (!isTauri()) return;
  await invoke("create_group", { name });
}

export async function renameGroup(oldName: string, newName: string): Promise<void> {
  if (!isTauri()) return;
  await invoke("rename_group", { oldName, newName });
}

export async function deleteGroup(name: string): Promise<void> {
  if (!isTauri()) return;
  await invoke("delete_group", { name });
}

export async function sshTest(
  hostId: string | undefined,
  host: string,
  port: number,
  user: string,
  authMethod: string,
  password?: string,
  keyPath?: string,
  passphrase?: string,
): Promise<string> {
  if (!isTauri()) throw new Error("SSH 仅在桌面端可用");
  return invoke<string>("ssh_test", { hostId, host, port, user, authMethod, password, keyPath, passphrase });
}

export async function detectHostOs(hostId: string): Promise<string> {
  if (!isTauri()) return "";
  try {
    return await invoke<string>("detect_host_os", { hostId });
  } catch {
    return "";
  }
}

export async function sshConnect(
  hostId: string,
  password: string | undefined,
  cols: number,
  rows: number,
  passphrase?: string,
  authMethod?: string,
  jumpHostId?: string,
): Promise<SshConnectResult> {
  if (!isTauri()) {
    return { status: "error", message: "SSH 仅在桌面端可用" };
  }
  let shell: string | null = null;
  try {
    const prefs = JSON.parse(localStorage.getItem("charon.term.prefs") || "{}");
    shell = ["zsh", "bash", "fish"].includes(prefs?.defaultShell) ? prefs.defaultShell : null;
  } catch {
    shell = null;
  }
  return invoke<SshConnectResult>("ssh_connect", {
    hostId,
    password,
    passphrase: passphrase || null,
    authMethod: authMethod || null,
    jumpHostId: jumpHostId || null,
    cols,
    rows,
    shell,
  });
}

export async function pickKeyFile(): Promise<string | null> {
  if (!isTauri()) return null;
  return invoke<string | null>("pick_key_file");
}

export async function sshWrite(sessionId: string, data: string): Promise<void> {
  if (!isTauri()) return;
  if (sessionId.startsWith("local~")) {
    await invoke("local_write", { sessionId, data });
    return;
  }
  await invoke("ssh_write", { sessionId, data });
}

export async function sshResize(sessionId: string, cols: number, rows: number): Promise<void> {
  if (!isTauri()) return;
  if (sessionId.startsWith("local~")) {
    await invoke("local_resize", { sessionId, cols, rows });
    return;
  }
  await invoke("ssh_resize", { sessionId, cols, rows });
}

export async function sshDisconnect(sessionId: string): Promise<void> {
  if (!isTauri()) return;
  if (sessionId.startsWith("local~")) {
    await invoke("local_kill", { sessionId });
    return;
  }
  await invoke("ssh_disconnect", { sessionId });
}

export type LocalShellKind = "powershell" | "cmd";

export async function openLocalShell(kind: LocalShellKind): Promise<{ status: string; sessionId?: string; message?: string }> {
  if (!isTauri()) return { status: "error", message: "本地终端只在桌面应用中可用" };
  return invoke("open_local_shell", { kind });
}

export async function localSnapshot(sessionId: string): Promise<string> {
  if (!isTauri()) return "";
  return invoke("local_snapshot", { sessionId });
}

export async function sshTrustHostKey(
  hostId: string,
  keyType: string,
  fingerprint: string,
  publicKey: string,
): Promise<void> {
  await invoke("ssh_trust_host_key", { hostId, keyType, fingerprint, publicKey });
}

export interface KnownHost {
  host: string;
  port: number;
  keyType: string;
  fingerprint: string;
  publicKey: string;
  trustedAt: string;
}

export async function listKnownHosts(): Promise<KnownHost[]> {
  if (!isTauri()) return [];
  return invoke<KnownHost[]>("list_known_hosts");
}

export async function deleteKnownHost(host: string, port: number, keyType: string): Promise<void> {
  await invoke("delete_known_host", { host, port, keyType });
}

export interface KnownHostsImportResult {
  imported: number;
  skipped: number;
  path: string;
}

export interface KnownHostsExportResult {
  exported: number;
  path: string;
}

export async function importKnownHosts(): Promise<KnownHostsImportResult | null> {
  if (!isTauri()) throw new Error("导入 known_hosts 仅在桌面端可用");
  return invoke<KnownHostsImportResult | null>("import_known_hosts");
}

export async function exportKnownHosts(): Promise<KnownHostsExportResult | null> {
  if (!isTauri()) throw new Error("导出 known_hosts 仅在桌面端可用");
  return invoke<KnownHostsExportResult | null>("export_known_hosts");
}

export interface SftpEntry {
  name: string;
  path: string;
  kind: "dir" | "file" | "link" | "other";
  size: number;
  modified: number;
}

export interface SftpListing {
  path: string;
  entries: SftpEntry[];
}

function requireDesktop(action: string) {
  if (!isTauri()) throw new Error(`${action}仅在桌面端可用`);
}

export async function sftpHome(hostId: string): Promise<string> {
  requireDesktop("SFTP");
  return invoke<string>("sftp_home", { hostId });
}

export async function sftpList(hostId: string, path?: string): Promise<SftpListing> {
  requireDesktop("SFTP");
  return invoke<SftpListing>("sftp_list", { hostId, path: path || null });
}

export async function sftpMkdir(hostId: string, path: string): Promise<void> {
  requireDesktop("SFTP");
  await invoke("sftp_mkdir", { hostId, path });
}

export async function sftpRemove(hostId: string, path: string): Promise<void> {
  requireDesktop("SFTP");
  await invoke("sftp_remove", { hostId, path });
}

export async function sftpRename(hostId: string, from: string, to: string): Promise<void> {
  requireDesktop("SFTP");
  await invoke("sftp_rename", { hostId, from, to });
}

export async function sftpReadText(hostId: string, path: string): Promise<string> {
  requireDesktop("SFTP");
  return invoke<string>("sftp_read_text", { hostId, path });
}

export async function sftpWriteText(hostId: string, path: string, content: string): Promise<void> {
  requireDesktop("SFTP");
  await invoke("sftp_write_text", { hostId, path, content });
}

export async function sftpCopy(hostId: string, from: string, to: string): Promise<void> {
  requireDesktop("SFTP");
  await invoke("sftp_copy", { hostId, from, to });
}

export async function sftpPickUpload(): Promise<string | null> {
  requireDesktop("SFTP");
  return invoke<string | null>("sftp_pick_upload");
}

export async function sftpPickDownload(fileName: string): Promise<string | null> {
  requireDesktop("SFTP");
  return invoke<string | null>("sftp_pick_download", { fileName });
}

export interface SftpProgress {
  transferId: string;
  transferred: number;
  total: number;
  state: "progress" | "done";
}

export async function sftpUpload(
  hostId: string,
  localPath: string,
  remoteDir: string,
  transferId?: string,
): Promise<string> {
  requireDesktop("SFTP");
  return invoke<string>("sftp_upload", {
    hostId,
    localPath,
    remoteDir,
    transferId: transferId || null,
  });
}

export async function sftpDownload(
  hostId: string,
  remotePath: string,
  localPath: string,
  transferId?: string,
): Promise<number> {
  requireDesktop("SFTP");
  return invoke<number>("sftp_download", {
    hostId,
    remotePath,
    localPath,
    transferId: transferId || null,
  });
}

export async function sftpCancel(transferId: string): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("sftp_cancel", { transferId });
}

export async function onSftpProgress(
  handler: (event: SftpProgress) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<SftpProgress>("sftp://progress", (event) => handler(event.payload));
}

export async function localHome(): Promise<string> {
  requireDesktop("本地文件");
  return invoke<string>("local_home");
}

export async function localList(path?: string): Promise<SftpListing> {
  requireDesktop("本地文件");
  return invoke<SftpListing>("local_list", { path: path || null });
}

export async function localParent(path: string): Promise<string> {
  requireDesktop("本地文件");
  return invoke<string>("local_parent", { path });
}

export async function localExists(path: string): Promise<boolean> {
  requireDesktop("本地文件");
  return invoke<boolean>("local_exists", { path });
}

export interface ForwardRule {
  id: string;
  kind: string;
  localHost: string;
  localPort: number;
  remoteHost: string;
  remotePort: number;
  hostId: string;
  hostName: string;
}

export interface ForwardRuleInput {
  kind?: string;
  localHost?: string;
  localPort: number;
  remoteHost: string;
  remotePort: number;
  hostId: string;
}

export interface ForwardStatusEvent {
  id: string;
  status: "running" | "stopped" | "error";
  message?: string;
}

export async function listForwardRules(): Promise<ForwardRule[]> {
  requireDesktop("端口转发");
  return invoke<ForwardRule[]>("list_forward_rules");
}

export async function createForwardRule(input: ForwardRuleInput): Promise<ForwardRule> {
  requireDesktop("端口转发");
  return invoke<ForwardRule>("create_forward_rule", { input });
}

export async function deleteForwardRule(id: string): Promise<void> {
  requireDesktop("端口转发");
  await invoke("delete_forward_rule", { id });
}

export async function listActiveForwards(): Promise<string[]> {
  if (!isTauri()) return [];
  return invoke<string[]>("list_active_forwards");
}

export async function startForward(id: string): Promise<void> {
  requireDesktop("端口转发");
  await invoke("start_forward", { id });
}

export async function stopForward(id: string): Promise<void> {
  requireDesktop("端口转发");
  await invoke("stop_forward", { id });
}

export async function onForwardStatus(
  handler: (event: ForwardStatusEvent) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<ForwardStatusEvent>("forward://status", (event) => handler(event.payload));
}


export async function onSshData(
  handler: (event: SshDataEvent) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<SshDataEvent>("ssh://data", (event) => handler(event.payload));
}

export async function onSshStatus(
  handler: (event: SshStatusEvent) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<SshStatusEvent>("ssh://status", (event) => handler(event.payload));
}

export async function saveHostSecret(hostId: string, secret: string): Promise<void> {
  if (!isTauri()) return;
  await invoke("save_host_secret", { hostId, secret });
}

export async function getRevealPasswordEnabled(): Promise<boolean> {
  if (!isTauri()) return false;
  return invoke<boolean>("get_reveal_password_enabled");
}

export async function setRevealPasswordEnabled(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  await invoke("set_reveal_password_enabled", { enabled });
}

export async function getConfirmDangerousEnabled(): Promise<boolean> {
  if (!isTauri()) return true;
  return invoke<boolean>("get_confirm_dangerous_enabled");
}

export async function setConfirmDangerousEnabled(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  await invoke("set_confirm_dangerous_enabled", { enabled });
}

export async function getHostPassword(id: string): Promise<string> {
  if (!isTauri()) return "";
  return invoke<string>("get_host_password", { id });
}

export interface SyncHost {
  id?: number | null;
  name: string;
  host: string;
  port: number;
  username: string;
  protocol: string;
  authMethod: string;
  group: string;
  tags: string;
  note: string;
  os: string;
  status: string;
}

export interface SyncConflict {
  hostId: number;
  hostName: string;
  local: SyncHost;
  remote: SyncHost;
}

export interface SyncImportResult {
  imported: number;
  updated: number;
  knownHosts: number;
  path: string;
  conflicts: SyncConflict[];
}

export interface WebdavStatus {
  configured: boolean;
  url: string;
  username: string;
  path: string;
}

export interface WebdavTestResult {
  status: number;
  exists: boolean;
}

export interface GistStatus {
  configured: boolean;
  gistId: string;
  filename: string;
  updatedAt: string;
  url: string;
}

export interface GistTestResult {
  login: string;
  gistFound: boolean;
  updatedAt: string;
}

export async function syncExport(password: string, path?: string): Promise<string> {
  if (!isTauri()) throw new Error("桌面端才支持加密备份");
  return invoke<string>("sync_export", { password, path: path ?? null });
}

export async function syncImport(
  password: string,
  path?: string,
  strategy: "keep_local" | "remote" | "merge" = "keep_local",
  choices?: Record<string, Record<string, "local" | "remote">>,
): Promise<SyncImportResult> {
  if (!isTauri()) throw new Error("桌面端才支持加密备份");
  return invoke<SyncImportResult>("sync_import", {
    password,
    path: path ?? null,
    strategy,
    choices: choices ?? null,
  });
}

export async function syncWebdavStatus(): Promise<WebdavStatus> {
  if (!isTauri()) return { configured: false, url: "", username: "", path: "/charon/vault.charon" };
  return invoke<WebdavStatus>("sync_webdav_status");
}

export async function syncWebdavSave(
  url: string,
  username: string,
  password: string,
  path: string,
): Promise<WebdavStatus> {
  if (!isTauri()) throw new Error("桌面端才支持 WebDAV");
  return invoke<WebdavStatus>("sync_webdav_save", { url, username, password, path });
}

export async function syncWebdavTest(): Promise<WebdavTestResult> {
  if (!isTauri()) throw new Error("桌面端才支持 WebDAV");
  return invoke<WebdavTestResult>("sync_webdav_test");
}

export async function syncWebdavUpload(password: string): Promise<string> {
  if (!isTauri()) throw new Error("桌面端才支持 WebDAV");
  return invoke<string>("sync_webdav_upload", { password });
}

export async function syncWebdavDownload(password: string): Promise<SyncImportResult> {
  if (!isTauri()) throw new Error("桌面端才支持 WebDAV");
  return invoke<SyncImportResult>("sync_webdav_download", { password });
}

export async function syncGistStatus(): Promise<GistStatus> {
  if (!isTauri()) {
    return { configured: false, gistId: "", filename: "charon-vault.charon.b64", updatedAt: "", url: "" };
  }
  return invoke<GistStatus>("sync_gist_status");
}

export async function syncGistSave(
  token: string,
  gistId: string,
  filename: string,
): Promise<GistStatus> {
  if (!isTauri()) throw new Error("桌面端才支持 Gist");
  return invoke<GistStatus>("sync_gist_save", { token, gistId, filename });
}

export async function syncGistTest(): Promise<GistTestResult> {
  if (!isTauri()) throw new Error("桌面端才支持 Gist");
  return invoke<GistTestResult>("sync_gist_test");
}

export async function syncGistUpload(password: string): Promise<GistStatus> {
  if (!isTauri()) throw new Error("桌面端才支持 Gist");
  return invoke<GistStatus>("sync_gist_upload", { password });
}

export async function syncGistDownload(password: string): Promise<SyncImportResult> {
  if (!isTauri()) throw new Error("桌面端才支持 Gist");
  return invoke<SyncImportResult>("sync_gist_download", { password });
}

export interface AiProviderStatus {
  id: string;
  name: string;
  vendor: string;
  baseUrl: string;
  model: string;
  hasKey: boolean;
}

export interface AiStatus {
  configured: boolean;
  baseUrl: string;
  model: string;
  hasKey: boolean;
  activeId: string;
  providers: AiProviderStatus[];
}

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiChunkEvent {
  requestId: string;
  text: string;
}

export interface AiErrorEvent {
  requestId: string;
  message: string;
}

export async function aiStatus(): Promise<AiStatus> {
  if (!isTauri()) {
    return {
      configured: false,
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      hasKey: false,
      activeId: "",
      providers: [],
    };
  }
  return invoke<AiStatus>("ai_status");
}

export async function aiSaveConfig(
  id: string | undefined,
  name: string,
  vendor: string,
  baseUrl: string,
  model: string,
  apiKey?: string,
): Promise<AiStatus> {
  if (!isTauri()) throw new Error("桌面端才支持 AI 连接");
  return invoke<AiStatus>("ai_save_config", {
    id: id ?? null,
    name,
    vendor,
    baseUrl,
    model,
    apiKey: apiKey ?? null,
  });
}

export async function aiSetActive(id: string): Promise<AiStatus> {
  if (!isTauri()) throw new Error("桌面端才支持 AI 连接");
  return invoke<AiStatus>("ai_set_active", { id });
}

export async function aiDeleteProvider(id: string): Promise<AiStatus> {
  if (!isTauri()) throw new Error("桌面端才支持 AI 连接");
  return invoke<AiStatus>("ai_delete_provider", { id });
}

export async function aiTestProvider(id: string): Promise<string> {
  if (!isTauri()) throw new Error("桌面端才支持 AI 连接");
  return invoke<string>("ai_test_provider", { id });
}

export async function aiChat(messages: AiMessage[]): Promise<string> {
  if (!isTauri()) throw new Error("桌面端才支持 AI 连接");
  return invoke<string>("ai_chat", { messages });
}

export async function aiCancel(requestId: string): Promise<void> {
  if (!isTauri()) return;
  await invoke("ai_cancel", { requestId });
}

export async function onAiChunk(handler: (event: AiChunkEvent) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<AiChunkEvent>("ai://chunk", (event) => handler(event.payload));
}

export async function onAiDone(handler: (requestId: string) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<{ requestId: string }>("ai://done", (event) => handler(event.payload.requestId));
}

export async function onAiError(handler: (event: AiErrorEvent) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<AiErrorEvent>("ai://error", (event) => handler(event.payload));
}

export interface MonitorStats {
  cpu: number;
  memUsed: number;
  memTotal: number;
  memPercent: number;
  memCache: number;
  memBuffers: number;
  memAvailable: number;
  load1: number;
  load5: number;
  load15: number;
  diskUsed: number;
  diskTotal: number;
  diskPercent: number;
  netRx: number;
  netTx: number;
  uptime: string;
  kernel: string;
  cpuModel: string;
  cores: number;
  osName: string;
}

export async function monitorStats(hostId: string): Promise<MonitorStats> {
  if (!isTauri()) throw new Error("监控数据仅在桌面端可用");
  return invoke<MonitorStats>("monitor_stats", { hostId });
}

export interface ProcessItem {
  pid: number;
  user: string;
  stat: string;
  cpu: number;
  mem: number;
  command: string;
}

export interface InterfaceItem {
  name: string;
  address: string;
  rx: number;
  tx: number;
}

export interface ListenPort {
  port: number;
  process: string;
  connections: number;
}

export interface NetworkInfo {
  interfaces: InterfaceItem[];
  ports: ListenPort[];
}

export async function monitorProcesses(hostId: string): Promise<ProcessItem[]> {
  if (!isTauri()) return [];
  return invoke<ProcessItem[]>("monitor_processes", { hostId });
}

export async function monitorNetwork(hostId: string): Promise<NetworkInfo> {
  if (!isTauri()) return { interfaces: [], ports: [] };
  return invoke<NetworkInfo>("monitor_network", { hostId });
}

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
  created: string;
}

export async function dockerList(hostId: string): Promise<DockerContainer[]> {
  if (!isTauri()) throw new Error("桌面端才支持 Docker");
  return invoke<DockerContainer[]>("docker_list", { hostId });
}

export async function dockerAction(
  hostId: string,
  containerId: string,
  action: "start" | "stop" | "restart",
): Promise<void> {
  if (!isTauri()) throw new Error("桌面端才支持 Docker");
  await invoke("docker_action", { hostId, containerId, action });
}

export async function dockerLogs(
  hostId: string,
  containerId: string,
  tail = 200,
): Promise<string> {
  if (!isTauri()) throw new Error("桌面端才支持 Docker");
  return invoke<string>("docker_logs", { hostId, containerId, tail });
}

export async function saveAudit(payload: AuditPayload): Promise<string | null> {
  if (isTauri()) {
    return invoke<string | null>("save_audit", { payload });
  }

  // Browser fallback keeps the prototype's export usable during UI tests.
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "charon-audit-log.json";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "download";
}

export interface QuickCommandRecord {
  id: string;
  name: string;
  command: string;
  tag: string;
  updatedAt: string;
}

export interface QuickCommandInput {
  name: string;
  command: string;
  tag?: string;
}

export interface SnippetRecord {
  id: string;
  name: string;
  body: string;
  scope: string;
  variables: string[];
  revision: string;
  updatedAt: string;
}

export interface SnippetInput {
  name: string;
  body: string;
  scope?: string;
}

export interface CommandHistoryRecord {
  id: string;
  command: string;
  hostId: string;
  hostName: string;
  createdAt: string;
}

function requireDesktopP0(action: string) {
  if (!isTauri()) throw new Error(`${action}仅在桌面端可用`);
}

export async function listQuickCommands(): Promise<QuickCommandRecord[]> {
  if (!isTauri()) return [];
  return invoke<QuickCommandRecord[]>("list_quick_commands");
}

export async function createQuickCommand(input: QuickCommandInput): Promise<QuickCommandRecord> {
  requireDesktopP0("快捷命令");
  return invoke<QuickCommandRecord>("create_quick_command", { input });
}

export async function updateQuickCommand(
  id: string,
  input: QuickCommandInput,
): Promise<QuickCommandRecord> {
  requireDesktopP0("快捷命令");
  return invoke<QuickCommandRecord>("update_quick_command", { id, input });
}

export async function deleteQuickCommand(id: string): Promise<void> {
  requireDesktopP0("快捷命令");
  await invoke("delete_quick_command", { id });
}

export async function listSnippets(): Promise<SnippetRecord[]> {
  if (!isTauri()) return [];
  return invoke<SnippetRecord[]>("list_snippets");
}

export async function createSnippet(input: SnippetInput): Promise<SnippetRecord> {
  requireDesktopP0("片段");
  return invoke<SnippetRecord>("create_snippet", { input });
}

export async function updateSnippet(id: string, input: SnippetInput): Promise<SnippetRecord> {
  requireDesktopP0("片段");
  return invoke<SnippetRecord>("update_snippet", { id, input });
}

export async function deleteSnippet(id: string): Promise<void> {
  requireDesktopP0("片段");
  await invoke("delete_snippet", { id });
}

export async function listCommandHistory(limit = 30): Promise<CommandHistoryRecord[]> {
  if (!isTauri()) return [];
  return invoke<CommandHistoryRecord[]>("list_command_history", { limit });
}

export async function addCommandHistory(
  command: string,
  hostId: string,
  hostName: string,
): Promise<CommandHistoryRecord> {
  requireDesktopP0("命令历史");
  return invoke<CommandHistoryRecord>("add_command_history", { command, hostId, hostName });
}

export async function clearCommandHistory(): Promise<void> {
  requireDesktopP0("命令历史");
  await invoke("clear_command_history");
}

export async function listHostFavorites(): Promise<string[]> {
  if (!isTauri()) return [];
  return invoke<string[]>("list_host_favorites");
}

export async function setHostFavorite(hostId: string, favorite: boolean): Promise<void> {
  requireDesktopP0("收藏主机");
  await invoke("set_host_favorite", { hostId, favorite });
}

export interface RuntimeLogEntry {
  time: string;
  level: string;
  message: string;
}

export interface RuntimeLogPage {
  entries: RuntimeLogEntry[];
  total: number;
  path: string;
  maxBytes: number;
}

export interface RuntimeLogQuery {
  level?: string;
  search?: string;
  limit?: number;
}

export async function readRuntimeLogs(query: RuntimeLogQuery = {}): Promise<RuntimeLogPage> {
  if (!isTauri()) return { entries: [], total: 0, path: '', maxBytes: 2 * 1024 * 1024 };
  return invoke<RuntimeLogPage>("logs_read", { query });
}

export async function clearRuntimeLogs(): Promise<void> {
  requireDesktopP0("运行日志");
  await invoke("logs_clear");
}

export async function exportRuntimeLogs(format: "txt" | "json"): Promise<string | null> {
  requireDesktopP0("运行日志");
  return invoke<string | null>("logs_export", { format });
}

export interface SshKeyInfo {
  id: string;
  name: string;
  algorithm: string;
  fingerprint: string;
  publicKey: string;
  comment: string;
  encrypted: boolean;
  source: "managed" | "system" | string;
  path: string;
  createdAt: string;
  canDelete: boolean;
}

export async function listSshKeys(): Promise<SshKeyInfo[]> {
  if (!isTauri()) return [];
  return invoke<SshKeyInfo[]>("list_keys");
}

export async function generateSshKey(input: {
  name: string;
  algorithm?: "ed25519" | "rsa";
  comment?: string;
  passphrase?: string;
}): Promise<SshKeyInfo> {
  requireDesktopP0("生成密钥");
  return invoke<SshKeyInfo>("generate_key", {
    name: input.name,
    algorithm: input.algorithm ?? "ed25519",
    comment: input.comment ?? "",
    passphrase: input.passphrase ?? "",
  });
}

export async function importSshKey(path: string, name?: string, passphrase?: string): Promise<SshKeyInfo> {
  requireDesktopP0("导入密钥");
  return invoke<SshKeyInfo>("import_key", {
    path,
    name: name ?? "",
    passphrase: passphrase ?? "",
  });
}

export async function exportSshPublicKey(id: string): Promise<string> {
  requireDesktopP0("复制公钥");
  return invoke<string>("export_public_key", { id });
}

export async function deleteSshKey(id: string): Promise<void> {
  requireDesktopP0("删除密钥");
  await invoke("delete_key", { id });
}
