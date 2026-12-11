package com.homepilot.demo;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

/** Sunum profili olmadan (dev ve üretim) sunum modu hiç yoktur. */
class DemoAbsentTest extends ApiTest {

    @Test
    void demoAbsentWithoutProperty() throws Exception {
        MockHttpSession owner = loginAsOwner();
        mvc.perform(get("/api/v1/demo").session(owner)).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/demo/start").session(owner).with(csrf()))
                .andExpect(status().isNotFound());
    }
}
