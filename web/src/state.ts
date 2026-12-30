// Zustand = Faltung über das Event-Log. Nichts wird doppelt gespeichert.
import type { Core, DayPlan, ExerciseId, ModeId } from './core.ts';
import { PHOTOSENSITIVE } from './content.ts';

export type Profile = { birthYear: number; iq: number; edu: number; flags: number; mode: ModeId; seed: number };
export type Session = {
  day: number; // 0 = freies Training
  exercise: ExerciseId;
  retest: boolean;
  prior: number;
  mean: number;
  sd: number;
  hits: number;
  trials: number;
};
export type Task = { day: number; slot: string; skipped: boolean; date: string };
export type Srs = { pair: number; stability: number };

type Payloads = { profile: Profile; session: Session; task: Task; srs: Srs };
export type EventType = keyof Payloads;
export type AppEvent = { [T in EventType]: { id: string; type: T; at: string; data: Payloads[T] } }[EventType];
export type NewEvent = { [T in EventType]: { type: T; data: Payloads[T] } }[EventType];

export type State = {
  profile: Profile | null;
  day: number; // aktueller Programmtag, 366 = fertig
  doneToday: boolean;
  slots: Map<string, boolean>; // erledigte Slots des aktuellen Tags -> skipped
  sessions: (Session & { at: string })[];
  srs: Map<number, { stability: number; at: string }>;
};

export const PROGRAM_DAYS = 365;
export const DAY_SLOT = 'day';
const MS_PER_DAY = 86_400_000;

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const NUMERIC: Record<EventType, string[]> = {
  profile: ['birthYear', 'iq', 'edu', 'flags', 'mode', 'seed'],
  session: ['day', 'exercise', 'prior', 'mean', 'sd', 'hits', 'trials'],
  task: ['day'],
  srs: ['pair', 'stability'],
};

// Prüft Events aus einer Sicherungsdatei. Ein kaputtes Event würde sonst jede
// spätere Faltung treffen und ließe sich nicht mehr entfernen.
export function isEvent(v: unknown): v is AppEvent {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  if (typeof e['id'] !== 'string' || !/^[0-9a-f-]{36}$/.test(e['id'])) return false;
  if (typeof e['at'] !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(e['at']) || Number.isNaN(Date.parse(e['at']))) return false;
  if (typeof e['type'] !== 'string' || !Object.hasOwn(NUMERIC, e['type'])) return false;
  if (typeof e['data'] !== 'object' || e['data'] === null) return false;
  const d = e['data'] as Record<string, unknown>;
  if (!NUMERIC[e['type'] as EventType].every((k) => isNum(d[k]))) return false;
  const oneOf4 = (x: unknown) => [0, 1, 2, 3].includes(x as number);
  if (e['type'] === 'profile') return oneOf4(d['mode']);
  if (e['type'] === 'session') return oneOf4(d['exercise']) && typeof d['retest'] === 'boolean';
  if (e['type'] === 'task') return typeof d['slot'] === 'string' && typeof d['skipped'] === 'boolean' && typeof d['date'] === 'string';
  return true;
}

export const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const daysBetween = (from: string, to: Date) => Math.max(0, (to.getTime() - Date.parse(from)) / MS_PER_DAY);

export function fold(events: readonly AppEvent[], now: Date): State {
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const s: State = { profile: null, day: 1, doneToday: false, slots: new Map(), sessions: [], srs: new Map() };
  const tasks: Task[] = [];
  for (const e of sorted) {
    if (e.type === 'profile') s.profile = e.data;
    else if (e.type === 'session') s.sessions.push({ ...e.data, at: e.at });
    else if (e.type === 'srs') s.srs.set(e.data.pair, { stability: e.data.stability, at: e.at });
    else tasks.push(e.data);
  }
  const today = localDate(now);
  for (const t of tasks) {
    if (t.slot !== DAY_SLOT) continue;
    s.day = Math.max(s.day, t.day + 1);
    if (t.date === today) s.doneToday = true;
  }
  for (const t of tasks) if (t.day === s.day && t.slot !== DAY_SLOT) s.slots.set(t.slot, t.skipped);
  for (const x of s.sessions) if (x.day === s.day) s.slots.set(exerciseSlot(x.exercise), false);
  return s;
}

export const exerciseSlot = (e: ExerciseId) => `exercise:${e}`;

export function allowedExercises(flags: number): ExerciseId[] {
  return ([0, 1, 2, 3] as const).filter((e) => !(e === 0 && flags & PHOTOSENSITIVE));
}

export function slotsFor(plan: DayPlan, flags: number): string[] {
  return plan.retest
    ? [...allowedExercises(flags).map(exerciseSlot), 'movement']
    : [exerciseSlot(plan.exercise), 'movement', 'lifestyle'];
}

export const ageOf = (p: Profile, now: Date) => now.getFullYear() - p.birthYear;

// Retests starten immer vom Prior des allerersten Tests. Sonst würde der
// Trainingsverlauf in die Messung lecken und Baseline und Retest wären nicht
// vergleichbar.
export function startEstimate(core: Core, s: State, ex: ExerciseId, retest: boolean, now: Date) {
  const own = s.sessions.filter((x) => x.exercise === ex);
  const p = s.profile;
  const fresh = p ? core.prior(ageOf(p, now), p.iq, p.edu) - (p.mode === 3 ? 1 : 0) : 0;
  if (retest) return { mean: own.find((x) => x.retest)?.prior ?? fresh, sd: 1.5 };
  const last = own.at(-1);
  return last ? { mean: last.mean, sd: core.driftedSd(last.sd, daysBetween(last.at, now)) } : { mean: fresh, sd: 1.5 };
}

export type Trend = { exercise: ExerciseId; tests: number; z: number; prevZ: number };
const RELIABLE = 1.96;

export function trends(core: Core, s: State): Trend[] {
  return ([0, 1, 2, 3] as const).map((exercise) => {
    const r = s.sessions.filter((x) => x.exercise === exercise && x.retest);
    const [base, last, prev] = [r[0], r.at(-1), r.at(-2)];
    return {
      exercise,
      tests: r.length,
      z: base && last && r.length > 1 ? core.changeZ(base, last) : 0,
      prevZ: base && prev && r.length > 2 ? core.changeZ(base, prev) : 0,
    };
  });
}

export const verdict = (t: Trend) =>
  t.tests < 2 ? 'none' : t.z < -RELIABLE ? 'lower' : t.z > RELIABLE ? 'higher' : 'stable';

// Zwei Bereiche gleichzeitig oder einer zweimal in Folge. Ein einzelner
// schlechter Tag soll niemanden erschrecken.
export function shouldSeeDoctor(ts: readonly Trend[]): boolean {
  const low = ts.filter((t) => t.z < -RELIABLE);
  return low.length >= 2 || low.some((t) => t.prevZ < -RELIABLE);
}

export function duePairs(core: Core, s: State, now: Date, limit: number): number[] {
  return [...s.srs]
    .map(([pair, v]) => ({ pair, r: core.recall(v.stability, daysBetween(v.at, now)) }))
    .filter((x) => x.r <= 0.9)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => x.pair);
}
export const nextPairIndex = (s: State) => Math.max(-1, ...s.srs.keys()) + 1;
