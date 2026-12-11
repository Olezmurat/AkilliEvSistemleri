package com.homepilot.push;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(PushProperties.class)
class PushConfig {

    private static final Logger log = LoggerFactory.getLogger(PushConfig.class);

    /** Anahtarlar yoksa gönderici oluşmaz; push kapalıdır. */
    @Bean
    PushSender pushSender(PushProperties props) {
        if (!props.enabled()) {
            log.warn(
                    "Push bildirimleri kapalı: HOMEPILOT_VAPID_PUBLIC_KEY, HOMEPILOT_VAPID_PRIVATE_KEY"
                            + " ve HOMEPILOT_VAPID_SUBJECT ayarlanmamış");
            return null;
        }
        return new WebPushSender(props);
    }

    @Bean(destroyMethod = "shutdownNow")
    ExecutorService pushExecutor() {
        return Executors.newSingleThreadExecutor(Thread.ofVirtual().name("push-sender").factory());
    }
}
