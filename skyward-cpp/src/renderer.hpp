// Draws the world into an off-screen framebuffer at an adaptive fraction of
// the window resolution, scales it up to the window, then offers a simple
// batched 2D layer (coloured triangles + a bitmap font) for the HUD.
#pragma once
#include "gl.hpp"

#include <string>
#include <vector>

class Game;

struct Color {
  float r, g, b, a;
};

enum class Align { Left, Center, Right };

class Renderer {
public:
  void init();
  void renderWorld(const Game& game, int width, int height, float scale);

  // ---- 2D layer, coordinates in drawable pixels, origin top-left ----
  void begin2D(int width, int height);
  void tri(float x0, float y0, float x1, float y1, float x2, float y2, Color c);
  void tri(float x0, float y0, Color c0, float x1, float y1, Color c1, float x2, float y2, Color c2);
  void rect(float x, float y, float w, float h, Color c);
  void line(float x0, float y0, float x1, float y1, float width, Color c);
  void disc(float x, float y, float r, Color c);
  void glow(float x, float y, float r, Color inner); // fades to transparent
  void circle(float x, float y, float r, float width, Color c);
  // px = size of one font pixel; returns the text width
  float text(const std::string& s, float x, float y, float px, Color c, Align align = Align::Left,
             bool shadow = true);
  static float textWidth(const std::string& s, float px);
  void end2D();

private:
  void ensureTarget(int w, int h);

  GLuint worldProg_ = 0, hudProg_ = 0, emptyVao_ = 0, hudVao_ = 0, hudVbo_ = 0;
  GLuint noiseTex_ = 0, fbo_ = 0, fboTex_ = 0;
  int fboW_ = 0, fboH_ = 0, screenW_ = 0, screenH_ = 0;
  std::vector<float> verts_;

  struct {
    GLint res, camPos, camRight, camUp, camFwd, fov, time, night, flash;
    GLint sun, sunCol, light, lightCol, skyTop, skyHor, rings, ringState, noise;
  } u_{};
  GLint uScreen_ = -1;
};
