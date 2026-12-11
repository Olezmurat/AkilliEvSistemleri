package com.homepilot.stream;

import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.DeviceUpdatedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.event.SimulationUpdatedEvent;
import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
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
                default -> {}
            }
        });
    }

    public SseEmitter register() {
        SseEmitter emitter =
                new SseEmitter(0L); // zaman aşımı yok; heartbeat bağlantıyı canlı tutar
        add(emitter);
        return emitter;
    }

    void add(SseEmitter emitter) {
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(t -> emitters.remove(emitter));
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
                    emitters.remove(emitter);
                    emitter.completeWithError(e);
                }
            }
        });
    }
}
