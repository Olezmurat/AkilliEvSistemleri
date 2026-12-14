package com.homepilot.push;

import java.nio.file.Path;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

@Configuration
class PushConfig {

    private static final Logger log = LoggerFactory.getLogger(PushConfig.class);

    /**
     * Geçerli anahtarlar: ortam değişkenleri verildiyse onlar; verilmediyse ve yerel anahtar
     * dosyası tanımlıysa (yerel/dev profili) o dosyadaki ya da yeni üretilen çift.
     */
    @Bean
    PushProperties pushProperties(Environment env) {
        PushProperties props =
                Binder.get(env)
                        .bind("homepilot.push", PushProperties.class)
                        .orElseGet(() -> new PushProperties(null, null, null, null));
        if (props.enabled()
                || !PushProperties.present(props.localKeyFile())
                || !PushProperties.present(props.subject())) {
            return props;
        }
        try {
            Path file = Path.of(props.localKeyFile());
            String[] keys = LocalVapidKeys.loadOrCreate(file);
            log.info("Yerel VAPID anahtarları kullanılıyor: {}", file);
            return new PushProperties(keys[0], keys[1], props.subject(), props.localKeyFile());
        } catch (Exception e) {
            log.warn("Yerel VAPID anahtarları hazırlanamadı, bildirimler kapalı: {}", e.toString());
            return props;
        }
    }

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
}
