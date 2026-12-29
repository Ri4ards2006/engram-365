#include "pemento/estimator.hpp"

#include <algorithm>
#include <cmath>

namespace pemento {

double priorMean(const Profile& p) {
    double m = 0.0;
    if (p.iq > 0) m += (p.iq - 100) / 15.0 * 0.4;
    else if (p.eduYears > 0) m += (p.eduYears - 12) * 0.05;
    if (p.age > 30) m -= (p.age - 30) * 0.025;
    return std::clamp(m, -2.0, 2.0);
}

double Estimator::pCorrect(double th, double d, double g) {
    return g + (1.0 - g - kLapse) / (1.0 + std::exp(-kSlope * (th - d)));
}

void Estimator::reset(double mean, double sd) {
    sd = std::max(sd, 0.1);
    for (int i = 0; i < kGrid; ++i) {
        const double z = (theta(i) - mean) / sd;
        w_[i] = std::exp(-0.5 * z * z);
    }
    normalize();
}

void Estimator::update(double d, bool correct, double g) {
    for (int i = 0; i < kGrid; ++i) {
        const double p = pCorrect(theta(i), d, g);
        w_[i] *= correct ? p : 1.0 - p;
    }
    normalize();
}

void Estimator::normalize() {
    double s = 0.0;
    for (double w : w_) s += w;
    for (double& w : w_) w /= s;
}

double Estimator::mean() const {
    double m = 0.0;
    for (int i = 0; i < kGrid; ++i) m += w_[i] * theta(i);
    return m;
}

double Estimator::sd() const {
    const double m = mean();
    double v = 0.0;
    for (int i = 0; i < kGrid; ++i) v += w_[i] * (theta(i) - m) * (theta(i) - m);
    return std::sqrt(v);
}

double Estimator::difficultyFor(double target, double g) const {
    const double x = std::clamp((target - g) / (1.0 - g - kLapse), 0.02, 0.98);
    return std::clamp(mean() - std::log(x / (1.0 - x)) / kSlope, kDiffMin, kDiffMax);
}

double driftedSd(double sd, double days) {
    constexpr double kVarPerDay = 0.01;
    const double v = sd * sd + kVarPerDay * std::clamp(days, 0.0, 365.0);
    return std::clamp(std::sqrt(v), 0.35, 1.5);
}

double changeZ(Measure a, Measure b) {
    constexpr double kDayNoise = 0.3;  // Tagesform, steckt nicht in der Posterior-SD
    return (b.mean - a.mean) /
           std::sqrt(a.sd * a.sd + b.sd * b.sd + 2 * kDayNoise * kDayNoise);
}

}  // namespace pemento
