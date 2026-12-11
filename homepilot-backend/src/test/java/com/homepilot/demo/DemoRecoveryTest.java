package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.automation.RuleRepository;
import com.homepilot.automation.RuleRequest;
import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Trigger;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimulationSettings;
import com.homepilot.simulation.SimulationTicker;
import java.util.List;
import java.util.Set;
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
    @Autowired RuleRepository rules;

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

    /**
     * Sunum sürerken sunucu kapandıysa geride kalan kalıcı iz: açık sunum kuralı, duraklatılmış
     * simülasyon.
     */
    void leaveInterruptedDemoBehind() throws Exception {
        rules.insert(
                new RuleRequest(
                        DemoService.PREFIX + "Yarım kalan",
                        true,
                        new Trigger.Time("18:00", Set.of()),
                        List.of(),
                        List.of(new Action.Notify("Yarım kalan", Action.Level.INFO)),
                        60));
        ticker.updateSettings(new SimulationSettings(1, true, ticker.status().outdoorProfile()));
    }

    @Test
    void restartMidDemoResumesSimulation() throws Exception {
        leaveInterruptedDemoBehind();

        demo.recoverAfterRestart();

        assertThat(ticker.status().paused()).isFalse();
        assertThat(DemoTestSupport.enabledRules(jdbc))
                .noneMatch(name -> name.startsWith(DemoService.PREFIX));
    }

    @Test
    void cleanStartupLeavesSimulationAlone() throws Exception {
        ticker.updateSettings(new SimulationSettings(3, true, ticker.status().outdoorProfile()));

        demo.recoverAfterRestart();

        assertThat(ticker.status().paused()).isTrue();
        assertThat(ticker.status().speed()).isEqualTo(3);
    }

    @Test
    void stopSilencesDemoRules() throws Exception {
        call("/start").andExpect(status().isOk());
        call("/stop").andExpect(status().isOk());
        assertThat(DemoTestSupport.enabledRules(jdbc))
                .noneMatch(name -> name.startsWith(DemoService.PREFIX));
    }
}
