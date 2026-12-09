#include "game.hpp"

#include "audio.hpp"
#include "terrain.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>

namespace {
double clampd(double v, double a, double b) { return std::min(b, std::max(a, v)); }
double lerp(double a, double b, double t) { return a + (b - a) * t; }
double wrapAngle(double a) { return std::atan2(std::sin(a), std::cos(a)); }
} // namespace

Game::Game(Audio* audio, std::string bestPath)
    : audio_(audio), bestPath_(std::move(bestPath)), rng_(std::random_device{}()) {
  std::ifstream in(bestPath_);
  if (in) in >> best;
  resetFlight();
  updateBasis();
}

double Game::rnd(double a, double b) {
  return std::uniform_real_distribution<double>(a, b)(rng_);
}

double Game::baseSpeed() const { return std::min(70.0 + (level() - 1) * 7.0, 150.0); }

// ---------------------------------------------------------------- rings

Ring Game::makeRing(const Ring& prev) {
  double yaw = prev.yaw + rnd(-0.65, 0.65);
  double d = 200 + baseSpeed() * 1.8 + rnd(0, 90);
  double x = prev.x + std::sin(yaw) * d, z = prev.z + std::cos(yaw) * d;
  // keep the hoop clear of the ground, and the path from the last ring clear too
  double rx = std::cos(yaw), rz = -std::sin(yaw), groundMax = 0, path = 0;
  for (double s : {-1.0, -0.5, 0.0, 0.5, 1.0})
    groundMax = std::max(groundMax, terrain::ground(x + rx * s * RING_R * 1.4, z + rz * s * RING_R * 1.4));
  for (int i = 1; i < 10; i++) {
    double k = i / 10.0;
    path = std::max(path, terrain::ground(lerp(prev.x, x, k), lerp(prev.z, z, k)));
  }
  double y = std::max({groundMax + RING_R + rnd(10, 55), path + 22, 24.0});
  return Ring{x, std::min(y, 640.0), z, yaw};
}

void Game::advanceRing() {
  rings.pop_front();
  rings.push_back(makeRing(rings.back()));
}

void Game::resetFlight() {
  // spawn over open water / lowland so the first seconds are calm
  double sx = 0, sz = 0;
  for (int i = 0; i < 200; i++) {
    double x = rnd(-20000, 20000), z = rnd(-20000, 20000);
    bool ok = true;
    for (int k = 0; k < 6 && ok; k++)
      if (terrain::ground(x, z + k * 60) > 40) ok = false;
    if (ok) { sx = x; sz = z; break; }
  }
  pos = {sx, 110, sz};
  yaw = pitch = roll = 0;
  speed = 70;
  rings.clear();
  Ring prev{pos.x, pos.y, pos.z, 0};
  for (int i = 0; i < RING_COUNT; i++) {
    rings.push_back(makeRing(prev));
    prev = rings.back();
  }
}

// ---------------------------------------------------------------- lifecycle

void Game::start() {
  ringsPassed = combo = 0;
  score = dist = 0;
  timeLeft = 20;
  energy = 1;
  flash = shake = 0;
  toastT = 0;
  pendingT_ = -1;
  resetFlight();
  mode = Mode::Playing;
  paused = false;
  audio_->setPaused(false);
}

void Game::togglePause() {
  if (mode != Mode::Playing) return;
  paused = !paused;
  audio_->setPaused(paused);
}

void Game::toast(const std::string& text) {
  toastText = text;
  toastT = 1.1;
}

void Game::crash() {
  if (mode != Mode::Playing) return;
  mode = Mode::Crashing;
  crashT = 0;
  flash = 0.85;
  shake = 1;
  warning = false;
  audio_->crash();
}

void Game::endGame(const char* reason) {
  mode = Mode::Over;
  warning = false;
  overTitle = reason;
  int s = int(score);
  newBest = s > best && s > 0;
  if (s > best) {
    best = s;
    std::ofstream out(bestPath_);
    if (out) out << best;
  }
}

// ---------------------------------------------------------------- flight

void Game::updateBasis() {
  double cp = std::cos(pitch), sp = std::sin(pitch), cy = std::cos(yaw), sy = std::sin(yaw);
  Vec3 f{sy * cp, sp, cy * cp};
  Vec3 r0{cy, 0, -sy}; // cross(worldUp, f), normalised
  Vec3 u0{f.y * r0.z - f.z * r0.y, f.z * r0.x - f.x * r0.z, f.x * r0.y - f.y * r0.x};
  double cr = std::cos(roll * 0.7), sr = std::sin(roll * 0.7);
  fwd = f;
  right = {r0.x * cr - u0.x * sr, r0.y * cr - u0.y * sr, r0.z * cr - u0.z * sr};
  up = {u0.x * cr + r0.x * sr, u0.y * cr + r0.y * sr, u0.z * cr + r0.z * sr};
}

void Game::steer(double dt, const Controls& c) {
  double y = invert ? -c.steerY : c.steerY;
  double k = std::min(1.0, dt * 8);
  inX_ = lerp(inX_, clampd(c.steerX, -1, 1), k);
  inY_ = lerp(inY_, clampd(y, -1, 1), k);
  inBoost_ = c.boost;
}

