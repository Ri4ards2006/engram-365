#include <cmath>
#include <cstdio>
#include <set>

#include "pemento/estimator.hpp"
#include "pemento/exercises.hpp"
#include "pemento/program.hpp"
#include "pemento/rng.hpp"

using namespace pemento;

static int failures = 0;
#define CHECK(c) \
    do { if (!(c)) { ++failures; std::printf("FAIL %s:%d  %s\n", __FILE__, __LINE__, #c); } } while (0)

static double simulate(double truth, double prior, std::uint64_t seed, int trials, double* hitRate) {
    Estimator e;
    e.reset(prior, 1.5);
    Rng r(seed);
    int hits = 0;
    for (int i = 0; i < trials; ++i) {
        const double d = e.difficultyFor(0.8, 0.25);
        const bool ok = (r.next() >> 11) * 0x1.0p-53 < Estimator::pCorrect(truth, d, 0.25);
        hits += ok;
        e.update(d, ok, 0.25);
    }
    if (hitRate) *hitRate = double(hits) / trials;
    return e.mean();
}

static void estimator() {
    // Konvergenz auch bei falschem Prior; Trefferquote trifft das Ziel.
    for (double truth : {-2.0, 0.0, 2.0}) {
        double err = 0, rate = 0;
        for (int s = 0; s < 200; ++s) {
            double h;
            err += simulate(truth, 0.0, 1000 + s, 80, &h) - truth;
            rate += h;
        }
        CHECK(std::abs(err / 200) < 0.25);
        CHECK(std::abs(rate / 200 - 0.8) < 0.06);
    }
    Estimator e;
    const double before = e.sd();
    for (int i = 0; i < 20; ++i) e.update(0, i % 4 != 0, 0.25);
    CHECK(e.sd() < before);
    for (int i = 0; i < 5000; ++i) e.update(4, true, 0.25);
    CHECK(std::isfinite(e.mean()) && std::isfinite(e.sd()));

    CHECK(priorMean({40, 160, 0}) > priorMean({40, 100, 0}));
    CHECK(priorMean({75, 0, 0}) < priorMean({35, 0, 0}));
    CHECK(priorMean({99, 60, 0}) >= -2.0);
    CHECK(driftedSd(0.4, 90) > driftedSd(0.4, 1));
    CHECK(changeZ({0, .4}, {-2.5, .4}) < -1.96);
    CHECK(changeZ({0, .4}, {-0.5, .4}) > -1.96);
}

static void program() {
    int retests = 0;
    for (std::uint32_t seed = 1; seed <= 50; ++seed)
        for (int mode = 0; mode < 4; ++mode)
            for (std::uint32_t flags : {0u, unsigned(kLowMobility | kPhotosensitive), unsigned(kHearing), 0xFFFu}) {
                DayPlan prev{};
                for (int day = 1; day <= kProgramDays; ++day) {
                    const DayPlan p = planDay(seed, day, Mode(mode), flags);
                    const DayPlan q = planDay(seed, day, Mode(mode), flags);
                    CHECK(p.exercise == q.exercise && p.movement == q.movement && p.lifestyle == q.lifestyle);
                    CHECK(p.quarter >= 0 && p.quarter < 4);
                    CHECK(movementIsSeated(p.movement) == bool(flags & kLowMobility));
                    if (flags & kPhotosensitive) CHECK(p.exercise != Exercise::Speed);
                    if (day > 1) {
                        CHECK(p.exercise != prev.exercise);
                        CHECK(p.movement != prev.movement);
                        CHECK(p.lifestyle != prev.lifestyle);
                    }
                    prev = p;
                    if (seed == 1 && mode == 0 && flags == 0) retests += p.retest;
                }
            }
    CHECK(retests == 5);
    // Protect setzt Risikothemen häufiger als Prevent (allgemeine Aufgaben: 0..11).
    int risk[2] = {};
    for (int m = 0; m < 2; ++m)
        for (int day = 1; day <= kProgramDays; ++day)
            risk[m] += planDay(1, day, Mode(m), kHearing | kPoorSleep).lifestyle >= 12;
    CHECK(risk[1] > risk[0] && risk[0] > 0);
    CHECK(suggestMode(30, 0) == Mode::Prevent);
    CHECK(suggestMode(45, 0) == Mode::Protect);
    CHECK(suggestMode(65, 0) == Mode::Maintain);
    CHECK(suggestMode(30, kCognitive) == Mode::Gentle);
    CHECK(planDay(1, 9999, Mode::Prevent, 0).quarter == 3);
}

static void exercises() {
    for (double d = -4; d < 4; d += 0.1) {
        CHECK(speedDurationMs(d) > speedDurationMs(d + 0.1));
        CHECK(switchDeadlineMs(d) > switchDeadlineMs(d + 0.1));
        CHECK(nbackLevel(d) <= nbackLevel(d + 0.1));
        CHECK(newWordCount(d) <= newWordCount(d + 0.1));
    }
    CHECK(speedDurationMs(4) > 16.0 && speedDurationMs(-4) == 600.0);
    CHECK(newWordCount(4) == 8);

    NBackItem it[kMaxTrials];
    for (std::uint32_t seed = 0; seed < 200; ++seed)
        for (int n = 1; n <= 4; ++n) {
            nbackSequence(seed, n, 20 + n, 6, it);
            int pt = 0, lt = 0;
            for (int i = 0; i < 20 + n; ++i) {
                pt += it[i].positionTarget;
                lt += it[i].letterTarget;
                CHECK(it[i].positionTarget == (i >= n && it[i].position == it[i - n].position));
                CHECK(it[i].letterTarget == (i >= n && it[i].letter == it[i - n].letter));
            }
            CHECK(pt == 6 && lt == 6);
        }

    SwitchItem sw[kMaxTrials];
    switchSequence(7, 60, sw);
    for (int i = 0; i < 60; ++i) CHECK(sw[i].digit >= 1 && sw[i].digit <= 9 && sw[i].digit != 5);

    std::set<int> used;
    for (int i = 0; i < kWords / 2; ++i) {
        const WordPair w = wordPair(3, i);
        used.insert(w.a);
        used.insert(w.b);
    }
    CHECK(used.size() == std::size_t(kWords));

    CHECK(std::abs(recallProbability(5, 5) - 0.9) < 1e-9);
    CHECK(nextStability(0, 0, true) == 1.0);
    CHECK(nextStability(4, 4, true) > 8.0);
    CHECK(nextStability(4, 0, true) == 4.0);  // sofortige Wiederholung bringt nichts
    CHECK(nextStability(8, 8, false) == 2.0);
}

int main() {
    estimator();
    program();
    exercises();
    if (failures) return std::printf("%d failures\n", failures), 1;
    std::puts("core: ok");
}
