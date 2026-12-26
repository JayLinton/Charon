<div align="center">

<a href="README.md">简体中文</a> · <b>English</b>

<img src="public/logoalt.png" width="104" alt="Charon logo" />

# Charon

**Your SSH workflow, in one quiet desktop.**

A modern SSH client for Windows: a real terminal, SFTP, port forwarding, encrypted sync,
an AI assistant and remote monitoring — all inside a single native window.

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
> **This project is under active development.** Features, database schema and sync formats may
> change without notice. Do not rely on it for critical production work. Back up host configs and
> encrypted vaults, and review the code and network behavior in your own environment first.

![Charon host overview](assets/charon-overview-en.png)

![Charon AI assistant](assets/charon-ai-en.png)

![Charon terminal themes and font settings](assets/charon-themes-en.png)

## Why Charon

SSH clients usually fall into two camps: feature-packed "ops toolboxes" with a rough interface,
or beautiful mockups that cannot actually connect to anything.

Charon tries to be both:

- **Real connections.** Not a simulated terminal. Password, private key, Windows SSH Agent and
  multi-hop jump hosts all go through a real SSH stack.
- **Real data.** Hosts live in SQLite, passwords in Windows Credential Manager, and SFTP, port
  forwarding, Docker and monitoring talk to the actual remote machine.
- **A calm interface.** A borderless window, one consistent MiSans typeface and restrained motion —
  comfortable for long sessions.
- **Local-first.** No account system, no forced cloud. Backups are AES-256-GCM encrypted and the
  key never leaves your machine.

## Features

| Area | What it does |
| --- | --- |
| **Hosts** | Create, edit, delete, group, search; grid and list views; hosts, groups and ordering persist in SQLite |
| **Startup tabs** | Choose whether the next launch opens an empty tab bar or restores the tabs from the last session; an empty session is remembered too |
| **Credentials** | Passwords and key passphrases go to Windows Credential Manager; the database keeps only host config and key paths |
| **Real SSH** | Password, private key (optional passphrase) and Windows OpenSSH Agent; falls back to `~/.ssh/id_ed25519` / `id_rsa` when no key is set; SHA256 host-key verification with change warnings |
| **Quick add** | Paste an `ssh` command to detect the user, host, port and key file; press Enter to fill the host form |
| **Jump hosts** | Multi-hop ProxyJump (up to 8 hops); every hop and the target verify host keys separately and use their own saved credentials |
| **Terminal** | xterm.js, 256 colors, split panes (horizontal / vertical), broadcast input, scrollback, reconnect and auto-reconnect |
| **Local shells** | Open Windows PowerShell or Command Prompt from the new-tab menu with a real PTY, managed alongside SSH tabs |
| **Terminal UX** | Copy/paste shortcuts, right-click copy or paste, copy-on-select, multiline paste confirmation, terminal bell, clickable links, `Ctrl+F` find, command-block copy; wheel-scrollable tab bar with auto-reveal for new or active tabs |
| **Terminal appearance** | 13 popular dark/light palettes (Charon, Solarized, Dracula, Nord, One Dark, Tokyo Night, Catppuccin, GitHub, Gruvbox; four light), optional follow-app-theme mode; font, weight, size, line-height, cursor style and blink applied live and persisted |
| **SFTP** | Real local and remote browsing, upload/download, transfer queue, progress, cancel, mkdir/rename/delete; remote text editing and copy/cut/paste; the right panel browses the active host directly |
| **Port forwarding** | Local, remote and dynamic SOCKS5; rules persist and show live status |
| **Session audit** | Record input/output and session events, export JSON audit logs, with a sensitive-data warning |
| **Encrypted sync** | AES-256-GCM + Argon2id vault; local file, WebDAV and GitHub Gist providers |
| **Conflict merge** | Keep local / take remote / merge field by field; secrets are never part of the sync payload |
| **AI assistant** | Dedicated AI assistant page with conversation list and model switching, sharing one conversation with the terminal Agent panel; streaming output, multiple providers and connection tests. API keys stay in Windows Credential Manager |
| **Quick commands & snippets** | Quick commands, command history and snippets stored and executed for real; snippet variable substitution and multiline text; favorite hosts, copy SSH command, copy host info, duplicate host and move to group |
| **Runtime logs** | Logs startup, SSH connections and authentication, SFTP operations, port forwards and security changes; filter by level, search, copy/export TXT or JSON, clear, and rotate at 2 MB |
| **SSH keys** | Generates real Ed25519 / RSA 4096 keys in the app-managed folder (optional passphrase), imports OpenSSH private keys, copies public keys/paths and deletes managed keys; shows system `~/.ssh` keys read-only |
| **Docker** | Run `docker ps` over SSH, start/stop/restart containers, view logs, confirm risky actions |
| **Monitoring** | CPU, memory, load, disk, network and uptime from Linux `/proc`; the host info dialog shows the real kernel and CPU model |
| **Native experience** | Frameless rounded window, system tray, close-to-tray, launch at login, single instance, window-state restore, update checks |
| **Theme & language** | Dark / light, Chinese / English; theme and sidebar preferences persist |

## Security model

Charon keeps convenience and secrets as separate as possible:

- **Master password, SSH passwords, key passphrases, sync passwords and AI API keys** are never
  written to SQLite; they go to Windows Credential Manager.
- **SSH host keys** must be confirmed on first connect. A changed fingerprint is highlighted and
  blocks silent trust.
- **Encrypted backups** derive a key with Argon2id (64 MiB / 3 iterations) and encrypt with
  AES-256-GCM. Sync files contain no passwords or private key material.
- **Port forwarding** binds to `127.0.0.1` by default and does not expose ports to the LAN.
- **No telemetry, no mandatory account.** The app does not upload host information in the background.
- Update packages use a **self-signed certificate**, so Windows SmartScreen may still warn. Replace it
  with a trusted certificate before public distribution.

