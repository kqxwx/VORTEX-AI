#include "vortex_core.h"
#include <cctype>

extern "C" std::size_t vortex_count_tokens(const char* data, std::size_t length) {
    if (data == nullptr || length == 0) return 0;
    std::size_t count = 0;
    bool inside = false;
    for (std::size_t i = 0; i < length; ++i) {
        const auto ch = static_cast<unsigned char>(data[i]);
        if (std::isspace(ch)) {
            inside = false;
        } else if (!inside) {
            inside = true;
            ++count;
        }
    }
    return count;
}
