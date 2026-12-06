# TamperScript nesting engine - native builds (nest-server, nest-cli).
# The WebAssembly build for the browser is done by build.sh (emscripten), not CMake.
#
#   cmake -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build --config Release
cmake_minimum_required(VERSION 3.16)
project(tamper_nest CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
      set(CMAKE_BUILD_TYPE Release)
endif()

find_package(Threads REQUIRED)

add_library(nestcore STATIC src/nest_core.cpp src/nest_json.cpp)
target_link_libraries(nestcore PUBLIC Threads::Threads)

add_executable(nest-cli src/cli_main.cpp)
target_link_libraries(nest-cli PRIVATE nestcore)

add_executable(nest-server src/server_main.cpp)
target_link_libraries(nest-server PRIVATE nestcore)
if(WIN32)
      target_compile_definitions(nest-server PRIVATE _WIN32_WINNT=0x0A00 NOMINMAX WIN32_LEAN_AND_MEAN)
      target_link_libraries(nest-server PRIVATE ws2_32)
      if(MINGW)
            target_link_options(nest-server PRIVATE -static)
            target_link_options(nest-cli PRIVATE -static)
      endif()
      if(MSVC)
            target_compile_options(nestcore PRIVATE /bigobj)
            target_compile_options(nest-server PRIVATE /bigobj)
      endif()
endif()
