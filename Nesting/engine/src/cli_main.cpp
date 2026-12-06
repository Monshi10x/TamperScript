// nest-cli: reads a request JSON (file or stdin) and prints the result JSON. For benchmarks and tests.
#include <fstream>
#include <iostream>
#include <iterator>
#include <sstream>
#include <thread>

#include "nest_json.hpp"

int main(int argc, char** argv) {
      std::string text;
      if(argc > 1 && std::string(argv[1]) != "-") {
            std::ifstream f(argv[1], std::ios::binary);
            if(!f) {
                  std::cerr << "cannot open " << argv[1] << "\n";
                  return 2;
            }
            text.assign(std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>());
      } else {
            text.assign(std::istreambuf_iterator<char>(std::cin), std::istreambuf_iterator<char>());
      }
      int threads = (int)std::thread::hardware_concurrency();
      if(threads < 1) threads = 1;
      std::cout << nest::nestJson(text, "native", nullptr, threads) << "\n";
      return 0;
}
