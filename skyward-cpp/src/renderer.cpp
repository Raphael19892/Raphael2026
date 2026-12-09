#include "renderer.hpp"

#include "font.hpp"
#include "game.hpp"
#include "shaders.hpp"
#include "terrain.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <random>
#include <stdexcept>

namespace {
using Col3 = std::array<float, 3>;

float smooth(float a, float b, float x) {
  float t = std::clamp((x - a) / (b - a), 0.0f, 1.0f);
  return t * t * (3 - 2 * t);
}
Col3 mix(const Col3& a, const Col3& b, float t) {
  return {a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t};
}

// Sky colours keyed on the sun's height: sunY, top, horizon, sun colour.
struct SkyKey {
  float sunY;
  Col3 top, hor, sun;
};
const SkyKey SKY_KEYS[] = {
    {-0.30f, {0.004f, 0.007f, 0.02f}, {0.012f, 0.02f, 0.045f}, {0, 0, 0}},
    {-0.06f, {0.03f, 0.05f, 0.14f}, {0.25f, 0.15f, 0.17f}, {0.3f, 0.08f, 0.04f}},
    {0.04f, {0.10f, 0.17f, 0.38f}, {0.95f, 0.48f, 0.22f}, {1.7f, 0.65f, 0.25f}},
    {0.25f, {0.13f, 0.30f, 0.72f}, {0.62f, 0.70f, 0.85f}, {2.2f, 1.8f, 1.3f}},
    {0.70f, {0.12f, 0.33f, 0.85f}, {0.58f, 0.74f, 0.96f}, {2.4f, 2.2f, 1.9f}},
};

SkyKey skyAt(float sy) {
  const int n = int(std::size(SKY_KEYS));
  if (sy <= SKY_KEYS[0].sunY) return SKY_KEYS[0];
  for (int i = 1; i < n; i++) {
    const SkyKey &a = SKY_KEYS[i - 1], &b = SKY_KEYS[i];
    if (sy <= b.sunY) {
      float t = smooth(a.sunY, b.sunY, sy);
      return {sy, mix(a.top, b.top, t), mix(a.hor, b.hor, t), mix(a.sun, b.sun, t)};
    }
  }
  return SKY_KEYS[n - 1];
}
} // namespace

void Renderer::init() {
  worldProg_ = gl::makeProgram(shaders::worldVertex, shaders::worldFragment);
  hudProg_ = gl::makeProgram(shaders::hudVertex, shaders::hudFragment);

  gl::UseProgram(worldProg_);
  auto L = [&](const char* n) { return gl::GetUniformLocation(worldProg_, n); };
  u_ = {L("uRes"),  L("uCamPos"), L("uCamRight"), L("uCamUp"),  L("uCamFwd"),  L("uFov"),
        L("uTime"), L("uNight"),  L("uFlash"),    L("uSun"),    L("uSunCol"),  L("uLight"),
        L("uLightCol"), L("uSkyTop"), L("uSkyHor"), L("uRings"), L("uRingState"), L("uNoise")};
  gl::Uniform1i(u_.noise, 0);
  uScreen_ = gl::GetUniformLocation(hudProg_, "uScreen");

  gl::GenVertexArrays(1, &emptyVao_);

  // noise lattice, fetched exactly with texelFetch
  glGenTextures(1, &noiseTex_);
  glBindTexture(GL_TEXTURE_2D, noiseTex_);
  glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
  glTexImage2D(GL_TEXTURE_2D, 0, GL_R8, terrain::SIZE, terrain::SIZE, 0, GL_RED, GL_UNSIGNED_BYTE,
               terrain::lattice());
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);

  gl::GenFramebuffers(1, &fbo_);
  glGenTextures(1, &fboTex_);

  gl::GenVertexArrays(1, &hudVao_);
  gl::GenBuffers(1, &hudVbo_);
  gl::BindVertexArray(hudVao_);
  gl::BindBuffer(GL_ARRAY_BUFFER, hudVbo_);
  gl::EnableVertexAttribArray(0);
  gl::VertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 6 * sizeof(float), nullptr);
  gl::EnableVertexAttribArray(1);
  gl::VertexAttribPointer(1, 4, GL_FLOAT, GL_FALSE, 6 * sizeof(float),
                          reinterpret_cast<void*>(2 * sizeof(float)));
}

