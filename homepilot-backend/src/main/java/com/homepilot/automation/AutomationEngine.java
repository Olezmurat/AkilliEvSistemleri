package com.homepilot.automation;

import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Trigger;
import com.homepilot.device.CommandRequest;
import com.homepilot.device.Device;
import com.homepilot.device.DeviceCommandService;
import com.homepilot.device.DeviceDto;
import com.homepilot.event.ActorType;
import com.homepilot.event.AutomationChangedEvent;
import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.DeviceUpdatedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.event.SimulationTickedEvent;
import com.homepilot.scene.SceneRunner;
import com.homepilot.sensor.Sensor;
import com.homepilot.sensor.SensorDto;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimClock;
import com.homepilot.simulation.SimulationEngine;
import jakarta.annotation.PostConstruct;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * Olay güdümlü kural motoru. Yalnızca değişen sensör/cihazla ilgili kurallar değerlendirilir.
 * Değerlendirme ve aksiyonlar motor iş parçacığında, olaydan sonra kuyruğa alınan ayrı görevlerde
 * çalışır. Bir kuralın aksiyonunun ürettiği olay bir derin seviyede değerlendirilir; 3'ten derin
 * zincir durdurulur.
 */
@Component
public class AutomationEngine {

    private static final Logger log = LoggerFactory.getLogger(AutomationEngine.class);
    static final int MAX_DEPTH = 3;
    static final ZoneId ZONE = ZoneId.of("Europe/Istanbul");

    private final SimulationEngine engine;
    private final EventBus bus;
    private final RuleRepository repository;
    private final HomeState home;
    private final SimClock clock;
    private final DeviceCommandService commands;
    private final SceneRunner scenes;

    // Aşağıdakilere yalnızca motor iş parçacığı dokunur.
    private List<Rule> rules = List.of();
    private final Map<Long, Double> lastSensorValues = new HashMap<>();
    private final Map<Long, JsonNode> lastDeviceStates = new HashMap<>();

    /** Şu an aksiyonları çalışan kuralın derinliği; 0 = kural çalışmıyor. */
    private int executingDepth = 0;

    public AutomationEngine(
            SimulationEngine engine,
            EventBus bus,
            RuleRepository repository,
            HomeState home,
            SimClock clock,
            DeviceCommandService commands,
            SceneRunner scenes) {
        this.engine = engine;
        this.bus = bus;
        this.repository = repository;
        this.home = home;
        this.clock = clock;
        this.commands = commands;
        this.scenes = scenes;
    }

    @PostConstruct
    void start() throws Exception {
        bus.subscribe(this::onEvent);
        reload();
    }

    /**
     * Kuralları ve karşılaştırma tabanını yeniden yükler ve bitmesini bekler. Motor iş
     * parçacığından çağrılmamalı.
     */
    public void reload() throws InterruptedException, ExecutionException {
        engine.submit(
                        () -> {
                            load();
                            return null;
                        })
                .get();
    }

    private void load() {
        rules = repository.findAll();
        lastSensorValues.clear();
        home.sensors().forEach(s -> lastSensorValues.put(s.id(), s.value()));
        lastDeviceStates.clear();
        home.snapshot().forEach(d -> lastDeviceStates.put(d.id(), d.state()));
    }

    private void onEvent(Object event) {
        switch (event) {
            case AutomationChangedEvent e -> enqueue(this::load);
            case SensorUpdatedEvent e -> {
                int depth = depthOfNewEvent();
                enqueue(() -> onSensor(e.sensor(), depth));
            }
            case DeviceUpdatedEvent e -> {
                int depth = depthOfNewEvent();
                enqueue(() -> onDevice(e.device(), depth));
            }
            case SimulationTickedEvent e -> enqueue(() -> onTick(e.from(), e.to()));
            default -> {}
        }
    }

    /**
     * Olay bir kuralın aksiyonu sırasında (motor iş parçacığında) yayınlandıysa bir derin
     * seviyededir.
     */
    private int depthOfNewEvent() {
        return engine.isEngineThread() ? executingDepth + 1 : 1;
    }

    private void enqueue(Runnable task) {
        engine.submit(() -> {
            try {
                task.run();
            } catch (RuntimeException e) {
                log.error("Otomasyon değerlendirmesi başarısız", e);
            }
            return null;
        });
    }

