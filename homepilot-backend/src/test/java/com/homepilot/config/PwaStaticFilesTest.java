package com.homepilot.config;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Telefon uygulamasının (PWA) dosyaları oturumsuz, doğru türle ve index.html'e düşmeden sunulur.
 */
class PwaStaticFilesTest extends ApiTest {

    @Test
    void servesManifestWithManifestMimeType() throws Exception {
        mvc.perform(get("/manifest.webmanifest"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", startsWith("application/manifest+json")))
                .andExpect(content().string(containsString("HomePilot test")));
    }

    @Test
    void serviceWorkerIsNotForwardedToIndex() throws Exception {
        mvc.perform(get("/sw.js").accept(MediaType.TEXT_HTML))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl(null))
                .andExpect(header().string("Content-Type", containsString("javascript")))
                .andExpect(content().string(containsString("sahte service worker")));
        mvc.perform(get("/theme-init.js"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("sahte tema")));
    }

    @Test
    void offlinePageIsPublic() throws Exception {
        // Sayfa kodlamasını kendi meta etiketiyle bildirir; gövde UTF-8 okunur.
        String body =
                mvc.perform(get("/offline.html"))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        org.assertj.core.api.Assertions.assertThat(body).contains("Bağlantı yok");
    }

    @Test
    void cspHeaderIsPresent() throws Exception {
        mvc.perform(get("/sw.js"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        containsString("default-src 'self'")));
        mvc.perform(get("/manifest.webmanifest"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        containsString("default-src 'self'")));
    }

    @Test
    void cspAllowsBlobForGlbTexturesButNotWasm() throws Exception {
        // 3D evin GLB modelleri gömülü dokularını blob: adresinden okur; WebAssembly'ye izin yok.
        mvc.perform(get("/sw.js"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        containsString("connect-src 'self' blob:")))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        containsString("img-src 'self' data: blob:")))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        org.hamcrest.Matchers.not(
                                                containsString("wasm-unsafe-eval"))));
    }
}