void Renderer::ensureTarget(int w, int h) {
  if (w == fboW_ && h == fboH_) return;
  fboW_ = w;
  fboH_ = h;
  glBindTexture(GL_TEXTURE_2D, fboTex_);
  glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, nullptr);
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
  glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
  gl::BindFramebuffer(GL_FRAMEBUFFER, fbo_);
  gl::FramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, fboTex_, 0);
  if (gl::CheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE)
    throw std::runtime_error("framebuffer incomplete");
}

void Renderer::renderWorld(const Game& g, int width, int height, float scale) {
  int w = std::max(64, int(width * scale)), h = std::max(36, int(height * scale));
  ensureTarget(w, h);
  gl::BindFramebuffer(GL_FRAMEBUFFER, fbo_);
  glViewport(0, 0, w, h);
  glDisable(GL_BLEND);

  // sun, moon and the sky palette for this time of day
  float a = float((g.tod - 0.25) * 2 * 3.14159265358979);
  Col3 sun{std::cos(a) * 0.8f, std::sin(a) * 0.85f, 0.45f};
  float sl = std::sqrt(sun[0] * sun[0] + sun[1] * sun[1] + sun[2] * sun[2]);
  for (auto& v : sun) v /= sl;
  SkyKey sk = skyAt(sun[1]);
  float night = smooth(0.02f, -0.2f, sun[1]);
  Col3 light = sun, lightCol;
  if (sun[1] > 0) {
    float d = smooth(-0.04f, 0.12f, sun[1]);
    lightCol = {sk.sun[0] * d, sk.sun[1] * d, sk.sun[2] * d};
  } else {
    light = {-sun[0], -sun[1], -sun[2]}; // moonlight
    float m = smooth(0.0f, -0.12f, sun[1]);
    lightCol = {0.16f * m, 0.2f * m, 0.32f * m};
  }

  static std::mt19937 shakeRng(7);
  std::uniform_real_distribution<float> jitter(-0.5f, 0.5f);
  float sh = float(g.shake) * 2.5f;
  float cam[3] = {float(g.pos.x) + jitter(shakeRng) * sh, float(g.pos.y) + jitter(shakeRng) * sh,
                  float(g.pos.z) + jitter(shakeRng) * sh};
  float r[3] = {float(g.right.x), float(g.right.y), float(g.right.z)};
  float u[3] = {float(g.up.x), float(g.up.y), float(g.up.z)};
  float f[3] = {float(g.fwd.x), float(g.fwd.y), float(g.fwd.z)};

  float rings[RING_COUNT * 4] = {}, states[RING_COUNT] = {};
  for (int i = 0; i < RING_COUNT && i < int(g.rings.size()); i++) {
    const Ring& ring = g.rings[i];
    rings[i * 4 + 0] = float(ring.x);
    rings[i * 4 + 1] = float(ring.y);
    rings[i * 4 + 2] = float(ring.z);
    rings[i * 4 + 3] = float(ring.yaw);
    states[i] = i == 0 ? 2.0f : 1.0f;
  }

  gl::UseProgram(worldProg_);
  gl::Uniform2f(u_.res, float(w), float(h));
  gl::Uniform3fv(u_.camPos, 1, cam);
  gl::Uniform3fv(u_.camRight, 1, r);
  gl::Uniform3fv(u_.camUp, 1, u);
  gl::Uniform3fv(u_.camFwd, 1, f);
  gl::Uniform1f(u_.fov, float(FOV));
  gl::Uniform1f(u_.time, float(g.clock));
  gl::Uniform1f(u_.night, night);
  gl::Uniform1f(u_.flash, float(g.flash));
  gl::Uniform3fv(u_.sun, 1, sun.data());
  gl::Uniform3fv(u_.sunCol, 1, sk.sun.data());
  gl::Uniform3fv(u_.light, 1, light.data());
  gl::Uniform3fv(u_.lightCol, 1, lightCol.data());
  gl::Uniform3fv(u_.skyTop, 1, sk.top.data());
  gl::Uniform3fv(u_.skyHor, 1, sk.hor.data());
  gl::Uniform4fv(u_.rings, RING_COUNT, rings);
  gl::Uniform1fv(u_.ringState, RING_COUNT, states);
  gl::ActiveTexture(GL_TEXTURE0);
  glBindTexture(GL_TEXTURE_2D, noiseTex_);
  gl::BindVertexArray(emptyVao_);
  glDrawArrays(GL_TRIANGLES, 0, 3);

  // upscale to the window
  gl::BindFramebuffer(GL_READ_FRAMEBUFFER, fbo_);
  gl::BindFramebuffer(GL_DRAW_FRAMEBUFFER, 0);
  gl::BlitFramebuffer(0, 0, w, h, 0, 0, width, height, GL_COLOR_BUFFER_BIT, GL_LINEAR);
  gl::BindFramebuffer(GL_FRAMEBUFFER, 0);
}

