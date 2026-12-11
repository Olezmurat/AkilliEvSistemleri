package com.homepilot;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.homepilot.user.Role;
import com.homepilot.user.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/** MockMvc ile API testleri için ortak taban: gerçek giriş akışıyla oturum açar. */
@AutoConfigureMockMvc
public abstract class ApiTest extends IntegrationTest {

    protected static final String ADMIN = "admin";
    protected static final String ADMIN_PASSWORD = "admin-pass-123";
    protected static final String MEMBER = "uye";
    protected static final String MEMBER_PASSWORD = "uye-pass-1234";

    @Autowired protected MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder encoder;

    protected MockHttpSession loginAsOwner() throws Exception {
        return login(ADMIN, ADMIN_PASSWORD);
    }

    protected MockHttpSession loginAsMember() throws Exception {
        if (users.findByUsername(MEMBER).isEmpty()) {
            users.insert(MEMBER, encoder.encode(MEMBER_PASSWORD), "Üye", Role.MEMBER);
        }
        return login(MEMBER, MEMBER_PASSWORD);
    }

    protected MockHttpSession login(String username, String password) throws Exception {
        return (MockHttpSession)
                mvc.perform(
                                post("/api/v1/auth/login")
                                        .with(csrf())
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(
                                                "{\"username\":\""
                                                        + username
                                                        + "\",\"password\":\""
                                                        + password
                                                        + "\"}"))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getRequest()
                        .getSession(false);
    }
}