> This is a fast-moving desktop app. For production environments, review the code and network
> behavior in your own environment first.

## Architecture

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

- **Frontend:** React 18 + TypeScript + Vite, a carefully ported visual system, with xterm.js
  rendering the terminal.
- **Backend:** Tauri 2 + Rust; SQLite (rusqlite), Windows Credential Manager (keyring), SSH
  (russh / russh-sftp).
- **Native capabilities:** window controls, tray, autostart, file dialogs, clipboard and update
  checks are implemented in Rust.
- **Data flow:** the frontend talks to the system only through Tauri commands and events; SSH output
  reaches xterm through an event bus.

## Quick start

### Requirements

| Dependency | Version |
| --- | --- |
| Windows | 10 / 11 x64 |
| WebView2 | Usually included with Windows 10/11 |
| Node.js | 22+ |
| pnpm | 10+ |
| Rust | stable-x86_64-pc-windows-msvc |
| Visual Studio Build Tools | "Desktop development with C++" and Windows SDK only |

### Run from source

```bash
pnpm install
pnpm tauri dev
```

### Build the installer

```bash
pnpm tauri build
```

Output:

```text
src-tauri/target/release/bundle/nsis/Charon_0.8.8_x64-setup.exe
```

The installer is also available from [GitHub Releases](https://github.com/JayLinton/Charon/releases).

### First connection

1. Click **New host** in the top-right corner and fill in address, port, username and auth method.
2. Double-click the host card. On first connect, review the SHA256 host key and trust it to write it
   to `known_hosts`.
3. Passwords and key passphrases are stored in Windows Credential Manager, never in the database.
4. After connecting, use the right panel for monitoring, SFTP, Agent, Docker, quick commands and
   command history.

> To use SSH Agent, make sure the **OpenSSH Authentication Agent** service is running and the key
> has been added with `ssh-add`.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Command palette | `Ctrl / Cmd + K` |
| New tab | `Ctrl / Cmd + T` |
| Close tab | `Ctrl / Cmd + W` |
| New host | `Ctrl / Cmd + N` |
| Search hosts | `Ctrl / Cmd + F` |
| Find in terminal | `Ctrl / Cmd + F` |
| Terminal copy | `Ctrl + Shift + C` / `Ctrl + Insert` |
| Terminal paste | `Ctrl + Shift + V` / `Ctrl + V` / `Shift + Insert` |
| Clear screen | `Ctrl + L` |
| Close overlay | `Esc` |

## Project layout

```text
.
├─ src/                      # React frontend
│  ├─ prototype.jsx          # main UI, pages and overlays
│  ├─ XtermSession.tsx       # real terminal
│  ├─ native.ts              # Tauri IPC bridge
│  └─ styles/                # design system and MiSans
├─ src-tauri/
│  ├─ src/                   # Rust: SSH, SFTP, DB, sync, Docker, monitoring…
│  ├─ capabilities/          # Tauri permissions
│  └─ tauri.conf.json
├─ public/                   # brand assets and icons
├─ scripts/                  # version and font build scripts
├─ assets/                   # README screenshots
└─ .github/workflows/ci.yml  # Windows CI
```

## Development and testing

```bash
pnpm typecheck
pnpm build:web
cargo test --manifest-path src-tauri/Cargo.toml
cargo check --manifest-path src-tauri/Cargo.toml
pnpm tauri build
```

Versions follow `Major.Minor.Patch`. After a code change:

```bash
pnpm version:patch   # or version:minor / version:major
```

The script keeps `package.json`, `Cargo.toml`, `Cargo.lock`, `tauri.conf.json` and
`src/version.ts` in sync.

## Known limitations

- Jump chains are limited to 8 hops; SFTP, Docker, monitoring and port forwarding all support jump chains.
- Port forwarding and SOCKS5 listen on localhost only; SOCKS5 has no username/password auth yet.
- Remote monitoring depends on Linux `/proc`; non-Linux hosts show "live data unavailable".
- The Docker panel requires Docker on the remote host and permission to run it over SSH.
- Update checks use a self-signed certificate; SmartScreen may warn. No trusted CA signing yet.
- Automatic update installation, security audit and enterprise policy management are not implemented.

## Roadmap

- [x] Shell and 1440×900 native window
- [x] SQLite host persistence and Windows credentials
- [x] Real SSH: password / private key / Agent / multi-hop jump hosts
- [x] Real SFTP, local pane, transfer queue, remote text editing and copy / cut / paste
- [x] Local / remote / SOCKS5 port forwarding
- [x] Encrypted WebDAV / Gist sync with field-level merge
- [x] Streaming AI chat, Docker, real monitoring
- [x] Tray, launch at login, update checks
- [x] Jump chains across SFTP / forwarding / monitoring / Docker
- [x] Real quick commands / snippets / history / favorites and host context actions
- [x] 13 terminal themes, follow-app-theme mode and terminal font/behavior settings
- [x] Dedicated AI assistant page sharing conversations with the terminal Agent panel
- [ ] SOCKS5 auth, forwarding port ranges, finer-grained permissions
- [ ] Performance, accessibility and long-term stability
- [ ] Trusted code signing and a public release channel

## Fonts and credits

- UI font: [MiSans](https://hyperos.mi.com/font) (local subset + system fallback)
- Terminal font: [JetBrains Mono](https://www.jetbrains.com/lp/mono/)
- Terminal renderer: [xterm.js](https://xtermjs.org/)
- Desktop framework: [Tauri](https://tauri.app/)
- SSH implementation: [russh](https://github.com/Eugeny/russh)

## License

This repository does not include an open-source license yet. Until a license is added, do not
redistribute the code or installers.