// ------------------------------------------------------------------ 2D layer

void Renderer::begin2D(int width, int height) {
  screenW_ = width;
  screenH_ = height;
  verts_.clear();
}

void Renderer::tri(float x0, float y0, Color c0, float x1, float y1, Color c1, float x2, float y2,
                   Color c2) {
  verts_.insert(verts_.end(), {x0, y0, c0.r, c0.g, c0.b, c0.a, x1, y1, c1.r, c1.g, c1.b, c1.a,
                               x2, y2, c2.r, c2.g, c2.b, c2.a});
}

void Renderer::tri(float x0, float y0, float x1, float y1, float x2, float y2, Color c) {
  tri(x0, y0, c, x1, y1, c, x2, y2, c);
}

void Renderer::rect(float x, float y, float w, float h, Color c) {
  tri(x, y, x + w, y, x + w, y + h, c);
  tri(x, y, x + w, y + h, x, y + h, c);
}

void Renderer::line(float x0, float y0, float x1, float y1, float width, Color c) {
  float dx = x1 - x0, dy = y1 - y0, len = std::hypot(dx, dy);
  if (len < 1e-4f) return;
  float nx = -dy / len * width * 0.5f, ny = dx / len * width * 0.5f;
  tri(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, c);
  tri(x0 + nx, y0 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny, c);
}

void Renderer::disc(float x, float y, float r, Color c) {
  const int n = 32;
  for (int i = 0; i < n; i++) {
    float a0 = float(i) / n * 6.2831853f, a1 = float(i + 1) / n * 6.2831853f;
    tri(x, y, x + std::cos(a0) * r, y + std::sin(a0) * r, x + std::cos(a1) * r, y + std::sin(a1) * r, c);
  }
}

void Renderer::glow(float x, float y, float r, Color inner) {
  Color outer{inner.r, inner.g, inner.b, 0};
  const int n = 32;
  for (int i = 0; i < n; i++) {
    float a0 = float(i) / n * 6.2831853f, a1 = float(i + 1) / n * 6.2831853f;
    tri(x, y, inner, x + std::cos(a0) * r, y + std::sin(a0) * r, outer, x + std::cos(a1) * r,
        y + std::sin(a1) * r, outer);
  }
}

void Renderer::circle(float x, float y, float r, float width, Color c) {
  const int n = 48;
  for (int i = 0; i < n; i++) {
    float a0 = float(i) / n * 6.2831853f, a1 = float(i + 1) / n * 6.2831853f;
    line(x + std::cos(a0) * r, y + std::sin(a0) * r, x + std::cos(a1) * r, y + std::sin(a1) * r, width, c);
  }
}

float Renderer::textWidth(const std::string& s, float px) {
  return s.empty() ? 0 : (float(s.size()) * 6 - 1) * px;
}

float Renderer::text(const std::string& s, float x, float y, float px, Color c, Align align,
                     bool shadow) {
  float w = textWidth(s, px);
  if (align == Align::Center) x -= w / 2;
  if (align == Align::Right) x -= w;
  auto draw = [&](float ox, float oy, Color col) {
    float cx = ox;
    for (char ch : s) {
      if (const uint8_t* rows = font::find(ch)) {
        for (int ry = 0; ry < 7; ry++)
          for (int rx = 0; rx < 5; rx++)
            if (rows[ry] & (0x10 >> rx)) rect(cx + rx * px, oy + ry * px, px, px, col);
      }
      cx += 6 * px;
    }
  };
  if (shadow) {
    float o = std::max(1.0f, px * 0.5f);
    draw(x + o, y + o, Color{0, 0, 0, 0.45f * c.a});
  }
  draw(x, y, c);
  return w;
}

void Renderer::end2D() {
  glViewport(0, 0, screenW_, screenH_);
  if (verts_.empty()) return;
  glEnable(GL_BLEND);
  glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
  gl::UseProgram(hudProg_);
  gl::Uniform2f(uScreen_, float(screenW_), float(screenH_));
  gl::BindVertexArray(hudVao_);
  gl::BindBuffer(GL_ARRAY_BUFFER, hudVbo_);
  gl::BufferData(GL_ARRAY_BUFFER, GLsizeiptr(verts_.size() * sizeof(float)), verts_.data(), GL_STREAM_DRAW);
  glDrawArrays(GL_TRIANGLES, 0, GLsizei(verts_.size() / 6));
}
