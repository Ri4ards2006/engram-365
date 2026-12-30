import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FLAGS, LIFESTYLE, MOVEMENTS, PHOTOSENSITIVE, WORDS } from '../src/content.ts';
import { loadCore } from '../src/core.ts';
import {
  DAY_SLOT, duePairs, fold, isEvent, localDate, nextPairIndex, shouldSeeDoctor, slotsFor, startEstimate, trends, verdict,
  type AppEvent, type NewEvent, type Session,
} from '../src/state.ts';

const core = await loadCore(readFileSync(new URL('../../build/wasm/engram.wasm', import.meta.url)));
const now = new Date(2026, 5, 15, 12);
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
let id = 0;
const ev = (e: NewEvent, at = now) => ({ ...e, id: String(id++), at: at.toISOString() }) as AppEvent;
const dayDone = (day: number, at: Date) =>
  ev({ type: 'task', data: { day, slot: DAY_SLOT, skipped: false, date: localDate(at) } }, at);
const session = (d: Partial<Session>, at = now) =>
  ev({ type: 'session', data: { day: 1, exercise: 0, retest: true, prior: 0, mean: 0, sd: 0.4, hits: 1, trials: 2, ...d } }, at);
const profile = ev({ type: 'profile', data: { birthYear: 1986, iq: 0, edu: 0, flags: 0, mode: 0, seed: 1 } }, daysAgo(400));

test('Kataloge passen zum Core', () => {
  assert.equal(MOVEMENTS.length, core.movementCount());
  assert.equal(LIFESTYLE.length, core.lifestyleCount());
  assert.equal(WORDS.length, 96);
  assert.equal(new Set(WORDS).size, 96);
  assert.deepEqual(FLAGS.map((f) => f.bit), FLAGS.map((_, i) => 1 << i));
});

test('verpasste Tage verschieben das Programm', () => {
  const s = fold([profile, dayDone(1, daysAgo(30)), dayDone(2, daysAgo(20))], now);
  assert.equal(s.day, 3);
  assert.equal(s.doneToday, false);
  assert.equal(fold([profile, dayDone(1, now)], now).doneToday, true);
});

test('doppelt abgeschlossener Tag von zwei Geräten zählt einmal', () => {
  assert.equal(fold([dayDone(1, daysAgo(1)), dayDone(1, daysAgo(1))], now).day, 2);
});

test('Slots: Messtag testet alles, Fotosensible ohne Blitzblick', () => {
  const plan = core.plan(1, 1, 0, 0);
  assert.equal(plan.retest, true);
  assert.equal(slotsFor(plan, 0).length, 5);
  assert.ok(!slotsFor(plan, PHOTOSENSITIVE).includes('exercise:0'));
  assert.equal(slotsFor(core.plan(1, 2, 0, 0), 0).length, 3);
});

test('freies Training erledigt keine Tagesaufgabe', () => {
  assert.equal(fold([session({ day: 0, retest: false })], now).slots.size, 0);
  assert.equal(fold([session({ day: 1 })], now).slots.size, 1);
});

test('Retest startet vom ursprünglichen Prior, Training vom letzten Stand', () => {
  const s = fold([profile, session({ prior: -0.3 }, daysAgo(90)), session({ retest: false, mean: 2 }, daysAgo(1))], now);
  assert.deepEqual(startEstimate(core, s, 0, true, now), { mean: -0.3, sd: 1.5 });
  assert.equal(startEstimate(core, s, 0, false, now).mean, 2);
});

test('Arzt-Hinweis nur bei zwei Bereichen oder zweimal in Folge', () => {
  const see = (...e: AppEvent[]) => shouldSeeDoctor(trends(core, fold(e, now)));
  const base = [0, 1].map((exercise) => session({ exercise: exercise as 0 | 1 }, daysAgo(200)));
  const low = (exercise: 0 | 1, ago: number) => session({ exercise, mean: -2.5 }, daysAgo(ago));
  assert.equal(see(...base), false);
  assert.equal(see(...base, low(0, 100)), false);
  assert.equal(see(...base, low(0, 100), low(1, 100)), true);
  assert.equal(see(...base, low(0, 100), low(0, 1)), true);
  assert.equal(verdict(trends(core, fold([...base, low(0, 1)], now))[0]!), 'lower');
});

test('Spaced Repetition: fällig erst nach Ablauf der Stabilität', () => {
  const srs = (pair: number, stability: number, ago: number) => ev({ type: 'srs', data: { pair, stability } }, daysAgo(ago));
  const s = fold([srs(0, 1, 5), srs(1, 10, 2), srs(2, 2, 3)], now);
  assert.deepEqual(duePairs(core, s, now, 8), [0, 2]);
  assert.equal(nextPairIndex(s), 3);
  assert.equal(nextPairIndex(fold([], now)), 0);
});

test('Sicherung: gültige Events ja, kaputte nein', () => {
  const ok = { ...profile, id: '3f2b8c1e-0000-4000-8000-000000000001' };
  assert.equal(isEvent(ok), true);
  assert.equal(isEvent(JSON.parse(JSON.stringify(ok))), true);
  for (const bad of [
    null, 1, {}, { ...ok, id: 'x' }, { ...ok, at: 'gestern' }, { ...ok, type: 'toString' }, { ...ok, data: null },
    { ...ok, data: { ...ok.data, mode: 9 } }, { ...ok, data: { ...ok.data, seed: null } },
  ]) assert.equal(isEvent(bad), false, JSON.stringify(bad));
});
