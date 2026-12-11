package com.homepilot.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class SpaForwardingTest extends ApiTest {

    @Test
    void clientRoutesForwardToIndexHtml() throws Exception {
        mvc.perform(get("/login").accept(MediaType.TEXT_HTML))
                .andExpect(forwardedUrl("/index.html"));
        mvc.perform(get("/oda/1").accept(MediaType.TEXT_HTML))
                .andExpect(forwardedUrl("/index.html"));
    }

    @Test
    void apiPathsAreNotForwarded() throws Exception {
        mvc.perform(get("/api/v1/unknown").accept(MediaType.TEXT_HTML))
                .andExpect(status().isUnauthorized())
                .andExpect(forwardedUrl(null));
        mvc.perform(get("/api/v1/unknown").session(loginAsOwner()))
                .andExpect(status().isNotFound())
                .andExpect(forwardedUrl(null));
    }

    @Test
    void staticFilesAreNotForwarded() throws Exception {
        mvc.perform(get("/assets/index-abc.js").accept(MediaType.ALL))
                .andExpect(forwardedUrl(null));
        mvc.perform(get("/favicon.svg").accept(MediaType.TEXT_HTML)).andExpect(forwardedUrl(null));
    }
}
