package com.homepilot.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.auth.LoginAttemptLimiter;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.ResultActions;

/** Ev sahibi kurtarma kodları: tek seferlik, yalnızca ev sahibi, yanlış kod sınırlı. */
class RecoveryCodeTest extends ApiTest {

    private static final String OWNER = "kurtarilan";
    private static final String PASSWORD = "eski-sifre";

    @Autowired JdbcClient jdbc;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder encoder;
    @Autowired RecoveryCodeService service;
    @Autowired LoginAttemptLimiter limiter;

    private long ownerId;

    @BeforeEach
    void createOwner() {
        ownerId = users.insert(OWNER, encoder.encode(PASSWORD), "Kurtarılan", Role.OWNER);
        for (String u : List.of(OWNER, "yok-boyle-biri", "kurtarma-uye")) {
            limiter.reset("kurtarma:" + u);
        }
    }

    @AfterEach
    void removeOwner() {
        jdbc.sql("delete from users where username in ('kurtarilan', 'kurtarma-uye')").update();
    }

    private ResultActions recover(String username, String code, String newPassword)
            throws Exception {
        return mvc.perform(
                post("/api/v1/auth/recover")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(
                                """
                                {"username":"%s","code":"%s","newPassword":"%s"}\
                                """
                                        .formatted(username, code, newPassword)));
    }

    @Test
    void ownerGeneratesCodesAndSeesRemainingCount() throws Exception {
        MockHttpSession owner = login(OWNER, PASSWORD);
        mvc.perform(post("/api/v1/me/recovery-codes").with(csrf()).session(owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.codes.length()").value(RecoveryCodeService.CODE_COUNT))
                .andExpect(
                        jsonPath("$.codes[0]")
                                .value(
                                        org.hamcrest.Matchers.matchesPattern(
                                                "[A-Z2-9]{4}-[A-Z2-9]{4}")));
        mvc.perform(get("/api/v1/me/recovery-codes").session(owner))
                .andExpect(jsonPath("$.remaining").value(RecoveryCodeService.CODE_COUNT));
    }

    @Test
    void memberCannotGenerateCodes() throws Exception {
        MockHttpSession member = loginAsMember();
        mvc.perform(post("/api/v1/me/recovery-codes").with(csrf()).session(member))
                .andExpect(status().isForbidden());
    }

    @Test
    void codeResetsPasswordOnceOnly() throws Exception {
        String code = service.regenerate(ownerId).get(0);

        // kullanıcı tireyi atlasa ve küçük yazsa da kabul edilir
        recover(OWNER, code.replace("-", "").toLowerCase(), "yeni-sifre")
                .andExpect(status().isNoContent());
        login(OWNER, "yeni-sifre");
        assertThat(service.remaining(ownerId)).isEqualTo(RecoveryCodeService.CODE_COUNT - 1);

        recover(OWNER, code, "baska-sifre").andExpect(status().isUnauthorized());
    }

    @Test
    void wrongCodeOrNonOwnerGetsSameAnswer() throws Exception {
        service.regenerate(ownerId);
        recover(OWNER, "AAAA-AAAA", "yeni-sifre").andExpect(status().isUnauthorized());
        recover("yok-boyle-biri", "AAAA-AAAA", "yeni-sifre").andExpect(status().isUnauthorized());

        long memberId = users.insert("kurtarma-uye", encoder.encode(PASSWORD), "Üye", Role.MEMBER);
        List<String> memberCodes = service.regenerate(memberId);
        recover("kurtarma-uye", memberCodes.get(0), "yeni-sifre")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void shortNewPasswordIsRejected() throws Exception {
        String code = service.regenerate(ownerId).get(0);
        recover(OWNER, code, "123").andExpect(status().isBadRequest());
        assertThat(service.remaining(ownerId)).isEqualTo(RecoveryCodeService.CODE_COUNT);
    }

    @Test
    void repeatedWrongCodesAreBlocked() throws Exception {
        service.regenerate(ownerId);
        for (int i = 0; i < 5; i++) {
            recover(OWNER, "AAAA-AAAA", "yeni-sifre").andExpect(status().isUnauthorized());
        }
        recover(OWNER, "AAAA-AAAA", "yeni-sifre").andExpect(status().isTooManyRequests());
    }

    @Test
    void regeneratingInvalidatesOldCodes() {
        String old = service.regenerate(ownerId).get(0);
        service.regenerate(ownerId);
        assertThat(service.recover(OWNER, old, "yeni-sifre")).isFalse();
    }
}
