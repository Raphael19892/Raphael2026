#include "gl.hpp"

#include <stdexcept>
#include <string>

namespace gl {
#define SKY_DEF(T, n) T n = nullptr;
SKY_GL_FUNCS(SKY_DEF)
#undef SKY_DEF

bool load() {
  bool ok = true;
#define SKY_LOAD(T, n)                                                         \
  n = reinterpret_cast<T>(SDL_GL_GetProcAddress("gl" #n));                     \
  if (!n) {                                                                    \
    SDL_Log("Missing OpenGL function gl%s", #n);                               \
    ok = false;                                                                \
  }
  SKY_GL_FUNCS(SKY_LOAD)
#undef SKY_LOAD
  return ok;
}

static GLuint compile(GLenum type, const char* src) {
  GLuint s = CreateShader(type);
  ShaderSource(s, 1, &src, nullptr);
  CompileShader(s);
  GLint ok = 0;
  GetShaderiv(s, GL_COMPILE_STATUS, &ok);
  if (!ok) {
    char log[4096];
    GetShaderInfoLog(s, sizeof log, nullptr, log);
    throw std::runtime_error(std::string("shader compile failed:\n") + log);
  }
  return s;
}

GLuint makeProgram(const char* vertexSrc, const char* fragmentSrc) {
  GLuint vs = compile(GL_VERTEX_SHADER, vertexSrc);
  GLuint fs = compile(GL_FRAGMENT_SHADER, fragmentSrc);
  GLuint p = CreateProgram();
  AttachShader(p, vs);
  AttachShader(p, fs);
  LinkProgram(p);
  GLint ok = 0;
  GetProgramiv(p, GL_LINK_STATUS, &ok);
  if (!ok) {
    char log[4096];
    GetProgramInfoLog(p, sizeof log, nullptr, log);
    throw std::runtime_error(std::string("program link failed:\n") + log);
  }
  DeleteShader(vs);
  DeleteShader(fs);
  return p;
}
} // namespace gl
