package com.homepilot.automation;

import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class AutomationApiTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    final JsonMapper json = JsonMapper.builder().build();

    long id(String table, String name) {
        return jdbc.sql("select id from " + table + " where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    String rule(String name, String trigger, String actions, int cooldown) {
        return """
        {"name": "%s", "trigger": %s, "conditions": [], "actions": %s, "cooldownSeconds": %d}\
        """
                .formatted(name, trigger, actions, cooldown);
    }

    String validRule(String name) {
        return rule(
                name,
                "{\"type\":\"SENSOR_THRESHOLD\",\"sensorId\":%d,\"op\":\"GT\",\"value\":25}"
                        .formatted(id("sensors", "Mutfak Sıcaklığı")),
                "[{\"type\":\"DEVICE_COMMAND\",\"deviceId\":%d,\"action\":\"SET_POWER\",\"value\":true}]"
                        .formatted(id("devices", "Mutfak Lambası")),
                120);
    }

    ResultActions send(MockHttpServletRequestBuilder req, MockHttpSession s, String body)
            throws Exception {
        return mvc.perform(
                req.session(s).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void listsSeededRulesDisabled() throws Exception {
        mvc.perform(get("/api/v1/automations").session(loginAsMember()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(12))
                .andExpect(jsonPath("$[0].name").value("Salon çok sıcak"))
                .andExpect(jsonPath("$[0].enabled").value(false))
                .andExpect(jsonPath("$[0].trigger.type").value("SENSOR_THRESHOLD"))
                .andExpect(jsonPath("$[0].cooldownSeconds").value(600))
                .andExpect(jsonPath("$[0].lastFiredAt").value(nullValue()))
                .andExpect(jsonPath("$[2].name").value("Gece giriş kapısı açıldı"))
                .andExpect(jsonPath("$[2].actions[0].level").value("WARNING"))
                // V12 alarm kuralları güvenlik gereği açık gelir
                .andExpect(jsonPath("$[3].name").value("Gaz kaçağı"))
                .andExpect(jsonPath("$[3].enabled").value(true))
                .andExpect(jsonPath("$[3].actions[1].action").value("SET_POWER"));
    }

    @Test
    void ownerCreatesUpdatesTogglesAndDeletes() throws Exception {
        MockHttpSession s = loginAsOwner();
        String body =
                send(post("/api/v1/automations"), s, validRule("Mutfak ısındı"))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.name").value("Mutfak ısındı"))
                        .andExpect(jsonPath("$.enabled").value(true))
                        .andReturn()
                        .getResponse()
                        .getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        long ruleId = json.readTree(body).get("id").asLong();

        send(put("/api/v1/automations/" + ruleId), s, validRule("Mutfak çok ısındı"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Mutfak çok ısındı"));
        send(patch("/api/v1/automations/" + ruleId + "/enabled"), s, "{\"enabled\":false}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));

        JsonNode all =
                json.readTree(
                        mvc.perform(get("/api/v1/automations").session(s))
                                .andReturn()
                                .getResponse()
                                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        assertThatName(all, ruleId, "Mutfak çok ısındı");

        mvc.perform(delete("/api/v1/automations/" + ruleId).session(s).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/automations").session(s))
                .andExpect(jsonPath("$.length()").value(12));
    }

    static void assertThatName(JsonNode all, long id, String name) {
        for (JsonNode r : all) {
            if (r.get("id").asLong() == id) {
                org.assertj.core.api.Assertions.assertThat(r.get("name").asString())
                        .isEqualTo(name);
                return;
            }
        }
        throw new AssertionError("kural yok: " + id);
    }

    @Test
    void memberCanReadButNotWrite() throws Exception {
        MockHttpSession s = loginAsMember();
        send(post("/api/v1/automations"), s, validRule("x"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Bu işlem için yetkiniz yok"));
        long seeded = id("automation_rules", "Gece giriş kapısı açıldı");
        send(patch("/api/v1/automations/" + seeded + "/enabled"), s, "{\"enabled\":true}")
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/automations/" + seeded).session(s).with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectsUnknownReferencesAndInvalidCommands() throws Exception {
        MockHttpSession s = loginAsOwner();
        String okAction = "[{\"type\":\"NOTIFY\",\"message\":\"m\",\"level\":\"INFO\"}]";
        send(
                        post("/api/v1/automations"),
                        s,
                        rule(
                                "a",
                                "{\"type\":\"SENSOR_THRESHOLD\",\"sensorId\":9999,\"op\":\"GT\",\"value\":1}",
                                okAction,
                                0))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Sensör bulunamadı: 9999"));
        String trig = "{\"type\":\"TIME\",\"at\":\"07:00\"}";
        send(
                        post("/api/v1/automations"),
                        s,
                        rule(
                                "a",
                                trig,
                                "[{\"type\":\"DEVICE_COMMAND\",\"deviceId\":%d,\"action\":\"SET_MODE\",\"value\":\"COOL\"}]"
                                        .formatted(id("devices", "Salon Lambası")),
                                0))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bu cihaz tipi için geçersiz komut"));
        send(
                        post("/api/v1/automations"),
                        s,
                        rule("a", trig, "[{\"type\":\"RUN_SCENE\",\"sceneId\":9999}]", 0))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Sahne bulunamadı: 9999"));
        send(
                        post("/api/v1/automations"),
                        s,
                        rule(
                                "a",
                                "{\"type\":\"DEVICE_STATE\",\"deviceId\":9999,\"field\":\"on\",\"value\":true}",
                                okAction,
                                0))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Cihaz bulunamadı: 9999"));
    }

    @Test
    void rejectsBadNameCooldownAndTime() throws Exception {
        MockHttpSession s = loginAsOwner();
        String trig = "{\"type\":\"TIME\",\"at\":\"07:00\"}";
        String act = "[{\"type\":\"NOTIFY\",\"message\":\"m\",\"level\":\"INFO\"}]";
        send(post("/api/v1/automations"), s, rule("", trig, act, 0))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Ad 1 ile 100 karakter arasında olmalı"));
        send(post("/api/v1/automations"), s, rule("a", trig, act, 90000))
                .andExpect(
                        jsonPath("$.detail")
                                .value("Bekleme süresi 0 ile 86400 saniye arasında olmalı"));
        send(
                        post("/api/v1/automations"),
                        s,
                        rule("a", "{\"type\":\"TIME\",\"at\":\"25:00\"}", act, 0))
                .andExpect(jsonPath("$.detail").value("Saat SS:dd biçiminde olmalı"));
        send(post("/api/v1/automations"), s, rule("a", trig, "[]", 0))
                .andExpect(jsonPath("$.detail").value("En az 1, en fazla 10 aksiyon olmalı"));
        send(
                        post("/api/v1/automations"),
                        s,
                        rule(
                                "a",
                                trig,
                                "[{\"type\":\"NOTIFY\",\"message\":\"\",\"level\":\"INFO\"}]",
                                0))
                .andExpect(
                        jsonPath("$.detail")
                                .value("Bildirim mesajı 1 ile 200 karakter arasında olmalı"));
    }

    @Test
    void unknownRuleReturns404() throws Exception {
        MockHttpSession s = loginAsOwner();
        send(put("/api/v1/automations/9999"), s, validRule("x"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Otomasyon bulunamadı"));
        mvc.perform(delete("/api/v1/automations/9999").session(s).with(csrf()))
                .andExpect(status().isNotFound());
    }
}
