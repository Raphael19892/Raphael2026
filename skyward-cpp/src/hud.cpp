#include "hud.hpp"

#include "game.hpp"
#include "renderer.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
#include <string>

namespace {
const Color WHITE{1, 1, 1, 1};
const Color DIM{1, 1, 1, 0.7f};
const Color GOLD{1.0f, 0.82f, 0.34f, 1};
const Color RED{1.0f, 0.35f, 0.3f, 1};
const Color CYAN{0.22f, 0.82f, 1.0f, 1};

std::string withCommas(long long v) {
  std::string s = std::to_string(v), out;
  int n = 0;
  for (auto it = s.rbegin(); it != s.rend(); ++it) {
    if (n && n % 3 == 0 && *it != '-') out.insert(out.begin(), ',');
    out.insert(out.begin(), *it);
    n++;
  }
  return out;
}

std::string fixed(double v, int digits) {
  char buf[32];
  std::snprintf(buf, sizeof buf, "%.*f", digits, v);
  return buf;
}

// Rotate + translate helper for the glider.
struct Xf {
  float cx, cy, c, s, scale;
  void apply(float x, float y, float& ox, float& oy) const {
    x *= scale;
    y *= scale;
    ox = cx + x * c - y * s;
    oy = cy + x * s + y * c;
  }
};

void polyFan(Renderer& r, const Xf& xf, const float* pts, int n, Color col) {
  float x0, y0;
  xf.apply(pts[0], pts[1], x0, y0);
  for (int i = 1; i + 1 < n; i++) {
    float x1, y1, x2, y2;
    xf.apply(pts[i * 2], pts[i * 2 + 1], x1, y1);
    xf.apply(pts[i * 2 + 2], pts[i * 2 + 3], x2, y2);
    r.tri(x0, y0, x1, y1, x2, y2, col);
  }
}

void drawGlider(Renderer& r, const Game& g, float W, float H) {
  float s = std::min(W, H) * 0.075f;
  float gx = W / 2, gy = H * 0.64f - float(g.pitch) * 18 * H / 720;
  float a = float(g.roll) * 0.35f;
  Xf xf{gx, gy, std::cos(a), std::sin(a), s};

  if (g.boosting) {
    float x, y;
    xf.apply(0, 0.25f, x, y);
    r.glow(x, y, s * 0.9f, Color{0.47f, 0.9f, 1.0f, 0.9f});
  }
  // drop shadow, then the wing (fan from the nose works for this outline)
  const float wing[] = {0, -0.55f, 1.25f, 0.28f, 1.18f, 0.38f, 0.18f, 0.22f, 0, 0.34f,
                        -0.18f, 0.22f, -1.18f, 0.38f, -1.25f, 0.28f};
  Xf shadow = xf;
  shadow.cy += s * 0.08f;
  polyFan(r, shadow, wing, 8, Color{0, 0, 0, 0.25f});
  polyFan(r, xf, wing, 8, Color{0.96f, 0.97f, 0.98f, 1});

  // shade the lower wing to suggest the bank
  float side = g.roll > 0 ? 1.0f : -1.0f;
  const float half[] = {0, -0.55f, side * 1.25f, 0.28f, side * 1.18f, 0.38f, side * 0.18f, 0.22f, 0, 0.34f};
  polyFan(r, xf, half, 5, Color{0.08f, 0.16f, 0.27f, 0.18f});

  // cyan trim and canopy
  float x0, y0, x1, y1;
  for (float sd : {1.0f, -1.0f}) {
    xf.apply(sd * 0.35f, 0.24f, x0, y0);
    xf.apply(sd * 1.15f, 0.36f, x1, y1);
    r.line(x0, y0, x1, y1, std::max(1.5f, s * 0.035f), CYAN);
  }
  const int n = 20;
  float cx, cy;
  xf.apply(0, -0.12f, cx, cy);
  for (int i = 0; i < n; i++) {
    float t0 = float(i) / n * 6.2831853f, t1 = float(i + 1) / n * 6.2831853f;
    float ax, ay, bx, by;
    xf.apply(std::cos(t0) * 0.07f, -0.12f + std::sin(t0) * 0.2f, ax, ay);
    xf.apply(std::cos(t1) * 0.07f, -0.12f + std::sin(t1) * 0.2f, bx, by);
    r.tri(cx, cy, ax, ay, bx, by, Color{0.11f, 0.17f, 0.24f, 1});
  }
}

void drawRingPointer(Renderer& r, const Game& g, float W, float H, float k) {
  const Ring& t = g.rings.front();
  Vec3 v{t.x - g.pos.x, t.y - g.pos.y, t.z - g.pos.z};
  double z = dot(v, g.fwd), x = dot(v, g.right), y = dot(v, g.up);
  float sx = float(W / 2 + (x / z) * FOV * H / 2), sy = float(H / 2 - (y / z) * FOV * H / 2);
  float margin = 60 * k;
  bool onScreen = z > 0 && sx > margin && sx < W - margin && sy > margin && sy < H - margin;
  if (onScreen) {
    double dist = std::sqrt(dot(v, v));
    float lift = float(RING_R / z * FOV * H / 2) + 14 * k;
    r.text(std::to_string(int(dist)) + " M", sx, sy - lift - 7 * 1.6f * k, 1.6f * k, Color{1, 1, 1, 0.85f},
           Align::Center);
    return;
  }
  float dx = sx - W / 2, dy = sy - H / 2;
  if (z <= 0) { dx = -dx; dy = -dy; }
  float ang = std::atan2(dy, dx), R = std::min(W, H) * 0.36f;
  float ax = W / 2 + std::cos(ang) * R, ay = H / 2 + std::sin(ang) * R;
  Xf xf{ax, ay, std::cos(ang), std::sin(ang), k};
  const float arrow[] = {16, 0, -8, -11, -3, 0, -8, 11};
  float p[8];
  for (int i = 0; i < 4; i++) xf.apply(arrow[i * 2], arrow[i * 2 + 1], p[i * 2], p[i * 2 + 1]);
  Color c{1.0f, 0.82f, 0.34f, 0.95f};
  r.tri(p[0], p[1], p[2], p[3], p[4], p[5], c);
  r.tri(p[0], p[1], p[4], p[5], p[6], p[7], c);
}

void panelShade(Renderer& r, float W, float H, float alpha) {
  r.rect(0, 0, W, H, Color{0, 0, 0, alpha});
}

void drawTitle(Renderer& r, const Game& g, float W, float H, float k, bool gamepad) {
  panelShade(r, W, H, 0.22f);
  float big = std::min(W / 52.0f, 13 * k);
  float y = H * 0.24f;
  r.text("SKYWARD", W / 2, y, big, WHITE, Align::Center);
  y += 7 * big + 20 * k;
  r.text("GLIDE THROUGH AN ENDLESS WORLD", W / 2, y, 1.8f * k, Color{1, 1, 1, 0.85f}, Align::Center);
  y += 50 * k;
  float pulse = 0.75f + 0.25f * std::sin(float(g.clock) * 3);
  std::string go = gamepad ? "PRESS A, SPACE OR CLICK TO FLY" : "PRESS SPACE OR CLICK TO FLY";
  float bw = Renderer::textWidth(go, 2.6f * k) + 60 * k, bh = 7 * 2.6f * k + 34 * k;
  r.rect(W / 2 - bw / 2, y, bw, bh, Color{1, 1, 1, 0.92f * pulse});
  r.text(go, W / 2, y + 17 * k, 2.6f * k, Color{0.06f, 0.12f, 0.19f, 1}, Align::Center, false);
  y += bh + 40 * k;
  const char* help[] = {"WASD / ARROWS / MOUSE DRAG / LEFT STICK TO STEER",
                        "SPACE, SHIFT, RIGHT MOUSE OR RIGHT TRIGGER TO BOOST",
                        "FLY THROUGH THE GOLD RINGS TO GAIN TIME",
                        "P PAUSE   M SOUND   I INVERT PITCH   F11 FULLSCREEN"};
  for (const char* line : help) {
    r.text(line, W / 2, y, 1.6f * k, Color{1, 1, 1, 0.8f}, Align::Center);
    y += 24 * k;
  }
  if (g.best > 0) r.text("BEST " + withCommas(g.best), W / 2, y + 16 * k, 2 * k, GOLD, Align::Center);
}

void drawOver(Renderer& r, const Game& g, float W, float H, float k) {
  panelShade(r, W, H, 0.35f);
  float y = H * 0.24f;
  r.text(g.overTitle, W / 2, y, 7 * k, WHITE, Align::Center);
  y += 7 * 7 * k + 18 * k;
  if (g.newBest) r.text("NEW BEST", W / 2, y, 2.6f * k, GOLD, Align::Center);
  y += 40 * k;
  struct Row { const char* label; std::string value; } rows[] = {
      {"SCORE", withCommas((long long)g.score)},
      {"RINGS", std::to_string(g.ringsPassed)},
      {"DISTANCE", fixed(g.dist / 1000, 2) + " KM"},
      {"BEST", withCommas(g.best)},
  };
  for (auto& row : rows) {
    r.text(row.label, W / 2 - 14 * k, y, 2.4f * k, DIM, Align::Right);
    r.text(row.value, W / 2 + 14 * k, y, 2.4f * k, WHITE, Align::Left);
    y += 34 * k;
  }
  y += 24 * k;
  float pulse = 0.75f + 0.25f * std::sin(float(g.clock) * 3);
  std::string go = "SPACE OR CLICK TO FLY AGAIN";
  float bw = Renderer::textWidth(go, 2.4f * k) + 56 * k, bh = 7 * 2.4f * k + 30 * k;
  r.rect(W / 2 - bw / 2, y, bw, bh, Color{1, 1, 1, 0.92f * pulse});
  r.text(go, W / 2, y + 15 * k, 2.4f * k, Color{0.06f, 0.12f, 0.19f, 1}, Align::Center, false);
}

void drawReadouts(Renderer& r, const Game& g, float W, float H, float k) {
  float m = 20 * k, lab = 1.6f * k, val = 4 * k;
  // score + combo (left)
  r.text("SCORE", m, m, lab, DIM);
  r.text(withCommas((long long)g.score), m, m + 16 * k, val, WHITE);
  if (g.combo > 1) r.text("COMBO *" + std::to_string(g.combo), m, m + 52 * k, 2 * k, GOLD);
  // time (centre)
  bool low = g.timeLeft < 5;
  float tv = 6.5f * k * (low ? 1.0f + 0.08f * std::sin(float(g.clock) * 14) : 1.0f);
  r.text("TIME", W / 2, m, lab, DIM, Align::Center);
  r.text(fixed(std::max(0.0, g.timeLeft), 1), W / 2, m + 16 * k, tv, low ? RED : WHITE, Align::Center);
  // speed + altitude (right)
  r.text("SPEED", W - m, m, lab, DIM, Align::Right);
  r.text(std::to_string(int(g.speed * 3.6)) + " KM/H", W - m, m + 16 * k, val, WHITE, Align::Right);
  r.text("ALT " + std::to_string(int(g.pos.y)) + " M", W - m, m + 52 * k, lab, DIM, Align::Right);
  // energy bar
  float bw = std::min(260 * k, W * 0.5f), bh = 8 * k, bx = W / 2 - bw / 2, by = H - m - bh;
  r.rect(bx, by, bw, bh, Color{1, 1, 1, 0.18f});
  float e = float(g.energy) * bw;
  r.tri(bx, by, CYAN, bx + e, by, Color{0.54f, 1.0f, 0.82f, 1}, bx + e, by + bh, Color{0.54f, 1.0f, 0.82f, 1});
  r.tri(bx, by, CYAN, bx + e, by + bh, Color{0.54f, 1.0f, 0.82f, 1}, bx, by + bh, CYAN);
}
} // namespace

