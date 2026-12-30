// Lokales Event-Log mit Hintergrund-Sync. Die App funktioniert komplett ohne Server.
import { isEvent, type AppEvent, type NewEvent } from './state.ts';

const K = { events: 'engram.events', pending: 'engram.pending', cursor: 'engram.cursor', token: 'engram.token' };
const BATCH = 200;

export type SyncStatus = 'ok' | 'offline' | 'unauthorized' | 'error';

const read = <T>(key: string, fallback: T): T => {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    // Nicht still überschreiben: das wären die Daten eines ganzen Jahres.
    localStorage.setItem(`${key}.corrupt`, raw);
    return fallback;
  }
};

// crypto.randomUUID gibt es nur im Secure Context, im Heimnetz läuft http.
const uuid = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export class EventLog {
  events: AppEvent[] = read(K.events, []);
  status: SyncStatus = 'ok';
  private pending = new Set<string>(read<string[]>(K.pending, []));
  private running: Promise<void> | null = null;
  private onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  get token() {
    return localStorage.getItem(K.token) ?? '';
  }
  set token(v: string) {
    localStorage.setItem(K.token, v);
  }

  add(...items: NewEvent[]) {
    const at = new Date().toISOString();
    for (const e of items) {
      const event = { ...e, id: uuid(), at } as AppEvent;
      this.events.push(event);
      this.pending.add(event.id);
    }
    this.save();
    void this.sync();
  }

  export(): string {
    return JSON.stringify({ app: 'engram-365', events: this.events.map(({ id, type, at, data }) => ({ id, type, at, data })) });
  }

  // Ergänzt nur Unbekanntes. Liefert die Anzahl neuer Events, null bei ungültiger Datei.
  import(text: string): number | null {
    let items: unknown;
    try {
      items = (JSON.parse(text) as { events?: unknown } | null)?.events;
    } catch {
      return null;
    }
    if (!Array.isArray(items) || !items.every(isEvent)) return null;
    const known = new Set(this.events.map((e) => e.id));
    let added = 0;
    for (const { id, type, at, data } of items) {
      if (known.has(id)) continue;
      known.add(id);
      this.events.push({ id, type, at, data } as AppEvent);
      this.pending.add(id);
      added++;
    }
    this.save();
    void this.sync();
    return added;
  }

  sync(): Promise<void> {
    this.running ??= this.run().finally(() => (this.running = null));
    return this.running;
  }

  async wipe(): Promise<boolean> {
    await this.sync();
    try {
      const res = await this.request('DELETE');
      if (!res.ok) return false;
    } catch {
      return false;
    }
    for (const k of [K.events, K.pending, K.cursor]) {
      localStorage.removeItem(k);
      localStorage.removeItem(`${k}.corrupt`);
    }
    this.events = [];
    this.pending.clear();
    return true;
  }

  private save() {
    localStorage.setItem(K.events, JSON.stringify(this.events));
    localStorage.setItem(K.pending, JSON.stringify([...this.pending]));
  }

  private request(method: string, query = '', body?: unknown) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    return fetch(`/api/events${query}`, {
      method,
      headers,
      signal: AbortSignal.timeout(10_000),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  private async run() {
    const before = this.status;
    let changed = false;
    try {
      while (this.pending.size > 0) {
        const batch = this.events.filter((e) => this.pending.has(e.id)).slice(0, BATCH);
        if (batch.length === 0) {
          this.pending.clear();
          break;
        }
        const res = await this.request('POST', '', { events: batch });
        if (!res.ok) return this.fail(res.status, before);
        for (const e of batch) this.pending.delete(e.id);
        this.save();
      }
      for (let more = true; more; ) {
        const cursor = read(K.cursor, 0);
        const res = await this.request('GET', `?since=${cursor}`);
        if (!res.ok) return this.fail(res.status, before);
        const page = (await res.json()) as { events: (AppEvent & { seq: number })[]; more: boolean };
        const known = new Set(this.events.map((e) => e.id));
        for (const { seq: _, ...e } of page.events) {
          if (known.has(e.id)) continue;
          this.events.push(e as AppEvent);
          changed = true;
        }
        this.save();
        const last = page.events.at(-1);
        if (last) localStorage.setItem(K.cursor, String(last.seq));
        more = page.more;
      }
      this.status = 'ok';
    } catch {
      this.status = 'offline';
    }
    if (changed || this.status !== before) this.onChange();
  }

  private fail(code: number, before: SyncStatus) {
    this.status = code === 401 ? 'unauthorized' : 'error';
    if (this.status !== before) this.onChange();
  }
}
