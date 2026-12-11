package com.homepilot.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import com.homepilot.device.CommandRequest;
import com.homepilot.device.DeviceCommandService;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.event.SimulationUpdatedEvent;
import com.homepilot.sensor.SensorReadingRepository;
import com.homepilot.simulation.ReadingAggregator.Reading;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.node.JsonNodeFactory;

class SimulationTickerTest extends IntegrationTest {

    /** 12:00 İstanbul: dış sıcaklık ≈ 16,24 °C. */
    static final Instant NOON = Instant.parse("2026-12-11T09:00:00Z");

    @Autowired SimulationTicker ticker;
    @Autowired SimClock clock;
    @Autowired EventBus bus;
    @Autowired JdbcClient jdbc;
    @Autowired DeviceCommandService commands;
    @Autowired SensorReadingRepository readings;
    @Autowired HomeState home;

    final List<SensorUpdatedEvent> published = new CopyOnWriteArrayList<>();
    final List<SimulationUpdatedEvent> clockEvents = new CopyOnWriteArrayList<>();
    Runnable unsubscribe;

    @BeforeEach
    void setUp() throws Exception {
        ticker.setRng(() -> 0.5); // gürültüsüz, hareket yok, pencere/kapı kapalı kalır
        ticker.reset(); // önceki testten kalan açık dakika özetlerini temizle
        clock.set(NOON); // reset kayıtlı saati yükler; testler bilinen saatten başlar
        ticker.updateSettings(new SimulationSettings(1, false));
        unsubscribe =
                bus.subscribe(e -> {
                    if (e instanceof SensorUpdatedEvent s) published.add(s);
                    if (e instanceof SimulationUpdatedEvent s) clockEvents.add(s);
                });
    }

    @AfterEach
    void tearDown() throws Exception {
        unsubscribe.run();
        ticker.setRng(com.homepilot.simulation.model.Rng.system());
        ticker.updateSettings(new SimulationSettings(1, false));
    }

    double sensorValue(String name) {
        return jdbc.sql("select last_value from sensors where name = :n")
                .param("n", name)
                .query(Double.class)
                .single();
    }

    double liveValue(String name) {
        return home.sensors().stream()
                .filter(s -> s.name().equals(name))
                .findFirst()
                .orElseThrow()
                .value();
    }

    long adminId() {
        return jdbc.sql("select id from users where username = 'admin'").query(Long.class).single();
    }

