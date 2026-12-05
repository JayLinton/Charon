import {
  onSshData,
  onSshStatus,
  type SshStatusEvent,
} from "./native";

type DataListener = (data: string) => void;
type StatusListener = (status: SshStatusEvent) => void;

const MAX_BUFFER = 2 * 1024 * 1024;

const buffers = new Map<string, string>();
const dataListeners = new Map<string, Set<DataListener>>();
const statusListeners = new Map<string, Set<StatusListener>>();
const statuses = new Map<string, SshStatusEvent>();

let started: Promise<void> | null = null;

/** Keep output for sessions whose terminal is not mounted (tab switch). */
export function initSshBus(): Promise<void> {
  if (!started) {
    started = (async () => {
      await onSshData((event) => {
        if (!event.sessionId) return;
        const next = (buffers.get(event.sessionId) ?? "") + event.data;
        buffers.set(
          event.sessionId,
          next.length > MAX_BUFFER ? next.slice(next.length - MAX_BUFFER) : next,
        );
        dataListeners.get(event.sessionId)?.forEach((listener) => listener(event.data));
      });
      await onSshStatus((event) => {
        if (!event.sessionId) return;
        statuses.set(event.sessionId, event);
        statusListeners.get(event.sessionId)?.forEach((listener) => listener(event));
      });
    })();
  }
  return started;
}

export function attachSession(sessionId: string, listener: DataListener): {
  replay: string;
  unsubscribe: () => void;
} {
  let listeners = dataListeners.get(sessionId);
  if (!listeners) {
    listeners = new Set();
    dataListeners.set(sessionId, listeners);
  }
  listeners.add(listener);
  return {
    replay: buffers.get(sessionId) ?? "",
    unsubscribe: () => {
      listeners?.delete(listener);
    },
  };
}

export function attachStatus(sessionId: string, listener: StatusListener): {
  current: SshStatusEvent | undefined;
  unsubscribe: () => void;
} {
  let listeners = statusListeners.get(sessionId);
  if (!listeners) {
    listeners = new Set();
    statusListeners.set(sessionId, listeners);
  }
  listeners.add(listener);
  return {
    current: statuses.get(sessionId),
    unsubscribe: () => {
      listeners?.delete(listener);
    },
  };
}

export function forgetSession(sessionId: string): void {
  buffers.delete(sessionId);
  statuses.delete(sessionId);
}
