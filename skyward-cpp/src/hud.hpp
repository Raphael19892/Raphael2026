// Everything drawn over the world: readouts, the glider, the ring pointer,
// the steering pad and the title / game-over / pause screens.
#pragma once

class Game;
class Renderer;

struct PadState {
  bool active = false;
  float ox = 0, oy = 0, x = 0, y = 0, radius = 70;
};

void drawHud(Renderer& r, const Game& g, const PadState& pad, int width, int height, bool soundOn,
             bool gamepad);
