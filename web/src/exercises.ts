// Ablauf und Darstellung der Übungen. Schwierigkeit und Sequenzen kommen aus dem Core.
import { WORDS } from './content.ts';
import type { Core, ExerciseId } from './core.ts';
import { button, h, svg } from './dom.ts';

export type Ctx = {
  core: Core;
  root: HTMLElement;
  signal: AbortSignal;
  target: number;
  retest: boolean;
  speak: boolean;
  wordSeed: number;
  due: number[];
  nextPair: number;
  onRecall: (pair: number, correct: boolean) => void;
};
export type Score = { hits: number; trials: number };

export class Aborted extends Error {}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Aborted());
    const stop = () => (clearTimeout(t), reject(new Aborted()));
    const t = setTimeout(() => (signal.removeEventListener('abort', stop), resolve()), ms);
    signal.addEventListener('abort', stop, { once: true });
  });

const frame = (signal: AbortSignal) =>
  new Promise<number>((resolve, reject) =>
    requestAnimationFrame((t) => (signal.aborted ? reject(new Aborted()) : resolve(t))),
  );

type Choice<T> = { label: string; value: T; key?: string };

// Wartet auf Klick oder Taste. Mit deadline kommt null zurück, wenn die Zeit um ist.
function choose<T>(box: HTMLElement, choices: Choice<T>[], signal: AbortSignal, deadline?: number) {
  return new Promise<T | null>((resolve, reject) => {
    const local = new AbortController();
    const done = (v: T | null) => {
      local.abort();
      clearTimeout(timer);
      resolve(v);
    };
    const timer = deadline === undefined ? undefined : setTimeout(() => done(null), deadline);
    const stop = () => (local.abort(), clearTimeout(timer), reject(new Aborted()));
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, { signal: local.signal });
    box.replaceChildren(...choices.map((c) => button(c.label, () => done(c.value), 'choice')));
    addEventListener(
      'keydown',
      (e) => {
        const hit = choices.find((c, i) => e.key === (c.key ?? String(i + 1)));
        if (hit && !e.repeat) {
          e.preventDefault();
          done(hit.value);
        }
      },
      { signal: local.signal },
    );
  });
}

function stage(ctx: Ctx) {
  const progress = h('progress', { max: 1, value: 0, attrs: { 'aria-label': 'Fortschritt' } });
  const field = h('div', { className: 'field' });
  const note = h('p', { className: 'note', attrs: { role: 'status' } });
  const answers = h('div', { className: 'answers' });
  ctx.root.replaceChildren(progress, field, note, answers);
  const feedback = async (ok: boolean, text = ok ? 'Richtig' : 'Daneben') => {
    note.textContent = text;
    note.className = ok ? 'note good' : 'note bad';
    await wait(ok ? 450 : 900, ctx.signal);
    note.textContent = '';
    note.className = 'note';
  };
  const intro = async (lines: string[]) => {
    field.replaceChildren(h('div', { className: 'intro' }, ...lines.map((l) => h('p', {}, l))));
    await choose(answers, [{ label: 'Los geht’s', value: true, key: 'Enter' }], ctx.signal);
    answers.replaceChildren();
    field.replaceChildren();
  };
  return { progress, field, note, answers, feedback, intro };
}

// --- Blitzblick -----------------------------------------------------------

const RING = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4 - Math.PI / 2;
  return { x: 50 + 40 * Math.cos(a), y: 50 + 40 * Math.sin(a) };
});
const DIRECTIONS = ['oben', 'oben rechts', 'rechts', 'unten rechts', 'unten', 'unten links', 'links', 'oben links'];

const shape = (kind: number) =>
  kind === 0
    ? svg('ellipse', { cx: 50, cy: 50, rx: 10, ry: 7.5, class: 'olive' })
    : svg('path', { d: 'M40 57 Q42 42 60 43 Q59 58 40 57Z', class: 'olive' });

