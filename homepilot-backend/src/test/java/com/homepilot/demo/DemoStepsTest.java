package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.automation.model.Action;
import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.EventBus;
import com.homepilot.simulation.SimulationTicker;
import java.time.Duration;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

@TestPropertySource(
        properties = {
            "homepilot.demo.enabled=true",
            "homepilot.demo.member-password=uye-pass-1234",
            "homepilot.demo.step-interval=0s"
        })
class DemoStepsTest extends ApiTest {

    static final ZoneId ZONE = ZoneId.of("Europe/Istanbul");

    @Autowired JdbcClient jdbc;
    @Autowired SimulationTicker ticker;
    @Autowired EventBus bus;
    @Autowired DemoService demo;

    final List<AutomationFiredEvent> fired = new CopyOnWriteArrayList<>();
    Runnable unsubscribe;
    MockHttpSession owner;

    @BeforeEach
    void listen() throws Exception {
        owner = loginAsOwner();
        unsubscribe =
                bus.subscribe(e -> {
                    if (e instanceof AutomationFiredEvent f) fired.add(f);
                });
    }

    @AfterEach
    void cleanUp() throws Exception {
        unsubscribe.run();
        DemoTestSupport.cleanUp(demo, jdbc, ticker);
    }

    ResultActions call(String path) throws Exception {
        return mvc.perform(post("/api/v1/demo" + path).session(owner).with(csrf()));
    }

    void next(int times) throws Exception {
        for (int i = 0; i < times; i++) {
            call("/next").andExpect(status().isOk());
            awaitIdle();
        }
    }

    void awaitIdle() throws InterruptedException {
        long deadline = System.nanoTime() + Duration.ofSeconds(10).toNanos();
        while (demo.state().running() && System.nanoTime() < deadline) {
            Thread.sleep(20);
        }
        assertThat(demo.state().running()).isFalse();
    }

    List<String> firedNames() {
        return fired.stream().map(AutomationFiredEvent::ruleName).toList();
    }

    @Test
    void eveningTurnsLightsOn() throws Exception {
        call("/start").andExpect(status().isOk());
        call("/next").andExpect(status().isOk()).andExpect(jsonPath("$.step").value(1));

        assertThat(DemoTestSupport.deviceOn(jdbc, "Salon Lambası")).isTrue();
        assertThat(DemoTestSupport.deviceOn(jdbc, "Koridor Lambası")).isTrue();
        assertThat(fired)
                .anySatisfy(f -> {
                    assertThat(f.ruleName()).isEqualTo("Sunum: Akşam ışıkları");
                    assertThat(f.level()).isEqualTo(Action.Level.INFO);
                });
    }

    @Test
    void motionWarns() throws Exception {
        call("/start").andExpect(status().isOk());
        next(3);
        assertThat(fired)
                .anySatisfy(f -> {
                    assertThat(f.ruleName()).isEqualTo("Sunum: Koridorda hareket");
                    assertThat(f.level()).isEqualTo(Action.Level.WARNING);
                });
    }

    @Test
    void coolingStartsHeating() throws Exception {
        call("/start").andExpect(status().isOk());
        next(4);

        assertThat(DemoTestSupport.deviceField(jdbc, "Salon Kliması", "mode")).isEqualTo("HEAT");
        assertThat(
                        Double.parseDouble(
                                DemoTestSupport.deviceField(jdbc, "Salon Kliması", "targetTemp")))
                .isEqualTo(22.0);
        assertThat(DemoTestSupport.sensorValue(jdbc, "Salon Sıcaklığı")).isGreaterThan(18.6);
        assertThat(ticker.status().simTime().atZone(ZONE).toLocalTime())
                .isEqualTo(LocalTime.of(18, 20));
        assertThat(firedNames()).contains("Sunum: Salon soğudu");
    }

    @Test
    void stepsEndWith409() throws Exception {
        call("/next")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Sunum başlatılmadı"));
        call("/start").andExpect(status().isOk());
        next(7);
        assertThat(demo.state().step()).isEqualTo(7);
        call("/next")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Sunum bitti"));
    }

    @Test
    void secondRehearsalFiresSameRules() throws Exception {
        call("/start").andExpect(status().isOk());
        next(7);
        List<String> first = firedNames();
        fired.clear();

        call("/start").andExpect(status().isOk());
        next(7);

        assertThat(first)
                .containsExactly(
                        "Sunum: Akşam ışıkları", "Sunum: Koridorda hareket", "Sunum: Salon soğudu");
        assertThat(firedNames()).isEqualTo(first);
    }

    @Test
    void stopResumesSimulation() throws Exception {
        call("/start").andExpect(status().isOk());
        call("/stop").andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        assertThat(ticker.status().paused()).isFalse();
        assertThat(ticker.status().speed()).isEqualTo(1);
    }

    @Nested
    @TestPropertySource(properties = "homepilot.demo.step-interval=200ms")
    class WhileHeating {

        @Test
        void nextDuringRunningStepIs409() throws Exception {
            call("/start").andExpect(status().isOk());
            for (int i = 0; i < 3; i++) {
                call("/next").andExpect(status().isOk());
            }
            call("/next").andExpect(status().isOk()).andExpect(jsonPath("$.running").value(true));
            call("/next")
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.detail").value("Adım sürüyor"));
            assertThat(demo.state().step()).isEqualTo(4);
            awaitIdle();
        }

        @Test
        void stopDuringHeatingReturnsQuickly() throws Exception {
            call("/start").andExpect(status().isOk());
            for (int i = 0; i < 4; i++) {
                call("/next").andExpect(status().isOk());
            }
            long t0 = System.nanoTime();
            call("/stop").andExpect(status().isOk()).andExpect(jsonPath("$.running").value(false));
            assertThat(Duration.ofNanos(System.nanoTime() - t0)).isLessThan(Duration.ofSeconds(2));
        }
    }
}
