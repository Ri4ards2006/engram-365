#pragma once
#include <cstdint>

namespace pemento {

inline constexpr int kProgramDays = 365;

enum Flag : std::uint32_t {
    kHearing = 1u << 0,
    kBloodPressure = 1u << 1,
    kLowMobility = 1u << 2,
    kInactive = 1u << 3,
    kIsolated = 1u << 4,
    kPoorSleep = 1u << 5,
    kSmoker = 1u << 6,
    kCognitive = 1u << 7,
    kVision = 1u << 8,
    kPhotosensitive = 1u << 9,
    kDiabetes = 1u << 10,
    kAlcohol = 1u << 11,
};

enum class Mode : int { Prevent, Protect, Maintain, Gentle };
enum class Exercise : int { Speed, NBack, Switch, Words, Count };

Mode suggestMode(int age, std::uint32_t flags);

struct DayPlan {
    int quarter;         // 0..3
    bool retest;         // alle Domänen in Kurzform
    Exercise exercise;   // an Retest-Tagen ohne Bedeutung
    int movement;        // Index in den Bewegungskatalog
    int lifestyle;       // Index in den Lifestyle-Katalog
    int movementMinutes;
    double targetAccuracy;
};

bool isRetestDay(int day);
DayPlan planDay(std::uint32_t seed, int day, Mode mode, std::uint32_t flags);

int movementCount();
int lifestyleCount();
bool movementIsSeated(int id);

}  // namespace pemento
