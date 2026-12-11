package com.homepilot.demo;

import com.homepilot.automation.AutomationEngine;
import com.homepilot.automation.Rule;
import com.homepilot.automation.RuleRepository;
import com.homepilot.automation.RuleRequest;
import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Op;
import com.homepilot.automation.model.Trigger;
import com.homepilot.common.ApiException.ConflictException;
import com.homepilot.device.Device;
import com.homepilot.device.DeviceDto;
import com.homepilot.device.DeviceRepository;
import com.homepilot.event.DemoUpdatedEvent;
import com.homepilot.event.DeviceUpdatedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.sensor.Sensor;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimulationSettings;
import com.homepilot.simulation.SimulationTicker;
import com.homepilot.simulation.model.OutdoorProfile;
import com.homepilot.simulation.model.Rng;
import com.homepilot.user.Role;
import com.homepilot.user.UserRepository;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.JsonNodeFactory;

/**
 * Sunum modunu yürütür: hazırlık, adımlar ve bitiş. Durum bellekte tutulur; ev üzerindeki bütün
 * değişiklikler simülasyon motorunun iş parçacığında yapılır.
 */
@Service
@ConditionalOnProperty(name = "homepilot.demo.enabled", havingValue = "true")
@EnableConfigurationProperties(DemoProperties.class)
public class DemoService {

    static final String PREFIX = "Sunum: ";

    /** Sunum kurallarının ve adımlarının kullandığı cihazlar. */
    static final List<String> DEMO_DEVICES =
            List.of("Salon Lambası", "Koridor Lambası", "Salon Kliması");

    static final String NOT_STARTED = "Sunum başlatılmadı";
    static final String FINISHED = "Sunum bitti";
    static final String RUNNING = "Adım sürüyor";

    /** 4. adımda ısınmanın gösterildiği simüle dakika sayısı. */
    static final int HEATING_MINUTES = 20;

    private static final Logger log = LoggerFactory.getLogger(DemoService.class);
    static final String MEMBER_USERNAME = "uye";
    static final LocalTime START_TIME = LocalTime.of(17, 55);
    static final long SEED = 42;

    private static final JsonNodeFactory JSON = JsonNodeFactory.instance;

    private final SimulationTicker ticker;
    private final HomeState home;
    private final DeviceRepository devices;
    private final RuleRepository rules;
    private final AutomationEngine automation;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final ObjectMapper mapper;
    private final EventBus bus;
    private final DemoProperties props;

    // Okumalar kilitsiz (ısınma iş parçacığı bitişte kilit beklemeden yayınlar); yazmalar kilitli.
    private volatile boolean active;
    private volatile int step;
    private volatile boolean running;
    private Thread heating;

    public DemoService(
            SimulationTicker ticker,
            HomeState home,
            DeviceRepository devices,
            RuleRepository rules,
            AutomationEngine automation,
            UserRepository users,
            PasswordEncoder encoder,
            ObjectMapper mapper,
            EventBus bus,
            DemoProperties props) {
        this.ticker = ticker;
        this.home = home;
        this.devices = devices;
        this.rules = rules;
        this.automation = automation;
        this.users = users;
        this.encoder = encoder;
        this.mapper = mapper;
        this.bus = bus;
        this.props = props;
    }

    public DemoState state() {
        return new DemoState(active, step, running, DemoScenario.STEPS);
    }