void drawHud(Renderer& r, const Game& g, const PadState& pad, int width, int height, bool soundOn,
             bool gamepad) {
  const float W = float(width), H = float(height), k = H / 720.0f;
  r.begin2D(width, height);
  using M = Game::Mode;

  if (g.mode == M::Playing || g.mode == M::Crashing) {
    if (g.boosting) {
      static std::mt19937 rng(3);
      std::uniform_real_distribution<float> u(0, 1);
      for (int i = 0; i < 26; i++) {
        float a = u(rng) * 6.2831853f, r0 = std::min(W, H) * (0.35f + u(rng) * 0.4f);
        float len = (40 + u(rng) * 90) * k;
        r.line(W / 2 + std::cos(a) * r0, H / 2 + std::sin(a) * r0, W / 2 + std::cos(a) * (r0 + len),
               H / 2 + std::sin(a) * (r0 + len), 1.5f * k, Color{1, 1, 1, 0.35f});
      }
    }
    if (g.mode == M::Playing) drawRingPointer(r, g, W, H, k);
    if (g.mode == M::Playing || g.crashT < 0.15) drawGlider(r, g, W, H);
    drawReadouts(r, g, W, H, k);

    if (g.warning && std::sin(g.clock * 16) > 0)
      r.text("PULL UP", W / 2, H * 0.34f, 3.2f * k, RED, Align::Center);
    if (g.toastT > 0) {
      float a = std::min(1.0f, float(g.toastT) / 0.3f);
      float sc = 4.2f * k * (1.0f + 0.15f * std::max(0.0f, float(g.toastT) - 0.9f) / 0.2f);
      r.text(g.toastText, W / 2, H * 0.22f, sc, Color{GOLD.r, GOLD.g, GOLD.b, a}, Align::Center);
    }
    if (pad.active) {
      r.circle(pad.ox, pad.oy, pad.radius, 2 * k, Color{1, 1, 1, 0.45f});
      float dx = std::clamp(pad.x - pad.ox, -pad.radius, pad.radius);
      float dy = std::clamp(pad.y - pad.oy, -pad.radius, pad.radius);
      r.disc(pad.ox + dx, pad.oy + dy, 22 * k, Color{1, 1, 1, 0.55f});
    }
    if (g.paused) {
      panelShade(r, W, H, 0.4f);
      r.text("PAUSED", W / 2, H * 0.42f, 7 * k, WHITE, Align::Center);
      r.text("PRESS P OR CLICK TO CONTINUE", W / 2, H * 0.42f + 70 * k, 2 * k, DIM, Align::Center);
    }
  } else if (g.mode == M::Title) {
    drawTitle(r, g, W, H, k, gamepad);
  } else {
    drawOver(r, g, W, H, k);
  }

  r.text(soundOn ? "SOUND ON (M)" : "SOUND OFF (M)", W - 14 * k, H - 24 * k, 1.4f * k,
         Color{1, 1, 1, 0.55f}, Align::Right);
  r.end2D();
}
