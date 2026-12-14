package com.homepilot.user;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Çocuk hesabı yalnızca kendi odasındaki cihazları kullanır; sahne çalıştıramaz. */
class ChildAccessTest extends ApiTest {

    private static final String PASSWORD = "cocuk-sifre-1";

    @Autowired JdbcClient jdbc;

    @AfterEach
    void removeChild() {
        jdbc.sql("delete from users where username = 'cocuk'").update();
    }

    private long id(String table, String name) {
        return jdbc.sql("select id from " + table + " where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    private ResultActions send(MockHttpServletRequestBuilder req, MockHttpSession s, String body)
            throws Exception {
        return mvc.perform(
                req.session(s).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private long createChild(MockHttpSession owner, String room) throws Exception {
        String body =
                """
                {"username":"cocuk","displayName":"Ece","password":"%s","role":"CHILD","roomId":%d}\
                """
                        .formatted(PASSWORD, id("rooms", room));
        String json =
                send(post("/api/v1/users"), owner, body)
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.role").value("CHILD"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        return Long.parseLong(json.replaceAll("(?s).*\"id\":(\\d+).*", "$1"));
    }

    private static final String POWER_ON = "{\"action\":\"SET_POWER\",\"value\":true}";

    @Test
    void childControlsOnlyOwnRoom() throws Exception {
        createChild(loginAsOwner(), "Çocuk Odası");
        MockHttpSession child = login("cocuk", PASSWORD);

        mvc.perform(get("/api/v1/auth/me").session(child))
                .andExpect(jsonPath("$.role").value("CHILD"))
                .andExpect(jsonPath("$.roomId").value(id("rooms", "Çocuk Odası")));

        send(
                        post("/api/v1/devices/" + id("devices", "Gece Lambası") + "/commands"),
                        child,
                        POWER_ON)
                .andExpect(status().isOk());
        send(
                        post("/api/v1/devices/" + id("devices", "Salon Lambası") + "/commands"),
                        child,
                        POWER_ON)
                .andExpect(status().isForbidden());
        // evin tamamını değiştiren sahneler çocuğa kapalı
        mvc.perform(
                        post("/api/v1/scenes/" + id("scenes", "Evden çıkış") + "/run")
                                .session(child)
                                .with(csrf()))
                .andExpect(status().isForbidden());
        // ev durumunu yine de görür
        mvc.perform(get("/api/v1/rooms").session(child)).andExpect(status().isOk());
    }

    @Test
    void deniedAttemptIsRecordedInHistory() throws Exception {
        MockHttpSession owner = loginAsOwner();
        long childId = createChild(owner, "Çocuk Odası");
        MockHttpSession child = login("cocuk", PASSWORD);
        long lamp = id("devices", "Salon Lambası");

        send(post("/api/v1/devices/" + lamp + "/commands"), child, POWER_ON)
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/v1/events").param("deviceId", "" + lamp).session(owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].action").value("ACCESS_DENIED"))
                .andExpect(jsonPath("$.items[0].actorId").value(childId))
                .andExpect(jsonPath("$.items[0].actorName").value("Ece"))
                .andExpect(jsonPath("$.items[0].payload.action").value("SET_POWER"))
                .andExpect(jsonPath("$.items[0].payload.value").value(true));
    }

    @Test
    void roomChangeAppliesWithoutNewLogin() throws Exception {
        MockHttpSession owner = loginAsOwner();
        long childId = createChild(owner, "Çocuk Odası");
        MockHttpSession child = login("cocuk", PASSWORD);
        jdbc.sql("update users set room_id = :r where id = :id")
                .param("r", id("rooms", "Salon"))
                .param("id", childId)
                .update();
        send(
                        post("/api/v1/devices/" + id("devices", "Salon Lambası") + "/commands"),
                        child,
                        POWER_ON)
                .andExpect(status().isOk());
        send(
                        post("/api/v1/devices/" + id("devices", "Gece Lambası") + "/commands"),
                        child,
                        POWER_ON)
                .andExpect(status().isForbidden());
    }

    @Test
    void childNeedsARoom() throws Exception {
        send(
                        post("/api/v1/users"),
                        loginAsOwner(),
                        """
                        {"username":"cocuk","displayName":"Ece","password":"%s","role":"CHILD"}\
                        """
                                .formatted(PASSWORD))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Çocuk hesabı için oda seçilmeli"));
    }

    @Test
    void roleChangeAppliesToOpenSession() throws Exception {
        MockHttpSession owner = loginAsOwner();
        long childId = createChild(owner, "Çocuk Odası");
        MockHttpSession child = login("cocuk", PASSWORD);
        send(
                        put("/api/v1/users/" + childId),
                        owner,
                        "{\"displayName\":\"Ece\",\"role\":\"MEMBER\",\"enabled\":true,\"password\":\"\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roomId").doesNotExist());
        mvc.perform(get("/api/v1/auth/me").session(child))
                .andExpect(jsonPath("$.role").value("MEMBER"));
        send(
                        post("/api/v1/devices/" + id("devices", "Salon Lambası") + "/commands"),
                        child,
                        POWER_ON)
                .andExpect(status().isOk());
    }
}
