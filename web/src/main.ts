import {
  COGNITIVE, EXERCISES, FLAGS, HEARING, LIFESTYLE, MODES, MOVEMENTS, QUARTERS,
} from './content.ts';
import { loadCore, type Core, type DayPlan, type ExerciseId, type ModeId } from './core.ts';
import { button, h, svg } from './dom.ts';
import { Aborted, RUN } from './exercises.ts';
import { EventLog } from './log.ts';
import {
  DAY_SLOT, PROGRAM_DAYS, ageOf, allowedExercises, daysBetween, duePairs, exerciseSlot, fold, localDate,
  nextPairIndex, shouldSeeDoctor, slotsFor, startEstimate, trends, verdict,
  type NewEvent, type Profile, type State,
} from './state.ts';

type View = 'today' | 'progress' | 'profile';
const app = document.getElementById('app')!;
let core: Core;
let view: View = 'today';
let busy = false; // während einer Übung nicht durch Sync neu rendern

const log = new EventLog(() => {
  if (!busy && view !== 'profile') render();
});
const state = () => fold(log.events, new Date());

function render() {
  const s = state();
  if (!s.profile) return void app.replaceChildren(onboarding());
  const body = view === 'today' ? today(s, s.profile) : view === 'progress' ? progress(s, s.profile) : settings(s.profile);
  app.replaceChildren(nav(), body);
}

function go(v: View) {
  view = v;
  render();
  scrollTo(0, 0);
  app.querySelector<HTMLElement>('h1')?.focus();
}

const title = (text: string) => h('h1', { tabIndex: -1 }, text);

const logo = () =>
  svg('svg', { viewBox: '0 0 40 28', class: 'logo', 'aria-hidden': 'true' },
    svg('ellipse', { cx: 19, cy: 14, rx: 18, ry: 13, class: 'olive' }),
    svg('circle', { cx: 28, cy: 14, r: 5.5, class: 'pimento' }));

function nav() {
  const tab = (v: View, label: string) => {
    const b = button(label, () => go(v), 'tab');
    if (view === v) b.setAttribute('aria-current', 'page');
    return b;
  };
  return h('header', { className: 'top' },
    h('span', { className: 'brand' }, logo(), 'Engram'),
    h('nav', { attrs: { 'aria-label': 'Hauptmenü' } }, tab('today', 'Heute'), tab('progress', 'Verlauf'), tab('profile', 'Profil')));
}

// --- Heute ----------------------------------------------------------------

function finish(plan: DayPlan, s: State, slot: string, event: NewEvent) {
  const required = slotsFor(plan, s.profile!.flags);
  const complete = required.every((x) => x === slot || s.slots.has(x));
  log.add(event, ...(complete
    ? [{ type: 'task', data: { day: s.day, slot: DAY_SLOT, skipped: false, date: localDate(new Date()) } } as const]
    : []));
}

function today(s: State, p: Profile) {
  if (s.day > PROGRAM_DAYS) {
    return h('main', {}, title('365 Tage. Geschafft.'),
      h('p', { className: 'lead' }, 'Das ganze Jahr ist gefüllt. Frei üben kannst du weiter, so oft du magst.'),
      year(s), freeTraining(p));
  }
  if (s.doneToday) {
    return h('main', { className: 'split' },
      h('div', {}, title(`Tag ${s.day - 1} ist geschafft`),
        h('p', { className: 'lead' }, `Morgen geht es mit Tag ${s.day} weiter. Mehr am selben Tag bringt weniger als Schlaf.`),
        freeTraining(p)),
      year(s));
  }
  const plan = core.plan(p.seed, s.day, p.mode, p.flags);
  const row = (slot: string, kind: string, name: string, text: string, start?: () => void) => {
    const done = s.slots.has(slot);
    const skipped = s.slots.get(slot) === true;
    const mark = (skip: boolean) => {
      finish(plan, s, slot, { type: 'task', data: { day: s.day, slot, skipped: skip, date: localDate(new Date()) } });
      go('today');
    };
    const next = slotsFor(plan, p.flags).find((x) => !s.slots.has(x)) === slot; // nur der nächste Schritt ist rot
    const look = next ? 'primary' : '';
    const action = start ? button('Starten', start, look) : button('Erledigt', () => mark(false), look);
    return h('li', { className: done ? 'task done' : 'task' },
      h('div', { className: 'what' }, h('p', { className: 'kind' }, kind), h('h2', {}, name), h('p', {}, text)),
      done
        ? h('p', { className: 'state' }, skipped ? 'Ausgelassen' : 'Erledigt')
        : h('div', { className: 'do' }, action, button('Heute nicht', () => mark(true), 'quiet')));
  };
  const exercise = (e: ExerciseId) =>
    row(exerciseSlot(e), EXERCISES[e].domain, EXERCISES[e].name, EXERCISES[e].text, () => void play(e, plan));
  const [mName, mText] = MOVEMENTS[plan.movement]!;
  const [lName, lText] = LIFESTYLE[plan.lifestyle]!;
  const rows = [
    ...(plan.retest ? allowedExercises(p.flags) : [plan.exercise]).map(exercise),
    row('movement', `Bewegung, ${plan.minutes} Minuten`, mName, mText),
    ...(plan.retest ? [] : [row('lifestyle', 'Alltag', lName, lText)]),
  ];
  return h('main', { className: 'split' },
    h('div', {},
      title(`Tag ${s.day}`),
      h('p', { className: 'lead' }, plan.retest
        ? s.day === 1
          ? 'Heute messen wir deinen Startpunkt, in allen Bereichen kurz. Daran vergleichst du dich später, nur mit dir selbst.'
          : 'Messtag. Alle Bereiche kurz, damit du siehst, was sich verändert hat.'
        : `${QUARTERS[plan.quarter]}, Modus ${MODES[p.mode].name}. Drei Dinge für heute.`),
      h('ul', { className: 'tasks' }, ...rows)),
    year(s));
}

