#include "pemento/exercises.hpp"

#include <algorithm>
#include <array>
#include <cmath>

#include "pemento/rng.hpp"

namespace pemento {
namespace {
double norm(double d) { return std::clamp(d, -4.0, 4.0) + 4.0; }  // [0, 8]

// Ein Stream des N-Back: `mark` legt fest, welche Positionen Treffer sind.
void fillStream(Rng& rng, int n, int len, int targets, std::uint8_t* val, bool* hit) {
    std::array<int, kMaxTrials> idx{};
    const int m = len - n;
    for (int i = 0; i < m; ++i) idx[i] = n + i;
    rng.shuffle(idx.data(), m);
    std::fill(hit, hit + len, false);
    for (int i = 0; i < std::min(targets, m); ++i) hit[idx[i]] = true;
    for (int i = 0; i < len; ++i) {
        if (i < n) val[i] = rng.below(8);
        else if (hit[i]) val[i] = val[i - n];
        else val[i] = (val[i - n] + 1 + rng.below(7)) % 8;
    }
}
}  // namespace

double speedDurationMs(double d) { return 600.0 * std::exp2(-norm(d) * 0.65); }
double switchDeadlineMs(double d) { return 4500.0 * std::exp(-norm(d) * 0.25); }

int nbackLevel(double d) { return d < -1.0 ? 1 : d < 1.0 ? 2 : d < 2.5 ? 3 : 4; }

double nbackIntervalMs(double d) {
    const int n = nbackLevel(d);
    constexpr double lo[] = {-4.0, -1.0, 1.0, 2.5}, hi[] = {-1.0, 1.0, 2.5, 4.0};
    const double f = std::clamp((d - lo[n - 1]) / (hi[n - 1] - lo[n - 1]), 0.0, 1.0);
    return 3400.0 - 1000.0 * f;
}

int newWordCount(double d) { return 3 + static_cast<int>(norm(d) * 5.0 / 8.0); }

void nbackSequence(std::uint32_t seed, int n, int len, int targets, NBackItem* out) {
    len = std::clamp(len, 1, kMaxTrials);
    n = std::clamp(n, 1, len);
    Rng rng = Rng::at(seed, 10, 0);
    std::uint8_t v[kMaxTrials];
    bool h[kMaxTrials];
    fillStream(rng, n, len, targets, v, h);
    for (int i = 0; i < len; ++i) out[i].position = v[i], out[i].positionTarget = h[i];
    fillStream(rng, n, len, targets, v, h);
    for (int i = 0; i < len; ++i) out[i].letter = v[i], out[i].letterTarget = h[i];
}

void switchSequence(std::uint32_t seed, int len, SwitchItem* out) {
    constexpr std::uint8_t digits[] = {1, 2, 3, 4, 6, 7, 8, 9};
    Rng rng = Rng::at(seed, 11, 0);
    int prev = -1;
    for (int i = 0; i < std::min(len, kMaxTrials); ++i) {
        int k = rng.below(8);
        if (k == prev) k = (k + 1 + rng.below(7)) % 8;
        prev = k;
        out[i] = {digits[k], static_cast<std::uint8_t>(rng.below(2))};
    }
}

WordPair wordPair(std::uint32_t seed, int index) {
    constexpr int half = kWords / 2;
    std::array<int, kWords> p{};
    for (int i = 0; i < kWords; ++i) p[i] = i;
    Rng::at(seed, 12, index / half).shuffle(p.data(), kWords);
    const int k = index % half;
    return {p[2 * k], p[2 * k + 1]};
}

double recallProbability(double s, double days) {
    return std::pow(0.9, std::max(days, 0.0) / std::max(s, 0.1));
}

double nextStability(double s, double days, bool correct) {
    if (s <= 0.0) return correct ? 1.0 : 0.5;
    if (!correct) return std::max(0.5, s * 0.25);
    // Je näher am Vergessen, desto stärker der Lerneffekt (Spacing Effect).
    const double gain = std::min(3.5, 1.0 + 12.0 * (1.0 - recallProbability(s, days)));
    return std::min(s * gain, 365.0);
}

}  // namespace pemento
