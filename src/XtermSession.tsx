import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { SearchAddon } from "@xterm/addon-search";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Terminal, type ITheme } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { copyText, localSnapshot, openExternal, readClipboard, sshResize, sshWrite } from "./native";
import { getTermTheme } from "./termThemes";
import { attachSession, attachStatus, initSshBus } from "./sshBus";

function cssValue(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  return styles.getPropertyValue(name).trim() || fallback;
}

export type TerminalAppearance = {
  theme: string;
  followAppTheme: boolean;
  fontFamily: string;
  fontWeight: string;
  fontSize: number;
  lineHeight: number;
  cursorStyle: "bar" | "block" | "underline";
  cursorBlink: boolean;
  scrollback: number;
  copyOnSelect: boolean;
  pasteConfirm: boolean;
  bell: boolean;
};

const DEFAULT_APPEARANCE: TerminalAppearance = {
  theme: "charon",
  followAppTheme: false,
  fontFamily: "JetBrains Mono",
  fontWeight: "400",
  fontSize: 13.5,
  lineHeight: 1.25,
  cursorStyle: "bar",
  cursorBlink: true,
  scrollback: 10000,
  copyOnSelect: false,
  pasteConfirm: true,
  bell: false,
};

function effectiveTermTheme(appearance: TerminalAppearance): string {
  return appearance.followAppTheme ? "charon" : (appearance.theme || "charon");
}

function playBell(audioRef: MutableRefObject<AudioContext | null>) {
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = audioRef.current || new Ctor();
    audioRef.current = ctx;
    if (ctx.state === "suspended") void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch {
    // Audio may be blocked until the first user gesture; bell is best-effort.
  }
}

function fontStack(family: string): string {
  const parts = String(family || "JetBrains Mono")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return `${parts.map((part) => `'${part.replace(/'/g, "")}'`).join(", ")}, 'JetBrains Mono', monospace`;
}

