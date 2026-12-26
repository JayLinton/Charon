<div align="center">

<a href="README.en.md">English</a> · <b>简体中文</b>

<img src="public/logoalt.png" width="104" alt="Charon logo" />

# Charon

**把 SSH 工作流，收进一个安静的桌面。**

Windows 上的现代化 SSH 客户端：真实终端、SFTP、端口转发、加密同步、AI 助手与远程监控，
都在同一个原生窗口里完成。

<br />

![Tauri](https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-1.77%2B-000000?style=flat-square&logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Windows](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![Version](https://img.shields.io/badge/version-0.8.8-2EA44F?style=flat-square)

</div>

---

> [!WARNING]
> **本项目处于开发中状态。** 功能、数据库结构和同步格式仍可能随时变化，请勿直接用于关键生产环境。
> 使用前请先备份主机配置与加密仓库，并在自己的环境中审查代码与网络行为；因使用本软件造成的数据丢失或连接事故，需自行承担风险。

![Charon 主机总览](assets/charon-overview.png)

![Charon AI 助手](assets/charon-ai.png)

![Charon 终端主题与字体设置](assets/charon-themes.png)

## 为什么是 Charon

SSH 客户端通常只有两种：功能堆满但界面粗糙的“运维工具箱”，或者漂亮但只能看不能用的“设计稿”。

Charon 想同时做到两边：

- **真连接**：不是模拟终端。密码、私钥、Windows SSH Agent、多级跳板机全部走真实 SSH。
- **真数据**：主机存在 SQLite，密码进 Windows 凭据管理器，SFTP、端口转发、Docker、监控都连接真实远端。
- **安静的界面**：无边框窗口、统一 MiSans 字体、克制的动效，长时间盯着也不累。
- **本地优先**：没有账号体系，不强制云同步；备份用 AES-256-GCM 加密，密钥只在本机。

## 功能

| 模块 | 能力 |
| --- | --- |
| **主机管理** | 新增 / 编辑 / 删除 / 分组 / 搜索 / 网格与列表视图；列表按日期分组，主机卡片可拖动排序；主机、分组、排序全部持久化到 SQLite |
| **启动恢复** | 可在设置中选择下次启动时标签页为空，或恢复关闭前的标签页；空白状态也会被正确记住 |
| **凭据安全** | 密码和私钥口令存入 Windows Credential Manager；数据库只保存主机配置和私钥路径 |
| **真实 SSH** | 密码、私钥（可选口令）、Windows OpenSSH Agent 三种认证；未配置私钥时自动尝试 `~/.ssh/id_ed25519` / `id_rsa`；SHA256 主机指纹校验与变更告警 |
| **快捷添加** | 粘贴 `ssh` 命令后自动识别用户、主机、端口与私钥，回车即可填入主机表单 |
| **跳板机** | 多级 ProxyJump（最多 8 级）；每一跳与目标机分别校验指纹，分别使用各自保存的认证方式 |
| **终端** | xterm.js、256 色、分屏（左右 / 上下）、广播输入、滚动缓冲、断线重连、自动重连 |
| **本机终端** | 新建标签下拉直接打开 Windows PowerShell 或命令提示符，真实 PTY，与 SSH 标签同栈管理 |
| **终端体验** | 复制粘贴快捷键、右键复制/粘贴、选中即复制、多行粘贴确认、终端响铃、可点击超链接、`Ctrl+F` 查找、命令块复制；标签栏支持滚轮横向滚动，新建 / 切换标签自动滚到可见 |
| **终端外观** | 13 套热门深浅配色（Charon / Solarized / Dracula / Nord / One Dark / Tokyo Night / Catppuccin / GitHub / Gruvbox，含 4 套浅色），可跟随软件明暗主题；字体、字重、字号、行高、光标样式与闪烁可调，实时应用并持久化 |
| **SFTP** | 本地与远端目录真实浏览、上传 / 下载、传输队列、进度、取消、新建 / 重命名 / 删除；支持远端文本编辑、复制 / 剪切 / 粘贴；右侧面板可直接浏览当前主机并上传 / 下载 |
| **端口转发** | 本地转发、远端转发、动态 SOCKS5；规则持久化，运行状态实时显示 |
| **会话审计** | 录制输入输出、会话事件、导出 JSON 审计日志；录制前给出敏感信息提示 |
| **加密同步** | AES-256-GCM + Argon2id 加密备份；支持本地文件、WebDAV、GitHub Gist |
| **冲突合并** | 保留本机 / 采用远端 / 逐字段合并三种策略；同步内容不包含密码和私钥 |
| **AI 助手** | 独立 AI 助手页面（对话列表 / 模型切换）与终端右侧 Agent 共享同一份对话、流式输出、多供应商与连接测试；密钥存 Windows 凭据管理器 |
| **快捷指令与片段** | 快捷指令、历史命令、片段真实入库与执行；片段支持变量替换与多行文本；主机收藏、复制 SSH 命令、复制主机信息、复制为新主机、移动到分组 |
| **运行日志** | 记录应用启动、SSH 连接与认证、SFTP 操作、端口转发与安全设置变更；支持级别筛选、搜索、复制/导出 TXT 或 JSON、清空与 2 MB 自动轮转 |
| **SSH 密钥** | 应用托管目录内真实生成（Ed25519 / RSA 4096，可加口令）、导入 OpenSSH 私钥、复制公钥与路径、删除；同时只读展示系统 `~/.ssh` 密钥 |
| **Docker** | 通过 SSH 执行 `docker ps`，启动 / 停止 / 重启容器，查看日志，危险操作二次确认 |
| **远程监控** | Linux `/proc` 读取 CPU、内存、负载、磁盘、网络、运行时长；主机信息卡展示真实内核与 CPU 型号 |
| **原生体验** | 无边框圆角窗口、系统托盘、关闭到托盘、开机启动、单实例、窗口状态恢复、自动更新检查 |
| **主题与语言** | 深色 / 浅色、中文 / English；侧栏宽度与主题偏好持久化 |

## 安全模型

Charon 把“方便”和“密钥”尽量分开：

- **主密码、SSH 密码、私钥口令、同步密码、AI API Key** 不写入 SQLite，统一进入 Windows Credential Manager。
- **SSH 主机指纹** 首次连接必须确认；指纹变化会标红并阻止静默连接。
- **加密备份** 使用 Argon2id（64 MiB / 3 次迭代）派生密钥，AES-256-GCM 加密；同步文件不包含任何密码或私钥内容。
- **端口转发** 默认只绑定 `127.0.0.1`，不向局域网暴露。
- **无遥测、无强制账号**；应用不会在后台上传主机信息。
- 更新包为**自签名证书**，Windows SmartScreen 仍可能提示；正式分发前应替换为受信任证书。

> 这是一个快速迭代中的桌面应用。涉及生产环境时，请先在自己的环境中审查代码与网络行为。

## 技术架构

```mermaid
flowchart LR
    UI["React 18 + TypeScript<br/>xterm.js"] -->|Tauri IPC| CORE["Rust Core"]
    CORE --> DB[("SQLite<br/>hosts / known_hosts / rules")]
    CORE --> KEY["Windows Credential Manager"]
    CORE --> SSH["russh<br/>SSH / SFTP / forwarding"]
    CORE --> NET["reqwest<br/>WebDAV / Gist / AI"]
    SSH --> REMOTE["Remote Linux Host"]
    NET --> CLOUD["Cloud endpoints"]
```

- **前端**：React 18 + TypeScript + Vite，原型级视觉还原，xterm.js 负责终端渲染。
- **后端**：Tauri 2 + Rust；SQLite（rusqlite）、Windows 凭据管理器（keyring）、SSH（russh / russh-sftp）、本机终端（portable-pty）。
- **原生能力**：窗口控制、托盘、开机启动、文件对话框、剪贴板、更新检查均由 Rust 实现。
- **数据流**：前端只通过 Tauri command / event 访问系统；SSH 输出通过事件总线进入 xterm。

## 快速开始

### 环境要求

| 依赖 | 版本 |
| --- | --- |
| Windows | 10 / 11 x64 |
| WebView2 | Windows 10/11 通常已内置 |
| Node.js | 22+ |
| pnpm | 10+ |
| Rust | stable-x86_64-pc-windows-msvc |
| Visual Studio Build Tools | 仅需 “使用 C++ 的桌面开发” 与 Windows SDK |

### 从源码运行

```bash
pnpm install
pnpm tauri dev
```

### 构建安装包

```bash
pnpm tauri build
```

输出：

```text
src-tauri/target/release/bundle/nsis/Charon_0.8.8_x64-setup.exe
```

安装包也可以从 [GitHub Releases](https://github.com/JayLinton/Charon/releases) 获取。

### 第一次连接

1. 点击右上角 **新建主机**，填写地址、端口、用户名和认证方式。
2. 双击主机卡片，首次连接会显示 SHA256 主机指纹；确认后写入 `known_hosts`。
3. 密码 / 私钥口令会保存到 Windows 凭据管理器，不会写进数据库。
4. 连接成功后，右侧面板可切换监控、SFTP、Agent、Docker、快捷指令和历史命令。

> 使用 SSH Agent 前，请确认 Windows 的 **OpenSSH Authentication Agent** 服务已启动，并已执行 `ssh-add`。

## 键盘快捷键

| 操作 | 快捷键 |
| --- | --- |
| 命令面板 | `Ctrl / Cmd + K` |
| 新建标签页 | `Ctrl / Cmd + T` |
| 关闭标签页 | `Ctrl / Cmd + W` |
| 新建主机 | `Ctrl / Cmd + N` |
| 搜索主机 | `Ctrl / Cmd + F` |
| 终端内查找 | `Ctrl / Cmd + F` |
| 终端复制 | `Ctrl + Shift + C` / `Ctrl + Insert` |
| 终端粘贴 | `Ctrl + Shift + V` / `Ctrl + V` / `Shift + Insert` |
| 清屏 | `Ctrl + L` |
| 关闭浮层 | `Esc` |

## 目录结构

```text
.
├─ src/                      # React 前端
│  ├─ prototype.jsx          # 主界面、页面与浮层
│  ├─ XtermSession.tsx       # 真实终端
│  ├─ native.ts              # Tauri IPC 桥
│  └─ styles/                # 设计系统与 MiSans 字体
├─ src-tauri/
│  ├─ src/                   # Rust：SSH、SFTP、DB、同步、Docker、监控…
│  ├─ capabilities/          # Tauri 权限
│  └─ tauri.conf.json
├─ public/                   # 品牌与图标
├─ scripts/                  # 版本号、字体等构建脚本
├─ assets/                   # README 截图
└─ .github/workflows/ci.yml  # Windows CI
```

## 开发与测试

```bash
pnpm typecheck
pnpm build:web
cargo test --manifest-path src-tauri/Cargo.toml
cargo check --manifest-path src-tauri/Cargo.toml
pnpm tauri build
```

版本号按 `Major.Minor.Patch` 递增，修改代码后使用：

```bash
pnpm version:patch   # 或 version:minor / version:major
```

脚本会同步 `package.json`、`Cargo.toml`、`Cargo.lock`、`tauri.conf.json` 和 `src/version.ts`。

## 已知限制

- 跳板机最多 8 级；SFTP、Docker、监控、端口转发均可经过跳板链。
- 端口转发与 SOCKS5 仅监听本机，SOCKS5 暂不支持用户名 / 密码认证。
- 远程监控依赖 Linux `/proc`；非 Linux 主机会显示“实时数据不可用”。
- Docker 面板要求远端已安装 Docker 且当前用户有执行权限。
- 更新检查目前使用自签名证书，SmartScreen 可能提示；尚未提供正式 CA 签名。
- 尚未实现自动更新安装、代码审计、企业策略托管。

## 路线图

- [x] 壳层与 1440×900 原生窗口
- [x] 主机 SQLite 持久化与 Windows 凭据
- [x] 真实 SSH：密码 / 私钥 / Agent / 多级跳板机
- [x] 真实 SFTP、本地目录、传输队列、文本编辑与复制 / 剪切 / 粘贴
- [x] 本地 / 远端 / SOCKS5 端口转发
- [x] 加密 WebDAV / Gist 同步与字段级合并
- [x] AI 流式对话、Docker、真实监控
- [x] 托盘、开机启动、自动更新检查
- [x] 多级跳板机覆盖 SFTP / 转发 / 监控 / Docker
- [x] 快捷指令 / 片段 / 历史命令 / 主机收藏与右键真实业务
- [x] 13 套终端主题、跟随软件主题与终端字体 / 行为设置
- [x] 独立 AI 助手页面与终端右侧 Agent 共享对话
- [ ] SOCKS5 认证、转发端口范围与更细粒度权限
- [ ] 性能、可访问性与长期稳定性打磨
- [ ] 正式代码签名与发布通道

## 字体与致谢

- UI 字体：[MiSans](https://hyperos.mi.com/font)（本地子集 + 系统回退）
- 终端字体：[JetBrains Mono](https://www.jetbrains.com/lp/mono/)
- 终端渲染：[xterm.js](https://xtermjs.org/)
- 桌面框架：[Tauri](https://tauri.app/)
- SSH 实现：[russh](https://github.com/Eugeny/russh)

## License

本仓库暂未附带开源许可证。在许可证明确前，请勿将代码或安装包用于再分发或商业分发。

