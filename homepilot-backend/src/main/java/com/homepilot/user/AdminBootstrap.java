package com.homepilot.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** users tablosu boşsa ilk OWNER hesabını ortam değişkenlerinden oluşturur. */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    static final int MIN_PASSWORD_LENGTH = 10;

    /** BCrypt yalnızca ilk 72 baytı kullanır ve daha uzununu reddeder. */
    static final int MAX_PASSWORD_BYTES = 72;

    static boolean tooLong(String password) {
        return password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length
                > MAX_PASSWORD_BYTES;
    }

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String username;
    private final String password;

    public AdminBootstrap(
            UserRepository users,
            PasswordEncoder encoder,
            @Value("${homepilot.admin.username:}") String username,
            @Value("${homepilot.admin.password:}") String password) {
        this.users = users;
        this.encoder = encoder;
        this.username = username;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.count() > 0) {
            return;
        }
        if (username.isBlank() || password.length() < MIN_PASSWORD_LENGTH) {
            log.warn(
                    "Hiç kullanıcı yok. HOMEPILOT_ADMIN_USERNAME ve en az {} karakterli HOMEPILOT_ADMIN_PASSWORD tanımlayın.",
                    MIN_PASSWORD_LENGTH);
            return;
        }
        if (tooLong(password)) {
            log.warn(
                    "HOMEPILOT_ADMIN_PASSWORD en fazla {} bayt olabilir; ilk hesap oluşturulmadı.",
                    MAX_PASSWORD_BYTES);
            return;
        }
        users.insert(username, encoder.encode(password), "Ev Sahibi", Role.OWNER);
        log.info("İlk OWNER hesabı oluşturuldu: {}", username);
    }
}
