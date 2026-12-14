package com.homepilot.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * users tablosu boşsa ilk OWNER hesabını ortam değişkenlerinden oluşturur.
 *
 * <p>Fiziksel sıfırlama: {@code HOMEPILOT_ADMIN_RESET=true} ile başlatılırsa (yalnızca sunucuya
 * erişimi olan kişi yapabilir, modemdeki reset düğmesi gibi) bu hesap ev sahibi olarak açılır ve
 * şifresi ortam değişkenindeki şifreye döner. Ev sahibi şifresini unutmuş, başka ev sahibi ve
 * kurtarma kodu da yoksa son çaredir.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    static final int MIN_PASSWORD_LENGTH = 6;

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
    private final boolean reset;

    @Autowired
    public AdminBootstrap(
            UserRepository users,
            PasswordEncoder encoder,
            @Value("${homepilot.admin.username:}") String username,
            @Value("${homepilot.admin.password:}") String password,
            @Value("${homepilot.admin.reset:false}") boolean reset) {
        this.users = users;
        this.encoder = encoder;
        this.username = username;
        this.password = password;
        this.reset = reset;
    }

    AdminBootstrap(
            UserRepository users, PasswordEncoder encoder, String username, String password) {
        this(users, encoder, username, password, false);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!reset && users.count() > 0) {
            return;
        }
        if (username.isBlank() || password.length() < MIN_PASSWORD_LENGTH) {
            log.warn(
                    "HOMEPILOT_ADMIN_USERNAME ve en az {} karakterli HOMEPILOT_ADMIN_PASSWORD tanımlayın.",
                    MIN_PASSWORD_LENGTH);
            return;
        }
        if (tooLong(password)) {
            log.warn(
                    "HOMEPILOT_ADMIN_PASSWORD en fazla {} bayt olabilir; hesap oluşturulmadı.",
                    MAX_PASSWORD_BYTES);
            return;
        }
        String hash = encoder.encode(password);
        var existing = users.findByUsername(username);
        if (existing.isPresent()) {
            // yalnızca reset modunda buraya gelinir (boş evde hesap olamaz)
            User u = existing.get();
            users.update(u.id(), u.displayName(), Role.OWNER, true, hash, null);
            log.warn(
                    "Fiziksel sıfırlama: {} ev sahibi yapıldı ve şifresi sıfırlandı."
                            + " HOMEPILOT_ADMIN_RESET'i kaldırıp yeniden başlatın.",
                    username);
            return;
        }
        users.insert(username, hash, "Ev Sahibi", Role.OWNER);
        if (reset) {
            log.warn(
                    "Fiziksel sıfırlama: yeni ev sahibi {} oluşturuldu."
                            + " HOMEPILOT_ADMIN_RESET'i kaldırıp yeniden başlatın.",
                    username);
        } else {
            log.info("İlk OWNER hesabı oluşturuldu: {}", username);
        }
    }
}
