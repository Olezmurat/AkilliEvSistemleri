package com.homepilot.push;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * VAPID anahtarları. Üçünden biri boşsa push kapalıdır. Özel anahtar loglanmaz ve API'den dönmez.
 */
@ConfigurationProperties("homepilot.push")
public record PushProperties(String publicKey, String privateKey, String subject) {

    public boolean enabled() {
        return present(publicKey) && present(privateKey) && present(subject);
    }

    private static boolean present(String s) {
        return s != null && !s.isBlank();
    }

    @Override
    public String toString() {
        return "PushProperties[publicKey=" + publicKey + ", subject=" + subject + "]";
    }
}
