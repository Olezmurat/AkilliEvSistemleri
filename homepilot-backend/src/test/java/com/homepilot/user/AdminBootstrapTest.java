package com.homepilot.user;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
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

    @Test
    void physicalResetRestoresOwnerPassword() {
        UserRepository users = mock(UserRepository.class);
        when(users.count()).thenReturn(3L);
        when(users.findByUsername("anne"))
                .thenReturn(
                        java.util.Optional.of(
                                new User(7, "anne", "eski", "Anne", Role.MEMBER, false)));
        new AdminBootstrap(users, new BCryptPasswordEncoder(), "anne", "yeni-sifre", true)
                .run(null);
        verify(users).update(eq(7L), eq("Anne"), eq(Role.OWNER), eq(true), anyString(), isNull());
    }

    @Test
    void withoutResetExistingHomeIsUntouched() {
        UserRepository users = mock(UserRepository.class);
        when(users.count()).thenReturn(3L);
        new AdminBootstrap(users, new BCryptPasswordEncoder(), "anne", "yeni-sifre").run(null);
        verify(users, never()).findByUsername(anyString());
    }
}
