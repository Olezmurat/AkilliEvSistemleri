package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.event.DemoUpdatedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.simulation.SimulationTicker;
import com.homepilot.simulation.model.OutdoorProfile;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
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
class DemoApiTest extends ApiTest {

    static final ZoneId ZONE = ZoneId.of("Europe/Istanbul");

    @Autowired JdbcClient jdbc;
    @Autowired SimulationTicker ticker;
    @Autowired EventBus bus;
    @Autowired DemoService demo;
    @Autowired com.homepilot.device.DeviceCommandService commands;

    @AfterEach
    void cleanUp() throws Exception {
        DemoTestSupport.cleanUp(demo, jdbc, ticker);
    }

    ResultActions call(MockHttpSession s, String path) throws Exception {
        return mvc.perform(post("/api/v1/demo" + path).session(s).with(csrf()));
    }

    @Test
    void startPreparesHome() throws Exception {
        MockHttpSession owner = loginAsOwner();
        // önce başka bir ev durumu: lamba açık, salon soğuk, örnek bir kural açık
        DemoTestSupport.disturb(jdbc, ticker, commands);

        call(owner, "/start")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.step").value(0))
                .andExpect(jsonPath("$.running").value(false))
                .andExpect(jsonPath("$.steps.length()").value(7))
                .andExpect(jsonPath("$.steps[0].title").value("Akşam"));

        assertThat(ticker.status().paused()).isTrue();
        assertThat(ticker.status().outdoorProfile()).isEqualTo(OutdoorProfile.KIS);
        ZonedDateTime local = ticker.status().simTime().atZone(ZONE);
        assertThat(local.toLocalTime()).isEqualTo(LocalTime.of(17, 55));
        assertThat(DemoTestSupport.deviceOn(jdbc, "Salon Lambası")).isFalse();
        assertThat(DemoTestSupport.sensorValue(jdbc, "Salon Sıcaklığı")).isEqualTo(21.5);
        assertThat(DemoTestSupport.enabledRules(jdbc))
                .containsExactlyInAnyOrder(
                        "Sunum: Akşam ışıkları", "Sunum: Koridorda hareket", "Sunum: Salon soğudu");
        assertThat(
                        jdbc.sql("select role from users where username = 'uye'")
                                .query(String.class)
                                .single())
                .isEqualTo("MEMBER");

        mvc.perform(get("/api/v1/demo").session(owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void startTwiceGivesSameState() throws Exception {
        MockHttpSession owner = loginAsOwner();
        call(owner, "/start").andExpect(status().isOk());
        ZonedDateTime first = ticker.status().simTime().atZone(ZONE);
        DemoTestSupport.disturb(jdbc, ticker, commands);

        call(owner, "/start").andExpect(status().isOk());

        ZonedDateTime second = ticker.status().simTime().atZone(ZONE);
        assertThat(second.toLocalTime()).isEqualTo(LocalTime.of(17, 55));
        assertThat(second).isAfter(first);
        assertThat(DemoTestSupport.deviceOn(jdbc, "Salon Lambası")).isFalse();
        assertThat(DemoTestSupport.sensorValue(jdbc, "Salon Sıcaklığı")).isEqualTo(21.5);
        assertThat(DemoTestSupport.enabledRules(jdbc)).hasSize(3);
        assertThat(
                        jdbc.sql("select count(*) from automation_rules where name like 'Sunum: %'")
                                .query(Long.class)
                                .single())
                .isEqualTo(3);
    }

    @Test
    void memberCannotDriveDemo() throws Exception {
        MockHttpSession member = loginAsMember();
        mvc.perform(get("/api/v1/demo").session(member)).andExpect(status().isForbidden());
        for (String path : List.of("/start", "/next", "/stop")) {
            call(member, path).andExpect(status().isForbidden());
        }
    }

    @Test
    void stateIsBroadcast() throws Exception {
        List<DemoUpdatedEvent> seen = new CopyOnWriteArrayList<>();
        Runnable unsubscribe =
                bus.subscribe(e -> {
                    if (e instanceof DemoUpdatedEvent d) seen.add(d);
                });
        try {
            call(loginAsOwner(), "/start").andExpect(status().isOk());
        } finally {
            unsubscribe.run();
        }
        assertThat(seen).isNotEmpty();
        assertThat(seen.getLast().state().active()).isTrue();
        assertThat(seen.getLast().state().step()).isZero();
    }
}
