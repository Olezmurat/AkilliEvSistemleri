package com.homepilot.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.IntegrationTest;
import com.homepilot.user.AdminBootstrap;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

@AutoConfigureMockMvc
class AuthApiTest extends IntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;
    @Autowired AdminBootstrap adminBootstrap;
    @Autowired LoginAttemptLimiter limiter;

    static String body(String user, String pass) {
        return "{\"username\":\"" + user + "\",\"password\":\"" + pass + "\"}";
    }

    MockHttpSession login(String user, String pass) throws Exception {
        return (MockHttpSession)
                mvc.perform(
                                post("/api/v1/auth/login")
                                        .with(csrf())
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(body(user, pass)))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getRequest()
                        .getSession(false);
    }

    @Test
    void meWithoutSessionReturns401() throws Exception {
        mvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void loginWithWrongPasswordReturns401() throws Exception {
        limiter.reset("admin");
        mvc.perform(
                        post("/api/v1/auth/login")
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(body("admin", "wrong-password")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Kullanıcı adı veya şifre hatalı"));
    }

    @Test
    void loginThenMeReturnsOwner() throws Exception {
        limiter.reset("admin");
        MockHttpSession session = login("admin", "admin-pass-123");
        mvc.perform(get("/api/v1/auth/me").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("admin"))
                .andExpect(jsonPath("$.role").value("OWNER"));
    }

    @Test
    void postWithoutCsrfTokenIsRejected() throws Exception {
        limiter.reset("admin");
        MockHttpSession session = login("admin", "admin-pass-123");
        mvc.perform(post("/api/v1/auth/logout").session(session)).andExpect(status().isForbidden());
    }

    @Test
    void logoutInvalidatesSession() throws Exception {
        limiter.reset("admin");
        MockHttpSession session = login("admin", "admin-pass-123");
        mvc.perform(post("/api/v1/auth/logout").session(session).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/auth/me").session(session)).andExpect(status().isUnauthorized());
    }

    @Test
    void lockedAfterFiveFailedAttempts() throws Exception {
        limiter.reset("admin");
        for (int i = 0; i < 5; i++) {
            mvc.perform(
                            post("/api/v1/auth/login")
                                    .with(csrf())
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content(body("admin", "wrong-password")))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(
                        post("/api/v1/auth/login")
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(body("ADMIN", "admin-pass-123")))
                .andExpect(status().isTooManyRequests())
                .andExpect(
                        jsonPath("$.detail")
                                .value(
                                        "Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin."));
        limiter.reset("admin");
    }

    @Test
    void adminIsCreatedOnlyWhenUsersTableEmpty() throws Exception {
        adminBootstrap.run(null);
        assertThat(jdbc.sql("select count(*) from users").query(Long.class).single()).isEqualTo(1);
        assertThat(
                        jdbc.sql("select role from users where username = 'admin'")
                                .query(String.class)
                                .single())
                .isEqualTo("OWNER");
    }
}
