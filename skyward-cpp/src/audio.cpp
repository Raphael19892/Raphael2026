#include "audio.hpp"

#include <algorithm>
#include <cmath>

namespace {
constexpr double PI = 3.14159265358979323846;
}

bool Audio::init() {
  SDL_AudioSpec want{}, have{};
  want.freq = 48000;
  want.format = AUDIO_F32SYS;
  want.channels = 1;
  want.samples = 1024;
  want.callback = &Audio::callback;
  want.userdata = this;
  dev_ = SDL_OpenAudioDevice(nullptr, 0, &want, &have, SDL_AUDIO_ALLOW_FREQUENCY_CHANGE);
  if (!dev_) {
    SDL_Log("No audio: %s", SDL_GetError());
    return false;
  }
  rate_ = have.freq;
  SDL_PauseAudioDevice(dev_, 0);
  return true;
}

void Audio::shutdown() {
  if (dev_) SDL_CloseAudioDevice(dev_);
  dev_ = 0;
}

void Audio::setEnabled(bool on) {
  enabled_ = on;
  if (!dev_) return;
  SDL_LockAudioDevice(dev_);
  masterTarget_ = on ? 0.8f : 0.0f;
  SDL_UnlockAudioDevice(dev_);
}

void Audio::setPaused(bool paused) {
  if (dev_) SDL_PauseAudioDevice(dev_, paused ? 1 : 0);
}

void Audio::wind(double speed, bool active) {
  if (!dev_) return;
  SDL_LockAudioDevice(dev_);
  windFreqTarget_ = float(250 + speed * 7);
  windGainTarget_ = float(active ? 0.12 + speed / 180 * 0.35 : 0.06);
  SDL_UnlockAudioDevice(dev_);
}

void Audio::tone(double freq, double delay, double dur, Wave wave, double vol) {
  tones_.push_back(Tone{freq, vol, dur, delay, wave});
}

void Audio::ring(int combo) {
  if (!dev_) return;
  static const int scale[] = {0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24};
  int step = scale[std::min(combo, 10)];
  double base = 523.25 * std::pow(2.0, step / 12.0);
  SDL_LockAudioDevice(dev_);
  tone(base, 0.00, 0.50, Sine, 0.22);
  tone(base * 1.5, 0.07, 0.45, Sine, 0.12);
  tone(base * 2, 0.14, 0.60, Triangle, 0.07);
  SDL_UnlockAudioDevice(dev_);
}

void Audio::miss() {
  if (!dev_) return;
  SDL_LockAudioDevice(dev_);
  tone(180, 0, 0.35, Triangle, 0.15);
  SDL_UnlockAudioDevice(dev_);
}

void Audio::warn() {
  if (!dev_) return;
  SDL_LockAudioDevice(dev_);
  tone(880, 0, 0.12, Square, 0.06);
  SDL_UnlockAudioDevice(dev_);
}

void Audio::crash() {
  if (!dev_) return;
  SDL_LockAudioDevice(dev_);
  crashOn_ = true;
  crashT_ = 0;
  tone(70, 0, 0.8, Sine, 0.5);
  SDL_UnlockAudioDevice(dev_);
}

void Audio::callback(void* user, Uint8* stream, int len) {
  static_cast<Audio*>(user)->mix(reinterpret_cast<float*>(stream), len / int(sizeof(float)));
}

void Audio::mix(float* out, int frames) {
  const double dt = 1.0 / rate_;
  const float kWindF = float(1 - std::exp(-dt / 0.1));
  const float kWindG = float(1 - std::exp(-dt / 0.2));
  const float kMaster = float(1 - std::exp(-dt / 0.05));

  for (int i = 0; i < frames; i++) {
    rng_ = rng_ * 1664525u + 1013904223u;
    float white = float(rng_ >> 8) / float(1u << 24) * 2.0f - 1.0f;

    // wind: brown noise through a band-pass whose centre rises with speed
    brown_ = (brown_ + 0.02f * white) / 1.02f;
    float x = brown_ * 3.5f;
    windFreq_ += (windFreqTarget_ - windFreq_) * kWindF;
    windGain_ += (windGainTarget_ - windGain_) * kWindG;
    float f = float(2 * std::sin(PI * std::min(windFreq_, 4000.0f) / rate_));
    svLow_ += f * svBand_;
    float high = x - svLow_ - 1.4f * svBand_;
    svBand_ += f * high;
    double s = svBand_ * windGain_;

    for (auto& t : tones_) {
      if (t.delay > 0) { t.delay -= dt; continue; }
      t.t += dt;
      double env = t.t < 0.01 ? t.vol * t.t / 0.01
                              : t.vol * std::exp(std::log(0.001) * (t.t - 0.01) / (t.dur - 0.01));
      double ph = t.phase - std::floor(t.phase), w;
      switch (t.wave) {
        case Sine: w = std::sin(2 * PI * ph); break;
        case Triangle: w = 4 * std::abs(ph - 0.5) - 1; break;
        default: w = ph < 0.5 ? 1 : -1; break;
      }
      s += w * env;
      t.phase += t.freq * dt;
    }

    if (crashOn_) {
      crashT_ += dt;
      double fc = 1800 * std::pow(60.0 / 1800.0, std::min(crashT_ / 1.2, 1.0));
      float a = float(1 - std::exp(-2 * PI * fc * dt));
      crashLp_ += a * (white - crashLp_);
      s += crashLp_ * 1.6 * std::pow(0.001, crashT_ / 1.4);
      if (crashT_ > 1.5) crashOn_ = false;
    }

    master_ += (masterTarget_ - master_) * kMaster;
    out[i] = float(std::tanh(s * master_));
  }

  tones_.erase(std::remove_if(tones_.begin(), tones_.end(),
                              [](const Tone& t) { return t.delay <= 0 && t.t > t.dur + 0.05; }),
               tones_.end());
}
