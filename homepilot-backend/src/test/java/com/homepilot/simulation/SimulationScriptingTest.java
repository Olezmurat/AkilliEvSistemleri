package com.homepilot.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.event.SimulationTickedEvent;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Testlerin kullandığı senaryo kancaları: saat atlama, sensör değeri verme, tek adım. */
class SimulationScriptingTest extends IntegrationTest {

    @Autowired SimulationTicker ticker;
    @Autowired SimClock clock;
    @Autowired EventBus bus;
    @Autowired JdbcClient jdbc;
    @Autowired HomeState home;

    final List<Object> events = new CopyOnWriteArrayList<>();
    Runnable unsubscribe;
    double salonBefore;
    double corridorBefore;

    @BeforeEach
    void setUp() throws Exception {
        ticker.setRng(() -> 0.5);
        ticker.reset();
        clock.set(Instant.parse("2026-03-01T09:00:00Z"));
        ticker.updateSettings(TestSettings.settings(1, false));
        salonBefore = liveValue("Salon Sıcaklığı");
        corridorBefore = liveValue("Koridor Hareket");
        unsubscribe = bus.subscribe(events::add);
    }

    @AfterEach
    void tearDown() throws Exception {
        unsubscribe.run();
        ticker.setScripted(false);
        ticker.setSensorValue(sensorId("Salon Sıcaklığı"), salonBefore);
        ticker.setSensorValue(sensorId("Koridor Hareket"), corridorBefore);
        ticker.setRng(com.homepilot.simulation.model.Rng.system());
        ticker.updateSettings(TestSettings.settings(1, false));
    }

    long sensorId(String name) {
        return jdbc.sql("select id from sensors where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    double liveValue(String name) {
        return home.sensors().stream()
                .filter(s -> s.name().equals(name))
                .findFirst()
                .orElseThrow()
                .value();
    }

    static Instant local(String isoLocal) {
        return ZonedDateTime.of(java.time.LocalDateTime.parse(isoLocal), SimulationTicker.ZONE)
                .toInstant();
    }

    @Test
    void jumpForwardNeverGoesBack() throws Exception {
        clock.set(local("2026-03-01T19:00:00"));
        assertThat(ticker.jumpForwardTo(LocalTime.of(17, 55)))
                .isEqualTo(local("2026-03-02T17:55:00"));
        assertThat(ticker.status().simTime()).isEqualTo(local("2026-03-02T17:55:00"));

        clock.set(local("2026-03-01T10:00:00"));
        assertThat(ticker.jumpForwardTo(LocalTime.of(17, 55)))
                .isEqualTo(local("2026-03-01T17:55:00"));

        clock.set(local("2026-03-01T17:55:00"));
        assertThat(ticker.jumpForwardTo(LocalTime.of(17, 55)))
                .isEqualTo(local("2026-03-02T17:55:00"));
    }

    @Test
    void stepOnceAdvancesWhilePaused() throws Exception {
        ticker.updateSettings(TestSettings.settings(1, true));
        Instant before = ticker.status().simTime();

        ticker.stepOnce(Duration.ofMinutes(1));

        Instant after = ticker.status().simTime();
        assertThat(after).isEqualTo(before.plus(Duration.ofMinutes(1)));
        assertThat(events)
                .anySatisfy(e -> {
                    assertThat(e).isInstanceOf(SimulationTickedEvent.class);
                    SimulationTickedEvent t = (SimulationTickedEvent) e;
                    assertThat(t.from()).isEqualTo(before);
                    assertThat(t.to()).isEqualTo(after);
                });
    }

    @Test
    void setSensorValuePublishes() throws Exception {
        long id = sensorId("Salon Sıcaklığı");

        ticker.setSensorValue(id, 18.6);

        assertThat(home.sensor(id).orElseThrow().value()).isEqualTo(18.6);
        assertThat(
                        jdbc.sql("select last_value from sensors where id = :id")
                                .param("id", id)
                                .query(Double.class)
                                .single())
                .isEqualTo(18.6);
        assertThat(events)
                .anySatisfy(e ->
                        assertThat(e)
                                .isInstanceOfSatisfying(
                                        SensorUpdatedEvent.class,
                                        s -> {
                                            assertThat(s.sensor().id()).isEqualTo(id);
                                            assertThat(s.sensor().value()).isEqualTo(18.6);
                                        }));
    }

    @Test
    void scriptedSensorsIgnoreRandomness() throws Exception {
        long corridor = sensorId("Koridor Hareket");
        ticker.setSensorValue(corridor, 0);
        ticker.setScripted(true);
        ticker.setRng(() -> 0.0); // olasılık 1: senaryo olmasa hareket olurdu

        for (int i = 0; i < 3; i++) {
            ticker.stepOnce(Duration.ofMinutes(5));
        }
        assertThat(liveValue("Koridor Hareket")).isZero();

        ticker.setSensorValue(corridor, 1);
        ticker.stepOnce(Duration.ofMinutes(5));
        assertThat(liveValue("Koridor Hareket")).isEqualTo(1.0);
    }
}
