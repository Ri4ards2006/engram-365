#pragma once
#include <cstdint>

namespace pemento {

// Schwierigkeit d in [-4, 4] -> konkrete Parameter. Alle Mappings monoton.
double speedDurationMs(double d);
double switchDeadlineMs(double d);
int nbackLevel(double d);
double nbackIntervalMs(double d);
int newWordCount(double d);

struct NBackItem {
    std::uint8_t position, letter;  // je 0..7
    bool positionTarget, letterTarget;
};
inline constexpr int kMaxTrials = 64;
// Exakt `targets` Treffer pro Stream, Lures sind garantiert keine Treffer.
void nbackSequence(std::uint32_t seed, int n, int len, int targets, NBackItem* out);

struct SwitchItem {
    std::uint8_t digit;  // 1..9 ohne 5
    std::uint8_t task;   // 0 = Parität, 1 = Größe
};
void switchSequence(std::uint32_t seed, int len, SwitchItem* out);

inline constexpr int kWords = 96;
struct WordPair {
    int a, b;
};
// Jede Runde (48 Paare) nutzt jedes Wort genau einmal.
WordPair wordPair(std::uint32_t seed, int index);

// Spaced Repetition: R(t) = 0.9^(t/S). S = Intervall bis R = 90 %.
double recallProbability(double stability, double days);
double nextStability(double stability, double days, bool correct);

}  // namespace pemento
