package com.homepilot.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class UserApiTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired UserRepository userRepo;
    @Autowired org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    ResultActions send(MockHttpServletRequestBuilder req, MockHttpSession s, String body)
            throws Exception {
        return mvc.perform(
                req.session(s).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    long createUser(MockHttpSession owner, String username, String role) throws Exception {
        String body =
                """
                {"username":"%s","displayName":"%s Kişi","password":"sifre-12345","role":"%s"}\
                """
                        .formatted(username, username, role);
        var res = send(post("/api/v1/users"), owner, body).andExpect(status().isCreated());
        return Long.parseLong(
                res.andReturn()
                        .getResponse()
                        .getContentAsString()
                        .replaceAll(".*\"id\":(\\d+).*", "$1"));
    }

    long adminId() {
        return userRepo.findByUsername(ADMIN).orElseThrow().id();
    }

    String update(String displayName, String role, boolean enabled, String password) {
        return """
        {"displayName":"%s","role":"%s","enabled":%s,"password":%s}\
        """
                .formatted(
                        displayName,
                        role,
                        enabled,
                        password == null ? "null" : "\"" + password + "\"");
    }

    /**
     * Admin dışındaki kullanıcıları siler ve admin'i etkin OWNER yapar: testler birbirinden
     * bağımsız kalsın.
     */
    void resetUsers() {
        jdbc.sql("delete from users where lower(username) <> 'admin'").update();
        jdbc.sql("update users set role = 'OWNER', enabled = true where username = 'admin'")
                .update();
    }

    @Test
    void ownerListsCreatesUpdatesAndDeletes() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        mvc.perform(get("/api/v1/users").session(owner))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].username").value(ADMIN))
                .andExpect(jsonPath("$[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$[0].password").doesNotExist());

        long id = createUser(owner, "ayse", "MEMBER");
        send(put("/api/v1/users/" + id), owner, update("Ayşe Yılmaz", "MEMBER", true, null))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Ayşe Yılmaz"))
                .andExpect(jsonPath("$.role").value("MEMBER"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
        // şifre değişmediği için eski şifreyle giriş hâlâ çalışır
        login("ayse", "sifre-12345");

        mvc.perform(delete("/api/v1/users/" + id).session(owner).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/users").session(owner))
                .andExpect(jsonPath("$[*].username", not(hasItem("ayse"))));
        mvc.perform(delete("/api/v1/users/" + id).session(owner).with(csrf()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Kullanıcı bulunamadı"));
    }

    @Test
    void memberCannotManageUsers() throws Exception {
        resetUsers();
        MockHttpSession member = loginAsMember();
        mvc.perform(get("/api/v1/users").session(member)).andExpect(status().isForbidden());
        send(
                        post("/api/v1/users"),
                        member,
                        """
                        {"username":"x1x","displayName":"X","password":"sifre-12345","role":"MEMBER"}\
                        """)
                .andExpect(status().isForbidden());
        send(put("/api/v1/users/" + adminId()), member, update("X", "MEMBER", true, null))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/users/" + adminId()).session(member).with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void validatesUsernamePasswordAndDisplayName() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        String usernameMsg =
                "Kullanıcı adı 3–50 karakter olmalı; yalnızca harf, rakam, nokta, tire ve alt çizgi";
        for (String bad : List.of("ab", "a b")) {
            send(
                            post("/api/v1/users"),
                            owner,
                            """
                            {"username":"%s","displayName":"X","password":"sifre-12345","role":"MEMBER"}\
                            """
                                    .formatted(bad))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(usernameMsg));
        }
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"kisa","displayName":"X","password":"12345","role":"MEMBER"}\
                        """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Şifre en az 6 karakter olmalı"));
        // tam 6 karakter kabul edilir (sınır)
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"alti","displayName":"X","password":"123456","role":"MEMBER"}\
                        """)
                .andExpect(status().isCreated());
        login("alti", "123456");
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"bosad","displayName":"  ","password":"sifre-12345","role":"MEMBER"}\
                        """)
                .andExpect(status().isBadRequest())
                .andExpect(
                        jsonPath("$.detail")
                                .value("Görünen ad 1 ile 100 karakter arasında olmalı"));
        send(put("/api/v1/users/" + adminId()), owner, update("Ev Sahibi", "OWNER", true, "kisa"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Şifre en az 6 karakter olmalı"));
    }

    @Test
    void duplicateUsernameIgnoringCaseIs409() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"ADMIN","displayName":"X","password":"sifre-12345","role":"MEMBER"}\
                        """)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Bu kullanıcı adı zaten kullanılıyor"));
    }

    @Test
    void lastOwnerCannotBeDemotedDisabledOrDeleted() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        String msg = "Son ev sahibi silinemez, kapatılamaz veya yetkisi düşürülemez";
        send(put("/api/v1/users/" + adminId()), owner, update("Ev Sahibi", "MEMBER", true, null))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(msg));
        send(put("/api/v1/users/" + adminId()), owner, update("Ev Sahibi", "OWNER", false, null))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(msg));
        mvc.perform(delete("/api/v1/users/" + adminId()).session(owner).with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(msg));

        createUser(owner, "ikinci", "OWNER");
        send(put("/api/v1/users/" + adminId()), owner, update("Ev Sahibi", "MEMBER", true, null))
                .andExpect(status().isOk());
        resetUsers();
    }

    @Test
    void concurrentDemotionsKeepOneOwner() throws Exception {
        resetUsers();
        MockHttpSession admin = loginAsOwner();
        long second = createUser(admin, "esahip", "OWNER");
        MockHttpSession secondSession = login("esahip", "sifre-12345");

        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            List<Future<Integer>> results = new ArrayList<>();
            results.add(
                    pool.submit(() -> {
                        start.await();
                        return send(
                                        put("/api/v1/users/" + second),
                                        admin,
                                        update("E", "MEMBER", true, null))
                                .andReturn()
                                .getResponse()
                                .getStatus();
                    }));
            results.add(
                    pool.submit(() -> {
                        start.await();
                        return send(
                                        put("/api/v1/users/" + adminId()),
                                        secondSession,
                                        update("Ev Sahibi", "MEMBER", true, null))
                                .andReturn()
                                .getResponse()
                                .getStatus();
                    }));
            start.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (var f : results) statuses.add(f.get());
            // Biri kazanır. Diğeri ya kilitte bekleyip 409 alır ya da (kaybeden zaten düşürülmüşse)
            // oturum tazelemesiyle artık üye olduğu için 403 alır; ikisi de doğru bir rettir.
            assertThat(statuses).containsOnlyOnce(200);
            assertThat(statuses).anyMatch(s -> s == 409 || s == 403);
        }
        long owners =
                jdbc.sql("select count(*) from users where role = 'OWNER' and enabled")
                        .query(Long.class)
                        .single();
        assertThat(owners).isEqualTo(1);
        resetUsers();
    }

    @Test
    void disabledOrDeletedUserSessionEnds() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        long id = createUser(owner, "kapanan", "MEMBER");
        MockHttpSession victim = login("kapanan", "sifre-12345");
        mvc.perform(get("/api/v1/auth/me").session(victim)).andExpect(status().isOk());

        send(put("/api/v1/users/" + id), owner, update("K", "MEMBER", false, null))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/me").session(victim)).andExpect(status().isUnauthorized());

        long id2 = createUser(owner, "silinen", "MEMBER");
        MockHttpSession victim2 = login("silinen", "sifre-12345");
        mvc.perform(delete("/api/v1/users/" + id2).session(owner).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/auth/me").session(victim2)).andExpect(status().isUnauthorized());
    }

    @Test
    void roleChangeAppliesOnNextRequest() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        long id = createUser(owner, "terfi", "MEMBER");
        MockHttpSession member = login("terfi", "sifre-12345");
        mvc.perform(get("/api/v1/users").session(member)).andExpect(status().isForbidden());

        send(put("/api/v1/users/" + id), owner, update("Terfi", "OWNER", true, null))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/users").session(member)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/me").session(member))
                .andExpect(jsonPath("$.role").value("OWNER"))
                .andExpect(jsonPath("$.displayName").value("Terfi"));
        resetUsers();
    }

    @Test
    void newUserCanLogInAndPasswordChangeApplies() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        long id = createUser(owner, "yeni.kisi", "MEMBER");
        login("Yeni.Kisi", "sifre-12345");
        send(put("/api/v1/users/" + id), owner, update("Y", "MEMBER", true, "yeni-sifre-123"))
                .andExpect(status().isOk());
        login("yeni.kisi", "yeni-sifre-123");
        assertThat(
                        passwordEncoder.matches(
                                "sifre-12345", userRepo.findById(id).orElseThrow().passwordHash()))
                .isFalse();
    }

    @Test
    void passwordOver72BytesIs400() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        String tooLong = "a".repeat(73);
        String turkish = "ş".repeat(37); // 74 bayt
        String limit = "a".repeat(72);
        String msg = "Şifre en fazla 72 bayt olabilir (Türkçe harfler 2 bayt sayılır)";
        for (String bad : List.of(tooLong, turkish)) {
            send(
                            post("/api/v1/users"),
                            owner,
                            """
                            {"username":"uzun","displayName":"X","password":"%s","role":"MEMBER"}\
                            """
                                    .formatted(bad))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").value(msg));
        }
        long id = createUser(owner, "uzunsifre", "MEMBER");
        send(
                        put("/api/v1/users/" + id),
                        owner,
                        """
                        {"displayName":"X","role":"MEMBER","enabled":true,"password":"%s"}\
                        """
                                .formatted(tooLong))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(msg));
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"sinir","displayName":"X","password":"%s","role":"MEMBER"}\
                        """
                                .formatted(limit))
                .andExpect(status().isCreated());
    }

    @Test
    void displayNameIsStrippedAndBlankOrLongRejected() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"bosluklu","displayName":"  Ayşe Yılmaz  ","password":"sifre-12345","role":"MEMBER"}\
                        """)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.displayName").value("Ayşe Yılmaz"));
        for (String bad : List.of("\\n\\t ", "x".repeat(101))) {
            send(
                            post("/api/v1/users"),
                            owner,
                            """
                            {"username":"adsiz","displayName":"%s","password":"sifre-12345","role":"MEMBER"}\
                            """
                                    .formatted(bad))
                    .andExpect(status().isBadRequest())
                    .andExpect(
                            jsonPath("$.detail")
                                    .value("Görünen ad 1 ile 100 karakter arasında olmalı"));
        }
    }

    @Test
    void missingRoleOrEnabledIs400AndChangesNothing() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        send(
                        post("/api/v1/users"),
                        owner,
                        """
                        {"username":"rolsuz","displayName":"X","password":"sifre-12345"}\
                        """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Rol seçilmeli"));
        long id = createUser(owner, "durumsuz", "MEMBER");
        send(
                        put("/api/v1/users/" + id),
                        owner,
                        """
                        {"displayName":"X","role":"MEMBER"}\
                        """)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Hesap durumu belirtilmeli"));
        assertThat(
                        jdbc.sql("select enabled from users where id = :id")
                                .param("id", id)
                                .query(Boolean.class)
                                .single())
                .isTrue();
    }

    @Autowired UserService userService;
    @Autowired org.springframework.transaction.support.TransactionTemplate tx;

    @Test
    void secondDemotionWaitsForLockThenIsRejected() throws Exception {
        resetUsers();
        MockHttpSession owner = loginAsOwner();
        long adminId = userRepo.findByUsername(ADMIN).orElseThrow().id();
        long otherId = createUser(owner, "ikinci-sahip", "OWNER");
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            Future<?> first =
                    pool.submit(() ->
                            tx.executeWithoutResult(status -> {
                                userRepo.lockEnabledOwners();
                                userRepo.update(adminId, "Ev Sahibi", Role.MEMBER, true, null);
                                locked.countDown();
                                try {
                                    release.await();
                                } catch (InterruptedException e) {
                                    Thread.currentThread().interrupt();
                                }
                            }));
            assertThat(locked.await(5, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
            Future<UserDto> second =
                    pool.submit(() ->
                            userService.update(
                                    otherId,
                                    new UserRequests.Update("X", Role.MEMBER, true, null, null)));
            Thread.sleep(500);
            assertThat(second.isDone()).as("ikinci düşürme kilidi beklemeli").isFalse();
            release.countDown();
            first.get();
            assertThatThrownBy(second::get)
                    .hasCauseInstanceOf(com.homepilot.common.ApiException.ConflictException.class);
            assertThat(
                            jdbc.sql("select count(*) from users where role = 'OWNER' and enabled")
                                    .query(Long.class)
                                    .single())
                    .isEqualTo(1L);
        } finally {
            release.countDown();
            pool.shutdownNow();
            resetUsers();
        }
    }
}
