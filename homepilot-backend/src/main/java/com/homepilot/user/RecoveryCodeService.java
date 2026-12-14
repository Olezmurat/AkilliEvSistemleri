package com.homepilot.user;

import com.homepilot.common.ApiException.BadRequestException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ev sahibi kurtarma kodları (2FA yedek kodları gibi): ev sahibi Ayarlar'dan 8 kod üretir, bir yere
 * yazar. Şifresini unutur ve evde başka ev sahibi yoksa kullanıcı adı + bir kod + yeni şifre ile
 * hesabını geri alır. Her kod bir kez kullanılır; yeniden üretmek eskilerin hepsini geçersiz kılar.
 */
@Service
public class RecoveryCodeService {

    static final int CODE_COUNT = 8;

    /** Karışabilen harfler (0/O, 1/I/L) yok. */
    private static final char[] ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789".toCharArray();

    private final JdbcClient jdbc;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SecureRandom random = new SecureRandom();

    public RecoveryCodeService(JdbcClient jdbc, UserRepository users, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.users = users;
        this.encoder = encoder;
    }

    /** Eski kodları siler, yenilerini üretir; düz halleri yalnızca burada döner. */
    @Transactional
    public List<String> regenerate(long userId) {
        jdbc.sql("delete from recovery_codes where user_id = :id").param("id", userId).update();
        List<String> codes = new ArrayList<>(CODE_COUNT);
        for (int i = 0; i < CODE_COUNT; i++) {
            String code = newCode();
            codes.add(code);
            jdbc.sql("insert into recovery_codes (user_id, code_hash) values (:id, :hash)")
                    .param("id", userId)
                    .param("hash", encoder.encode(normalize(code)))
                    .update();
        }
        return codes;
    }

    public int remaining(long userId) {
        return jdbc.sql(
                        "select count(*) from recovery_codes where user_id = :id and used_at is null")
                .param("id", userId)
                .query(Integer.class)
                .single();
    }

    /**
     * Kod doğruysa kodu harcar ve şifreyi değiştirir. Yalnızca etkin ev sahibi hesapları için.
     *
     * @return kod geçerliyse true; kullanıcı yoksa, ev sahibi değilse ya da kod yanlışsa false
     */
    @Transactional
    public boolean recover(String username, String code, String newPassword) {
        if (newPassword == null || newPassword.length() < AdminBootstrap.MIN_PASSWORD_LENGTH) {
            throw new BadRequestException(UserService.PASSWORD_MSG);
        }
        if (AdminBootstrap.tooLong(newPassword)) {
            throw new BadRequestException(UserService.PASSWORD_TOO_LONG_MSG);
        }
        var user = users.findByUsername(username);
        if (user.isEmpty() || !user.get().enabled() || user.get().role() != Role.OWNER) {
            return false;
        }
        long userId = user.get().id();
        String given = normalize(code);
        record Stored(long id, String hash) {}
        List<Stored> unused =
                jdbc.sql(
                                """
                                select id, code_hash from recovery_codes
                                where user_id = :id and used_at is null for update\
                                """)
                        .param("id", userId)
                        .query((rs, n) -> new Stored(rs.getLong("id"), rs.getString("code_hash")))
                        .list();
        for (Stored s : unused) {
            if (encoder.matches(given, s.hash())) {
                jdbc.sql("update recovery_codes set used_at = now() where id = :id")
                        .param("id", s.id())
                        .update();
                jdbc.sql(
                                """
                                update users set password_hash = :hash,
                                    password_reset_requested_at = null
                                where id = :id\
                                """)
                        .param("hash", encoder.encode(newPassword))
                        .param("id", userId)
                        .update();
                return true;
            }
        }
        return false;
    }

    private String newCode() {
        StringBuilder sb = new StringBuilder(9);
        for (int i = 0; i < 8; i++) {
            if (i == 4) {
                sb.append('-');
            }
            sb.append(ALPHABET[random.nextInt(ALPHABET.length)]);
        }
        return sb.toString();
    }

    /** Kullanıcı tireyi, boşluğu ya da küçük harfi farklı yazsa da kod eşleşir. */
    static String normalize(String code) {
        return code == null ? "" : code.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }
}