function freeTraining(p: Profile) {
  return h('section', { className: 'free' }, h('h2', {}, 'Frei üben'),
    h('div', { className: 'chips' },
      ...allowedExercises(p.flags).map((e) => button(EXERCISES[e].name, () => void play(e, null)))));
}

// Das Jahr als 4 Felder zu je 13 Wochen. Erledigte Tage bekommen ihre Paprika.
function year(s: State) {
  const done = s.day - 1;
  const blocks = QUARTERS.map((name, q) => {
    const first = q * 91 + 1;
    const count = q === 3 ? 92 : 91;
    const dots = Array.from({ length: count }, (_, i) => {
      const day = first + i;
      const [cx, cy] = [Math.floor(i / 7) * 10 + 5, (i % 7) * 10 + 5];
      const g = svg('g', { class: day <= done ? 'd full' : day === s.day ? 'd now' : 'd' },
        svg('ellipse', { cx, cy, rx: 4, ry: 3.4 }));
      if (day <= done) g.append(svg('circle', { cx: cx + 1, cy, r: 1.6 }));
      return g;
    });
    return h('div', {}, h('h3', {}, name),
      svg('svg', { viewBox: '0 0 140 70', 'aria-hidden': 'true' }, ...dots));
  });
  return h('aside', { className: 'year', attrs: { 'aria-label': `${done} von ${PROGRAM_DAYS} Tagen geschafft` } },
    h('p', { className: 'count' }, h('strong', {}, String(done)), ` von ${PROGRAM_DAYS} Tagen`), ...blocks);
}

// --- Übung ----------------------------------------------------------------