    /**
     * Evi sunumun başlangıç durumuna getirir. Her çağrıda aynı durum (saat yalnızca ileri gider).
     */
    public synchronized DemoState start() throws Exception {
        // Eksik cihaz/sensör varsa hiçbir şeye dokunmadan reddedilir (ev yarıda kalmasın).
        requirePrerequisites();
        stopHeating();
        // 1) Rastgelelik ve simülasyon
        ticker.setScripted(true);
        ticker.updateSettings(new SimulationSettings(1, true, OutdoorProfile.KIS));
        // Tohumlu rastgelelik duraklatmadan sonra ve motor kuyruğunda kurulur: kuyrukta bekleyen
        // bir adım (ör. kesilen ısınmanın adımı) tohumlu diziden sayı tüketmesin.
        Random random = new Random(SEED);
        ticker.runOnEngine(() -> {
            ticker.setRng(random::nextDouble);
            return null;
        });

        // 2) Kurallar: önceki sunum kuralları silinir, diğerleri kapatılır
        for (Rule rule : rules.findAll()) {
            if (rule.name().startsWith(PREFIX)) {
                rules.delete(rule.id());
            } else if (rule.enabled()) {
                rules.setEnabled(rule.id(), false);
            }
        }
        automation.reload();

        // 3) Cihazlar ve sensörler başlangıç değerlerine
        ticker.runOnEngine(() -> {
            resetDevices();
            return null;
        });
        for (Map.Entry<String, Double> e : DemoStartState.SENSORS.entrySet()) {
            ticker.setSensorValue(sensorId(e.getKey()), e.getValue());
        }

        // 4) Saat
        ticker.jumpForwardTo(START_TIME);

        // 5) Sunum kuralları; motor yeni kuralları ve karşılaştırma tabanını yükler
        writeRules();
        automation.reload();

        // 6) Telefon penceresinin üye hesabı
        // Rehberdeki şifre her zaman çalışsın: hesap varsa şifresi ve rolü sıfırlanır.
        if (!props.memberPassword().isBlank()) {
            String hash = encoder.encode(props.memberPassword());
            var existing = users.findByUsername(MEMBER_USERNAME);
            if (existing.isEmpty()) {
                users.insert(MEMBER_USERNAME, hash, "Üye", Role.MEMBER);
            } else {
                var u = existing.get();
                users.update(u.id(), u.displayName(), Role.MEMBER, true, hash);
            }
        }

        active = true;
        step = 0;
        return publish();
    }

    /** Sıradaki adımı uygular; bir adım iki kez uygulanmaz. */
    public synchronized DemoState next() throws Exception {
        if (!active) {
            throw new ConflictException(NOT_STARTED);
        }
        if (running) {
            throw new ConflictException(RUNNING);
        }
        if (step >= DemoScenario.STEPS.size()) {
            throw new ConflictException(FINISHED);
        }
        int n = step + 1;
        switch (n) {
            case 1 -> ticker.stepOnce(Duration.ofMinutes(5)); // 17:55 → 18:00: saat tetikleyicisi
            case 3 -> ticker.setSensorValue(sensorId("Koridor Hareket"), 1);
            case 4 -> {
                ticker.setSensorValue(sensorId("Koridor Hareket"), 0);
                ticker.setSensorValue(sensorId("Salon Sıcaklığı"), 18.6);
                startHeating();
            }
            default -> {} // 2, 5, 6, 7: sunan yapar, panel ipucu verir
        }
        settle();
        step = n;
        return publish();
    }

    /**
     * Sunumu bitirir: rastgelelik döner, simülasyon hız 1'de sürer; veri olduğu gibi kalır. Sunum
     * kuralları kapatılır (yoksa rastgele hareket soru-cevapta dakikada bir uyarı üretir); bir
     * sonraki "Sunumu başlat" onları yeniden yazar.
     */
    public synchronized DemoState stop() throws Exception {
        stopHeating();
        boolean changed = false;
        for (Rule rule : rules.findAll()) {
            if (rule.name().startsWith(PREFIX) && rule.enabled()) {
                rules.setEnabled(rule.id(), false);
                changed = true;
            }
        }
        if (changed) {
            automation.reload();
        }
        ticker.setScripted(false);
        ticker.setRng(Rng.system());
        ticker.updateSettings(new SimulationSettings(1, false, ticker.status().outdoorProfile()));
        active = false;
        return publish();
    }

    /**
     * Sunum sürerken sunucu kapandıysa açılışta toparlar: açık kalan sunum kuralları kapatılır,
     * simülasyon hız 1'de sürer. Sunum izi yoksa hiçbir şeye dokunmaz.
     */
    @EventListener(ApplicationReadyEvent.class)
    public synchronized void recoverAfterRestart() throws Exception {
        if (active) {
            return;
        }
        boolean leftover = false;
        for (Rule rule : rules.findAll()) {
            if (rule.name().startsWith(PREFIX) && rule.enabled()) {
                rules.setEnabled(rule.id(), false);
                leftover = true;
            }
        }
        if (!leftover) {
            return;
        }
        automation.reload();
        ticker.updateSettings(new SimulationSettings(1, false, ticker.status().outdoorProfile()));
        log.info("Yarım kalan sunum toparlandı: sunum kuralları kapatıldı, simülasyon sürüyor");
    }

    @PreDestroy
    void shutdown() {
        stopHeating();
    }

