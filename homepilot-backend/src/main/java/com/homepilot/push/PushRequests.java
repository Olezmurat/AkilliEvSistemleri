package com.homepilot.push;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** Push abonelik istek ve yanıt gövdeleri. */
public final class PushRequests {

    static final String ENDPOINT_MSG = "Bildirim adresi geçersiz";
    static final String KEYS_MSG = "Bildirim anahtarları eksik";
    static final String LEVEL_MSG = "Bildirim seviyesi seçilmeli";

    /** https:// ile başlar, boşluk içermez, en fazla 2048 karakter. */
    static final String ENDPOINT = "^https://\\S{1,2040}$";

    /**
     * Tarayıcıların kullandığı push servisleri (Chrome/Edge-Android/Samsung/Opera: FCM, Firefox:
     * Mozilla, Edge-Windows: WNS, Safari/iOS: Apple). Sunucu yalnızca bunlara istek atar; üye kendi
     * verdiği bir adresle sunucuyu iç ağa ya da başka bir siteye istek atmaya yöneltemez.
     */
    static final java.util.List<String> PUSH_HOSTS =
            java.util.List.of(
                    "fcm.googleapis.com",
                    "push.services.mozilla.com",
                    "notify.windows.com",
                    "push.apple.com");

    static boolean isPushService(String endpoint) {
        String host;
        try {
            java.net.URI uri = new java.net.URI(endpoint);
            if (!"https".equals(uri.getScheme()) || uri.getUserInfo() != null) {
                return false;
            }
            host = uri.getHost();
        } catch (java.net.URISyntaxException e) {
            return false;
        }
        if (host == null) {
            return false;
        }
        String h = host.toLowerCase(java.util.Locale.ROOT);
        return PUSH_HOSTS.stream().anyMatch(p -> h.equals(p) || h.endsWith("." + p));
    }

    private PushRequests() {}

    public record Keys(
            @NotBlank(message = KEYS_MSG) String p256dh,
            @NotBlank(message = KEYS_MSG) String auth) {}

    public record Subscribe(
            @NotNull(message = ENDPOINT_MSG) @Pattern(regexp = ENDPOINT, message = ENDPOINT_MSG)
                    String endpoint,
            @NotNull(message = KEYS_MSG) @Valid Keys keys,
            @NotNull(message = LEVEL_MSG) PushLevel level) {

        @jakarta.validation.constraints.AssertTrue(message = ENDPOINT_MSG)
        boolean isKnownPushService() {
            return endpoint == null || !endpoint.matches(ENDPOINT) || isPushService(endpoint);
        }
    }

    public record Unsubscribe(String endpoint) {}

    public record SubscriptionInfo(String endpoint, PushLevel level) {}

    public record Config(boolean enabled, String publicKey) {}
}
