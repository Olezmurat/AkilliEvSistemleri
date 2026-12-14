package com.homepilot.push;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;
import java.util.Properties;

/**
 * Yerel kurulumun VAPID çifti: dosyada varsa okunur, yoksa P-256 çifti üretilip yazılır. Böylece
 * anahtar repoya hiç girmez, telefon aboneliği de yeniden başlatmalarda geçerli kalır.
 */
final class LocalVapidKeys {

    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

    private LocalVapidKeys() {}

    /**
     * @return {publicKey, privateKey}
     */
    static String[] loadOrCreate(Path file) throws IOException, GeneralSecurityException {
        Properties p = new Properties();
        if (Files.exists(file)) {
            try (Reader r = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
                p.load(r);
            }
            String pub = p.getProperty("public-key");
            String priv = p.getProperty("private-key");
            if (PushProperties.present(pub) && PushProperties.present(priv)) {
                return new String[] {pub, priv};
            }
        }
        String[] keys = generate();
        p.setProperty("public-key", keys[0]);
        p.setProperty("private-key", keys[1]);
        if (file.getParent() != null) {
            Files.createDirectories(file.getParent());
        }
        try (Writer w = Files.newBufferedWriter(file, StandardCharsets.UTF_8)) {
            p.store(w, "HomePilot yerel VAPID anahtarlari - gizlidir, paylasmayin");
        }
        return keys;
    }

    static String[] generate() throws GeneralSecurityException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        var pair = g.generateKeyPair();
        ECPublicKey pub = (ECPublicKey) pair.getPublic();
        ECPrivateKey priv = (ECPrivateKey) pair.getPrivate();
        byte[] point = new byte[65];
        point[0] = 0x04;
        copy32(pub.getW().getAffineX(), point, 1);
        copy32(pub.getW().getAffineY(), point, 33);
        byte[] s = new byte[32];
        copy32(priv.getS(), s, 0);
        return new String[] {B64.encodeToString(point), B64.encodeToString(s)};
    }

    /** İşaretsiz büyük sayıyı 32 bayta sağa yaslı yazar. */
    private static void copy32(BigInteger n, byte[] out, int offset) {
        byte[] b = n.toByteArray();
        int len = Math.min(b.length, 32);
        System.arraycopy(b, b.length - len, out, offset + 32 - len, len);
    }
}
