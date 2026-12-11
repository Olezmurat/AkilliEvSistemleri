package com.homepilot.scene;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.automation.RuleRepository;
import com.homepilot.automation.RuleRequest;
import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Trigger;
import com.homepilot.event.AutomationChangedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimulationEngine;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import tools.jackson.databind.json.JsonMapper;

class SceneApiTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired HomeState home;
    @Autowired RuleRepository rules;
    @Autowired EventBus bus;
    @Autowired SimulationEngine engine;
    final JsonMapper json = JsonMapper.builder().build();

    long id(String table, String name) {
        return jdbc.sql("select id from " + table + " where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    boolean on(String device) {
        return home.get(id("devices", device)).orElseThrow().state().get("on").asBoolean();
    }

    boolean locked() {
        return home.get(id("devices", "Giriş Kapısı Kilidi"))
                .orElseThrow()
                .state()
                .get("locked")
                .asBoolean();
    }

    @Test
    void listsSeededScenes() throws Exception {
        mvc.perform(get("/api/v1/scenes").session(loginAsMember()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].name").value("Eve geldim"))
                .andExpect(jsonPath("$[1].name").value("İyi geceler"))
                .andExpect(jsonPath("$[1].actions.length()").value(7))
                .andExpect(jsonPath("$[1].actions[5].action").value("LOCK"));
    }

    @Test
    void memberRunsSceneAndDevicesChange() throws Exception {
        MockHttpSession s = loginAsMember();
        mvc.perform(
                        post("/api/v1/scenes/" + id("scenes", "Eve geldim") + "/run")
                                .session(s)
                                .with(csrf()))
                .andExpect(status().isOk());
        assertThat(on("Salon Lambası")).isTrue();

        long night = id("scenes", "İyi geceler");
        long before = sceneEvents(night);
        mvc.perform(post("/api/v1/scenes/" + night + "/run").session(s).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sceneId").value(night))
                .andExpect(jsonPath("$.applied.length()").value(7))
                .andExpect(jsonPath("$.failed.length()").value(0));

        assertThat(on("Salon Lambası")).isFalse();
        assertThat(on("Koridor Lambası")).isFalse();
        assertThat(locked()).isTrue();
        assertThat(sceneEvents(night) - before).isEqualTo(7);
    }

    long sceneEvents(long sceneId) {
        return jdbc.sql(
                        "select count(*) from device_events where actor_type = 'SCENE' and actor_id = :s")
                .param("s", sceneId)
                .query(Long.class)
                .single();
    }

    @Test
    void ownerCreatesAndDeletesScene() throws Exception {
        MockHttpSession s = loginAsOwner();
        String body =
                """
                {"name": "Film", "actions": [
                  {"type": "DEVICE_COMMAND", "deviceId": %d, "action": "SET_BRIGHTNESS", "value": 20},
                  {"type": "DEVICE_COMMAND", "deviceId": %d, "action": "SET_POWER", "value": true}
                ]}\
                """
                        .formatted(id("devices", "Salon Lambası"), id("devices", "TV Prizi"));
        String created =
                mvc.perform(
                                post("/api/v1/scenes")
                                        .session(s)
                                        .with(csrf())
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(body))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.name").value("Film"))
                        .andExpect(jsonPath("$.actions.length()").value(2))
                        .andReturn()
                        .getResponse()
                        .getContentAsString(StandardCharsets.UTF_8);
        long sceneId = json.readTree(created).get("id").asLong();
        mvc.perform(get("/api/v1/scenes").session(s))
                .andExpect(jsonPath("$[3].name").value("Film"));

        mvc.perform(
                        post("/api/v1/scenes")
                                .session(s)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"name\":\"Boş\",\"actions\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("En az 1, en fazla 20 komut olmalı"));

        mvc.perform(delete("/api/v1/scenes/" + sceneId).session(s).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/scenes/" + sceneId + "/run").session(s).with(csrf()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Sahne bulunamadı"));
    }

    @Test
    void cannotDeleteSceneUsedByRule() throws Exception {
        long scene = id("scenes", "Evden çıkış");
        long ruleId =
                rules.insert(
                        new RuleRequest(
                                "T-çıkış",
                                false,
                                new Trigger.Time("08:00", null),
                                List.of(),
                                List.of(new Action.RunScene(scene)),
                                0));
        try {
            mvc.perform(delete("/api/v1/scenes/" + scene).session(loginAsOwner()).with(csrf()))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.detail").value("Bu sahne bir otomasyonda kullanılıyor"));
        } finally {
            rules.delete(ruleId);
        }
    }

    @Test
    void memberCannotCreateOrDeleteScene() throws Exception {
        MockHttpSession s = loginAsMember();
        mvc.perform(
                        post("/api/v1/scenes")
                                .session(s)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"name\":\"x\",\"actions\":[]}"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/scenes/" + id("scenes", "Eve geldim")).session(s).with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void ruleRunSceneActionAppliesScene() throws Exception {
        MockHttpSession s = loginAsOwner();
        long lamp = id("devices", "Mutfak Lambası");
        mvc.perform(
                post("/api/v1/devices/" + lamp + "/commands")
                        .session(s)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"SET_POWER\",\"value\":false}"));
        long ruleId =
                rules.insert(
                        new RuleRequest(
                                "T-mutfak",
                                true,
                                new Trigger.DeviceState(
                                        lamp,
                                        "on",
                                        tools.jackson.databind.node.JsonNodeFactory.instance
                                                .booleanNode(true)),
                                List.of(),
                                List.of(new Action.RunScene(id("scenes", "İyi geceler"))),
                                0));
        bus.publish(new AutomationChangedEvent());
        engine.awaitIdle();
        try {
            mvc.perform(
                    post("/api/v1/devices/" + id("devices", "Salon Lambası") + "/commands")
                            .session(s)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"action\":\"SET_POWER\",\"value\":true}"));
            mvc.perform(
                    post("/api/v1/devices/" + lamp + "/commands")
                            .session(s)
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"action\":\"SET_POWER\",\"value\":true}"));
            engine.awaitIdle();

            assertThat(on("Salon Lambası")).isFalse(); // sahne kapattı
            assertThat(on("Mutfak Lambası")).isFalse();
            assertThat(locked()).isTrue();
        } finally {
            rules.delete(ruleId);
            bus.publish(new AutomationChangedEvent());
            engine.awaitIdle();
        }
    }
}