async function speed(ctx: Ctx): Promise<Score> {
  const ui = stage(ctx);
  await ui.intro([
    'In der Mitte blitzt eine Olive oder ein Blatt auf, gleichzeitig am Rand ein roter Punkt.',
    'Sag zuerst, was in der Mitte war, dann wo der Punkt war. Schau dabei immer auf die Mitte.',
  ]);
  // Bildrate messen, damit die tatsächliche Anzeigedauer in den Schätzer geht.
  const t0 = await frame(ctx.signal);
  let t1 = t0;
  for (let i = 0; i < 20; i++) t1 = await frame(ctx.signal);
  const frameMs = Math.max(4, (t1 - t0) / 20);

  const trials = ctx.retest ? 16 : 24;
  const guess = 1 / 16;
  const board = svg('svg', { viewBox: '0 0 100 100', class: 'board', role: 'group', tabindex: -1, 'aria-label': 'Spielfeld' });
  ui.field.replaceChildren(board);
  let hits = 0;
  for (let i = 0; i < trials; i++) {
    const kind = randomSeed() % 2;
    const pos = randomSeed() % 8;
    const wanted = ctx.core.est.next(ctx.target, guess);
    const frames = Math.max(1, Math.round(ctx.core.speedMs(wanted) / frameMs));
    // Umkehrung von speedDurationMs: Schwierigkeit der real gezeigten Dauer.
    const shown = Math.log2(600 / (frames * frameMs)) / 0.65 - 4;

    board.replaceChildren(svg('path', { d: 'M47 50H53M50 47V53', class: 'cross' }));
    ui.answers.replaceChildren();
    await wait(700, ctx.signal);
    await frame(ctx.signal);
    board.replaceChildren(shape(kind), svg('circle', { cx: RING[pos]!.x, cy: RING[pos]!.y, r: 3.5, class: 'pimento' }));
    for (let f = 0; f < frames; f++) await frame(ctx.signal);
    const mask = [{ x: 50, y: 50 }, ...RING].map((p) =>
      svg('path', { d: `M${p.x - 6} ${p.y}h12M${p.x} ${p.y - 6}v12M${p.x - 4} ${p.y - 4}l8 8M${p.x + 4} ${p.y - 4}l-8 8`, class: 'mask' }),
    );
    board.replaceChildren(...mask);
    await wait(250, ctx.signal);
    board.replaceChildren();

    ui.note.textContent = 'Was war in der Mitte?';
    const k = await choose(ui.answers, [{ label: 'Olive', value: 0 }, { label: 'Blatt', value: 1 }], ctx.signal);
    ui.note.textContent = 'Wo war der rote Punkt?';
    ui.answers.replaceChildren();
    const p = await choosePosition(board, ctx.signal);
    const ok = k === kind && p === pos;
    hits += +ok;
    ctx.core.est.update(shown, ok, guess);
    ui.progress.value = (i + 1) / trials;
    await ui.feedback(ok);
  }
  return { hits, trials };
}

function choosePosition(board: Element, signal: AbortSignal) {
  return new Promise<number>((resolve, reject) => {
    const stop = () => reject(new Aborted());
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, { once: true });
    const pick = (i: number) => {
      signal.removeEventListener('abort', stop);
      board.replaceChildren();
      resolve(i);
    };
    board.replaceChildren(
      ...RING.map((p, i) => {
        const el = svg('circle', { cx: p.x, cy: p.y, r: 9, class: 'spot', role: 'button', tabindex: 0, 'aria-label': DIRECTIONS[i]! });
        el.addEventListener('click', () => pick(i));
        el.addEventListener('keydown', (e) => {
          if (['Enter', ' '].includes((e as KeyboardEvent).key)) (e.preventDefault(), pick(i));
        });
        return el;
      }),
    );
    // Kein Fokus auf ein bestimmtes Feld: das würde die Antwort dorthin ziehen.
    (board as SVGElement).focus({ preventScroll: true });
  });
}

// --- Dual N-Back ----------------------------------------------------------

const LETTERS = ['F', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'];
const TARGETS = 6;

function say(text: string) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  speechSynthesis.speak(u);
}

