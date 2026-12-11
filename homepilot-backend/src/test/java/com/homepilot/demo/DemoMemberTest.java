package com.homepilot.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.ApiTest;
import com.homepilot.simulation.SimulationTicker;
import com.homepilot.user.Role;
import com.homepilot.user.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;

/** Sunum veritabanında 'uye' başka şifreyle duruyorsa rehberdeki şifre yine çalışmalı. */
@TestPropertySource(
        properties = {
            "homepilot.demo.enabled=true",
            "homepilot.demo.member-password=uye123",
            "homepilot.demo.step-interval=0s"
        })
class DemoMemberTest extends ApiTest {

    @Autowired JdbcClient jdbc;
    @Autowired SimulationTicker ticker;
    @Autowired DemoService demo;
    @Autowired UserRepository userRepo;

    @AfterEach
    void cleanUp() throws Exception {
        DemoTestSupport.cleanUp(demo, jdbc, ticker);
    }

    @Test
    void existingMemberGetsDemoPasswordAndRole() throws Exception {
        loginAsMember(); // 'uye' farklı şifreyle oluşur
        var uye = userRepo.findByUsername(MEMBER).orElseThrow();
        userRepo.update(uye.id(), "Eski ad", Role.OWNER, false, null);

        mvc.perform(post("/api/v1/demo/start").session(loginAsOwner()).with(csrf()))
                .andExpect(status().isOk());

        login(MEMBER, "uye123");
        var after = userRepo.findByUsername(MEMBER).orElseThrow();
        assertThat(after.role()).isEqualTo(Role.MEMBER);
    }
}
