package com.homepilot.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.ResultActions;

/** "Şifremi unuttum": istek ev sahibine düşer, yeni şifre verilince kapanır. */
class PasswordResetTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder encoder;

    private long memberId;

    @BeforeEach
    void createMember() {
        memberId = users.insert("unutkan", encoder.encode("eski-sifre"), "Unutkan", Role.MEMBER);
    }

    @AfterEach
    void removeMember() {
        jdbc.sql("delete from users where username = 'unutkan'").update();
    }

    private ResultActions forgot(String username) throws Exception {
        return mvc.perform(
                post("/api/v1/auth/forgot")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + username + "\"}"));
    }

    private String resetAt(MockHttpSession owner) throws Exception {
        String json =
                mvc.perform(get("/api/v1/users").session(owner))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        String row = json.replaceAll("(?s).*(\\{[^{}]*\"username\":\"unutkan\"[^{}]*\\}).*", "$1");
        return row.replaceAll("(?s).*\"resetRequestedAt\":(null|\"[^\"]*\").*", "$1");
    }

    @Test
    void anonymousRequestReachesOwner() throws Exception {
        forgot("unutkan").andExpect(status().isNoContent());

        MockHttpSession owner = loginAsOwner();
        assertThat(resetAt(owner)).isNotEqualTo("null");
    }

    @Test
    void unknownUserGetsSameAnswer() throws Exception {
        forgot("boyle-biri-yok").andExpect(status().isNoContent());
    }

    @Test
    void newPasswordClosesRequest() throws Exception {
        forgot("unutkan").andExpect(status().isNoContent());
        MockHttpSession owner = loginAsOwner();

        // ad değişikliği tek başına isteği kapatmaz
        mvc.perform(
                        put("/api/v1/users/" + memberId)
                                .session(owner)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                        {"displayName":"Unutkan Üye","role":"MEMBER","enabled":true,"password":""}\
                                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resetRequestedAt").isNotEmpty());

        mvc.perform(
                        put("/api/v1/users/" + memberId)
                                .session(owner)
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                        {"displayName":"Unutkan Üye","role":"MEMBER","enabled":true,"password":"yeni12"}\
                                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resetRequestedAt").isEmpty());

        login("unutkan", "yeni12");
    }

    @Test
    void ownerCanDismissRequest() throws Exception {
        forgot("unutkan");
        MockHttpSession owner = loginAsOwner();

        mvc.perform(
                        delete("/api/v1/users/" + memberId + "/reset-request")
                                .session(owner)
                                .with(csrf()))
                .andExpect(status().isNoContent());
        assertThat(resetAt(owner)).isEqualTo("null");
    }

    @Test
    void onlyOwnerSeesAndDismisses() throws Exception {
        forgot("unutkan");
        MockHttpSession member = login("unutkan", "eski-sifre");
        mvc.perform(
                        delete("/api/v1/users/" + memberId + "/reset-request")
                                .session(member)
                                .with(csrf()))
                .andExpect(status().isForbidden());
    }
}
