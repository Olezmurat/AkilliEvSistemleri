package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimulationTicker;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Sunum veritabanı tohumdan saparsa "Sunumu başlat" evi yarıda bırakmamalı; "Bitir" uyarıları
 * susturmalı.
 */
@TestPropertySource(
        properties = {
            "homepilot.demo.enabled=true",
            "homepilot.demo.member-password=uye-pass-1234",
            "homepilot.demo.step-interval=0s"
        })
class DemoRecoveryTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired SimulationTicker ticker;
    @Autowired HomeState home;
    @Autowired DemoService demo;

    MockHttpSession owner;

    @BeforeEach
    void login() throws Exception {
        owner = loginAsOwner();
    }

    @AfterEach
    void restore() throws Exception {
        rename("TV Prizi (yeni)", "TV Prizi");
        rename("Salon Lambası (yeni)", "Salon Lambası");
        DemoTestSupport.cleanUp(demo, jdbc, ticker);
    }

    void rename(String from, String to) {
        jdbc.sql("update devices set name = :to where name = :from")
                .param("to", to)
                .param("from", from)
                .update();
        home.load();
    }

    ResultActions call(String path) throws Exception {
        return mvc.perform(post("/api/v1/demo" + path).session(owner).with(csrf()));
    }

    @Test
    void startToleratesUnknownDevice() throws Exception {
        rename("TV Prizi", "TV Prizi (yeni)");
        call("/start").andExpect(status().isOk()).andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void missingDemoDeviceFailsWithoutTouchingHome() throws Exception {
        List<String> rulesBefore = DemoTestSupport.enabledRules(jdbc);
        rename("Salon Lambası", "Salon Lambası (yeni)");

        call("/start")
                .andExpect(status().isConflict())
                .andExpect(
                        jsonPath("$.detail").value("Sunum için gerekli cihaz yok: Salon Lambası"));

        assertThat(ticker.status().paused()).isFalse();
        assertThat(DemoTestSupport.enabledRules(jdbc)).isEqualTo(rulesBefore);
        assertThat(demo.state().active()).isFalse();
    }

    @Test
    void stopSilencesDemoRules() throws Exception {
        call("/start").andExpect(status().isOk());
        call("/stop").andExpect(status().isOk());
        assertThat(DemoTestSupport.enabledRules(jdbc))
                .noneMatch(name -> name.startsWith(DemoService.PREFIX));
    }
}
