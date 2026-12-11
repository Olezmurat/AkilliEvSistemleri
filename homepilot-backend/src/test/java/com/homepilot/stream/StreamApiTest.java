package com.homepilot.stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;

class StreamApiTest extends ApiTest {

    @Autowired JdbcClient jdbc;

    @Test
    void streamRequiresLogin() throws Exception {
        mvc.perform(get("/api/v1/stream")).andExpect(status().isUnauthorized());
    }

    @Test
    void commandIsPublishedToStream() throws Exception {
        MockHttpSession s = loginAsOwner();
        MockHttpServletResponse stream =
                mvc.perform(get("/api/v1/stream").session(s).accept(MediaType.TEXT_EVENT_STREAM))
                        .andExpect(request().asyncStarted())
                        .andReturn()
                        .getResponse();

        long id =
                jdbc.sql("select id from devices where name = 'Koridor Lambası'")
                        .query(Long.class)
                        .single();
        mvc.perform(
                        post("/api/v1/devices/" + id + "/commands")
                                .session(s)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"action\":\"SET_POWER\",\"value\":true}"))
                .andExpect(status().isOk());

        String body = "";
        for (int i = 0; i < 50 && !body.contains("device.updated"); i++) {
            Thread.sleep(50);
            body =
                    stream.getContentAsString(
                            java.nio.charset.StandardCharsets.UTF_8); // SSE her zaman UTF-8
        }
        assertThat(body).contains("event:device.updated").contains("\"name\":\"Koridor Lambası\"");
    }

    MockHttpServletResponse openStream(MockHttpSession s) throws Exception {
        return mvc.perform(get("/api/v1/stream").session(s).accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(request().asyncStarted())
                .andReturn()
                .getResponse();
    }

    long createMember(MockHttpSession owner, String username) throws Exception {
        jdbc.sql("delete from users where username = :u").param("u", username).update();
        mvc.perform(
                        post("/api/v1/users")
                                .session(owner)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                        {"username":"%s","displayName":"Akış","password":"sifre-12345","role":"MEMBER"}\
                                        """
                                                .formatted(username)))
                .andExpect(status().isCreated());
        return jdbc.sql("select id from users where username = :u")
                .param("u", username)
                .query(Long.class)
                .single();
    }

    @Test
    void disabledOrDeletedUsersStreamIsClosed() throws Exception {
        MockHttpSession owner = loginAsOwner();
        long disabledId = createMember(owner, "akis-kapali");
        long deletedId = createMember(owner, "akis-silinen");
        MockHttpServletResponse disabledStream = openStream(login("akis-kapali", "sifre-12345"));
        MockHttpServletResponse deletedStream = openStream(login("akis-silinen", "sifre-12345"));
        MockHttpServletResponse ownerStream = openStream(owner);

        mvc.perform(
                        put("/api/v1/users/" + disabledId)
                                .session(owner)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                        {"displayName":"Akış","role":"MEMBER","enabled":false,"password":null}\
                                        """))
                .andExpect(status().isOk());
        mvc.perform(delete("/api/v1/users/" + deletedId).session(owner).with(csrf()))
                .andExpect(status().isNoContent());

        long lamp =
                jdbc.sql("select id from devices where name = 'Koridor Lambası'")
                        .query(Long.class)
                        .single();
        mvc.perform(
                        post("/api/v1/devices/" + lamp + "/commands")
                                .session(owner)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"action\":\"SET_POWER\",\"value\":false}"))
                .andExpect(status().isOk());

        String ownerBody = "";
        for (int i = 0; i < 50 && !ownerBody.contains("device.updated"); i++) {
            Thread.sleep(50);
            ownerBody = ownerStream.getContentAsString(StandardCharsets.UTF_8);
        }
        assertThat(ownerBody).contains("event:device.updated");
        Thread.sleep(200); // aynı yayın diğer akışlara da ulaşmış olurdu
        assertThat(disabledStream.getContentAsString(StandardCharsets.UTF_8))
                .doesNotContain("device.updated");
        assertThat(deletedStream.getContentAsString(StandardCharsets.UTF_8))
                .doesNotContain("device.updated");
    }
}
