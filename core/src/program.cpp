#include "pemento/program.hpp"

#include <algorithm>
#include <array>
#include <iterator>

#include "pemento/rng.hpp"

namespace pemento {
namespace {

// Reihenfolge = ID. Die Texte dazu liegen in web/src/content.ts; ein Test dort
// prüft, dass beide Kataloge gleich lang sind.
struct Movement {
    int effort;  // 0 leicht, 1 moderat, 2 fordernd
    bool seated;
};
constexpr Movement kMovements[] = {
    {0, false}, {1, false}, {1, false}, {2, false}, {2, false}, {1, false},
    {0, false}, {1, false}, {2, false}, {0, false},
    {0, true},  {0, true},  {1, true},  {1, true},  {0, true},
};

// Maske 0 = für alle; sonst nur bei passendem Risikofaktor.
constexpr std::uint32_t kLifestyle[] = {
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    kHearing, kHearing,
    kBloodPressure, kBloodPressure,
    kIsolated, kIsolated, kIsolated,
    kPoorSleep, kPoorSleep, kPoorSleep,
    kSmoker, kSmoker,
    kInactive, kInactive,
    kDiabetes, kDiabetes,
    kAlcohol, kAlcohol,
    kVision,
};

constexpr int kMaxPool = 32;
static_assert(std::size(kMovements) <= kMaxPool && std::size(kLifestyle) <= kMaxPool);

struct Pool {
    std::array<int, kMaxPool> id{};
    int n = 0;
    void add(int v) { id[n++] = v; }
};

enum Stream : std::uint64_t { kExerciseStream = 1, kMoveStream, kRiskStream, kGeneralStream };

// Zieht ohne Zurücklegen: jeder Eintrag einmal pro Zyklus, Zyklen neu gemischt.
// An der Zyklusgrenze wird nur das erste Element getauscht und nie gegen das
// letzte, dadurch bleibt der Vorgängerzyklus ohne Rekursion bestimmbar.
int draw(std::uint32_t seed, Stream stream, int index, const Pool& pool) {
    const int cycle = index / pool.n, pos = index % pool.n;
    Pool cur = pool;
    Rng rng = Rng::at(seed, stream, cycle);
    rng.shuffle(cur.id.data(), cur.n);
    if (cycle > 0 && pool.n >= 3) {
        Pool prev = pool;
        Rng::at(seed, stream, cycle - 1).shuffle(prev.id.data(), prev.n);
        if (cur.id[0] == prev.id[prev.n - 1]) std::swap(cur.id[0], cur.id[1]);
    }
    return cur.id[pos];
}

}  // namespace

int movementCount() { return static_cast<int>(std::size(kMovements)); }
int lifestyleCount() { return static_cast<int>(std::size(kLifestyle)); }
bool movementIsSeated(int id) { return kMovements[id].seated; }

Mode suggestMode(int age, std::uint32_t flags) {
    if (flags & kCognitive) return Mode::Gentle;
    if (age < 45) return Mode::Prevent;
    if (age < 65) return Mode::Protect;
    return Mode::Maintain;
}

bool isRetestDay(int day) {
    return day == 1 || day == 91 || day == 181 || day == 271 || day == kProgramDays;
}

DayPlan planDay(std::uint32_t seed, int day, Mode mode, std::uint32_t flags) {
    day = std::clamp(day, 1, kProgramDays);
    const int i = day - 1;

    DayPlan p{};
    p.quarter = std::min(i / 91, 3);
    p.retest = isRetestDay(day);

    Pool ex;
    for (int e = 0; e < static_cast<int>(Exercise::Count); ++e)
        if (!(e == static_cast<int>(Exercise::Speed) && (flags & kPhotosensitive))) ex.add(e);
    p.exercise = static_cast<Exercise>(draw(seed, kExerciseStream, i, ex));

    const int maxEffort = mode == Mode::Gentle ? 0 : mode == Mode::Maintain ? 1 : 2;
    const bool seatedOnly = flags & kLowMobility;
    Pool mv;
    for (int m = 0; m < movementCount(); ++m)
        if (kMovements[m].seated == seatedOnly && kMovements[m].effort <= maxEffort) mv.add(m);
    p.movement = draw(seed, kMoveStream, i, mv);

    Pool risk, general;
    for (int l = 0; l < lifestyleCount(); ++l) {
        if (kLifestyle[l] == 0) general.add(l);
        else if (kLifestyle[l] & flags) risk.add(l);
    }
    // Risikothemen im mittleren Alter am dichtesten; ein einzelnes Thema nicht
    // jeden zweiten Tag wiederholen. every >= 2 hält die Pools getrennt.
    const int every = risk.n == 1 || mode == Mode::Prevent ? 4 : mode == Mode::Protect ? 2 : 3;
    if (risk.n > 0 && i % every == 1) p.lifestyle = draw(seed, kRiskStream, i / every, risk);
    else p.lifestyle = draw(seed, kGeneralStream, i, general);

    constexpr int kMinutes[4][4] = {
        // Baseline, Aufbau, Variation, Konsolidierung
        {15, 20, 25, 30}, {15, 20, 25, 30}, {10, 15, 20, 20}, {5, 8, 10, 10}};
    p.movementMinutes = kMinutes[static_cast<int>(mode)][p.quarter];

    constexpr double kTarget[4] = {0.85, 0.80, 0.75, 0.80};
    p.targetAccuracy = mode == Mode::Gentle ? 0.88 : kTarget[p.quarter];
    return p;
}

}  // namespace pemento