async function play(e: ExerciseId, plan: DayPlan | null) {
  const s = state();
  const p = s.profile!;
  const now = new Date();
  const retest = plan?.retest ?? false;
  const start = startEstimate(core, s, e, retest, now);
  core.est.reset(start.mean, start.sd);

  const abort = new AbortController();
  const root = h('div', { className: 'stage' });
  busy = true;
  app.replaceChildren(h('main', { className: 'play' },
    h('div', { className: 'playhead' }, title(EXERCISES[e].name), button('Abbrechen', () => abort.abort(), 'quiet')), root));
  scrollTo(0, 0);
  const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && abort.abort();
  addEventListener('keydown', esc);

  const recalls: NewEvent[] = [];
  try {
    const score = await RUN[e]({
      core, root, signal: abort.signal, target: plan?.target ?? 0.8, retest,
      speak: !(p.flags & HEARING), wordSeed: p.seed,
      due: duePairs(core, s, now, 8), nextPair: nextPairIndex(s),
      onRecall: (pair, ok) => {
        const old = s.srs.get(pair);
        const stability = core.nextStability(old?.stability ?? 0, old ? daysBetween(old.at, now) : 0, ok);
        recalls.push({ type: 'srs', data: { pair, stability } });
      },
    });
    const session: NewEvent = {
      type: 'session',
      data: { day: plan ? s.day : 0, exercise: e, retest, prior: start.mean, mean: core.est.mean(), sd: core.est.sd(), ...score },
    };
    if (recalls.length > 0) log.add(...recalls);
    if (plan) finish(plan, s, exerciseSlot(e), session);
    else log.add(session);
    root.replaceChildren(h('div', { className: 'result' },
      h('p', { className: 'big' }, `${score.hits} von ${score.trials}`),
      h('p', {}, 'Die Schwierigkeit passt sich an. Ein paar Fehler gehören also dazu.'),
      button('Weiter', () => go('today'), 'primary')));
    app.querySelector('.playhead .quiet')?.remove();
    root.querySelector<HTMLElement>('button')!.focus();
  } catch (err) {
    if (!(err instanceof Aborted)) throw err;
    go('today');
  } finally {
    busy = false;
    removeEventListener('keydown', esc);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
}

// --- Verlauf --------------------------------------------------------------

const VERDICTS = {
  none: 'Vergleich ab dem nächsten Messtag',
  lower: 'Niedriger als am Start',
  higher: 'Besser als am Start',
  stable: 'Stabil, im Rahmen der Tagesform',
} as const;

function progress(s: State, p: Profile) {
  const ts = trends(core, s).filter((t) => allowedExercises(p.flags).includes(t.exercise));
  return h('main', { className: 'split' },
    h('div', {}, title('Verlauf'),
      h('p', { className: 'lead' }, 'Du vergleichst dich nur mit deinem eigenen Startpunkt. Das ist kein Demenztest.'),
      shouldSeeDoctor(ts) && h('div', { className: 'alert', attrs: { role: 'note' } },
        h('h2', {}, 'Sprich das ärztlich an'),
        h('p', {}, 'Deine Messwerte liegen deutlich unter deinem Start. Dahinter können Schlafmangel, Stress, Medikamente oder ein Infekt stecken, vieles davon ist behandelbar. Lass es in der Hausarztpraxis abklären.')),
      h('ul', { className: 'trend' }, ...ts.map((t) => {
        const own = s.sessions.filter((x) => x.exercise === t.exercise);
        return h('li', {},
          h('div', {}, h('h2', {}, EXERCISES[t.exercise].domain),
            h('p', {}, `${own.length} ${own.length === 1 ? 'Einheit' : 'Einheiten'} ${EXERCISES[t.exercise].name}`)),
          h('p', { className: `verdict ${verdict(t)}` }, VERDICTS[verdict(t)]));
      }))),
    year(s));
}

// --- Profil ---------------------------------------------------------------

function profileForm(p: Profile | null, submit: string, onSave: (p: Profile) => void) {
  const thisYear = new Date().getFullYear();
  const num = (value: number, min: number, max: number, required = false) =>
    h('input', { type: 'number', inputMode: 'numeric', min: String(min), max: String(max), required, value: value ? String(value) : '' });
  const birth = num(p?.birthYear ?? 0, thisYear - 110, thisYear - 16, true);
  const iq = num(p?.iq ?? 0, 55, 180);
  const edu = num(p?.edu ?? 0, 1, 30);
  const flags = FLAGS.map((f) => ({ ...f, box: h('input', { type: 'checkbox', checked: !!((p?.flags ?? 0) & f.bit) }) }));
  const modes = MODES.map((m, i) => h('input', { type: 'radio', name: 'mode', value: String(i), checked: p?.mode === i }));
  const flagValue = () => flags.reduce((acc, f) => acc | (f.box.checked ? f.bit : 0), 0);
  let chosen = p !== null;
  const suggest = () => {
    if (chosen || !birth.value) return;
    modes[core.suggestMode(thisYear - Number(birth.value), flagValue())]!.checked = true;
  };
  for (const m of modes) m.onchange = () => (chosen = true);
  birth.oninput = suggest;
  for (const f of flags) f.box.onchange = suggest;
  for (const m of modes) m.required = true;

  const field = (label: string, hint: string, input: HTMLElement) =>
    h('label', { className: 'input' }, h('span', {}, label), input, h('small', {}, hint));
  return h('form', {
    onsubmit: (ev: SubmitEvent) => {
      ev.preventDefault();
      onSave({
        birthYear: Number(birth.value), iq: Number(iq.value), edu: Number(edu.value), flags: flagValue(),
        mode: modes.findIndex((m) => m.checked) as ModeId,
        seed: p?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]!,
      });
    },
  },
    h('div', { className: 'row' },
      field('Geburtsjahr', 'Bestimmt den Modus', birth),
      field('IQ (optional)', 'Nur Startwert, danach zählt deine Leistung', iq),
      field('Bildungsjahre (optional)', 'Schule plus Ausbildung, falls kein IQ', edu)),
    h('fieldset', {}, h('legend', {}, 'Was trifft auf dich zu?'),
      h('div', { className: 'checks' }, ...flags.map((f) => h('label', {}, f.box, f.text)))),
    h('fieldset', {}, h('legend', {}, 'Modus'),
      h('div', { className: 'modes' }, ...MODES.map((m, i) =>
        h('label', {}, modes[i]!, h('span', {}, h('strong', {}, m.name), m.text))))),
    h('button', { type: 'submit', className: 'primary' }, submit));
}

