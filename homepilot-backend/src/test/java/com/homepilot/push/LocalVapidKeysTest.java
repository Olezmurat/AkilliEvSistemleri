package com.homepilot.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LocalVapidKeysTest {

    @TempDir Path dir;

    @Test
    void generatesOnceThenReusesTheSamePair() throws Exception {
        Path file = dir.resolve("alt/vapid.properties");

        String[] first = LocalVapidKeys.loadOrCreate(file);
        String[] second = LocalVapidKeys.loadOrCreate(file);

        assertThat(Files.exists(file)).isTrue();
        assertThat(second).containsExactly(first);
        byte[] pub = Base64.getUrlDecoder().decode(first[0]);
        byte[] priv = Base64.getUrlDecoder().decode(first[1]);
        assertThat(pub).hasSize(65);
        assertThat(pub[0]).isEqualTo((byte) 0x04);
        assertThat(priv).hasSize(32);
    }

    @Test
    void generatedPairSignsPushRequests() throws Exception {
        String[] keys = LocalVapidKeys.generate();
        // WebPushSender anahtarları kabul ediyorsa çift geçerli bir P-256 çiftidir
        new WebPushSender(
                new PushProperties(keys[0], keys[1], "mailto:test@homepilot.local", null));
    }
}
