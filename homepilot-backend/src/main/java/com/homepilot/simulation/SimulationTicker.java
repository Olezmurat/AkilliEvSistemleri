package com.homepilot.simulation;

import com.homepilot.device.Device;
import com.homepilot.device.DeviceCommandService;
import com.homepilot.device.DeviceType;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.event.SimulationTickedEvent;
import com.homepilot.event.SimulationUpdatedEvent;
import com.homepilot.room.RoomRepository;
import com.homepilot.sensor.Sensor;
import com.homepilot.sensor.SensorDto;
import com.homepilot.sensor.SensorReadingRepository;
import com.homepilot.sensor.SensorRepository;
import com.homepilot.sensor.SensorType;
import com.homepilot.simulation.ReadingAggregator.Reading;
import com.homepilot.simulation.model.ApplianceModel;
import com.homepilot.simulation.model.BatteryModel;
import com.homepilot.simulation.model.EnergyModel;
import com.homepilot.simulation.model.OccupancyModel;
import com.homepilot.simulation.model.OutdoorModel;
import com.homepilot.simulation.model.OutdoorProfile;
import com.homepilot.simulation.model.Rng;
import com.homepilot.simulation.model.RoomClimateModel;
import com.homepilot.simulation.model.RoomClimateModel.ThermostatSetting;
import com.homepilot.simulation.model.SolarModel;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Her 5 saniyede bir evi simüle eder: zamanı ilerletir, fizik modellerini uygular, eşiği aşan
 * sensör değişikliklerini kaydedip yayınlar ve dakikalık özetleri yazar. Tüm işler motor iş
 * parçacığında çalışır.
 */
@Component
public class SimulationTicker {

    private static final Logger log = LoggerFactory.getLogger(SimulationTicker.class);
    static final Duration TICK = Duration.ofSeconds(5);
    static final ZoneId ZONE = ZoneId.of("Europe/Istanbul");

    private final SimulationEngine engine;
    private final HomeState home;
    private final SimClock clock;
    private final SimulationSettingsRepository settingsRepository;
    private final SensorRepository sensors;
    private final SensorReadingRepository readings;
    private final RoomRepository rooms;
    private final EventBus bus;
    private final DeviceCommandService deviceCommands;
    private final long tickMs;

    private final ReadingAggregator aggregator = new ReadingAggregator();

    /**
     * Modelin gerçek (yuvarlanmamış) değerleri; yayınlanan değerler bunların eşik üstü
     * değişimleridir.
     */
    private final Map<Long, Double> trueValues = new HashMap<>();

    private Set<Long> bathroomIds = Set.of();
    private volatile SimulationSettings settings =
            new SimulationSettings(1, false, OutdoorProfile.BAHAR);
    private volatile Rng rng = Rng.system();
    private volatile boolean scripted;
    private final Timer tickTimer;

    public SimulationTicker(
            SimulationEngine engine,
            HomeState home,
            SimClock clock,
            SimulationSettingsRepository settingsRepository,
            SensorRepository sensors,
            SensorReadingRepository readings,
            RoomRepository rooms,
            EventBus bus,
            DeviceCommandService deviceCommands,
            @Value("${homepilot.simulation.tick-ms:5000}") long tickMs,
            MeterRegistry meters) {
        this.tickTimer =
                Timer.builder("homepilot.simulation.tick")
                        .description("Bir simülasyon adımının süresi")
                        .register(meters);
        this.engine = engine;
        this.home = home;
        this.clock = clock;
        this.settingsRepository = settingsRepository;
        this.sensors = sensors;
        this.readings = readings;
        this.rooms = rooms;
        this.bus = bus;
        this.deviceCommands = deviceCommands;
        this.tickMs = tickMs;
    }

    @PostConstruct
    void start() throws Exception {
        reset();
        if (tickMs > 0) {
            engine.scheduleAtFixedRate(this::tick, tickMs);
        }
    }