function onboarding() {
  return h('main', { className: 'narrow' },
    h('span', { className: 'brand' }, logo(), 'Engram'),
    title('Ein Jahr für deinen Kopf'),
    h('p', { className: 'lead' }, 'Jeden Tag eine Übung, etwas Bewegung und eine Sache für den Alltag. Verpasste Tage verfallen nicht, das Programm wartet.'),
    profileForm(null, 'Mit Tag 1 beginnen', (p) => {
      log.add({ type: 'profile', data: p });
      go('today');
    }),
    backup(() => go('today')),
    h('p', { className: 'fine' }, 'Engram ist kein Medizinprodukt, stellt keine Diagnose und kann Demenz nicht sicher verhindern. Bei Beschwerden oder vor ungewohntem Training frag bitte ärztlich nach.'));
}

const SYNC = {
  ok: 'Mit deinem Server abgeglichen.',
  offline: 'Server nicht erreichbar. Alles liegt auf diesem Gerät und wird später abgeglichen.',
  unauthorized: 'Der Server verlangt ein Token. Trag es hier ein.',
  error: 'Der Server hat den Abgleich abgelehnt. Details stehen im Server-Log.',
} as const;

function backup(restored: () => void) {
  const status = h('p', { attrs: { role: 'status' } });
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    const added = log.import(await f.text());
    if (added === null) status.textContent = 'Das ist keine gültige Sicherung. Es wurde nichts geändert.';
    else if (added === 0) status.textContent = 'Alles aus dieser Sicherung ist schon da.';
    else restored();
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([log.export()], { type: 'application/json' }));
    h('a', { href: url, download: `engram-${localDate(new Date())}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return h('section', {}, h('h2', {}, 'Sicherung'),
    h('p', {}, 'Speichert Profil und Verlauf als Datei. Sie ist nicht verschlüsselt, also leg sie nicht offen ab.'),
    h('div', { className: 'chips' }, button('Sicherung speichern', save), button('Sicherung laden', () => file.click())), file, status);
}

function settings(p: Profile) {
  const status = h('p', { attrs: { role: 'status' } });
  const syncText = h('p', {}, SYNC[log.status]);
  const token = h('input', { type: 'password', value: log.token, autocomplete: 'off' });
  return h('main', { className: 'narrow' }, title('Profil'),
    h('p', { className: 'lead' }, `${ageOf(p, new Date())} Jahre, Modus ${MODES[p.mode].name}.${p.flags & COGNITIVE ? ' Lass Gedächtnisprobleme bitte ärztlich abklären, falls noch nicht geschehen.' : ''}`),
    profileForm(p, 'Speichern', (next) => {
      log.add({ type: 'profile', data: next });
      go('today');
    }),
    h('section', {}, h('h2', {}, 'Abgleich'), syncText,
      h('label', { className: 'input' }, h('span', {}, 'Token'), token, h('small', {}, 'Nur nötig, wenn der Server nicht auf diesem Gerät läuft')),
      button('Abgleichen', async () => {
        log.token = token.value.trim();
        await log.sync();
        syncText.textContent = SYNC[log.status];
      })),
    backup(() => go('today')),
    h('section', {}, h('h2', {}, 'Daten löschen'),
      h('p', {}, 'Löscht Profil und Verlauf auf diesem Gerät und auf dem Server.'),
      button('Alles löschen', async () => {
        if (!confirm('Profil und gesamten Verlauf endgültig löschen?')) return;
        if (await log.wipe()) go('today');
        else status.textContent = 'Nicht gelöscht: Der Server ist nicht erreichbar. Versuch es noch einmal, wenn er läuft.';
      }, 'danger'), status));
}

// --- Start ----------------------------------------------------------------

async function start() {
  const res = await fetch('/engram.wasm');
  if (!res.ok) throw new Error(`engram.wasm: HTTP ${res.status}`);
  core = await loadCore(await res.arrayBuffer());
  render();
  void log.sync();
  addEventListener('online', () => void log.sync());
  // Über Mitternacht offen gelassen: neuer Tag, neuer Plan.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !busy && view === 'today' && state().profile) render();
  });
  if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/sw.js');
}

start().catch((err: unknown) => {
  console.error(err);
  if (!core) app.textContent = 'Engram konnte nicht starten. Lade die Seite neu.';
});
