package com.homepilot.config;

import static org.hamcrest.Matchers.hasItems;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;

class ActuatorSecurityTest extends ApiTest {

    @Test
    void healthIsPublic() throws Exception {
        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void metricsRequireOwner() throws Exception {
        mvc.perform(get("/actuator/metrics")).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/metrics").session(loginAsMember()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/actuator/metrics").session(loginAsOwner())).andExpect(status().isOk());
    }

    @Test
    void customMetricsAreRegistered() throws Exception {
        mvc.perform(get("/actuator/metrics").session(loginAsOwner()))
                .andExpect(
                        jsonPath("$.names")
                                .value(
                                        hasItems(
                                                "homepilot.simulation.tick",
                                                "homepilot.sse.connections",
                                                "homepilot.device.command")));
        mvc.perform(
                        get("/actuator/metrics/homepilot.device.command?tag=actor:AUTOMATION")
                                .session(loginAsOwner()))
                .andExpect(status().isOk());
    }
}
