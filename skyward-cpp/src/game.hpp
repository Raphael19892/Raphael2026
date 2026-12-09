// Game state, the arcade flight model, rings and scoring.
#pragma once
#include <deque>
#include <random>
#include <string>

class Audio;

struct Vec3 {
  double x = 0, y = 0, z = 0;
};
inline Vec3 operator-(Vec3 a, Vec3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline double dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

struct Ring {
  double x, y, z, yaw;
};

// What the player is asking for this frame (already merged from keyboard,
// mouse drag and gamepad); each axis in -1..1.
struct Controls {
  double steerX = 0, steerY = 0;
  bool boost = false;
};

constexpr double RING_R = 16.0;
constexpr double RING_T = 1.4;
constexpr int RING_COUNT = 6;
constexpr double FOV = 1.55; // focal length (bigger = narrower)

class Game {
public:
  enum class Mode { Title, Playing, Crashing, Over };

  explicit Game(Audio* audio, std::string bestPath);

  void update(double dt, const Controls& c);
  void start();
  void togglePause();
  void toast(const std::string& text);

  // --- state read by the renderer and HUD ---
  Mode mode = Mode::Title;
  bool paused = false;
  bool autoplay = false; // let the autopilot fly during play (testing / demo)
  bool invert = false;

  Vec3 pos;
  double yaw = 0, pitch = 0, roll = 0, speed = 70;
  Vec3 fwd{0, 0, 1}, right{1, 0, 0}, up{0, 1, 0};

  std::deque<Ring> rings;
  int ringsPassed = 0, combo = 0, best = 0;
  double score = 0, dist = 0, timeLeft = 20, energy = 1;
  bool boosting = false, warning = false, newBest = false;

  double tod = 0.29; // time of day: 0.25 sunrise, 0.5 noon, 0.75 sunset
  double clock = 0, flash = 0, shake = 0, crashT = 0;

  std::string toastText, overTitle;
  double toastT = 0;

  int level() const { return 1 + ringsPassed / 5; }

private:
  double baseSpeed() const;
  void resetFlight();
  Ring makeRing(const Ring& prev);
  void advanceRing();
  void updateBasis();
  Vec3 fly(double dt);
  void steer(double dt, const Controls& c);
  void autopilot();
  void checkRings(Vec3 prev);
  void crash();
  void endGame(const char* reason);
  double rnd(double a, double b);

  Audio* audio_;
  std::string bestPath_;
  std::mt19937 rng_;
  double inX_ = 0, inY_ = 0;
  bool inBoost_ = false;
  double warnT_ = 0;
  std::string pendingToast_;
  double pendingT_ = -1;
};
