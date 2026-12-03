#pragma once
#include <cstddef>
#ifdef __cplusplus
extern "C" {
#endif
// Returns the number of whitespace-delimited tokens in a UTF-8 byte buffer.
std::size_t vortex_count_tokens(const char* data, std::size_t length);
#ifdef __cplusplus
}
#endif
