// A tiny synthesiser on SDL audio: wind that follows the speed, ring chimes,
// warning beeps and a crash. No sound files.
#pragma once
#include <SDL.h>

#include <cstdint>
#include <vector>

class Audio {
public:
  bool init();
  void shutdown();

  void setEnabled(bool on);
  bool enabled() const { return enabled_; }
  void setPaused(bool paused);

  void wind(double speed, bool active);
  void ring(int combo);
  void miss();
  void warn();
  void crash();

private:
  enum Wave { Sine, Triangle, Square };
  struct Tone {
    double freq, vol, dur, delay;
    Wave wave;
    double t = 0, phase = 0;
  };

  static void callback(void* user, Uint8* stream, int len);
  void mix(float* out, int frames);
  void tone(double freq, double delay, double dur, Wave wave, double vol);

  SDL_AudioDeviceID dev_ = 0;
  int rate_ = 48000;
  bool enabled_ = true;

  // Shared with the audio thread (guarded by SDL_LockAudioDevice).
  std::vector<Tone> tones_;
  float windFreqTarget_ = 400, windGainTarget_ = 0, masterTarget_ = 0.8f;
  bool crashOn_ = false;
  double crashT_ = 0;

  // Audio-thread state.
  float windFreq_ = 400, windGain_ = 0, master_ = 0.8f;
  float brown_ = 0, svLow_ = 0, svBand_ = 0, crashLp_ = 0;
  uint32_t rng_ = 0x12345678u;
};
