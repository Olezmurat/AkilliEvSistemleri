package com.homepilot.stream;

import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.DemoUpdatedEvent;
import com.homepilot.event.DeviceUpdatedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.event.SimulationUpdatedEvent;
import com.homepilot.user.UserAccessRevoked;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

/**
 * Açık SSE bağlantılarını tutar ve olayları hepsine yayınlar. Gönderim ayrı bir yürütücüde yapılır;
 * böylece yavaş bir istemci simülasyon motorunu bekletmez.
 */
@Component
public class SseHub {

    static final long HEARTBEAT_MS = 20_000;

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    /** Her bağlantının sahibi olan kullanıcı; erişimi kaldırılınca bağlantıları kapatılır. */
    private final Map<SseEmitter, Long> owners = new ConcurrentHashMap<>();

    private final Executor sender;

    @Autowired
    public SseHub(EventBus bus) {
        this(
                bus,
                Executors.newSingleThreadExecutor(Thread.ofVirtual().name("sse-sender").factory()));
    }

    SseHub(EventBus bus, Executor sender) {
        this.sender = sender;
        bus.subscribe(event -> {
            switch (event) {
                case DeviceUpdatedEvent e -> broadcast("device.updated", e.device());
                case SensorUpdatedEvent e -> broadcast("sensor.updated", e.sensor());
                case SimulationUpdatedEvent e -> broadcast("simulation.updated", e.status());
                case AutomationFiredEvent e -> broadcast("automation.fired", e);
                case DemoUpdatedEvent e -> broadcast("demo.updated", e.state());
                default -> {}
            }
        });
    }

    public SseEmitter register(long userId) {
        SseEmitter emitter =
                new SseEmitter(0L); // zaman aşımı yok; heartbeat bağlantıyı canlı tutar
        add(emitter, userId);
        return emitter;
    }

    void add(SseEmitter emitter) {
        add(emitter, -1);
    }

    void add(SseEmitter emitter, long userId) {
        emitters.add(emitter);
        owners.put(emitter, userId);
        emitter.onCompletion(() -> forget(emitter));
        emitter.onTimeout(() -> forget(emitter));
        emitter.onError(t -> forget(emitter));
    }

    private void forget(SseEmitter emitter) {
        emitters.remove(emitter);
        owners.remove(emitter);
    }

    /** Kapatılan veya silinen kullanıcının açık akışlarını, işlem kaydedildikten sonra bitirir. */
    @TransactionalEventListener(fallbackExecution = true)
    public void onAccessRevoked(UserAccessRevoked revoked) {
        for (SseEmitter emitter : emitters) {
            if (owners.getOrDefault(emitter, -1L) == revoked.userId()) {
                forget(emitter);
                emitter.complete();
            }
        }
    }

    public void broadcast(String eventName, Object data) {
        sendAll(() -> SseEmitter.event().name(eventName).data(data));
    }

    @Scheduled(fixedRate = HEARTBEAT_MS)
    public void heartbeat() {
        sendAll(() -> SseEmitter.event().comment("ping"));
    }

    public int connectionCount() {
        return emitters.size();
    }

    private void sendAll(java.util.function.Supplier<SseEventBuilder> event) {
        sender.execute(() -> {
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(event.get());
                } catch (IOException | IllegalStateException e) {
                    forget(emitter);
                    emitter.completeWithError(e);
                }
            }
        });
    }
}
