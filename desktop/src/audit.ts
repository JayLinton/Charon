export type AuditEvent = {
  ts: string;
  hostId: string;
  hostName: string;
  sessionId: string;
  direction: "in" | "out";
  data: string;
};

let active = false;
let startedAt = 0;
let events: AuditEvent[] = [];

export function startAudit() {
  events = [];
  startedAt = Date.now();
  active = true;
}

export function stopAudit() {
  active = false;
}

export function recordAudit(event: Omit<AuditEvent, "ts">) {
  if (!active) return;
  events.push({ ...event, ts: new Date().toISOString() });
  if (events.length > 20000) events.splice(0, events.length - 20000);
}

export function auditSnapshot() {
  return {
    active,
    startedAt,
    endedAt: active ? 0 : Date.now(),
    events: [...events],
  };
}
