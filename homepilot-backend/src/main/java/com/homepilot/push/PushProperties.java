package com.homepilot.push;

/**
 * VAPID anahtarları ({@code homepilot.push}, PushConfig bağlar). Üçünden biri boşsa push kapalıdır.
 * Özel anahtar loglanmaz ve API'den dönmez.
 *
 * @param localKeyFile yalnızca yerel kurulumda: anahtarlar verilmemişse üretilip saklanacağı dosya
 *     (repo dışında). Boşsa (üretim) anahtar üretilmez.
 */
public record PushProperties(
        String publicKey, String privateKey, String subject, String localKeyFile) {

    public boolean enabled() {
        return present(publicKey) && present(privateKey) && present(subject);
    }

    static boolean present(String s) {
        return s != null && !s.isBlank();
    }

    @Override
    public String toString() {
        return "PushProperties[publicKey=" + publicKey + ", subject=" + subject + "]";
    }
}
