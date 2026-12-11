package com.homepilot.user;

import com.homepilot.common.ApiException.BadRequestException;
import com.homepilot.common.ApiException.ConflictException;
import com.homepilot.common.ApiException.NotFoundException;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Kullanıcı ekleme, düzenleme ve silme; "son ev sahibi" kuralını yarışsız uygular. */
@Service
public class UserService {

    static final String USERNAME_MSG =
            "Kullanıcı adı 3–50 karakter olmalı; yalnızca harf, rakam, nokta, tire ve alt çizgi";
    static final String DISPLAY_NAME_MSG = "Görünen ad 1 ile 100 karakter arasında olmalı";
    static final String PASSWORD_MSG = "Şifre en az 10 karakter olmalı";
    static final String PASSWORD_TOO_LONG_MSG =
            "Şifre en fazla 72 bayt olabilir (Türkçe harfler 2 bayt sayılır)";
    static final String DUPLICATE_MSG = "Bu kullanıcı adı zaten kullanılıyor";
    static final String NOT_FOUND_MSG = "Kullanıcı bulunamadı";
    static final String LAST_OWNER_MSG =
            "Son ev sahibi silinemez, kapatılamaz veya yetkisi düşürülemez";

    private static final Pattern USERNAME = Pattern.compile("^[a-zA-Z0-9._-]{3,50}$");

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final ApplicationEventPublisher publisher;

    public UserService(
            UserRepository users, PasswordEncoder encoder, ApplicationEventPublisher publisher) {
        this.users = users;
        this.encoder = encoder;
        this.publisher = publisher;
    }

    public List<UserDto> list() {
        return users.findAll();
    }

    @Transactional
    public UserDto create(UserRequests.Create req) {
        if (req.username() == null || !USERNAME.matcher(req.username()).matches()) {
            throw new BadRequestException(USERNAME_MSG);
        }
        String displayName = displayName(req.displayName());
        String hash = hash(req.password());
        if (hash == null) {
            throw new BadRequestException(PASSWORD_MSG);
        }
        Role role = role(req.role());
        long id;
        try {
            id = users.insert(req.username(), hash, displayName, role);
        } catch (DuplicateKeyException e) {
            throw new ConflictException(DUPLICATE_MSG);
        }
        return find(id);
    }

    @Transactional
    public UserDto update(long id, UserRequests.Update req) {
        String displayName = displayName(req.displayName());
        Role role = role(req.role());
        String hash =
                req.password() == null || req.password().isEmpty() ? null : hash(req.password());
        if (req.password() != null && !req.password().isEmpty() && hash == null) {
            throw new BadRequestException(PASSWORD_MSG);
        }
        boolean staysOwner = role == Role.OWNER && req.enabled();
        guardLastOwner(id, staysOwner);
        if (!users.update(id, displayName, role, req.enabled(), hash)) {
            throw new NotFoundException(NOT_FOUND_MSG);
        }
        if (!req.enabled()) {
            publisher.publishEvent(new UserAccessRevoked(id));
        }
        return find(id);
    }

    @Transactional
    public void delete(long id) {
        guardLastOwner(id, false);
        if (!users.delete(id)) {
            throw new NotFoundException(NOT_FOUND_MSG);
        }
        publisher.publishEvent(new UserAccessRevoked(id));
    }

    /**
     * Etkin OWNER satırlarını kilitler; işlem sonunda hiç etkin OWNER kalmayacaksa reddeder. Kilit
     * sayesinde iki ev sahibinin aynı anda birbirini düşürmesi sırayla değerlendirilir.
     */
    private void guardLastOwner(long targetId, boolean targetStaysOwner) {
        List<Long> owners = users.lockEnabledOwners();
        boolean losesOne = owners.contains(targetId) && !targetStaysOwner;
        if (losesOne && owners.size() == 1) {
            throw new ConflictException(LAST_OWNER_MSG);
        }
    }

    private UserDto find(long id) {
        return users.findAll().stream()
                .filter(u -> u.id() == id)
                .findFirst()
                .orElseThrow(() -> new NotFoundException(NOT_FOUND_MSG));
    }

    private static String displayName(String raw) {
        String name = raw == null ? "" : raw.strip();
        if (name.isEmpty() || name.length() > 100) {
            throw new BadRequestException(DISPLAY_NAME_MSG);
        }
        return name;
    }

    private static Role role(Role role) {
        if (role == null) {
            throw new BadRequestException("Rol seçilmeli");
        }
        return role;
    }

    /** Geçerli şifrenin özetini, geçersizse null döner. */
    private String hash(String password) {
        if (password == null || password.length() < AdminBootstrap.MIN_PASSWORD_LENGTH) {
            return null;
        }
        if (AdminBootstrap.tooLong(password)) {
            throw new BadRequestException(PASSWORD_TOO_LONG_MSG);
        }
        return encoder.encode(password);
    }
}