    /** Ayarları ve model durumunu veritabanı/HomeState'ten yeniden yükler. */
    public void reset() throws Exception {
        onEngine(() -> {
            settings = settingsRepository.load();
            restoreClock();
            bathroomIds =
                    rooms.findAllOrdered().stream()
                            .filter(r -> r.name().equals("Banyo"))
                            .map(RoomRepository.Room::id)
                            .collect(Collectors.toSet());
            trueValues.clear();
            home.sensors().forEach(s -> trueValues.put(s.id(), s.value()));
            aggregator.drain();
            return null;
        });
    }

    /**
     * Simüle saati kaldığı yerden sürdürür: kayıtlı saat ile sensörlerin son damgasının büyüğü.
     * Saat asla geriye alınmaz; aksi halde aynı dakikalar yeniden yazılır ve istemciler yeni
     * değerleri eski sanır.
     */
    private void restoreClock() {
        Instant restored = settingsRepository.loadSimTime().orElse(Instant.MIN);
        for (Sensor s : home.sensors()) {
            if (s.updatedAt().isAfter(restored)) {
                restored = s.updatedAt();
            }
        }
        if (restored.isAfter(clock.now())) {
            clock.set(restored);
        }
    }

    public SimulationStatus status() {
        SimulationSettings s = settings;
        return new SimulationStatus(clock.now(), s.speed(), s.paused(), s.outdoorProfile());
    }

    public SimulationStatus updateSettings(SimulationSettings newSettings) throws Exception {
        return onEngine(() -> {
            settingsRepository.save(newSettings);
            settingsRepository.saveSimTime(clock.now());
            settings = newSettings;
            SimulationStatus status = status();
            bus.publish(new SimulationUpdatedEvent(status));
            return status;
        });
    }

    /**
     * Bir adımı motor iş parçacığında çalıştırır ve bitmesini bekler (testler ve elle tetikleme
     * için).
     */
    public void runTick() throws Exception {
        onEngine(() -> {
            tick();
            return null;
        });
    }

    /**
     * Saati şimdiki simüle saatten kesin sonraki ilk {@code at} anına (İstanbul) alır. Saat asla
     * geri gitmez; arada okuma kaydı yazılmaz.
     */
    public Instant jumpForwardTo(LocalTime at) throws Exception {
        return onEngine(() -> {
            Instant now = clock.now();
            ZonedDateTime local = now.atZone(ZONE);
            ZonedDateTime target = local.toLocalDate().atTime(at).atZone(ZONE);
            if (!target.toInstant().isAfter(now)) {
                target = target.plusDays(1);
            }
            Instant t = target.toInstant();
            if (t.isBefore(now)) {
                throw new IllegalStateException("Simüle saat geri alınamaz");
            }
            readings.upsert(aggregator.drain());
            clock.set(t);
            settingsRepository.saveSimTime(t);
            bus.publish(new SimulationUpdatedEvent(status()));
            return t;
        });
    }

    /** Duraklatılmış olsa bile tam bir adım koşar ve saati {@code dt} ilerletir (testler). */
    public void stepOnce(Duration dt) throws Exception {
        onEngine(() -> {
            tickTimer.record(() -> runTickBody(dt));
            return null;
        });
    }

    /** Sensörün gerçek ve yayınlanan değerini hemen değiştirir (testler). */
    public void setSensorValue(long sensorId, double value) throws Exception {
        onEngine(() -> {
            Sensor sensor =
                    home.sensor(sensorId)
                            .orElseThrow(() -> new IllegalArgumentException("Sensör yok"));
            trueValues.put(sensorId, value);
            Sensor updated = sensor.withValue(round(sensor.type(), value), clock.now());
            sensors.updateValues(List.of(updated));
            home.putSensor(updated);
            bus.publish(new SensorUpdatedEvent(SensorDto.from(updated)));
            return null;
        });
    }

    /** {@code true} iken hareket ve kapı/pencere sensörlerini yalnızca senaryo değiştirir. */
    public void setScripted(boolean scripted) {
        this.scripted = scripted;
    }

    /** Bir işi motor iş parçacığında çalıştırır ve sonucunu bekler. */
    public <T> T runOnEngine(Callable<T> task) throws Exception {
        return onEngine(task);
    }

    /** Testler için: rastgelelik kaynağını değiştirir. */
    public void setRng(Rng rng) {
        this.rng = rng;
    }

