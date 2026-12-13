package com.homepilot.user;

import static com.homepilot.user.UserService.DISPLAY_NAME_MSG;
import static com.homepilot.user.UserService.PASSWORD_MSG;
import static com.homepilot.user.UserService.USERNAME_MSG;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * Kullanıcı yönetimi istek gövdeleri; Bean Validation ile Türkçe mesajlarla doğrulanır. Şifrenin 72
 * bayt sınırı (BCrypt) {@link UserService} içinde denetlenir.
 */
public final class UserRequests {

    /** Baştaki ve sondaki boşluklar sayılmadan 1–100 karakter. */
    static final String DISPLAY_NAME = "(?s)^\\s*(?=\\S).{1,100}?\\s*$";

    static final String ROLE_MSG = "Rol seçilmeli";
    static final String ENABLED_MSG = "Hesap durumu belirtilmeli";
    static final String CHILD_ROOM_MSG = "Çocuk hesabı için oda seçilmeli";

    private UserRequests() {}

    public record Create(
            @NotNull(message = USERNAME_MSG)
                    @Pattern(regexp = "^[a-zA-Z0-9._-]{3,50}$", message = USERNAME_MSG)
                    String username,
            @NotNull(message = DISPLAY_NAME_MSG)
                    @Pattern(regexp = DISPLAY_NAME, message = DISPLAY_NAME_MSG)
                    String displayName,
            @NotNull(message = PASSWORD_MSG)
                    @Pattern(regexp = "(?s)^.{10,}$", message = PASSWORD_MSG)
                    String password,
            @NotNull(message = ROLE_MSG) Role role,
            /** Yalnızca çocuk hesabında zorunlu; diğer rollerde yok sayılır */
            Long roomId) {}

    /**
     * @param password null veya boş ise şifre değişmez
     */
    public record Update(
            @NotNull(message = DISPLAY_NAME_MSG)
                    @Pattern(regexp = DISPLAY_NAME, message = DISPLAY_NAME_MSG)
                    String displayName,
            @NotNull(message = ROLE_MSG) Role role,
            @NotNull(message = ENABLED_MSG) Boolean enabled,
            @Pattern(regexp = "(?s)^$|^.{10,}$", message = PASSWORD_MSG) String password,
            Long roomId) {}
}
