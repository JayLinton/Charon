# Charon

Charon 是一个桌面 SSH 客户端，使用 Tauri 2 + Rust + React 18 + TypeScript + Vite 构建。

## 开发

```bash
cd desktop
pnpm install
pnpm tauri build
```

需要 Node.js、pnpm、Rust stable MSVC，以及 Tauri 的 Windows 构建依赖（Visual Studio Build Tools + WebView2）。

应用源码、构建说明与功能列表见 [desktop/README.md](desktop/README.md)。
