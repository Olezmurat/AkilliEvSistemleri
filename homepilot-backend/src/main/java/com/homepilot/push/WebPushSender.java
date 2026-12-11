package com.homepilot.push;

import com.homepilot.automation.model.Action;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.util.LinkedHashMap;
import java.util.Map;
import nl.martijndwars.webpush.Encoding;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Urgency;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.json.JsonMapper;

/** {@code nl.martijndwars:web-push} ile VAPID imzalı, aes128gcm şifreli gönderim. */
public class WebPushSender implements PushSender {

    static final int TTL_SECONDS = 3600;

    private static final Logger log = LoggerFactory.getLogger(WebPushSender.class);
    private static final JsonMapper JSON = JsonMapper.builder().build();

    static {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    private final PushService service;

    public WebPushSender(PushProperties props) {
        try {
            this.service = new PushService(props.publicKey(), props.privateKey(), props.subject());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("VAPID anahtarları okunamadı", e);
        }
    }

    @Override
    public Result send(PushSubscription sub, PushMessage msg) {
        try {
            Notification n =
                    Notification.builder()
                            .endpoint(sub.endpoint())
                            .userPublicKey(sub.p256dh())
                            .userAuth(sub.auth())
                            .payload(payload(msg))
                            .ttl(TTL_SECONDS)
                            .urgency(
                                    msg.level() == Action.Level.WARNING
                                            ? Urgency.HIGH
                                            : Urgency.NORMAL)
                            .build();
            HttpResponse res = service.send(n, Encoding.AES128GCM);
            int code = res.getStatusLine().getStatusCode();
            if (code == 404 || code == 410) {
                return Result.GONE;
            }
            if (code >= 200 && code < 300) {
                return Result.SENT;
            }
            log.warn("Push gönderilemedi: {} yanıtı ({})", code, host(sub.endpoint()));
            return Result.FAILED;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Result.FAILED;
        } catch (Exception e) {
            log.warn("Push gönderilemedi ({}): {}", host(sub.endpoint()), e.toString());
            return Result.FAILED;
        }
    }

    static byte[] payload(PushMessage msg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("title", msg.title());
        m.put("body", msg.body());
        m.put("level", msg.level().name());
        m.put("ruleId", msg.ruleId());
        m.put("actionIndex", msg.actionIndex());
        return JSON.writeValueAsBytes(m);
    }

    /** Loglarda abonelik adresinin tamamı (kişiye özel kimlik) değil yalnızca sunucusu görünür. */
    private static String host(String endpoint) {
        try {
            return java.net.URI.create(endpoint).getHost();
        } catch (IllegalArgumentException e) {
            return "?";
        }
    }
}
