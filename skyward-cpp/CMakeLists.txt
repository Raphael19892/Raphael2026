cmake_minimum_required(VERSION 3.16)
project(Skyward LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

find_package(SDL2 REQUIRED)
find_package(OpenGL REQUIRED)

add_executable(skyward
  src/main.cpp
  src/gl.cpp
  src/terrain.cpp
  src/game.cpp
  src/audio.cpp
  src/renderer.cpp
  src/hud.cpp
)

target_include_directories(skyward PRIVATE ${SDL2_INCLUDE_DIRS})
if(TARGET SDL2::SDL2)
  target_link_libraries(skyward PRIVATE SDL2::SDL2 OpenGL::GL)
else()
  target_link_libraries(skyward PRIVATE ${SDL2_LIBRARIES} OpenGL::GL)
endif()

if(MSVC)
  target_compile_options(skyward PRIVATE /W4)
else()
  target_compile_options(skyward PRIVATE -Wall -Wextra)
endif()
