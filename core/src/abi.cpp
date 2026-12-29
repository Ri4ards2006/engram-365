// C-ABI für WASM. Listen gehen über einen statischen Buffer: kein malloc,
// keine Ownership-Fragen über die Sprachgrenze. Single-threaded.
#include <cstdint>

#include "pemento/estimator.hpp"
#include "pemento/exercises.hpp"
#include "pemento/program.hpp"

#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#define API extern "C" EMSCRIPTEN_KEEPALIVE
#else
#define API extern "C"
#endif

using namespace pemento;

namespace {
Estimator est;
std::int32_t buf[128];
}  // namespace

API std::int32_t* pm_buf() { return buf; }

API double pm_prior(int age, int iq, int edu) { return priorMean({age, iq, edu}); }
API double pm_drifted_sd(double sd, double days) { return driftedSd(sd, days); }
API double pm_change_z(double m0, double s0, double m1, double s1) {
    return changeZ({m0, s0}, {m1, s1});
}

API void pm_est_reset(double mean, double sd) { est.reset(mean, sd); }
API void pm_est_update(double d, int correct, double guess) { est.update(d, correct != 0, guess); }
API double pm_est_mean() { return est.mean(); }
API double pm_est_sd() { return est.sd(); }
API double pm_est_next(double target, double guess) { return est.difficultyFor(target, guess); }

API int pm_suggest_mode(int age, std::uint32_t flags) {
    return static_cast<int>(suggestMode(age, flags));
}
API void pm_plan(std::uint32_t seed, int day, int mode, std::uint32_t flags) {
    const DayPlan p = planDay(seed, day, static_cast<Mode>(mode), flags);
    buf[0] = p.quarter;
    buf[1] = p.retest;
    buf[2] = static_cast<int>(p.exercise);
    buf[3] = p.movement;
    buf[4] = p.lifestyle;
    buf[5] = p.movementMinutes;
    buf[6] = static_cast<int>(p.targetAccuracy * 1000 + 0.5);
}
API int pm_movement_count() { return movementCount(); }
API int pm_lifestyle_count() { return lifestyleCount(); }

API double pm_speed_ms(double d) { return speedDurationMs(d); }
API double pm_switch_ms(double d) { return switchDeadlineMs(d); }
API int pm_nback_level(double d) { return nbackLevel(d); }
API double pm_nback_ms(double d) { return nbackIntervalMs(d); }
API int pm_new_words(double d) { return newWordCount(d); }

API void pm_nback(std::uint32_t seed, int n, int len, int targets) {
    static NBackItem items[kMaxTrials];
    if (len > kMaxTrials) len = kMaxTrials;
    nbackSequence(seed, n, len, targets, items);
    for (int i = 0; i < len; ++i)
        buf[i] = items[i].position | items[i].letter << 4 | items[i].positionTarget << 8 |
                 items[i].letterTarget << 9;
}
API void pm_switch(std::uint32_t seed, int len) {
    static SwitchItem items[kMaxTrials];
    if (len > kMaxTrials) len = kMaxTrials;
    switchSequence(seed, len, items);
    for (int i = 0; i < len; ++i) buf[i] = items[i].digit | items[i].task << 4;
}
API void pm_word_pair(std::uint32_t seed, int index) {
    const WordPair w = wordPair(seed, index);
    buf[0] = w.a;
    buf[1] = w.b;
}
API double pm_recall(double s, double days) { return recallProbability(s, days); }
API double pm_next_stability(double s, double days, int ok) { return nextStability(s, days, ok != 0); }
