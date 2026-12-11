package com.homepilot.user;

/** Kullanıcı kapatıldı veya silindi: işlem kaydedildikten sonra açık bağlantıları kapatılır. */
public record UserAccessRevoked(long userId) {}