async function nback(ctx: Ctx): Promise<Score> {
  const ui = stage(ctx);
  const guess = 0.2;
  const blocks = ctx.retest ? 2 : 3;
  let hits = 0;
  let trials = 0;
  for (let b = 0; b < blocks; b++) {
    const d = ctx.core.est.next(ctx.target, guess);
    const n = ctx.core.nbackLevel(d);
    const interval = ctx.core.nbackMs(d);
    const items = ctx.core.nback(randomSeed(), n, 20 + n, TARGETS);
    const back = n === 1 ? 'eben gerade' : `vor ${n} Schritten`;
    await ui.intro([
      `Runde ${b + 1} von ${blocks}, Stufe ${n}`,
      `Drück „Ort“, wenn das Feld dasselbe ist wie ${back}. Drück „Buchstabe“, wenn der Buchstabe derselbe ist.`,
      'Beides kann gleichzeitig stimmen. Tasten: A und L.',
    ]);
    const cells = Array.from({ length: 9 }, () => h('div', { className: 'cell' }));
    ui.field.replaceChildren(h('div', { className: 'grid3' }, ...cells));

    let current = -1;
    const pressed = items.map(() => ({ position: false, letter: false }));
    const press = (what: 'position' | 'letter') => {
      const mark = pressed[current];
      const item = items[current];
      if (!mark || !item || mark[what]) return;
      mark[what] = true;
      const ok = what === 'position' ? item.positionTarget : item.letterTarget;
      (what === 'position' ? posBtn : letBtn).classList.add(ok ? 'hit' : 'miss');
    };
    const posBtn = button('Ort (A)', () => press('position'), 'choice');
    const letBtn = button('Buchstabe (L)', () => press('letter'), 'choice');
    ui.answers.replaceChildren(posBtn, letBtn);
    const keys = new AbortController();
    addEventListener(
      'keydown',
      (e) => {
        if (e.repeat) return;
        if (e.key.toLowerCase() === 'a') press('position');
        if (e.key.toLowerCase() === 'l') press('letter');
      },
      { signal: keys.signal },
    );
    try {
      for (const [i, item] of items.entries()) {
        current = i;
        posBtn.className = letBtn.className = 'choice';
        const cell = cells[item.position < 4 ? item.position : item.position + 1]!; // Mitte bleibt frei
        cell.textContent = LETTERS[item.letter]!;
        cell.classList.add('on');
        if (ctx.speak) say(LETTERS[item.letter]!);
        await wait(interval * 0.6, ctx.signal);
        cell.textContent = '';
        cell.classList.remove('on');
        await wait(interval * 0.4, ctx.signal);
        ui.progress.value = (b + (i + 1) / items.length) / blocks;
      }
    } finally {
      keys.abort();
    }
    // Gewertet werden Treffer, Verpasste und Fehlalarme. Korrektes Nichtdrücken
    // zählt nicht, sonst käme man durch Nichtstun auf 70 %.
    const outcomes = items.flatMap((item, i) => {
      const p = pressed[i]!;
      return [
        ...(item.positionTarget || p.position ? [item.positionTarget && p.position] : []),
        ...(item.letterTarget || p.letter ? [item.letterTarget && p.letter] : []),
      ];
    });
    for (const ok of outcomes) ctx.core.est.update(d, ok, guess);
    hits += outcomes.filter(Boolean).length;
    trials += outcomes.length;
    ui.answers.replaceChildren();
  }
  return { hits, trials };
}

// --- Umschalten -----------------------------------------------------------

