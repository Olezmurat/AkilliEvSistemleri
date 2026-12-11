package com.homepilot.simulation;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.ResultActions;

class SimulationApiTest extends ApiTest {

    @Autowired SimulationTicker ticker;

    @AfterEach
    void restore() throws Exception {
        ticker.updateSettings(new SimulationSettings(1, false));
    }

    ResultActions putSettings(MockHttpSession s, String body) throws Exception {
        return mvc.perform(
                put("/api/v1/simulation")
                        .session(s)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body));
    }

    @Test
    void statusIsReadableByMembers() throws Exception {
        mvc.perform(get("/api/v1/simulation").session(loginAsMember()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.speed").value(1))
                .andExpect(jsonPath("$.paused").value(false))
                .andExpect(jsonPath("$.simTime").isString());
    }

    @Test
    void ownerCanChangeSpeed() throws Exception {
        MockHttpSession s = loginAsOwner();
        putSettings(s, "{\"speed\":10,\"paused\":true}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.speed").value(10))
                .andExpect(jsonPath("$.paused").value(true));
        mvc.perform(get("/api/v1/simulation").session(s)).andExpect(jsonPath("$.speed").value(10));
    }

    @Test
    void memberCannotChangeSettings() throws Exception {
        putSettings(loginAsMember(), "{\"speed\":10,\"paused\":false}")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value("Bu işlem için yetkiniz yok"));
    }

    @Test
    void rejectsSpeedOutOfRange() throws Exception {
        putSettings(loginAsOwner(), "{\"speed\":61,\"paused\":false}")
                .andExpect(status().isBadRequest());
        putSettings(loginAsOwner(), "{\"speed\":0,\"paused\":false}")
                .andExpect(status().isBadRequest());
    }
}