void Game::autopilot() {
  const Ring& t = rings.front();
  double dx = t.x - pos.x, dz = t.z - pos.z, dy = t.y - pos.y;
  inX_ = clampd(wrapAngle(std::atan2(dx, dz) - yaw) * 2.2, -1, 1);
  inY_ = clampd((std::atan2(dy, std::hypot(dx, dz)) - pitch) * 3, -1, 1);
  if (pos.y - terrain::ground(pos.x + fwd.x * 80, pos.z + fwd.z * 80) < 45) inY_ = 1;
  inBoost_ = false;
}

Vec3 Game::fly(double dt) {
  roll = lerp(roll, inX_ * 1.05, std::min(1.0, dt * 3.5));
  yaw += roll * 1.05 * dt;
  pitch += inY_ * 1.3 * dt;
  if (std::abs(inY_) < 0.05) pitch *= 1 - std::min(1.0, dt * 0.6); // gentle auto-level
  if (pos.y > 720) pitch = std::min(pitch, -0.05);                 // thin-air ceiling
  pitch = clampd(pitch, -1.15, 1.15);

  boosting = inBoost_ && energy > 0.02 && mode == Mode::Playing;
  energy = boosting ? std::max(0.0, energy - dt * 0.28) : std::min(1.0, energy + dt * 0.07);

  double target = baseSpeed() * (boosting ? 1.65 : 1.0);
  speed += -std::sin(pitch) * 30 * dt; // diving speeds you up
  speed = lerp(speed, target, std::min(1.0, dt * (boosting ? 1.6 : 0.6)));
  speed = clampd(speed, 35, 240);

  updateBasis();
  Vec3 prev = pos;
  pos.x += fwd.x * speed * dt;
  pos.y += fwd.y * speed * dt;
  pos.z += fwd.z * speed * dt;
  return prev;
}

void Game::checkRings(Vec3 prev) {
  const Ring ring = rings.front();
  Vec3 n{std::sin(ring.yaw), 0, std::cos(ring.yaw)}, c{ring.x, ring.y, ring.z};
  double d0 = dot(prev - c, n), d1 = dot(pos - c, n);
  bool playing = mode == Mode::Playing;

  if (d0 < 0 && d1 >= 0) {
    // where did we cross the ring's plane?
    double k = d0 / (d0 - d1);
    Vec3 hit{lerp(prev.x, pos.x, k) - c.x, lerp(prev.y, pos.y, k) - c.y, lerp(prev.z, pos.z, k) - c.z};
    double along = dot(hit, n);
    double radial = std::hypot(hit.x - n.x * along, hit.y, hit.z - n.z * along);
    if (radial < RING_R - RING_T * 0.3) {
      if (playing) {
        combo++;
        ringsPassed++;
        timeLeft = std::min(timeLeft + std::max(3.2, 7 - (level() - 1) * 0.35), 60.0);
        score += 100.0 * combo;
        energy = std::min(1.0, energy + 0.25);
        audio_->ring(combo - 1);
        toast("+" + std::to_string(100 * combo) + (combo > 1 ? "  *" + std::to_string(combo) : ""));
        if (ringsPassed % 5 == 0) {
          pendingToast_ = "LEVEL " + std::to_string(level());
          pendingT_ = 0.7;
        }
      }
    } else if (playing) {
      combo = 0;
      audio_->miss();
      toast("MISSED");
    }
    advanceRing();
  } else if (d1 > 40 || std::hypot(pos.x - c.x, pos.z - c.z) > 1800) {
    // flew past without crossing (went around it): skip it
    if (playing) {
      combo = 0;
      audio_->miss();
      toast("MISSED");
    }
    advanceRing();
  }
}

// ---------------------------------------------------------------- frame

void Game::update(double dt, const Controls& c) {
  if (paused) return;
  clock += dt;
  tod = std::fmod(tod + dt / 300, 1.0); // a full day every five minutes

  if (mode == Mode::Playing) {
    if (autoplay) autopilot(); else steer(dt, c);
    Vec3 prev = fly(dt);
    dist += speed * dt;
    score += speed * dt * 0.05;
    timeLeft -= dt;
    checkRings(prev);
    double g = terrain::height(pos.x, pos.z);
    if (pos.y < std::max(g, 0.0) + 1.5) {
      crash();
    } else if (timeLeft <= 0) {
      timeLeft = 0;
      endGame("OUT OF TIME");
    } else {
      // ground proximity warning
      double ahead = terrain::ground(pos.x + fwd.x * speed * 1.5, pos.z + fwd.z * speed * 1.5);
      warning = pos.y - std::max({g, ahead, 0.0}) < 28 && fwd.y < 0.1;
      if (warning && (warnT_ -= dt) <= 0) {
        audio_->warn();
        warnT_ = 0.4;
      }
    }
    audio_->wind(speed, true);
  } else if (mode == Mode::Crashing) {
    crashT += dt;
    if (crashT > 1.3) endGame("CRASHED");
  } else {
    // title / game over: the world keeps flying by on autopilot
    autopilot();
    Vec3 prev = fly(dt);
    checkRings(prev);
    double g = terrain::ground(pos.x, pos.z);
    if (pos.y < g + 8) {
      pos.y = g + 60;
      pitch = 0.3;
    }
    audio_->wind(speed, false);
  }

  flash = std::max(0.0, flash - dt * 1.2);
  shake = std::max(0.0, shake - dt * 1.5);
  if (toastT > 0) toastT -= dt;
  if (pendingT_ > 0 && (pendingT_ -= dt) <= 0) toast(pendingToast_);
}
