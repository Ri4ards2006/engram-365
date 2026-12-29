#pragma once
#include <array>

namespace pemento {

inline constexpr double kDiffMin = -4.0;
inline constexpr double kDiffMax = 4.0;

struct Profile {
    int age = 40;
    int iq = 0;        // 0 = unbekannt
    int eduYears = 0;  // 0 = unbekannt, zählt nur ohne IQ
};

// Heuristischer Startwert, kein normiertes Testergebnis. Der Prior ist breit
// (SD 1.5), nach ~10 Trials dominiert die Messung.
double priorMean(const Profile& p);

// Bayes'scher Schätzer über einem Fähigkeits-Grid (QUEST-Prinzip):
//   P(correct | theta, d) = g + (1 - g - lapse) * sigmoid(k * (theta - d))
class Estimator {
public:
    static constexpr int kGrid = 161;
    static constexpr double kThetaMin = -6.0, kThetaMax = 6.0;
    static constexpr double kSlope = 1.7, kLapse = 0.03;

    Estimator() { reset(0.0, 1.5); }
    void reset(double mean, double sd);
    void update(double difficulty, bool correct, double guess);
    double mean() const;
    double sd() const;
    // Schwierigkeit, bei der die erwartete Trefferquote = target ist.
    double difficultyFor(double target, double guess) const;

    static double pCorrect(double theta, double d, double guess);

private:
    static double theta(int i) {
        return kThetaMin + (kThetaMax - kThetaMin) * i / (kGrid - 1);
    }
    void normalize();
    std::array<double, kGrid> w_{};
};

// Unsicherheit wächst zwischen Sessions, damit echte Veränderung nicht von
// einem überkonfidenten Prior weggebügelt wird.
double driftedSd(double sd, double days);

struct Measure {
    double mean, sd;
};
// Reliable Change Index, negativ = schlechter.
double changeZ(Measure base, Measure now);

}  // namespace pemento