    /** 4. adım: ısınma, ekranda izlenebilsin diye simüle dakika dakika, gerçek zamanda aralıklı. */
    private void startHeating() {
        running = true;
        heating =
                Thread.ofVirtual()
                        .name("demo-heating")
                        .start(() -> {
                            try {
                                for (int i = 0; i < HEATING_MINUTES; i++) {
                                    if (!props.stepInterval().isZero()) {
                                        Thread.sleep(props.stepInterval());
                                    }
                                    ticker.stepOnce(Duration.ofMinutes(1));
                                }
                                settle();
                            } catch (InterruptedException e) {
                                Thread.currentThread().interrupt();
                            } catch (Exception e) {
                                log.warn("Sunumun ısınma adımı yarıda kaldı: {}", e.toString());
                            } finally {
                                running = false;
                                publish();
                            }
                        });
    }

    private void stopHeating() {
        Thread t = heating;
        if (t != null && t.isAlive()) {
            t.interrupt();
            try {
                t.join(Duration.ofSeconds(5));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        heating = null;
        running = false;
    }

    /**
     * Adımın yayınladığı olaylar motor kuyruğunda işlensin (kural tetiklenmesi, onun cihaz
     * komutları); yanıt ekran güncellendikten sonra dönsün.
     */
    private void settle() throws Exception {
        for (int i = 0; i < 3; i++) {
            ticker.runOnEngine(() -> null);
        }
    }

    /** Yalnızca motor iş parçacığında. */
    private void resetDevices() {
        Instant now = Instant.now();
        for (Device d : home.snapshot()) {
            String json = DemoStartState.DEVICES.get(d.name());
            if (json == null) {
                continue; // tohumda olmayan cihaz olduğu gibi kalır
            }
            JsonNode start = mapper.readTree(json);
            if (start.equals(d.state())) {
                continue;
            }
            if (devices.updateState(d.id(), start, d.version(), now) == 0) {
                throw new IllegalStateException("Cihaz durumu yazılamadı: " + d.name());
            }
            Device updated = d.withState(start, d.version() + 1, now);
            home.put(updated);
            bus.publish(new DeviceUpdatedEvent(DeviceDto.from(updated)));
        }
    }

    private void writeRules() {
        long salonLamp = deviceId("Salon Lambası");
        long corridorLamp = deviceId("Koridor Lambası");
        long salonAc = deviceId("Salon Kliması");
        rules.insert(
                new RuleRequest(
                        PREFIX + "Akşam ışıkları",
                        true,
                        new Trigger.Time("18:00", Set.of()),
                        List.of(),
                        List.of(
                                new Action.DeviceCommand(
                                        salonLamp, "SET_POWER", JSON.booleanNode(true)),
                                new Action.DeviceCommand(
                                        corridorLamp, "SET_POWER", JSON.booleanNode(true)),
                                new Action.Notify(
                                        "Akşam oldu, salon ve koridor ışıkları yandı",
                                        Action.Level.INFO)),
                        60));
        rules.insert(
                new RuleRequest(
                        PREFIX + "Koridorda hareket",
                        true,
                        new Trigger.SensorThreshold(sensorId("Koridor Hareket"), Op.GT, 0.5),
                        List.of(),
                        List.of(
                                new Action.Notify(
                                        "Koridorda hareket algılandı", Action.Level.WARNING)),
                        60));
        rules.insert(
                new RuleRequest(
                        PREFIX + "Salon soğudu",
                        true,
                        new Trigger.SensorThreshold(sensorId("Salon Sıcaklığı"), Op.LT, 19),
                        List.of(),
                        List.of(
                                new Action.DeviceCommand(
                                        salonAc, "SET_MODE", JSON.stringNode("HEAT")),
                                new Action.DeviceCommand(
                                        salonAc, "SET_TARGET_TEMP", JSON.numberNode(22.0)),
                                new Action.Notify(
                                        "Salon 19 °C'nin altına indi, klima ısıtmaya alındı",
                                        Action.Level.INFO)),
                        60));
    }

    private void requirePrerequisites() {
        for (String name : DEMO_DEVICES) {
            if (home.snapshot().stream().noneMatch(d -> d.name().equals(name))) {
                throw new ConflictException("Sunum için gerekli cihaz yok: " + name);
            }
        }
        for (String name : DemoStartState.SENSORS.keySet()) {
            if (home.sensors().stream().noneMatch(x -> x.name().equals(name))) {
                throw new ConflictException("Sunum için gerekli sensör yok: " + name);
            }
        }
    }

    long deviceId(String name) {
        return home.snapshot().stream()
                .filter(d -> d.name().equals(name))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Cihaz yok: " + name))
                .id();
    }

    long sensorId(String name) {
        return home.sensors().stream()
                .filter(s -> s.name().equals(name))
                .map(Sensor::id)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Sensör yok: " + name));
    }

    private DemoState publish() {
        DemoState s = state();
        bus.publish(new DemoUpdatedEvent(s));
        return s;
    }
}
