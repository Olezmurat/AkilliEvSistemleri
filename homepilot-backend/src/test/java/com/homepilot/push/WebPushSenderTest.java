package com.homepilot.push;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.automation.model.Action;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Yerel sahte push alıcısı: gerçek bir push servisinin yapacağı gibi VAPID imzasını doğrular ve RFC
 * 8291 (aes128gcm) yükünü tarayıcının anahtarıyla çözer.
 */
class WebPushSenderTest {

    static final String VAPID_PUBLIC =
            "BNZB91MSzQi2TV0DoRBzpHTryIvc-7JJ7cqAMQiGMSfwwOJQHxt9CeNc3UZKcurujkXAv-dxfLmsK9-Gu89A390";
    static final String VAPID_PRIVATE = "Qn7Z2LUPfDYFPzNJtRh9T9FurtUrRF4D09JFLIJNhnQ";
    static final String SUBJECT = "mailto:dev@homepilot.local";

    static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    static final Base64.Decoder D64 = Base64.getUrlDecoder();

    HttpServer server;
    int status = 201;
    final AtomicReference<Received> received = new AtomicReference<>();
    KeyPair browser;
    byte[] auth;
    WebPushSender sender;

    record Received(Map<String, String> headers, byte[] body) {}

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/push/",
                ex -> {
                    byte[] body = ex.getRequestBody().readAllBytes();
                    Map<String, String> h = new java.util.HashMap<>();
                    ex.getRequestHeaders().forEach((k, v) -> h.put(k.toLowerCase(), v.getFirst()));
                    received.set(new Received(h, body));
                    ex.sendResponseHeaders(status, -1);
                    ex.close();
                });
        server.createContext(
                "/stall/",
                ex -> {
                    try {
                        Thread.sleep(30_000);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                    ex.close();
                });
        server.createContext(
                "/redirect/",
                ex -> {
                    ex.getRequestBody().readAllBytes();
                    ex.getResponseHeaders().add("Location", origin() + "/push/abc");
                    ex.sendResponseHeaders(303, -1);
                    ex.close();
                });
        server.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        server.start();
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        browser = g.generateKeyPair();
        auth = new byte[16];
        new SecureRandom().nextBytes(auth);
        sender = new WebPushSender(new PushProperties(VAPID_PUBLIC, VAPID_PRIVATE, SUBJECT, null));
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    String origin() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    PushSubscription subscription() {
        return new PushSubscription(
                1,
                1,
                origin() + "/push/abc",
                B64.encodeToString(uncompressed((ECPublicKey) browser.getPublic())),
                B64.encodeToString(auth),
                PushLevel.ALL);
    }

    PushSubscription subscriptionAt(String path) {
        PushSubscription s = subscription();
        return new PushSubscription(
                s.id(), s.userId(), origin() + path, s.p256dh(), s.auth(), s.level());
    }

    @Test
    void stalledPushServiceFailsAfterTimeout() {
        WebPushSender fast =
                new WebPushSender(
                        new PushProperties(VAPID_PUBLIC, VAPID_PRIVATE, SUBJECT, null),
                        java.time.Duration.ofMillis(500));
        long start = System.nanoTime();
        PushSender.Result r =
                org.junit.jupiter.api.Assertions.assertTimeoutPreemptively(
                        java.time.Duration.ofSeconds(5),
                        () ->
                                fast.send(
                                        subscriptionAt("/stall/abc"),
                                        new PushMessage("a", "b", Action.Level.WARNING, 1, 0)));
        assertThat(r).isEqualTo(PushSender.Result.FAILED);
        assertThat(java.time.Duration.ofNanos(System.nanoTime() - start))
                .isLessThan(java.time.Duration.ofSeconds(3));
    }

    @Test
    void redirectIsNotFollowed() {
        PushSender.Result r =
                sender.send(
                        subscriptionAt("/redirect/abc"),
                        new PushMessage("a", "b", Action.Level.WARNING, 1, 0));
        assertThat(r).isEqualTo(PushSender.Result.FAILED);
        assertThat(received.get()).isNull();
    }

    @Test
    void encryptsAndSignsLikeAPushService() throws Exception {
        PushSender.Result r =
                sender.send(
                        subscription(),
                        new PushMessage("Salon sıcak", "Klima açıldı", Action.Level.WARNING, 7, 1));

        assertThat(r).isEqualTo(PushSender.Result.SENT);
        Received got = received.get();
        assertThat(got).isNotNull();
        assertThat(got.headers().get("content-encoding")).isEqualTo("aes128gcm");
        assertThat(got.headers().get("ttl")).isEqualTo("3600");
        assertThat(got.headers().get("urgency")).isEqualTo("high");

        // VAPID: Authorization: vapid t=<jwt>, k=<sunucu açık anahtarı>
        String authz = got.headers().get("authorization");
        assertThat(authz).startsWith("vapid ");
        String jwt = param(authz, "t");
        assertThat(param(authz, "k")).isEqualTo(VAPID_PUBLIC);
        String[] parts = jwt.split("\\.");
        Signature verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
        verifier.initVerify(publicKey(D64.decode(VAPID_PUBLIC)));
        verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
        assertThat(verifier.verify(D64.decode(parts[2]))).isTrue();
        JsonNode claims = JsonMapper.builder().build().readTree(D64.decode(parts[1]));
        // Kütüphane aud'a portu yazmaz; gerçek push servisleri varsayılan 443 portundadır, orada
        // köken tam eşleşir. Burada rastgele portlu yerel alıcı olduğu için şema + sunucu
        // karşılaştırılır.
        assertThat(claims.get("aud").asString()).isEqualTo("http://127.0.0.1");
        assertThat(claims.get("sub").asString()).isEqualTo(SUBJECT);
        assertThat(claims.get("exp").asLong()).isGreaterThan(System.currentTimeMillis() / 1000);

        JsonNode payload = JsonMapper.builder().build().readTree(decrypt(got.body()));
        assertThat(payload.get("title").asString()).isEqualTo("Salon sıcak");
        assertThat(payload.get("body").asString()).isEqualTo("Klima açıldı");
        assertThat(payload.get("level").asString()).isEqualTo("WARNING");
        assertThat(payload.get("ruleId").asLong()).isEqualTo(7);
        assertThat(payload.get("actionIndex").asInt()).isEqualTo(1);
    }

    @Test
    void infoIsNormalUrgency() {
        sender.send(subscription(), new PushMessage("A", "B", Action.Level.INFO, 1, 0));
        assertThat(received.get().headers().get("urgency")).isEqualTo("normal");
    }

    @Test
    void status410IsGone() {
        status = 410;
        assertThat(sender.send(subscription(), new PushMessage("A", "B", Action.Level.INFO, 1, 0)))
                .isEqualTo(PushSender.Result.GONE);
        status = 404;
        assertThat(sender.send(subscription(), new PushMessage("A", "B", Action.Level.INFO, 1, 0)))
                .isEqualTo(PushSender.Result.GONE);
    }

    @Test
    void status500IsFailed() {
        status = 500;
        assertThat(sender.send(subscription(), new PushMessage("A", "B", Action.Level.INFO, 1, 0)))
                .isEqualTo(PushSender.Result.FAILED);
    }

    @Test
    void brokenSubscriptionKeyIsFailedNotThrown() {
        PushSubscription bad =
                new PushSubscription(1, 1, origin() + "/push/x", "bozuk", "bozuk", PushLevel.ALL);
        assertThat(sender.send(bad, new PushMessage("A", "B", Action.Level.INFO, 1, 0)))
                .isEqualTo(PushSender.Result.FAILED);
    }

    static String param(String header, String name) {
        for (String p : header.substring("vapid ".length()).split(",")) {
            String[] kv = p.trim().split("=", 2);
            if (kv[0].equals(name)) {
                return kv[1];
            }
        }
        throw new AssertionError(name + " yok: " + header);
    }

    /** RFC 8291 + RFC 8188: tarayıcı tarafında yapılan çözme. */
    byte[] decrypt(byte[] body) throws Exception {
        ByteBuffer buf = ByteBuffer.wrap(body);
        byte[] salt = new byte[16];
        buf.get(salt);
        int rs = buf.getInt();
        assertThat(rs).isGreaterThan(0);
        byte[] keyId = new byte[buf.get() & 0xff];
        buf.get(keyId);
        byte[] ciphertext = new byte[buf.remaining()];
        buf.get(ciphertext);

        KeyAgreement ka = KeyAgreement.getInstance("ECDH");
        ka.init(browser.getPrivate());
        ka.doPhase(publicKey(keyId), true);
        byte[] ecdhSecret = ka.generateSecret();

        byte[] uaPublic = uncompressed((ECPublicKey) browser.getPublic());
        byte[] prkKey = hmac(auth, ecdhSecret);
        byte[] keyInfo =
                concat("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), uaPublic, keyId);
        byte[] ikm = hmac(prkKey, concat(keyInfo, new byte[] {1}));
        byte[] prk = hmac(salt, ikm);
        byte[] cek =
                Arrays.copyOf(
                        hmac(prk, concat(bytes("Content-Encoding: aes128gcm\0"), new byte[] {1})),
                        16);
        byte[] nonce =
                Arrays.copyOf(
                        hmac(prk, concat(bytes("Content-Encoding: nonce\0"), new byte[] {1})), 12);

        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(
                Cipher.DECRYPT_MODE,
                new SecretKeySpec(cek, "AES"),
                new GCMParameterSpec(128, nonce));
        byte[] plain = c.doFinal(ciphertext);
        int end = plain.length - 1;
        while (end >= 0 && plain[end] == 0) {
            end--;
        }
        assertThat(plain[end]).as("son kayıt ayracı").isEqualTo((byte) 2);
        return Arrays.copyOf(plain, end);
    }

    static byte[] bytes(String s) {
        return s.getBytes(StandardCharsets.US_ASCII);
    }

    static byte[] hmac(byte[] key, byte[] data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data);
    }

    static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] p : parts) {
            out.writeBytes(p);
        }
        return out.toByteArray();
    }

    static byte[] uncompressed(ECPublicKey key) {
        byte[] out = new byte[65];
        out[0] = 4;
        copy32(key.getW().getAffineX(), out, 1);
        copy32(key.getW().getAffineY(), out, 33);
        return out;
    }

    static void copy32(BigInteger v, byte[] out, int offset) {
        byte[] b = v.toByteArray();
        int len = Math.min(b.length, 32);
        System.arraycopy(b, b.length - len, out, offset + 32 - len, len);
    }

    static PublicKey publicKey(byte[] uncompressed) throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        var params = ((ECPublicKey) g.generateKeyPair().getPublic()).getParams();
        ECPoint w =
                new ECPoint(
                        new BigInteger(1, Arrays.copyOfRange(uncompressed, 1, 33)),
                        new BigInteger(1, Arrays.copyOfRange(uncompressed, 33, 65)));
        return KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(w, params));
    }
}