function dynamicTheme(theme: string): ITheme {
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

function terminalTheme(appTheme: string, termTheme: string): ITheme {
  const preset = getTermTheme(termTheme);
  if (!preset || preset.dynamic) return dynamicTheme(appTheme);
  const c = preset.colors;
  return {
    background: preset.bg,
    foreground: preset.fg,
    cursor: preset.cursor,
    cursorAccent: preset.bg,
    selectionBackground: preset.selection,
    black: c[0], red: c[1], green: c[2], yellow: c[3],
    blue: c[4], magenta: c[5], cyan: c[6], white: c[7],
    brightBlack: c[8], brightRed: c[9], brightGreen: c[10], brightYellow: c[11],
    brightBlue: c[12], brightMagenta: c[13], brightCyan: c[14], brightWhite: c[15],
  };
}

export default function XtermSession({
  sessionId,
  theme,
  appearance = DEFAULT_APPEARANCE,
  onClosed,
  onInput,
  broadcast,
  search,
  onSearchResults,
  onContext,
  t,
}: {
  sessionId: string;
  theme: string;
  appearance?: TerminalAppearance;
  onClosed?: () => void;
  onInput?: (data: string) => void;
  broadcast?: (data: string) => void;
  search?: { q: string; step: number } | null;
  onSearchResults?: (count: number, index: number) => void;
  onContext?: (ctx: { selection: string; visible: string }) => void;
  t?: (s: string) => string;
}) {
  const tr = t || ((s: string) => s);
  const [pasteAsk, setPasteAsk] = useState<string | null>(null);
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;
  const tRef = useRef(tr);
  tRef.current = tr;
  const bellAtRef = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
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
    let bellDisposable: { dispose: () => void } | null = null;
    let contextHandler: ((event: MouseEvent) => void) | null = null;
    let selectHandler: ((event: MouseEvent) => void) | null = null;
    let refitTimer: ReturnType<typeof setTimeout> | null = null;
    let contextTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const boot = async () => {
      await initSshBus();
      if (disposed || !hostRef.current) return;

      const initial = appearance ?? DEFAULT_APPEARANCE;
      term = new Terminal({
        fontFamily: fontStack(initial.fontFamily),
        fontWeight: (Number(initial.fontWeight) || 400) as 400 | 300 | 500 | 600 | 700,
        fontSize: initial.fontSize,
        lineHeight: initial.lineHeight,
        letterSpacing: 0,
        cursorBlink: initial.cursorBlink,
        cursorStyle: initial.cursorStyle,
        scrollback: Number(initial.scrollback) || 10000,
        theme: terminalTheme(theme, effectiveTermTheme(initial)),
        allowTransparency: false,
      });
      fit = new FitAddon();
      term.loadAddon(fit);
      fitAddonRef.current = fit;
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

      const requestPaste = async () => {
        try {
          const text = await readClipboard();
          if (!text) return;
          if (appearanceRef.current.pasteConfirm && /[\r\n]/.test(text)) {
            setPasteAsk(text);
            return;
          }
          term?.paste(text);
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
          void requestPaste();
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
            void requestPaste();
          }
        };
        hostRef.current.addEventListener("contextmenu", contextHandler);
        selectHandler = (event: MouseEvent) => {
          if (event.button !== 0 || !appearanceRef.current.copyOnSelect) return;
          const selection = term?.getSelection();
          if (selection) void copyText(selection);
        };
        hostRef.current.addEventListener("mouseup", selectHandler);
      }

      bellDisposable = term.onBell(() => {
        if (!appearanceRef.current.bell) return;
        const now = Date.now();
        if (now - bellAtRef.current < 800) return;
        bellAtRef.current = now;
        playBell(audioRef);
      });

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
      bellDisposable?.dispose();
      unsubscribeData?.();
      unsubscribeStatus?.();
      if (hostRef.current && contextHandler) {
        hostRef.current.removeEventListener("contextmenu", contextHandler);
        if (selectHandler) hostRef.current.removeEventListener("mouseup", selectHandler);
      }
      term?.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
      searchAddonRef.current = null;
    };
    // theme is applied in the effect below without rebuilding the terminal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = terminalTheme(theme, effectiveTermTheme(appearance));
    }
  }, [theme, appearance.theme, appearance.followAppTheme]);

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.fontFamily = fontStack(appearance.fontFamily);
    term.options.fontWeight = (Number(appearance.fontWeight) || 400) as 300 | 400 | 500 | 600 | 700;
    term.options.fontSize = appearance.fontSize;
    term.options.lineHeight = appearance.lineHeight;
    term.options.cursorStyle = appearance.cursorStyle;
    term.options.cursorBlink = appearance.cursorBlink;
    term.options.scrollback = Number(appearance.scrollback) || 10000;
    const refit = () => {
      if (termRef.current !== term) return;
      try {
        fitAddonRef.current?.fit();
        void sshResize(sessionId, term.cols, term.rows);
      } catch {
        // Ignore transient zero-size measurements.
      }
    };
    refit();
    void document.fonts.ready.then(refit);
  }, [
    appearance.fontFamily,
    appearance.fontWeight,
    appearance.fontSize,
    appearance.lineHeight,
    appearance.cursorStyle,
    appearance.cursorBlink,
    appearance.scrollback,
  ]);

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
      {pasteAsk !== null && (
        <div
          className="paste-scrim"
          onMouseDown={() => {
            setPasteAsk(null);
            termRef.current?.focus();
          }}
        >
          <div className="paste-ask" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
            <div className="paste-ask-t">{tRef.current("粘贴多行内容")}</div>
            <div className="paste-ask-n">
              {pasteAsk.split(/\r\n|\r|\n/).length} {tRef.current("行")}
            </div>
            <pre className="paste-ask-p">
              {pasteAsk.split(/\r?\n/).slice(0, 4).join("\n")}
              {pasteAsk.split(/\r\n|\r|\n/).length > 4 ? "\n…" : ""}
            </pre>
            <div className="paste-ask-acts">
              <button
                type="button"
                className="setbtn"
                autoFocus
                onClick={() => {
                  setPasteAsk(null);
                  termRef.current?.focus();
                }}
              >
                {tRef.current("取消")}
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  const text = pasteAsk;
                  setPasteAsk(null);
                  termRef.current?.paste(text);
                  requestAnimationFrame(() => termRef.current?.focus());
                }}
              >
                {tRef.current("粘贴")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
