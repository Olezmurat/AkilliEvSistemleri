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

    private PushRequests() {}

    public record Keys(
            @NotBlank(message = KEYS_MSG) String p256dh,
            @NotBlank(message = KEYS_MSG) String auth) {}

    public record Subscribe(
            @NotNull(message = ENDPOINT_MSG) @Pattern(regexp = ENDPOINT, message = ENDPOINT_MSG)
                    String endpoint,
            @NotNull(message = KEYS_MSG) @Valid Keys keys,
            @NotNull(message = LEVEL_MSG) PushLevel level) {}

    public record Unsubscribe(String endpoint) {}

    public record SubscriptionInfo(String endpoint, PushLevel level) {}

    public record Config(boolean enabled, String publicKey) {}
}