    /** Yalnızca motor iş parçacığında çalışır. */
    void tick() {
        tickTimer.record(() -> runTickBody());
    }

    private void runTickBody() {
        SimulationSettings s = settings;
        if (s.paused()) {
            return;
        }
        runTickBody(TICK.multipliedBy(s.speed()));
    }

    private void runTickBody(Duration dt) {
        SimulationSettings s = settings;
        clock.advance(dt);
        Instant now = clock.now();
        ZonedDateTime local = now.atZone(ZONE);
        double dtMinutes = dt.toMillis() / 60_000.0;

        List<Device> devices = home.snapshot();
        List<Sensor> all = home.sensors();
        Map<Long, Double> next = new HashMap<>();

        double outdoor = OutdoorModel.temperature(local, s.outdoorProfile());
        Map<Long, Boolean> windowOpenByRoom = new HashMap<>();

        // 1) Kapı ve pencereler (sıcaklık modeli pencere durumuna bağlı olduğu için önce)
        for (Sensor sensor : of(all, SensorType.CONTACT)) {
            boolean open = trueValues.getOrDefault(sensor.id(), 0.0) >= 0.5;
            if (isFridge(sensor)) {
                // Buzdolabı kapısı pencere değildir: saatte ≈3 kez, yaklaşık 1 dakikalığına açılır.
                boolean doorOpen =
                        scripted
                                ? open
                                : open
                                        ? rng.nextDouble() >= Math.min(1, dtMinutes)
                                        : rng.nextDouble() < FRIDGE_OPEN_PER_MIN * dtMinutes;
                next.put(sensor.id(), doorOpen ? 1.0 : 0.0);
                continue;
            }
            Optional<Device> lock = deviceInRoom(devices, sensor.roomId(), DeviceType.LOCK);
            boolean nowOpen;
            if (scripted) {
                nowOpen = open;
                if (open && lock.isEmpty()) {
                    windowOpenByRoom.put(sensor.roomId(), true);
                }
            } else if (lock.isPresent()) {
                nowOpen =
                        OccupancyModel.nextEntranceDoor(
                                open, lock.get().state().path("locked").asBoolean(true), rng);
            } else {
                nowOpen = OccupancyModel.nextWindow(open, rng);
                if (nowOpen) {
                    windowOpenByRoom.put(sensor.roomId(), true);
                }
            }
            next.put(sensor.id(), nowOpen ? 1.0 : 0.0);
        }

        // 2) Sıcaklıklar
        Map<Long, Double> roomTemps = new HashMap<>();
        for (Sensor sensor : of(all, SensorType.TEMPERATURE)) {
            if (isFridge(sensor)) {
                continue; // buzdolabının içi aşağıda, mutfak sıcaklığından sonra hesaplanır
            }
            if (sensor.roomId() == null) {
                next.put(sensor.id(), outdoor);
                continue;
            }
            ThermostatSetting thermostat =
                    deviceInRoom(devices, sensor.roomId(), DeviceType.THERMOSTAT)
                            .map(EnergyModel::thermostatSetting)
                            .orElse(null);
            double t =
                    RoomClimateModel.nextTemperature(
                            trueValues.get(sensor.id()),
                            outdoor,
                            thermostat,
                            windowOpenByRoom.getOrDefault(sensor.roomId(), false),
                            dtMinutes,
                            rng);
            next.put(sensor.id(), t);
            roomTemps.put(sensor.roomId(), t);
        }

        // 2b) Buzdolabının içi: kapısına, çalışıp çalışmadığına ve mutfak sıcaklığına göre
        for (Sensor sensor : of(all, SensorType.TEMPERATURE)) {
            if (!isFridge(sensor)) {
                continue;
            }
            boolean doorOpen =
                    all.stream()
                            .filter(o -> o.type() == SensorType.CONTACT && isFridge(o))
                            .anyMatch(o -> next.getOrDefault(o.id(), 0.0) >= 0.5);
            boolean powered =
                    devices.stream()
                            .anyMatch(d ->
                                    d.type() == DeviceType.PLUG
                                            && d.name().startsWith(FRIDGE)
                                            && d.state().path("on").asBoolean(false));
            next.put(
                    sensor.id(),
                    ApplianceModel.fridgeTemp(
                            trueValues.getOrDefault(sensor.id(), sensor.value()),
                            doorOpen,
                            powered,
                            roomTemps.getOrDefault(sensor.roomId(), 21.0),
                            dtMinutes));
        }

        // 3) Nem, hareket, enerji
        for (Sensor sensor : all) {
            switch (sensor.type()) {
                case HUMIDITY ->
                        next.put(
                                sensor.id(),
                                RoomClimateModel.nextHumidity(
                                        trueValues.get(sensor.id()),
                                        bathroomIds.contains(sensor.roomId()),
                                        local.getHour(),
                                        dtMinutes,
                                        rng));
                case MOTION ->
                        next.put(
                                sensor.id(),
                                scripted
                                        ? trueValues.getOrDefault(sensor.id(), 0.0)
                                        : OccupancyModel.motion(local.getHour(), rng) ? 1.0 : 0.0);
                case ENERGY -> next.put(sensor.id(), EnergyModel.totalWatts(devices, roomTemps));
                case SOLAR -> next.put(sensor.id(), SolarModel.watts(local, rng));
                // duman, gaz, su kaçağı: yalnızca senaryo (setSensorValue) değiştirir
                default ->
                        next.putIfAbsent(
                                sensor.id(), trueValues.getOrDefault(sensor.id(), sensor.value()));
            }
        }

        // 3c) Ev bataryası: güneşin fazlasını depolar, eksiğini (rezerve kadar) karşılar.
        // Doluluk sensörün son değerinden sürer, sunucu yeniden açılınca sıfırlanmaz.
        double solarW =
                of(all, SensorType.SOLAR).stream()
                        .mapToDouble(x -> next.getOrDefault(x.id(), 0.0))
                        .sum();
        double loadW =
                of(all, SensorType.ENERGY).stream()
                        .mapToDouble(x -> next.getOrDefault(x.id(), 0.0))
                        .sum();
        for (Sensor sensor : of(all, SensorType.BATTERY)) {
            double soc = trueValues.getOrDefault(sensor.id(), sensor.value());
            next.put(sensor.id(), BatteryModel.step(soc, solarW, loadW, dtMinutes / 60.0));
        }

        // 3b) Kendi kendine ilerleyen cihazlar: fırın, makineler, robot süpürge
        // Süpürge yalnızca evin içini, bahçedeki çim biçme makinesi yalnızca bahçeyi gezer.
        List<RoomRepository.Room> ordered = rooms.findAllOrdered();
        Set<Long> gardenIds =
                ordered.stream()
                        .filter(r -> r.name().equals(GARDEN))
                        .map(RoomRepository.Room::id)
                        .collect(Collectors.toSet());
        List<Long> indoorRoute =
                ordered.stream()
                        .map(RoomRepository.Room::id)
                        .filter(id -> !gardenIds.contains(id))
                        .toList();
        for (Device device : devices) {
            if (device.type() != DeviceType.OVEN
                    && device.type() != DeviceType.WASHER
                    && device.type() != DeviceType.VACUUM) {
                continue;
            }
            double roomTemp = roomTemps.getOrDefault(device.roomId(), 21.0);
            List<Long> route =
                    gardenIds.contains(device.roomId()) ? List.of(device.roomId()) : indoorRoute;
            ApplianceModel.advance(device, dtMinutes, roomTemp, route)
                    .ifPresent(state ->
                            deviceCommands.applySimulationState(
                                    device.id(), state, eventFor(device, state)));
        }

        // 4) Eşiği aşan değişiklikleri kaydet ve yayınla; tüm değerleri dakikalık özete ekle
        List<Sensor> changed = new ArrayList<>();
        List<Reading> completed = new ArrayList<>();
        for (Sensor sensor : all) {
            double value = next.get(sensor.id());
            trueValues.put(sensor.id(), value);
            for (Instant t : sampleTimes(now, dt)) {
                completed.addAll(aggregator.record(sensor.id(), value, t));
            }
            double published = round(sensor.type(), value);
            if (Math.abs(published - sensor.value()) >= sensor.type().changeThreshold() - 1e-9) {
                changed.add(sensor.withValue(published, now));
            }
        }
        sensors.updateValues(changed);
        readings.upsert(completed);
        if (!completed.isEmpty()) {
            settingsRepository.saveSimTime(now);
        }
        for (Sensor sensor : changed) {
            home.putSensor(sensor);
            bus.publish(new SensorUpdatedEvent(SensorDto.from(sensor)));
        }
        // İstemcilerdeki simüle saat her adımda ilerlesin; saat tetikleyicileri bu aralığa bakar.
        bus.publish(new SimulationUpdatedEvent(status()));
        bus.publish(new SimulationTickedEvent(now.minus(dt), now));
    }

