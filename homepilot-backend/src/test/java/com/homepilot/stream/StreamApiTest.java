package com.homepilot.stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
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
}
