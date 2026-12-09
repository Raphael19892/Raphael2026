// SKYWARD — native C++ edition.
// An endless flight game over a procedurally generated world, rendered by a
// single ray-marching fragment shader. SDL2 for the window, input and audio;
// OpenGL 3.3 for drawing.

#include "audio.hpp"
#include "game.hpp"
#include "gl.hpp"
#include "hud.hpp"
#include "renderer.hpp"
#include "terrain.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <exception>
#include <string>
#include <vector>

namespace {
struct Options {
  double tod = -1;        // starting time of day (0..1), -1 = default
  bool play = false;      // skip the title screen
  bool autoplay = false;  // the autopilot flies during play
  int frames = 0;         // run this many fixed-step frames, then quit
  std::string shot;       // save a screenshot (BMP) of the last frame
  float scale = 0;        // fixed render scale (0 = adaptive)
  int width = 1280, height = 720;
  bool fullscreen = false;
};

void usage() {
  std::printf(
      "skyward [options]\n"
      "  --fullscreen         start in fullscreen\n"
      "  --size WxH           window size (default 1280x720)\n"
      "  --scale S            fixed render scale 0.25..1 (default: adaptive)\n"
      "  --tod T              start at time of day T (0.25 sunrise, 0.5 noon, 0.75 sunset)\n"
      "  --play               skip the title screen\n"
      "  --autoplay           let the autopilot fly (demo / testing)\n"
      "  --frames N           run N frames at a fixed 60 Hz step, then quit\n"
      "  --shot FILE.bmp      save the last frame to FILE.bmp\n");
}

Options parse(int argc, char** argv) {
  Options o;
  for (int i = 1; i < argc; i++) {
    std::string a = argv[i];
    auto next = [&]() -> const char* {
      if (i + 1 >= argc) { usage(); std::exit(1); }
      return argv[++i];
    };
    if (a == "--fullscreen") o.fullscreen = true;
    else if (a == "--size") std::sscanf(next(), "%dx%d", &o.width, &o.height);
    else if (a == "--scale") o.scale = float(std::atof(next()));
    else if (a == "--tod") o.tod = std::atof(next());
    else if (a == "--play") o.play = true;
    else if (a == "--autoplay") o.autoplay = o.play = true;
    else if (a == "--frames") o.frames = std::atoi(next());
    else if (a == "--shot") o.shot = next();
    else if (a == "-h" || a == "--help") { usage(); std::exit(0); }
    else { std::fprintf(stderr, "unknown option %s\n", a.c_str()); usage(); std::exit(1); }
  }
  return o;
}

bool saveScreenshot(const std::string& path, int w, int h) {
  std::vector<unsigned char> px(size_t(w) * h * 3), flipped(px.size());
  glPixelStorei(GL_PACK_ALIGNMENT, 1);
  glReadPixels(0, 0, w, h, GL_RGB, GL_UNSIGNED_BYTE, px.data());
  for (int y = 0; y < h; y++)
    std::memcpy(&flipped[size_t(y) * w * 3], &px[size_t(h - 1 - y) * w * 3], size_t(w) * 3);
  SDL_Surface* s = SDL_CreateRGBSurfaceWithFormatFrom(flipped.data(), w, h, 24, w * 3, SDL_PIXELFORMAT_RGB24);
  if (!s) return false;
  bool ok = SDL_SaveBMP(s, path.c_str()) == 0;
  SDL_FreeSurface(s);
  return ok;
}

double axis(SDL_GameController* pad, SDL_GameControllerAxis a) {
  double v = SDL_GameControllerGetAxis(pad, a) / 32767.0;
  const double dead = 0.15;
  if (std::abs(v) < dead) return 0;
  return std::clamp((v - std::copysign(dead, v)) / (1 - dead), -1.0, 1.0);
}
} // namespace

int main(int argc, char** argv) {
  Options opt = parse(argc, argv);

  if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_AUDIO | SDL_INIT_GAMECONTROLLER | SDL_INIT_EVENTS) != 0) {
    std::fprintf(stderr, "SDL_Init failed: %s\n", SDL_GetError());
    return 1;
  }
  SDL_GL_SetAttribute(SDL_GL_CONTEXT_MAJOR_VERSION, 3);
  SDL_GL_SetAttribute(SDL_GL_CONTEXT_MINOR_VERSION, 3);
  SDL_GL_SetAttribute(SDL_GL_CONTEXT_PROFILE_MASK, SDL_GL_CONTEXT_PROFILE_CORE);
#ifdef __APPLE__
  SDL_GL_SetAttribute(SDL_GL_CONTEXT_FLAGS, SDL_GL_CONTEXT_FORWARD_COMPATIBLE_FLAG);
