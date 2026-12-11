package com.homepilot.config;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Telefon uygulaması manifesti tarayıcıların beklediği {@code application/manifest+json} türüyle
 * sunulur. Spring'in ve Tomcat'in hazır tür tablolarında {@code .webmanifest} yok.
 */
@RestController
class ManifestController {

    static final String MANIFEST_TYPE = "application/manifest+json";

    private final Resource manifest = new ClassPathResource("static/manifest.webmanifest");

    @GetMapping(value = "/manifest.webmanifest", produces = MANIFEST_TYPE)
    ResponseEntity<Resource> manifest() {
        if (!manifest.exists()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(manifest);
    }
}