    long deviceId(String name) {
        return jdbc.sql("select id from devices where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    @Test
    void tickAdvancesClockBySpeed() throws Exception {
        ticker.updateSettings(new SimulationSettings(10, false));
        ticker.runTick();
        assertThat(clock.now()).isEqualTo(NOON.plus(Duration.ofSeconds(50)));
        assertThat(ticker.status().speed()).isEqualTo(10);
    }

    @Test
    void tickPublishesSimulatedTime() throws Exception {
        clockEvents.clear();
        ticker.runTick();
        assertThat(clockEvents)
                .singleElement()
                .extracting(e -> e.status().simTime())
                .isEqualTo(NOON.plus(Duration.ofSeconds(5)));
    }

    @Test
    void tickUpdatesSensorsAndPublishesOnlyChanges() throws Exception {
        ticker.runTick(); // ısınma: önceki testlerden kalan değerler otursun
        clock.set(
                NOON.plus(Duration.ofHours(3))); // 15:00 → dış sıcaklık 18 °C (eşiği aşan değişim)
        published.clear();

        ticker.runTick();

        List<String> names = published.stream().map(e -> e.sensor().name()).toList();
        assertThat(names)
                .contains("Dış Sıcaklık")
                .doesNotContain("Toplam Güç", "Salon Hareket", "Salon Sıcaklığı");
        assertThat(sensorValue("Dış Sıcaklık")).isBetween(17.9, 18.1);
        assertThat(liveValue("Dış Sıcaklık")).isEqualTo(sensorValue("Dış Sıcaklık"));
        assertThat(sensorValue("Toplam Güç")).isEqualTo(80.0);
    }

    @Test
    void heatingThermostatWarmsRoomOverTicks() throws Exception {
        long klima = deviceId("Salon Kliması");
        commands.execute(
                klima,
                new CommandRequest("SET_MODE", JsonNodeFactory.instance.stringNode("HEAT")),
                adminId());
        commands.execute(
                klima,
                new CommandRequest("SET_TARGET_TEMP", JsonNodeFactory.instance.numberNode(26.0)),
                adminId());
        ticker.updateSettings(new SimulationSettings(60, false));

        for (int i = 0; i < 20; i++) {
            ticker.runTick();
        }

        assertThat(sensorValue("Salon Sıcaklığı"))
                .isGreaterThan(25.9)
                .isLessThanOrEqualTo(26.0); // hedefe ulaşır
        assertThat(published)
                .anySatisfy(e -> {
                    assertThat(e.sensor().name()).isEqualTo("Toplam Güç");
                    assertThat(e.sensor().value()).isGreaterThanOrEqualTo(1280.0);
                });

        commands.execute(
                klima,
                new CommandRequest("SET_MODE", JsonNodeFactory.instance.stringNode("OFF")),
                adminId());
    }

    @Test
    void pausedTickChangesNothingButCommandsWork() throws Exception {
        ticker.updateSettings(new SimulationSettings(1, true));
        ticker.runTick();

        assertThat(clock.now()).isEqualTo(NOON);
        assertThat(published).isEmpty();
        long lamp = deviceId("Banyo Lambası");
        assertThat(
                        commands.execute(
                                        lamp,
                                        new CommandRequest(
                                                "SET_POWER",
                                                JsonNodeFactory.instance.booleanNode(true)),
                                        adminId())
                                .state()
                                .get("on")
                                .asBoolean())
                .isTrue();
        commands.execute(
                lamp,
                new CommandRequest("SET_POWER", JsonNodeFactory.instance.booleanNode(false)),
                adminId());
    }

    @Test
    void minuteRolloverWritesReadings() throws Exception {
        // Diğer testlerin yazdığı dakikalarla çakışmasın diye ayrı bir güne geç.
        Instant start = NOON.plus(Duration.ofDays(3));
        clock.set(start);
        ticker.updateSettings(new SimulationSettings(60, false)); // tick başına 5 simüle dakika
        ticker.runTick();
        ticker.runTick();

        long rows =
                jdbc.sql("select count(*) from sensor_readings where bucket = :b")
                        .param("b", java.sql.Timestamp.from(start.plus(Duration.ofMinutes(5))))
                        .query(Long.class)
                        .single();
        assertThat(rows).isEqualTo(16);
    }

    @Test
    void highSpeedTickWritesEveryMinute() throws Exception {
        Instant start = NOON.plus(Duration.ofDays(5));
        clock.set(start);
        ticker.updateSettings(new SimulationSettings(60, false)); // tick = 5 simüle dakika
        ticker.runTick();
        ticker.runTick();
        ticker.runTick();

        long power =
                jdbc.sql("select id from sensors where type = 'ENERGY'").query(Long.class).single();
        long rows =
                jdbc.sql(
                                "select count(*) from sensor_readings where sensor_id = :s and bucket >= :a and bucket < :b")
                        .param("s", power)
                        .param("a", java.sql.Timestamp.from(start))
                        .param("b", java.sql.Timestamp.from(start.plus(Duration.ofMinutes(15))))
                        .query(Long.class)
                        .single();
        assertThat(rows)
                .isEqualTo(
                        14); // 15 simüle dakikanın son dakikası hariç hepsi; her dakika bir satır
    }

    @Test
    void resetRestoresPersistedSimulatedTime() throws Exception {
        Instant later = NOON.plus(Duration.ofDays(20));
        clock.set(later);
        ticker.updateSettings(new SimulationSettings(60, false));
        ticker.runTick();
        ticker.runTick(); // dakika geçişi saati kaydeder

        clock.set(NOON); // yeniden başlatma: saat gerçek zamana döner
        ticker.reset();

        assertThat(clock.now()).isAfterOrEqualTo(later.plus(Duration.ofMinutes(5)));
    }

    @Test
    void flushMergesExistingBucket() {
        long id =
                jdbc.sql("select id from sensors where name = 'Mutfak Sıcaklığı'")
                        .query(Long.class)
                        .single();
        Instant bucket = Instant.parse("2026-01-01T10:00:00Z");
        readings.upsert(List.of(new Reading(id, bucket, 21, 20, 22)));
        readings.upsert(List.of(new Reading(id, bucket, 23, 21, 25)));

        var row =
                jdbc.sql(
                                "select avg, min, max, (select count(*) from sensor_readings where sensor_id = :id and bucket = :b) as n "
                                        + "from sensor_readings where sensor_id = :id and bucket = :b")
                        .param("id", id)
                        .param("b", java.sql.Timestamp.from(bucket))
                        .query((rs, n) ->
                                new double[] {
                                    rs.getDouble("avg"),
                                    rs.getDouble("min"),
                                    rs.getDouble("max"),
                                    rs.getLong("n")
                                })
                        .single();
        assertThat(row).containsExactly(23, 20, 25, 1);
    }
}
