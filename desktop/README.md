# Charon Desktop

基于 Tauri 2 + Rust + React 18 + TypeScript + Vite 的桌面 SSH 客户端。

## 当前能力

- 1440×900 无边框窗口，自绘最小化 / 最大化 / 关闭，支持拖动、托盘、关闭行为与开机启动。
- 页面：主机总览、端口转发、SFTP、片段、快捷命令、密钥、日志、同步，以及设置 8 个分区。
- 终端：真实 SSH（密码 / 私钥 / Windows SSH Agent）、主机指纹信任、xterm.js、分屏、广播、查找、复制粘贴、超链接、断线重连、录制与审计。
- 主机：SQLite 持久化，新增 / 编辑 / 删除 / 分组下拉 / 跳板机，密码与私钥口令只进 Windows 凭据管理器。
- 文件：真实 SFTP 远端目录、上传 / 下载、传输队列与取消、新建 / 重命名 / 删除，本地目录真实浏览。
- 端口转发：本地、远端与动态 SOCKS5。
- 同步：AES-256-GCM + Argon2id 加密备份，WebDAV 与 GitHub Gist，逐字段冲突合并。
- Agent：多供应商、OpenAI 兼容流式输出、连接测试；Docker 面板通过 SSH 读取真实容器并支持启动 / 停止 / 重启 / 日志。
- 监控：通过 SSH 读取 CPU / 内存 / 负载 / 磁盘 / 网络 / 运行时长；远端不可用时显示“实时数据不可用”。
- 更新：NSIS 安装包、签名与更新检查。

## 开发

```bash
pnpm install
pnpm dev
pnpm tauri dev
```

构建：

```bash
pnpm tauri build
```

安装包输出：`src-tauri/target/release/bundle/nsis/Charon_0.1.16_x64-setup.exe`。

## 目录

- `src/prototype.jsx`：主界面与页面交互。
- `src/XtermSession.tsx`、`src/sshBus.ts`：真实终端。
- `src/native.ts`：Tauri IPC 桥。
- `src-tauri/src/`：数据库、SSH、SFTP、转发、同步、Docker、监控、AI、更新等 Rust 实现。

## 版本

起始 `0.1.0`，每次代码改动按 `Major.Minor.Patch` 递增。`pnpm version:patch|minor|major` 会同步 `package.json`、`Cargo.toml`、`Cargo.lock`、`tauri.conf.json` 与 `src/version.ts`。当前 `0.1.16`。

## 已知限制

- SFTP / 端口转发暂不支持单级跳板机。
- 端口转发与 SOCKS5 仅绑定本机，SOCKS5 暂不支持认证。
- 监控依赖 Linux `/proc`；非 Linux 远端会显示数据不可用。
- 更新包为自签名证书，Windows SmartScreen 可能仍会提示。
- Docker / 监控需要远端已安装对应工具并允许 SSH 执行。








