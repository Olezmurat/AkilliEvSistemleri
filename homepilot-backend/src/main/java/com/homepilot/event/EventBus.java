package com.homepilot.event;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Consumer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Uygulama içi basit yayın/abone mekanizması. Abonelerin hatası yayıncıyı etkilemez. */
@Component
public class EventBus {

    private static final Logger log = LoggerFactory.getLogger(EventBus.class);

    private final List<Consumer<Object>> subscribers = new CopyOnWriteArrayList<>();

    public void publish(Object event) {
        for (Consumer<Object> s : subscribers) {
            try {
                s.accept(event);
            } catch (RuntimeException e) {
                log.warn("Olay abonesi hata verdi: {}", e.toString());
            }
        }
    }

    /** Abone olur; dönen Runnable aboneliği iptal eder. */
    public Runnable subscribe(Consumer<Object> subscriber) {
        subscribers.add(subscriber);
        return () -> subscribers.remove(subscriber);
    }
}
