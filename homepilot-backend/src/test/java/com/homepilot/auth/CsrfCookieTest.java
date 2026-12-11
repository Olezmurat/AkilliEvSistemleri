package com.homepilot.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Ayrı bağlamda çalışır: spring-security-test'in csrf() yardımcısı paylaşılan CsrfFilter'ın
 * deposunu test deposuyla değiştirdiği için gerçek çerez davranışı yalnızca temiz bağlamda
 * doğrulanabilir.
 */
@AutoConfigureMockMvc
@TestPropertySource(properties = "homepilot.test.context=csrf-cookie")
class CsrfCookieTest extends IntegrationTest {

    @Autowired MockMvc mvc;

    @Test
    void csrfEndpointIssuesReadableLaxCookie() throws Exception {
        var res =
                mvc.perform(get("/api/v1/auth/csrf"))
                        .andExpect(status().isNoContent())
                        .andReturn()
                        .getResponse();
        assertThat(res.getCookie("XSRF-TOKEN")).isNotNull();
        assertThat(res.getCookie("XSRF-TOKEN").getValue()).isNotBlank();
        assertThat(res.getCookie("XSRF-TOKEN").isHttpOnly()).isFalse();
        assertThat(res.getCookie("XSRF-TOKEN").getAttribute("SameSite")).isEqualTo("Lax");
    }
}
