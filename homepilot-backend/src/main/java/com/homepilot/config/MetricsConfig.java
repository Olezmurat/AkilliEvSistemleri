package com.homepilot.config;

import com.homepilot.stream.SseHub;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.binder.MeterBinder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Uygulamaya özgü metrikler; tick ve komut süreleri kendi sınıflarında ölçülür. */
@Configuration
public class MetricsConfig {

    @Bean
    MeterBinder sseConnections(SseHub hub) {
        return registry ->
                Gauge.builder("homepilot.sse.connections", hub, SseHub::connectionCount)
                        .description("Açık SSE bağlantısı sayısı")
                        .register(registry);
    }
}
