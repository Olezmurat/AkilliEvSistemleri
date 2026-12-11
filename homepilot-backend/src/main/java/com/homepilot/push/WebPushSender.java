package com.homepilot.push;

import com.homepilot.automation.model.Action;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import nl.martijndwars.webpush.Encoding;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Urgency;
import org.apache.http.Header;
import org.apache.http.HttpEntity;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.util.EntityUtils;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.json.JsonMapper;

/**
 * VAPID imzalı, aes128gcm şifreli gönderim. İsteği {@code nl.martijndwars:web-push} hazırlar; JDK
 * HttpClient zaman aşımıyla ve yönlendirme izlemeden gönderir. Yanıt vermeyen bir push servisi
 * gönderim sırasını kilitlemez, yönlendirme sunucuyu başka bir adrese istek atmaya zorlayamaz.
 */
public class WebPushSender implements PushSender, AutoCloseable {

    static final int TTL_SECONDS = 3600;

    private static final Logger log = LoggerFactory.getLogger(WebPushSender.class);
    private static final JsonMapper JSON = JsonMapper.builder().build();

    static {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    /** JDK HttpClient'ın kendisinin belirlediği başlıklar; elle verilirse istek reddedilir. */
    private static final Set<String> RESTRICTED =
            Set.of("connection", "content-length", "expect", "host", "upgrade");

    private final PushService service;
    private final HttpClient http;
    private final Duration timeout;

    public WebPushSender(PushProperties props) {
        this(props, Duration.ofSeconds(10));
    }

    WebPushSender(PushProperties props, Duration timeout) {
        this.timeout = timeout;
        this.http =
                HttpClient.newBuilder()
                        .connectTimeout(timeout)
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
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
            int code = post(service.preparePost(n, Encoding.AES128GCM));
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

    private int post(HttpPost post) throws java.io.IOException, InterruptedException {
        HttpEntity entity = post.getEntity();
        HttpRequest.Builder req =
                HttpRequest.newBuilder(post.getURI())
                        .timeout(timeout)
                        .POST(
                                HttpRequest.BodyPublishers.ofByteArray(
                                        entity == null
                                                ? new byte[0]
                                                : EntityUtils.toByteArray(entity)));
        for (Header h : post.getAllHeaders()) {
            if (!RESTRICTED.contains(h.getName().toLowerCase(java.util.Locale.ROOT))) {
                req.header(h.getName(), h.getValue());
            }
        }
        if (entity != null
                && entity.getContentType() != null
                && post.getFirstHeader("Content-Type") == null) {
            req.header("Content-Type", entity.getContentType().getValue());
        }
        return http.send(req.build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Override
    public void close() {
        http.close();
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