    private void onSensor(SensorDto sensor, int depth) {
        Double prev = lastSensorValues.put(sensor.id(), sensor.value());
        if (prev == null || !withinDepth(depth)) {
            return;
        }
        for (Rule rule : rules) {
            if (rule.enabled()
                    && rule.trigger() instanceof Trigger.SensorThreshold t
                    && t.sensorId() == sensor.id()
                    && TriggerMatcher.sensorCrossed(t.op(), t.value(), prev, sensor.value())) {
                fire(rule, depth);
            }
        }
    }

    private void onDevice(DeviceDto device, int depth) {
        JsonNode prev = lastDeviceStates.put(device.id(), device.state());
        if (!withinDepth(depth)) {
            return;
        }
        for (Rule rule : rules) {
            if (rule.enabled()
                    && rule.trigger() instanceof Trigger.DeviceState t
                    && t.deviceId() == device.id()
                    && TriggerMatcher.deviceBecame(prev, device.state(), t.field(), t.value())) {
                fire(rule, depth);
            }
        }
    }

    private void onTick(Instant from, Instant to) {
        for (Rule rule : rules) {
            if (rule.enabled() && rule.trigger() instanceof Trigger.Time t) {
                TriggerMatcher.matchInWindow(
                                LocalTime.parse(t.at()),
                                from.atZone(ZONE),
                                to.atZone(ZONE),
                                t.days())
                        .ifPresent(at -> fire(rule, 1, at.toLocalTime()));
            }
        }
    }

    private boolean withinDepth(int depth) {
        if (depth > MAX_DEPTH) {
            log.warn("Otomasyon zinciri {} seviyede durduruldu (en fazla {})", depth, MAX_DEPTH);
            return false;
        }
        return true;
    }

    private void fire(Rule rule, int depth) {
        fire(rule, depth, null);
    }

    /**
     * @param conditionTime koşulların değerlendirileceği saat; null ise şimdiki simüle saat
     */
    private void fire(Rule rule, int depth, LocalTime conditionTime) {
        Instant now = clock.now();
        Rule current = rules.stream().filter(r -> r.id() == rule.id()).findFirst().orElse(rule);
        if (current.lastFiredAt() != null
                && current.lastFiredAt().plusSeconds(current.cooldownSeconds()).isAfter(now)) {
            return;
        }
        ConditionEvaluator.Lookup lookup =
                new ConditionEvaluator.Lookup(
                        id -> home.get(id).map(Device::state).orElse(null),
                        id -> home.sensor(id).map(Sensor::value).orElse(null));
        if (!ConditionEvaluator.allMatch(
                current.conditions(),
                lookup,
                conditionTime != null ? conditionTime : now.atZone(ZONE).toLocalTime())) {
            return;
        }

        repository.markFired(current.id(), now);
        Rule firedRule = current.withLastFiredAt(now);
        rules = rules.stream().map(r -> r.id() == firedRule.id() ? firedRule : r).toList();

        List<Map.Entry<Integer, Action.Notify>> notifications = new ArrayList<>();
        int outer = executingDepth;
        executingDepth = depth;
        try {
            List<Action> actions = current.actions();
            for (int i = 0; i < actions.size(); i++) {
                Action action = actions.get(i);
                try {
                    switch (action) {
                        case Action.DeviceCommand dc ->
                                commands.applyOnEngine(
                                        dc.deviceId(),
                                        new CommandRequest(dc.action(), dc.value()),
                                        ActorType.AUTOMATION,
                                        current.id());
                        case Action.RunScene rs -> scenes.runOnEngine(rs.sceneId());
                        case Action.Notify n -> notifications.add(Map.entry(i, n));
                    }
                } catch (RuntimeException e) {
                    log.warn(
                            "'{}' otomasyonunun aksiyonu uygulanamadı ({}): {}",
                            current.name(),
                            action,
                            e.getMessage());
                }
            }
        } finally {
            executingDepth = outer;
        }

        if (notifications.isEmpty()) {
            bus.publish(
                    new AutomationFiredEvent(current.id(), current.name(), now, null, null, -1));
        }
        for (Map.Entry<Integer, Action.Notify> e : notifications) {
            Action.Notify n = e.getValue();
            bus.publish(
                    new AutomationFiredEvent(
                            current.id(), current.name(), now, n.message(), n.level(), e.getKey()));
        }
        log.info("Otomasyon çalıştı: '{}' (derinlik {})", current.name(), depth);
    }
}
