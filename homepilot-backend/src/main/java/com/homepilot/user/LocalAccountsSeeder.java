package com.homepilot.user;

import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Yerel kurulumda evin hesaplarını yapılandırmadakilerle eşitler: eksik hesap eklenir, var olanın
 * şifresi, rolü ve odası düzeltilir, listede olmayan hesaplar silinir. Liste boşsa (üretim) hiçbir
 * şey yapmaz.
 */
@Component
@Order(1) // AdminBootstrap'tan önce: hesaplar varsa o boş evde ilk hesabı ayrıca açmaz
@EnableConfigurationProperties(LocalAccounts.class)
public class LocalAccountsSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LocalAccountsSeeder.class);

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final LocalAccounts config;

    public LocalAccountsSeeder(
            UserRepository users, PasswordEncoder encoder, LocalAccounts config) {
        this.users = users;
        this.encoder = encoder;
        this.config = config;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (config.accounts().isEmpty()) {
            return;
        }
        for (LocalAccounts.Account a : config.accounts()) {
            Long room =
                    a.role() == Role.CHILD ? users.findRoomIdByName(a.room()).orElse(null) : null;
            if (a.role() == Role.CHILD && room == null) {
                log.warn("Yerel çocuk hesabı {} için oda bulunamadı: {}", a.username(), a.room());
            }
            String hash = encoder.encode(a.password());
            var existing = users.findByUsername(a.username());
            if (existing.isEmpty()) {
                users.insert(a.username(), hash, a.displayName(), a.role(), room);
            } else {
                users.update(existing.get().id(), a.displayName(), a.role(), true, hash, room);
            }
        }
        Set<String> keep =
                config.accounts().stream()
                        .map(a -> a.username().toLowerCase())
                        .collect(Collectors.toSet());
        int removed = 0;
        for (UserDto u : users.findAll()) {
            if (!keep.contains(u.username().toLowerCase())) {
                users.delete(u.id());
                removed++;
            }
        }
        log.info("Yerel hesaplar hazır: {} (silinen: {})", keep, removed);
    }
}
