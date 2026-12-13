package com.homepilot.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.user.Role;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.BooleanNode;
import tools.jackson.databind.node.IntNode;

class EventApiTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired DeviceEventRepository events;
    @Autowired com.homepilot.user.UserRepository userRepo;
    final JsonMapper json = JsonMapper.builder().build();

    long id(String table, String name) {
        return jdbc.sql("select id from " + table + " where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    JsonNode page(MockHttpSession s, String query) throws Exception {
        String body =
                mvc.perform(get("/api/v1/events" + query).session(s))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return json.readTree(body);
    }

    @BeforeEach
    void clearEvents() {
        jdbc.sql("delete from device_events").update();
    }

    @Test
    void listsNewestFirstWithActorNames() throws Exception {
        MockHttpSession owner = loginAsOwner();
        long lamp = id("devices", "Salon Lambası");
        mvc.perform(
                        post("/api/v1/devices/" + lamp + "/commands")
                                .session(owner)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"action\":\"SET_POWER\",\"value\":true}"))
                .andExpect(status().isOk());
        events.insert(
                lamp,
                ActorType.SCENE,
                id("scenes", "Eve geldim"),
                "SET_BRIGHTNESS",
                IntNode.valueOf(40));
        events.insert(
                lamp,
                ActorType.AUTOMATION,
                id("automation_rules", "Salon çok sıcak"),
                "SET_POWER",
                BooleanNode.FALSE);
        events.insert(lamp, ActorType.SIMULATION, null, "SET_POWER", BooleanNode.TRUE);

        JsonNode p = page(owner, "");
        JsonNode items = p.get("items");
        assertThat(items).hasSize(4);
        assertThat(items.get(0).get("actorType").asString()).isEqualTo("SIMULATION");
        assertThat(items.get(0).get("actorName").isNull()).isTrue();
        assertThat(items.get(1).get("actorName").asString()).isEqualTo("Salon çok sıcak");
        assertThat(items.get(2).get("actorName").asString()).isEqualTo("Eve geldim");
        assertThat(items.get(2).get("payload").asInt()).isEqualTo(40);
        assertThat(items.get(3).get("actorType").asString()).isEqualTo("USER");
        assertThat(items.get(3).get("actorName").asString()).isEqualTo("Ev Sahibi");
        assertThat(items.get(3).get("deviceName").asString()).isEqualTo("Salon Lambası");
        assertThat(items.get(3).get("roomName").asString()).isEqualTo("Salon");
        assertThat(items.get(3).get("action").asString()).isEqualTo("SET_POWER");
        assertThat(items.get(3).get("createdAt").asString()).isNotBlank();
        assertThat(p.get("nextBefore").isNull()).isTrue();
    }

    @Test
    void filtersByDevice() throws Exception {
        long lamp = id("devices", "Salon Lambası");
        long kitchen = id("devices", "Mutfak Lambası");
        events.insert(lamp, ActorType.SIMULATION, null, "SET_POWER", BooleanNode.TRUE);
        events.insert(kitchen, ActorType.SIMULATION, null, "SET_POWER", BooleanNode.TRUE);
        events.insert(kitchen, ActorType.SIMULATION, null, "SET_POWER", BooleanNode.FALSE);

        JsonNode items = page(loginAsOwner(), "?deviceId=" + kitchen).get("items");
        assertThat(items).hasSize(2);
        items.forEach(e -> assertThat(e.get("deviceId").asLong()).isEqualTo(kitchen));
    }

    @Test
    void cursorPagingHasNoGapsOrDuplicates() throws Exception {
        long lamp = id("devices", "Salon Lambası");
        // aynı anda (aynı created_at) yazılan 7 olay: sıralama ve imleç id ile kurulmalı
        jdbc.sql(
                        """
                        insert into device_events (device_id, actor_type, action, created_at)
                        select :d, 'SIMULATION', 'SET_POWER', '2026-12-11T10:00:00Z'
                        from generate_series(1, 7)\
                        """)
                .param("d", lamp)
                .update();
        MockHttpSession s = loginAsOwner();
        List<Long> seen = new ArrayList<>();
        String query = "?limit=3";
        int pages = 0;
        while (true) {
            JsonNode p = page(s, query);
            p.get("items").forEach(e -> seen.add(e.get("id").asLong()));
            pages++;
            if (p.get("nextBefore").isNull()) break;
            query = "?limit=3&before=" + p.get("nextBefore").asLong();
        }
        assertThat(pages).isEqualTo(3);
        assertThat(seen).hasSize(7).doesNotHaveDuplicates();
        assertThat(seen).isSortedAccordingTo((a, b) -> Long.compare(b, a));
    }

    @Test
    void eventsOfDeletedActorsStillListed() throws Exception {
        long lamp = id("devices", "Salon Lambası");
        long userId = userRepo.insert("gecici", "x", "Geçici Kişi", Role.MEMBER);
        long ruleId = id("automation_rules", "Gece giriş kapısı açıldı");
        events.insert(lamp, ActorType.USER, userId, "SET_POWER", BooleanNode.TRUE);
        events.insert(lamp, ActorType.AUTOMATION, ruleId, "SET_POWER", BooleanNode.FALSE);
        long sceneId =
                jdbc.sql(
                                "insert into scenes (name, sort_order, actions) values ('Geçici sahne', 99, '[]') returning id")
                        .query(Long.class)
                        .single();
        events.insert(lamp, ActorType.SCENE, sceneId, "SET_POWER", BooleanNode.TRUE);
        jdbc.sql("delete from users where id = :id").param("id", userId).update();
        jdbc.sql("delete from automation_rules where id = :id").param("id", ruleId).update();
        jdbc.sql("delete from scenes where id = :id").param("id", sceneId).update();

        JsonNode items = page(loginAsOwner(), "").get("items");
        assertThat(items).hasSize(3);
        assertThat(items.findValuesAsString("actorType"))
                .containsExactly("SCENE", "AUTOMATION", "USER");
        items.forEach(e -> assertThat(e.get("actorName").isNull()).isTrue());
    }

    @Test
    void rejectsBadLimitAndUnknownDevice() throws Exception {
        MockHttpSession s = loginAsOwner();
        for (String limit : List.of("0", "101")) {
            mvc.perform(get("/api/v1/events?limit=" + limit).session(s))
                    .andExpect(status().isBadRequest())
                    .andExpect(
                            jsonPath("$.detail").value("Sayfa boyutu 1 ile 100 arasında olmalı"));
        }
        mvc.perform(get("/api/v1/events?deviceId=999999").session(s))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Cihaz bulunamadı"));
    }

    @Test
    void memberCanReadAnonymousCannot() throws Exception {
        events.insert(
                id("devices", "Salon Lambası"),
                ActorType.SIMULATION,
                null,
                "SET_POWER",
                BooleanNode.TRUE);
        assertThat(page(loginAsMember(), "").get("items")).hasSize(1);
        mvc.perform(get("/api/v1/events")).andExpect(status().isUnauthorized());
    }

    @Autowired com.homepilot.simulation.SimClock clock;
    @Autowired com.homepilot.maintenance.RetentionJob retention;

    @Test
    void eventTimeIsSimulationTimeAndRetentionUsesIt() throws Exception {
        java.time.Instant realNow = clock.now();
        java.time.Instant simTime = java.time.Instant.parse("2031-06-15T19:00:00Z");
        long lamp = id("devices", "Salon Lambası");
        try {
            clock.set(simTime.minus(java.time.Duration.ofDays(91)));
            events.insert(lamp, ActorType.SIMULATION, null, "SET_POWER", BooleanNode.FALSE);
            clock.set(simTime);
            events.insert(lamp, ActorType.SIMULATION, null, "SET_POWER", BooleanNode.TRUE);

            mvc.perform(get("/api/v1/events").session(loginAsMember()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.items[0].createdAt").value("2031-06-15T19:00:00Z"));

            retention.run();
            assertThat(jdbc.sql("select count(*) from device_events").query(Long.class).single())
                    .isEqualTo(1L);
        } finally {
            clock.set(realNow);
        }
    }
}
