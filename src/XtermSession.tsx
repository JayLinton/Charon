import { useEffect, useRef } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Terminal, type ITheme } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { copyText, localSnapshot, openExternal, readClipboard, sshResize, sshWrite } from "./native";
import { attachSession, attachStatus, initSshBus } from "./sshBus";

function cssValue(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  return styles.getPropertyValue(name).trim() || fallback;
}

function terminalTheme(theme: string): ITheme {
  const win = document.querySelector(".win");
  const styles = getComputedStyle(win ?? document.documentElement);
  const dark = theme !== "light";
  return {
    background: cssValue(styles, "--t-bg", dark ? "#0A0B0C" : "#FBFBFD"),
    foreground: cssValue(styles, "--fg-2", dark ? "#C8CCD4" : "#3A3D44"),
    cursor: cssValue(styles, "--fg", dark ? "#E6E9EE" : "#1D1F24"),
    cursorAccent: cssValue(styles, "--t-bg", dark ? "#0A0B0C" : "#FBFBFD"),
    selectionBackground: dark ? "rgba(80,140,255,.30)" : "rgba(0,113,227,.20)",
    black: dark ? "#1A1D23" : "#3A3D44",
    red: "#FF5F57",
    green: "#28C840",
    yellow: "#FEBC2E",
    blue: "#4A9EFF",
    magenta: "#C678DD",
    cyan: "#56B6C2",
    white: dark ? "#D7DAE0" : "#4A4D55",
    brightBlack: dark ? "#6B707A" : "#7A7F89",
    brightRed: "#FF7B72",
    brightGreen: "#4ADE80",
    brightYellow: "#FDE68A",
    brightBlue: "#79B8FF",
    brightMagenta: "#D8B4FE",
    brightCyan: "#7DD3FC",
    brightWhite: dark ? "#F2F4F8" : "#1D1F24",
  };
}

