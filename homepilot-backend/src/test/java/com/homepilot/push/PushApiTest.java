package com.homepilot.push;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

class PushApiTest extends ApiTest {

    static final String TEST_PUBLIC_KEY =
            "BJa3c8bCLWosdSBhcOoEiiLcgcLMF6HF-k-e_-aTwG0gToIkImr5oc4HYVzDcqPFA1R2158xni6vN-2CGtEjnBw";
    static final String ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";

    @Autowired JdbcClient jdbc;

    @BeforeEach
    @AfterEach
    void clean() {
        jdbc.sql("delete from push_subscriptions").update();
    }

    static String body(String endpoint, String p256dh, String auth, String level) {
        StringBuilder sb = new StringBuilder("{\"endpoint\":\"").append(endpoint).append('"');
        sb.append(",\"keys\":{\"p256dh\":\"")
                .append(p256dh)
                .append("\",\"auth\":\"")
                .append(auth)
                .append("\"}");
        if (level != null) {
            sb.append(",\"level\":\"").append(level).append('"');
        }
        return sb.append('}').toString();
    }

    ResultActions subscribe(MockHttpSession s, String json) throws Exception {
        return mvc.perform(
                put("/api/v1/push/subscriptions")
                        .session(s)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json));
    }

    ResultActions unsubscribe(MockHttpSession s, String endpoint) throws Exception {
        return mvc.perform(
                delete("/api/v1/push/subscriptions")
                        .session(s)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"endpoint\":\"" + endpoint + "\"}"));
    }

    long rows() {
        return jdbc.sql("select count(*) from push_subscriptions").query(Long.class).single();
    }

    @Test
    void configReturnsPublicKeyOnly() throws Exception {
        mvc.perform(get("/api/v1/push/config").session(loginAsMember()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.publicKey").value(TEST_PUBLIC_KEY))
                .andExpect(content().string(not(containsString("privateKey"))))
                .andExpect(content().string(not(containsString("private"))));
    }

    @Test
    void memberSubscribesListsAndDeletes() throws Exception {
        MockHttpSession s = loginAsMember();
        subscribe(s, body(ENDPOINT, "pk", "au", "ALL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.endpoint").value(ENDPOINT))
                .andExpect(jsonPath("$.level").value("ALL"));
        mvc.perform(get("/api/v1/push/subscriptions").session(s))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].endpoint").value(ENDPOINT))
                .andExpect(jsonPath("$[0].level").value("ALL"))
                .andExpect(content().string(not(containsString("p256dh"))));
        unsubscribe(s, ENDPOINT).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/push/subscriptions").session(s))
                .andExpect(jsonPath("$", hasSize(0)));
        unsubscribe(s, ENDPOINT).andExpect(status().isNoContent());
    }

    @Test
    void putTwiceUpdatesLevel() throws Exception {
        MockHttpSession s = loginAsMember();
        subscribe(s, body(ENDPOINT, "pk", "au", "ALL")).andExpect(status().isOk());
        subscribe(s, body(ENDPOINT, "pk2", "au2", "WARNING")).andExpect(status().isOk());
        assertThat(rows()).isEqualTo(1);
        assertThat(jdbc.sql("select level from push_subscriptions").query(String.class).single())
                .isEqualTo("WARNING");
    }

    @Test
    void sameEndpointMovesToNewUser() throws Exception {
        MockHttpSession owner = loginAsOwner();
        MockHttpSession member = loginAsMember();
        subscribe(owner, body(ENDPOINT, "pk", "au", "ALL")).andExpect(status().isOk());
        subscribe(member, body(ENDPOINT, "pk", "au", "WARNING")).andExpect(status().isOk());
        assertThat(rows()).isEqualTo(1);
        long memberId =
                jdbc.sql("select id from users where username = 'uye'").query(Long.class).single();
        assertThat(jdbc.sql("select user_id from push_subscriptions").query(Long.class).single())
                .isEqualTo(memberId);
        mvc.perform(get("/api/v1/push/subscriptions").session(owner))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void cannotDeleteSomeoneElsesSubscription() throws Exception {
        subscribe(loginAsOwner(), body(ENDPOINT, "pk", "au", "ALL")).andExpect(status().isOk());
        unsubscribe(loginAsMember(), ENDPOINT).andExpect(status().isNoContent());
        assertThat(rows()).isEqualTo(1);
    }

    @Test
    void validatesSubscription() throws Exception {
        MockHttpSession s = loginAsMember();
        subscribe(s, body("http://x", "pk", "au", "ALL"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bildirim adresi geçersiz"));
        subscribe(s, body("https://" + "a".repeat(2050), "pk", "au", "ALL"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bildirim adresi geçersiz"));
        subscribe(s, body(ENDPOINT, "pk", "", "ALL"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bildirim anahtarları eksik"));
        subscribe(s, "{\"endpoint\":\"" + ENDPOINT + "\",\"level\":\"ALL\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bildirim anahtarları eksik"));
        subscribe(s, body(ENDPOINT, "pk", "au", null))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Bildirim seviyesi seçilmeli"));
        assertThat(rows()).isZero();
    }

    @Test
    void rejectsEndpointOutsidePushServices() throws Exception {
        MockHttpSession s = loginAsMember();
        for (String bad :
                new String[] {
                    "https://192.168.1.1/admin",
                    "https://localhost:8443/x",
                    "https://fcm.googleapis.com.evil.example/x",
                    "https://evil.example/fcm.googleapis.com/x"
                }) {
            subscribe(s, body(bad, "pk", "au", "ALL"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value("Bildirim adresi geçersiz"));
        }
        for (String good :
                new String[] {
                    "https://updates.push.services.mozilla.com/wpush/v2/x",
                    "https://wns2-db5p.notify.windows.com/w/?token=x",
                    "https://web.push.apple.com/QGx"
                }) {
            subscribe(s, body(good, "pk", "au", "ALL")).andExpect(status().isOk());
        }
        assertThat(rows()).isEqualTo(3);
    }

    @Test
    void keepsTenNewestSubscriptionsPerUser() throws Exception {
        MockHttpSession s = loginAsMember();
        for (int i = 0; i < 12; i++) {
            subscribe(s, body(ENDPOINT + i, "pk", "au", "ALL")).andExpect(status().isOk());
        }
        assertThat(rows()).isEqualTo(PushSubscriptionRepository.MAX_PER_USER);
        assertThat(
                        jdbc.sql(
                                        "select count(*) from push_subscriptions where endpoint in (:a, :b)")
                                .param("a", ENDPOINT + 0)
                                .param("b", ENDPOINT + 1)
                                .query(Long.class)
                                .single())
                .isZero();
    }

    @Autowired ApplicationContext context;

    @Test
    void bootTaskExecutorStaysAvailable() {
        assertThat(context.containsBean("applicationTaskExecutor")).isTrue();
    }

    @Test
    void deleteWithoutBodyIs204() throws Exception {
        mvc.perform(delete("/api/v1/push/subscriptions").session(loginAsMember()).with(csrf()))
                .andExpect(status().isNoContent());
    }

    @Test
    void anonymousGets401() throws Exception {
        mvc.perform(get("/api/v1/push/config")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/push/subscriptions")).andExpect(status().isUnauthorized());
    }

    @Nested
    @TestPropertySource(properties = "homepilot.push.private-key=")
    class WhenPushDisabled {

        @Autowired java.util.Optional<PushSender> sender;

        @Test
        void noSenderWhenKeysMissing() {
            assertThat(sender).isEmpty();
        }

        @Test
        void disabledPushIs409() throws Exception {
            MockHttpSession s = loginAsMember();
            mvc.perform(get("/api/v1/push/config").session(s))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.enabled").value(false));
            subscribe(s, body(ENDPOINT, "pk", "au", "ALL"))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.detail").value("Bildirimler sunucuda ayarlanmamış"));
            assertThat(rows()).isZero();
        }
    }
}
