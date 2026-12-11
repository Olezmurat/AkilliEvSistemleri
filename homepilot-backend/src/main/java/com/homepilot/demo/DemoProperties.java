package com.homepilot.demo;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Sunum modu ayarları ({@code sunum} profili). {@code enabled} yanlışsa sunum modu hiç oluşmaz.
 *
 * @param memberPassword hazırlıkta oluşturulan {@code uye} hesabının şifresi (yalnızca yerel)
 * @param stepInterval 4. adımdaki ısınma dizisinin adımları arasındaki gerçek süre
 */
@ConfigurationProperties("homepilot.demo")
public record DemoProperties(boolean enabled, String memberPassword, Duration stepInterval) {

    public DemoProperties {
        memberPassword = memberPassword == null ? "" : memberPassword;
        stepInterval = stepInterval == null ? Duration.ofSeconds(1) : stepInterval;
    }
}