export default function XtermSession({
  sessionId,
  theme,
  onClosed,
  onInput,
  broadcast,
  search,
  onSearchResults,
  onContext,
}: {
  sessionId: string;
  theme: string;
  onClosed?: () => void;
  onInput?: (data: string) => void;
  broadcast?: (data: string) => void;
  search?: { q: string; step: number } | null;
  onSearchResults?: (count: number, index: number) => void;
  onContext?: (ctx: { selection: string; visible: string }) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const searchAddonRef = useRef<SearchAddon | null>(null);
  const searchRef = useRef(search);
  searchRef.current = search;
  const searchResultsRef = useRef(onSearchResults);
  searchResultsRef.current = onSearchResults;
  const closedRef = useRef(onClosed);
  closedRef.current = onClosed;
  const inputRef = useRef(onInput);
  inputRef.current = onInput;
  const broadcastRef = useRef(broadcast);
  broadcastRef.current = broadcast;
  const contextRef = useRef(onContext);
  contextRef.current = onContext;

  useEffect(() => {
    let disposed = false;
    let term: Terminal | null = null;
    let fit: FitAddon | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let unsubscribeData: (() => void) | null = null;
    let unsubscribeStatus: (() => void) | null = null;
    let dataDisposable: { dispose: () => void } | null = null;
    let searchDisposable: { dispose: () => void } | null = null;
    let selectionDisposable: { dispose: () => void } | null = null;
    let writeDisposable: { dispose: () => void } | null = null;
    let contextHandler: ((event: MouseEvent) => void) | null = null;
    let refitTimer: ReturnType<typeof setTimeout> | null = null;
    let contextTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const boot = async () => {
      await initSshBus();
      if (disposed || !hostRef.current) return;

      term = new Terminal({
        fontFamily: "'JetBrains Mono', 'Cascadia Mono', monospace",
        fontSize: 13.5,
        lineHeight: 1.25,
        letterSpacing: 0,
        cursorBlink: true,
        scrollback: 5000,
        theme: terminalTheme(theme),
        allowTransparency: false,
      });
      fit = new FitAddon();
      term.loadAddon(fit);
      term.open(fitRef.current || hostRef.current);
      termRef.current = term;
      term.loadAddon(
        new WebLinksAddon((event, uri) => {
          event.preventDefault();
          void openExternal(uri);
        }),
      );
      const searchAddon = new SearchAddon();
      term.loadAddon(searchAddon);
      searchAddonRef.current = searchAddon;
      searchDisposable = searchAddon.onDidChangeResults((event) => {
        searchResultsRef.current?.(event.resultCount, event.resultIndex);
      });
      if (searchRef.current?.q) {
        try {
          searchAddon.findNext(searchRef.current.q, { incremental: false, caseSensitive: false });
        } catch {
          // ignore
        }
      }

      const paste = async () => {
        try {
          const text = await readClipboard();
          if (text) term?.paste(text);
        } catch {
          // Clipboard access can be denied by the WebView; keep the terminal usable.
        }
      };
      const copySelection = () => {
        const selection = term?.getSelection();
        if (selection) void copyText(selection);
      };
      term.attachCustomKeyEventHandler((event) => {
        if (event.type !== "keydown") return true;
        const key = event.key.toLowerCase();
        if ((event.ctrlKey && event.shiftKey && key === "c") || (event.ctrlKey && key === "insert")) {
          if (term?.hasSelection()) {
            event.preventDefault();
            copySelection();
          }
          return false;
        }
        if ((event.ctrlKey && event.shiftKey && key === "v") || (event.ctrlKey && key === "v") || (event.shiftKey && key === "insert")) {
          event.preventDefault();
          void paste();
          return false;
        }
        return true;
      });
      if (hostRef.current) {
        contextHandler = (event: MouseEvent) => {
          event.preventDefault();
          if (term?.hasSelection()) {
            copySelection();
          } else {
            void paste();
          }
        };
        hostRef.current.addEventListener("contextmenu", contextHandler);
      }

      const fitReserved = () => {
        if (!fit || !term) return;
        try {
          // The fit addon must measure a padding-free parent so its width matches the
          // rendered viewport; `.xterm-fit` carries the visual inset.
          fit.fit();
        } catch {
          // Ignore transient zero-size measurements.
        }
      };
      fitReserved();
      refitTimer = setTimeout(() => {
        if (disposed) return;
        try {
          fitReserved();
          if (term) void sshResize(sessionId, term.cols, term.rows);
        } catch {
          // ignore
        }
      }, 140);

      const attached = attachSession(sessionId, (data) => term?.write(data));
      unsubscribeData = attached.unsubscribe;
      if (attached.replay) term.write(attached.replay);
      else if (sessionId.startsWith("local~")) {
        // Local shells print their prompt immediately, often before this terminal
        // is mounted. The backend keeps a small snapshot as a race-free fallback.
        void localSnapshot(sessionId)
          .then((data) => {
            if (disposed || !term || !data) return;
            if (term.buffer.active.length <= 1) term.write(data);
          })
          .catch(() => {});
      }

      const status = attachStatus(sessionId, (event) => {
        if (event.status === "closed" || event.status === "error") {
          if (closed) return;
          closed = true;
          term?.writeln("\r\n\x1b[38;5;244m[连接已断开]\x1b[0m");
          closedRef.current?.();
        }
      });
      unsubscribeStatus = status.unsubscribe;
      if (status.current?.status === "closed" || status.current?.status === "error") {
        closedRef.current?.();
      }

      dataDisposable = term.onData((data) => {
        if (closed) return;
        inputRef.current?.(data);
        if (broadcastRef.current) broadcastRef.current(data);
        else void sshWrite(sessionId, data);
      });

      const emitContext = () => {
        if (!term || disposed) return;
        const buffer = term.buffer.active;
        const end = Math.min(buffer.length, buffer.viewportY + term.rows);
        const lines: string[] = [];
        for (let y = buffer.viewportY; y < end; y++) {
          lines.push(buffer.getLine(y)?.translateToString(true) ?? "");
        }
        contextRef.current?.({ selection: term.getSelection(), visible: lines.join("\n") });
      };
      selectionDisposable = term.onSelectionChange(emitContext);
      writeDisposable = term.onWriteParsed(() => {
        if (contextTimer) return;
        contextTimer = setTimeout(() => {
          contextTimer = null;
          emitContext();
        }, 500);
      });
      emitContext();

      resizeObserver = new ResizeObserver(() => {
        if (!fit || !term || disposed) return;
        try {
          fitReserved();
          void sshResize(sessionId, term.cols, term.rows);
        } catch {
          // Ignore transient zero-size measurements.
        }
      });
      resizeObserver.observe(fitRef.current || hostRef.current);

      void document.fonts.ready.then(() => {
        if (!disposed) fitReserved();
      });

      term.focus();
    };

    void boot();

    return () => {
      disposed = true;
      if (refitTimer) clearTimeout(refitTimer);
      if (contextTimer) clearTimeout(contextTimer);
      resizeObserver?.disconnect();
      dataDisposable?.dispose();
      searchDisposable?.dispose();
      selectionDisposable?.dispose();
      writeDisposable?.dispose();
      unsubscribeData?.();
      unsubscribeStatus?.();
      if (hostRef.current && contextHandler) {
        hostRef.current.removeEventListener("contextmenu", contextHandler);
      }
      term?.dispose();
      termRef.current = null;
      searchAddonRef.current = null;
    };
    // theme is applied in the effect below without rebuilding the terminal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = terminalTheme(theme);
    }
  }, [theme]);

  useEffect(() => {
    const addon = searchAddonRef.current;
    if (!addon) return;
    const q = search?.q ?? "";
    if (!q) {
      addon.clearDecorations();
      searchResultsRef.current?.(0, -1);
      return;
    }
    try {
      addon.findNext(q, { incremental: false, caseSensitive: false });
    } catch {
      // Search is a convenience; never let it break the terminal.
    }
  }, [search?.q, search?.step]);

  return (
    <div className="xterm-host" ref={hostRef}>
      <div className="xterm-fit" ref={fitRef} />
    </div>
  );
}
