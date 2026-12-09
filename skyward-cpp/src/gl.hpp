// Minimal OpenGL 3.3 function loader on top of SDL (no GLEW/GLAD needed).
// OpenGL 1.1 functions (glClear, glViewport, glTexImage2D, ...) are called
// directly; everything newer is reached through the gl:: pointers below.
#pragma once
#include <SDL.h>
#include <SDL_opengl.h>

#define SKY_GL_FUNCS(X)                                                        \
  X(PFNGLCREATESHADERPROC, CreateShader)                                       \
  X(PFNGLSHADERSOURCEPROC, ShaderSource)                                       \
  X(PFNGLCOMPILESHADERPROC, CompileShader)                                     \
  X(PFNGLGETSHADERIVPROC, GetShaderiv)                                         \
  X(PFNGLGETSHADERINFOLOGPROC, GetShaderInfoLog)                               \
  X(PFNGLDELETESHADERPROC, DeleteShader)                                       \
  X(PFNGLCREATEPROGRAMPROC, CreateProgram)                                     \
  X(PFNGLATTACHSHADERPROC, AttachShader)                                       \
  X(PFNGLLINKPROGRAMPROC, LinkProgram)                                         \
  X(PFNGLGETPROGRAMIVPROC, GetProgramiv)                                       \
  X(PFNGLGETPROGRAMINFOLOGPROC, GetProgramInfoLog)                             \
  X(PFNGLUSEPROGRAMPROC, UseProgram)                                           \
  X(PFNGLGETUNIFORMLOCATIONPROC, GetUniformLocation)                           \
  X(PFNGLUNIFORM1IPROC, Uniform1i)                                             \
  X(PFNGLUNIFORM1FPROC, Uniform1f)                                             \
  X(PFNGLUNIFORM2FPROC, Uniform2f)                                             \
  X(PFNGLUNIFORM3FVPROC, Uniform3fv)                                           \
  X(PFNGLUNIFORM4FVPROC, Uniform4fv)                                           \
  X(PFNGLUNIFORM1FVPROC, Uniform1fv)                                           \
  X(PFNGLGENVERTEXARRAYSPROC, GenVertexArrays)                                 \
  X(PFNGLBINDVERTEXARRAYPROC, BindVertexArray)                                 \
  X(PFNGLGENBUFFERSPROC, GenBuffers)                                           \
  X(PFNGLBINDBUFFERPROC, BindBuffer)                                           \
  X(PFNGLBUFFERDATAPROC, BufferData)                                           \
  X(PFNGLENABLEVERTEXATTRIBARRAYPROC, EnableVertexAttribArray)                 \
  X(PFNGLVERTEXATTRIBPOINTERPROC, VertexAttribPointer)                         \
  X(PFNGLGENFRAMEBUFFERSPROC, GenFramebuffers)                                 \
  X(PFNGLBINDFRAMEBUFFERPROC, BindFramebuffer)                                 \
  X(PFNGLFRAMEBUFFERTEXTURE2DPROC, FramebufferTexture2D)                       \
  X(PFNGLCHECKFRAMEBUFFERSTATUSPROC, CheckFramebufferStatus)                   \
  X(PFNGLBLITFRAMEBUFFERPROC, BlitFramebuffer)                                 \
  X(PFNGLACTIVETEXTUREPROC, ActiveTexture)

namespace gl {
#define SKY_DECL(T, n) extern T n;
SKY_GL_FUNCS(SKY_DECL)
#undef SKY_DECL

// Loads every function above; returns false (and logs) if one is missing.
bool load();

// Compiles and links a program; throws std::runtime_error with the log on failure.
GLuint makeProgram(const char* vertexSrc, const char* fragmentSrc);
} // namespace gl
