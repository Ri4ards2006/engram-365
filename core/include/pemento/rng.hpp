#pragma once
#include <cstdint>
#include <utility>

namespace pemento {

// SplitMix64. Bewusst kein <random>: std::shuffle und die Distributions sind
// implementation-defined, native Tests und WASM würden sonst divergieren.
class Rng {
public:
    explicit constexpr Rng(std::uint64_t seed) : state_(seed) {}

    // Unabhängiger Stream pro (seed, stream, index), damit Tag 200 berechenbar
    // ist, ohne Tag 1..199 zu durchlaufen.
    static constexpr Rng at(std::uint64_t seed, std::uint64_t stream, std::uint64_t index) {
        Rng r(seed ^ (stream * 0x9E3779B97F4A7C15ULL));
        r.state_ = r.next() ^ (index * 0xD1B54A32D192ED03ULL);
        r.next();
        return r;
    }

    constexpr std::uint64_t next() {
        std::uint64_t z = (state_ += 0x9E3779B97F4A7C15ULL);
        z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
        z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
        return z ^ (z >> 31);
    }

    // [0, n), multiply-shift. Bias < n/2^32, hier irrelevant.
    constexpr std::uint32_t below(std::uint32_t n) {
        return static_cast<std::uint32_t>(((next() >> 32) * n) >> 32);
    }

    template <typename T>
    constexpr void shuffle(T* a, std::uint32_t n) {
        for (std::uint32_t i = n; i > 1; --i) std::swap(a[i - 1], a[below(i)]);
    }

private:
    std::uint64_t state_;
};

}  // namespace pemento
