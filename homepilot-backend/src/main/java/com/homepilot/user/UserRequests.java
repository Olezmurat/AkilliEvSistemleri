package com.homepilot.user;

/**
 * Kullanıcı yönetimi istek gövdeleri; doğrulama {@link UserService} içinde Türkçe mesajlarla
 * yapılır.
 */
public final class UserRequests {

    private UserRequests() {}

    public record Create(String username, String displayName, String password, Role role) {}

    /**
     * @param password null veya boş ise şifre değişmez
     */
    public record Update(String displayName, Role role, boolean enabled, String password) {}
}
