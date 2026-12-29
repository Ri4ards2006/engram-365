// Typisierte Bindings für den C++ Core. Einzige Stelle, die das WASM-ABI kennt.

export type ExerciseId = 0 | 1 | 2 | 3;
export type ModeId = 0 | 1 | 2 | 3;

export type DayPlan = {
  quarter: number;
  retest: boolean;
  exercise: ExerciseId;
  movement: number;
  lifestyle: number;
  minutes: number;
  target: number;
};
export type NBackItem = { position: number; letter: number; positionTarget: boolean; letterTarget: boolean };
export type SwitchItem = { digit: number; task: 0 | 1 };

type Num = (...args: number[]) => number;
type Exports = { memory: WebAssembly.Memory; _initialize?: () => void } & Record<string, Num>;

export async function loadCore(bytes: BufferSource) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports as unknown as Exports;
  x._initialize?.();
  const fn = (name: string): Num => {
    const f = x[name];
    if (typeof f !== 'function') throw new Error(`WASM-Export fehlt: ${name}`);
    return f;
  };
  const bufAt = fn('eg_buf')();
  // View jedes Mal neu: memory.grow würde eine gecachte View ungültig machen.
  const buf = (n: number) => Array.from(new Int32Array(x.memory.buffer, bufAt, n));

  return {
    prior: (age: number, iq: number, edu: number) => fn('eg_prior')(age, iq, edu),
    driftedSd: fn('eg_drifted_sd') as (sd: number, days: number) => number,
    changeZ: (a: { mean: number; sd: number }, b: { mean: number; sd: number }) =>
      fn('eg_change_z')(a.mean, a.sd, b.mean, b.sd),
    est: {
      reset: fn('eg_est_reset') as (mean: number, sd: number) => void,
      update: (d: number, ok: boolean, guess: number) => void fn('eg_est_update')(d, ok ? 1 : 0, guess),
      mean: fn('eg_est_mean') as () => number,
      sd: fn('eg_est_sd') as () => number,
      next: fn('eg_est_next') as (target: number, guess: number) => number,
    },
    suggestMode: (age: number, flags: number) => fn('eg_suggest_mode')(age, flags) as ModeId,
    plan(seed: number, day: number, mode: ModeId, flags: number): DayPlan {
      fn('eg_plan')(seed, day, mode, flags);
      const [quarter, retest, exercise, movement, lifestyle, minutes, target] = buf(7) as [
        number, number, ExerciseId, number, number, number, number,
      ];
      return { quarter, retest: retest === 1, exercise, movement, lifestyle, minutes, target: target / 1000 };
    },
    movementCount: fn('eg_movement_count') as () => number,
    lifestyleCount: fn('eg_lifestyle_count') as () => number,
    speedMs: fn('eg_speed_ms') as (d: number) => number,
    switchMs: fn('eg_switch_ms') as (d: number) => number,
    nbackLevel: fn('eg_nback_level') as (d: number) => number,
    nbackMs: fn('eg_nback_ms') as (d: number) => number,
    newWords: fn('eg_new_words') as (d: number) => number,
    nback(seed: number, n: number, len: number, targets: number): NBackItem[] {
      fn('eg_nback')(seed, n, len, targets);
      return buf(len).map((v) => ({
        position: v & 15,
        letter: (v >> 4) & 15,
        positionTarget: (v & 256) !== 0,
        letterTarget: (v & 512) !== 0,
      }));
    },
    switching(seed: number, len: number): SwitchItem[] {
      fn('eg_switch')(seed, len);
      return buf(len).map((v) => ({ digit: v & 15, task: ((v >> 4) & 1) as 0 | 1 }));
    },
    wordPair(seed: number, index: number): [number, number] {
      fn('eg_word_pair')(seed, index);
      return buf(2) as [number, number];
    },
    recall: fn('eg_recall') as (stability: number, days: number) => number,
    nextStability: (s: number, days: number, ok: boolean) => fn('eg_next_stability')(s, days, ok ? 1 : 0),
  };
}

export type Core = Awaited<ReturnType<typeof loadCore>>;