    @PreDestroy
    void flush() {
        try {
            onEngine(() -> {
                readings.upsert(aggregator.drain());
                settingsRepository.saveSimTime(clock.now());
                return null;
            });
        } catch (Exception e) {
            log.warn("Kapanışta yarım dakika özetleri yazılamadı: {}", e.toString());
        }
    }

    /**
     * Adımın kapsadığı her simüle dakika için bir örnek zamanı (eskiden yeniye). Böylece yüksek
     * hızda da her dakikanın bir özeti olur ve enerji (Σ dakikalık W) doğru hesaplanır.
     */
    static List<Instant> sampleTimes(Instant now, Duration dt) {
        long minutes = dt.toMinutes();
        if (minutes <= 1) {
            return List.of(now);
        }
        List<Instant> times = new ArrayList<>();
        for (long k = minutes - 1; k >= 0; k--) {
            times.add(now.minus(Duration.ofMinutes(k)));
        }
        return times;
    }

    static final String FRIDGE = "Buzdolabı";

    /** Açık hava: süpürge buraya girmez, çim biçme makinesi yalnızca burayı gezer */
    static final String GARDEN = "Bahçe";

    /** Buzdolabı kapısının bir dakikada açılma olasılığı (saatte ≈3 kez) */
    static final double FRIDGE_OPEN_PER_MIN = 0.05;