async function switching(ctx: Ctx): Promise<Score> {
  const ui = stage(ctx);
  await ui.intro([
    'Über der Zahl steht die Regel. Mal geht es um gerade oder ungerade, mal um kleiner oder größer als 5.',
    'Antworte so schnell du sicher bist. Tasten: Pfeil links und rechts.',
  ]);
  const guess = 0.5;
  const items = ctx.core.switching(randomSeed(), ctx.retest ? 28 : 40);
  let hits = 0;
  for (const [i, item] of items.entries()) {
    const d = ctx.core.est.next(ctx.target, guess);
    const parity = item.task === 0;
    ui.field.replaceChildren(
      h('div', { className: 'switch' },
        h('p', { className: 'rule' }, parity ? 'Gerade oder ungerade?' : 'Kleiner oder größer als 5?'),
        h('p', { className: 'digit' }, String(item.digit))),
    );
    const left = parity ? item.digit % 2 === 0 : item.digit < 5;
    const answer = await choose(
      ui.answers,
      [
        { label: parity ? 'Gerade' : 'Kleiner', value: true, key: 'ArrowLeft' },
        { label: parity ? 'Ungerade' : 'Größer', value: false, key: 'ArrowRight' },
      ],
      ctx.signal,
      ctx.core.switchMs(d),
    );
    const ok = answer === left;
    hits += +ok;
    ctx.core.est.update(d, ok, guess);
    ui.progress.value = (i + 1) / items.length;
    await ui.feedback(ok, answer === null ? 'Zeit um' : undefined);
  }
  return { hits, trials: items.length };
}

// --- Wortpaare ------------------------------------------------------------

function shuffled<T>(a: readonly T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomSeed() % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

async function words(ctx: Ctx): Promise<Score> {
  const ui = stage(ctx);
  const guess = 0.25;
  const d = ctx.core.est.next(ctx.target, guess);
  const count = ctx.core.newWords(d);
  const pair = (i: number) => ctx.core.wordPair(ctx.wordSeed, i);
  const fresh = Array.from({ length: count }, (_, i) => ctx.nextPair + i);
  const due = ctx.retest ? [] : ctx.due;
  const total = count * 2 + due.length;
  let step = 0;
  const advance = () => (ui.progress.value = ++step / total);

  await ui.intro([
    `Merk dir ${count} neue Wortpaare. Stell dir zu jedem Paar ein möglichst schräges Bild vor.`,
    due.length > 0 ? `Dazwischen kommen ${due.length} Paare von früher dran.` : 'Nach einer kurzen Pause fragen wir sie ab.',
  ]);

  for (const id of fresh) {
    const [a, b] = pair(id);
    ui.field.replaceChildren(h('p', { className: 'pair' }, WORDS[a]!, h('span', {}, 'und'), WORDS[b]!));
    await choose(ui.answers, [{ label: 'Gemerkt', value: true, key: 'Enter' }], ctx.signal);
    advance();
  }

  const session = [...fresh, ...due].map((i) => pair(i)[1]);
  const ask = async (id: number) => {
    const [a, b] = pair(id);
    // Bevorzugt Partner aus derselben Sitzung: Wiedererkennen allein reicht dann nicht.
    const others = [...shuffled(session), ...shuffled(WORDS.map((_, i) => i))].filter((w) => w !== a && w !== b);
    const options = shuffled([b, ...[...new Set(others)].slice(0, 3)]);
    ui.field.replaceChildren(h('p', { className: 'pair' }, WORDS[a]!, h('span', {}, 'und'), '?'));
    const got = await choose(ui.answers, options.map((w) => ({ label: WORDS[w]!, value: w })), ctx.signal);
    const ok = got === b;
    ctx.onRecall(id, ok);
    advance();
    await ui.feedback(ok, ok ? undefined : `Es war ${WORDS[b]}`);
    return ok;
  };

  for (const id of shuffled(due)) await ask(id);
  if (due.length < 4) {
    ui.answers.replaceChildren();
    for (let s = 12; s > 0; s--) {
      ui.field.replaceChildren(h('p', { className: 'pause' }, `Schau kurz aus dem Fenster. Weiter in ${s}`));
      await wait(1000, ctx.signal);
    }
  }
  let hits = 0;
  for (const id of shuffled(fresh)) {
    const ok = await ask(id);
    hits += +ok;
    ctx.core.est.update(d, ok, guess);
  }
  return { hits, trials: count };
}

export const RUN: Record<ExerciseId, (ctx: Ctx) => Promise<Score>> = { 0: speed, 1: nback, 2: switching, 3: words };