#endif
  SDL_GL_SetAttribute(SDL_GL_DOUBLEBUFFER, 1);
  SDL_GL_SetAttribute(SDL_GL_DEPTH_SIZE, 0);

  Uint32 flags = SDL_WINDOW_OPENGL | SDL_WINDOW_RESIZABLE | SDL_WINDOW_ALLOW_HIGHDPI;
  if (opt.fullscreen) flags |= SDL_WINDOW_FULLSCREEN_DESKTOP;
  SDL_Window* window = SDL_CreateWindow("Skyward", SDL_WINDOWPOS_CENTERED, SDL_WINDOWPOS_CENTERED,
                                        opt.width, opt.height, flags);
  if (!window) {
    std::fprintf(stderr, "SDL_CreateWindow failed: %s\n", SDL_GetError());
    return 1;
  }
  SDL_GLContext ctx = SDL_GL_CreateContext(window);
  if (!ctx) {
    std::fprintf(stderr, "OpenGL 3.3 context failed: %s\n", SDL_GetError());
    return 1;
  }
  if (!gl::load()) return 1;
  if (SDL_GL_SetSwapInterval(-1) != 0) SDL_GL_SetSwapInterval(1); // adaptive vsync if possible

  terrain::init();
  Renderer renderer;
  try {
    renderer.init();
  } catch (const std::exception& e) {
    std::fprintf(stderr, "%s\n", e.what());
    return 1;
  }

  Audio audio;
  audio.init();

  std::string bestPath = "skyward_best.txt";
  if (char* pref = SDL_GetPrefPath("Raphael2026", "Skyward")) {
    bestPath = std::string(pref) + "best.txt";
    SDL_free(pref);
  }

  Game game(&audio, bestPath);
  if (opt.tod >= 0) game.tod = opt.tod;
  game.autoplay = opt.autoplay;
  if (opt.play) game.start();

  SDL_GameController* pad = nullptr;
  PadState padState;
  bool boostMouse = false, running = true;
  float scale = opt.scale > 0 ? opt.scale : 0.75f;
  double perfAcc = 0;
  int perfFrames = 0, frame = 0;
  Uint64 last = SDL_GetPerformanceCounter();
  const double freq = double(SDL_GetPerformanceFrequency());

  auto pixelRatio = [&]() {
    int ww, wh, dw, dh;
    SDL_GetWindowSize(window, &ww, &wh);
    SDL_GL_GetDrawableSize(window, &dw, &dh);
    return ww > 0 ? float(dw) / float(ww) : 1.0f;
  };
  auto startOrResume = [&]() {
    if (game.mode == Game::Mode::Title || game.mode == Game::Mode::Over) game.start();
  };

  while (running) {
    // ------------------------------------------------------------ events
    SDL_Event e;
    while (SDL_PollEvent(&e)) {
      switch (e.type) {
        case SDL_QUIT: running = false; break;
        case SDL_KEYDOWN: {
          if (e.key.repeat) break;
          SDL_Keycode k = e.key.keysym.sym;
          if (k == SDLK_p || k == SDLK_ESCAPE) game.togglePause();
          else if (k == SDLK_m) audio.setEnabled(!audio.enabled());
          else if (k == SDLK_i) {
            game.invert = !game.invert;
            game.toast(game.invert ? "PITCH INVERTED" : "PITCH NORMAL");
          } else if (k == SDLK_F11 || (k == SDLK_RETURN && (e.key.keysym.mod & KMOD_ALT))) {
            bool fs = SDL_GetWindowFlags(window) & SDL_WINDOW_FULLSCREEN_DESKTOP;
            SDL_SetWindowFullscreen(window, fs ? 0 : SDL_WINDOW_FULLSCREEN_DESKTOP);
          } else if (k == SDLK_SPACE || k == SDLK_RETURN) startOrResume();
          break;
        }
        case SDL_MOUSEBUTTONDOWN: {
          float pr = pixelRatio();
          if (e.button.button == SDL_BUTTON_RIGHT) boostMouse = true;
          if (e.button.button != SDL_BUTTON_LEFT) break;
          if (game.paused) game.togglePause();
          else if (game.mode == Game::Mode::Playing) {
            padState.active = true;
            padState.ox = padState.x = e.button.x * pr;
            padState.oy = padState.y = e.button.y * pr;
          }
          break;
        }
        case SDL_MOUSEBUTTONUP:
          if (e.button.button == SDL_BUTTON_RIGHT) boostMouse = false;
          if (e.button.button == SDL_BUTTON_LEFT) {
            if (!padState.active) startOrResume();
            padState.active = false;
          }
          break;
        case SDL_MOUSEMOTION:
          if (padState.active) {
            float pr = pixelRatio();
            padState.x = e.motion.x * pr;
            padState.y = e.motion.y * pr;
          }
          break;
        case SDL_CONTROLLERDEVICEADDED:
          if (!pad) pad = SDL_GameControllerOpen(e.cdevice.which);
          break;
        case SDL_CONTROLLERDEVICEREMOVED:
          if (pad && e.cdevice.which == SDL_JoystickInstanceID(SDL_GameControllerGetJoystick(pad))) {
            SDL_GameControllerClose(pad);
            pad = nullptr;
          }
          break;
        case SDL_CONTROLLERBUTTONDOWN:
          if (e.cbutton.button == SDL_CONTROLLER_BUTTON_START) game.togglePause();
          else if (e.cbutton.button == SDL_CONTROLLER_BUTTON_A) {
            if (game.paused) game.togglePause();
            else startOrResume();
          }
          break;
        case SDL_WINDOWEVENT:
          if (e.window.event == SDL_WINDOWEVENT_FOCUS_LOST && game.mode == Game::Mode::Playing && !game.paused &&
              opt.frames == 0)
            game.togglePause();
          break;
      }
    }

    // ------------------------------------------------------------ timing
    Uint64 now = SDL_GetPerformanceCounter();
    double dt = std::min(double(now - last) / freq, 0.05);
    last = now;
    if (opt.frames > 0) dt = 1.0 / 60.0;

    // ------------------------------------------------------------ input
    int dw, dh;
    SDL_GL_GetDrawableSize(window, &dw, &dh);
    padState.radius = 70.0f * dh / 720.0f;

    Controls c;
    const Uint8* ks = SDL_GetKeyboardState(nullptr);
    if (ks[SDL_SCANCODE_A] || ks[SDL_SCANCODE_LEFT]) c.steerX -= 1;
    if (ks[SDL_SCANCODE_D] || ks[SDL_SCANCODE_RIGHT]) c.steerX += 1;
    if (ks[SDL_SCANCODE_W] || ks[SDL_SCANCODE_UP]) c.steerY += 1;
    if (ks[SDL_SCANCODE_S] || ks[SDL_SCANCODE_DOWN]) c.steerY -= 1;
    c.boost = ks[SDL_SCANCODE_SPACE] || ks[SDL_SCANCODE_LSHIFT] || ks[SDL_SCANCODE_RSHIFT] || boostMouse;
    if (padState.active) {
      c.steerX += std::clamp((padState.x - padState.ox) / padState.radius, -1.0f, 1.0f);
      c.steerY += std::clamp(-(padState.y - padState.oy) / padState.radius, -1.0f, 1.0f);
    }
    if (pad) {
      c.steerX += axis(pad, SDL_CONTROLLER_AXIS_LEFTX);
      c.steerY -= axis(pad, SDL_CONTROLLER_AXIS_LEFTY);
      c.boost = c.boost || axis(pad, SDL_CONTROLLER_AXIS_TRIGGERRIGHT) > 0.3 ||
                SDL_GameControllerGetButton(pad, SDL_CONTROLLER_BUTTON_A) ||
                SDL_GameControllerGetButton(pad, SDL_CONTROLLER_BUTTON_RIGHTSHOULDER);
    }

    game.update(dt, c);

    // ------------------------------------------------------------ adaptive resolution
    if (opt.scale <= 0 && opt.frames == 0) {
      perfAcc += dt;
      perfFrames++;
      if (perfAcc > 1.2) {
        double avg = perfAcc / perfFrames;
        if (avg > 1.0 / 45) scale -= 0.08f;
        else if (avg < 1.0 / 58) scale += 0.05f;
        scale = std::clamp(scale, 0.3f, 1.0f);
        perfAcc = 0;
        perfFrames = 0;
      }
    }

    // ------------------------------------------------------------ draw
    renderer.renderWorld(game, dw, dh, scale);
    drawHud(renderer, game, padState, dw, dh, audio.enabled(), pad != nullptr);

    frame++;
    if (opt.frames > 0 && frame >= opt.frames) {
      if (!opt.shot.empty() && !saveScreenshot(opt.shot, dw, dh))
        std::fprintf(stderr, "screenshot failed: %s\n", SDL_GetError());
      const char* modes[] = {"title", "playing", "crashing", "over"};
      std::printf("mode=%s rings=%d combo=%d score=%d time=%.1f alt=%.0f speed=%.0f\n",
                  modes[int(game.mode)], game.ringsPassed, game.combo, int(game.score), game.timeLeft,
                  game.pos.y, game.speed);
      running = false;
    }
    SDL_GL_SwapWindow(window);
  }

  audio.shutdown();
  if (pad) SDL_GameControllerClose(pad);
  SDL_GL_DeleteContext(ctx);
  SDL_DestroyWindow(window);
  SDL_Quit();
  return 0;
}