    /** Buzdolabına ait sensörler oda sıcaklığı ya da pencere sayılmaz */
    static boolean isFridge(Sensor sensor) {
        return sensor.name().startsWith(FRIDGE);
    }

    /**
     * Simülasyonun olay kaydına yazdığı anlamlı değişiklikler: makine bitti, süpürge durum
     * değiştirdi. Fırının her adımdaki sıcaklık değişimi kaydedilmez.
     */
    private static String eventFor(Device device, tools.jackson.databind.JsonNode next) {
        return switch (device.type()) {
            case WASHER -> ApplianceModel.finished(device.state(), next) ? "FINISHED" : null;
            case VACUUM ->
                    device.state()
                                    .path("status")
                                    .asString("")
                                    .equals(next.path("status").asString(""))
                            ? null
                            : next.path("status").asString();
            default -> null;
        };
    }

    private static List<Sensor> of(List<Sensor> all, SensorType type) {
        return all.stream().filter(s -> s.type() == type).toList();
    }

    private static Optional<Device> deviceInRoom(
            List<Device> devices, Long roomId, DeviceType type) {
        return devices.stream()
                .filter(d -> d.type() == type && Objects.equals(d.roomId(), roomId))
                .findFirst();
    }

    static double round(SensorType type, double v) {
        return switch (type) {
            case TEMPERATURE, HUMIDITY, BATTERY -> Math.round(v * 10) / 10.0;
            case ENERGY, SOLAR, MOTION, CONTACT, SMOKE, GAS, WATER_LEAK -> Math.round(v);
        };
    }

    private <T> T onEngine(Callable<T> task) throws Exception {
        try {
            return engine.submit(task).get(10, TimeUnit.SECONDS);
        } catch (ExecutionException e) {
            if (e.getCause() instanceof Exception cause) {
                throw cause;
            }
            throw e;
        } catch (TimeoutException e) {
            throw new IllegalStateException("Simülasyon motoru yanıt vermiyor", e);
        }
    }
}
