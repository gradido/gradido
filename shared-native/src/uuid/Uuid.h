#pragma once

#include "arnm/converter.h"

#include <cstdint>
#include <cstring>

namespace gradido {

    /** A uuid as blockchain core keeps one: its 16 bytes. arnm turns it into text and back. */
    class Uuid {
    public:
        // all zero
        Uuid() = default;

        /**
         * Parses the 8-4-4-4-12 form, any case, into @p out. Exactly @p length characters are
         * read, no terminator is needed, so a driver's pointer and length go in as they come.
         * @return false for a length other than 36 or a string that is no uuid; @p out is then
         *         undefined and must not be used.
         */
        static bool fromString(const char* text, uint32_t length, Uuid& out) {
          return arnm_uuid_from_string_with_known_size(out.mBytes, text, length) == ARNM_SUCCESS;
        }

        // the 8-4-4-4-12 form in lowercase, terminated
        void toString(char (&out)[ARNM_UUID_STRING_LENGTH + 1]) const { arnm_uuid_to_string(out, mBytes); }

        // version 4 and the RFC 4122 variant, as the npm uuid package's validate() and version() check
        bool isV4() const { return (mBytes[6] >> 4) == 4 && (mBytes[8] & 0xC0) == 0x80; }

        const uint8_t* data() const { return mBytes; }
        // for a reader that writes the 16 bytes in place, like arnm's json uuid field
        uint8_t* data() { return mBytes; }

        bool operator==(const Uuid& other) const { return std::memcmp(mBytes, other.mBytes, ARNM_UUID_BINARY_SIZE) == 0; }
        bool operator!=(const Uuid& other) const { return !(*this == other); }

    private:
        uint8_t mBytes[ARNM_UUID_BINARY_SIZE] = {};
    };

} // namespace gradido
