package com.homepilot.user;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class AdminBootstrapTest {

    @Test
    void passwordOver72BytesIsRejectedInsteadOfCrashing() {
        UserRepository users = mock(UserRepository.class);
        when(users.count()).thenReturn(0L);
        new AdminBootstrap(users, new BCryptPasswordEncoder(), "admin", "ş".repeat(40)).run(null);
        verify(users, never()).insert(anyString(), anyString(), anyString(), any());
    }
}
