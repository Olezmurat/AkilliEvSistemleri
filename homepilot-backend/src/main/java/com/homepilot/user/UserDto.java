package com.homepilot.user;

import java.time.Instant;

/** Kullanıcının dışarıya gösterilen hali: şifre özeti hiçbir zaman yer almaz. */
public record UserDto(
        long id,
        String username,
        String displayName,
        Role role,
        boolean enabled,
        Instant createdAt,
        /** Yalnızca çocuk hesabında: kullanabileceği oda */
        Long roomId,
        /** "Şifremi unuttum" isteği varsa zamanı; yeni şifre verilince null */
        Instant resetRequestedAt) {}
