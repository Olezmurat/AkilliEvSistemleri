package com.homepilot.user;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;

class LocalAccountsSeederTest extends IntegrationTest {

    @Autowired UserRepository users;
    @Autowired PasswordEncoder encoder;

    @AfterEach
    void restoreAdmin() {
        // diğer testler admin hesabını bekler
        if (users.findByUsername("admin").isEmpty()) {
            users.insert("admin", encoder.encode("admin-pass-123"), "Ev Sahibi", Role.OWNER);
        }
        users.findByUsername("cocuk").ifPresent(u -> users.delete(u.id()));
        users.findByUsername("evsahibi").ifPresent(u -> users.delete(u.id()));
    }

    @Test
    void keepsExactlyTheConfiguredAccounts() {
        users.insert("eski", encoder.encode("eski-sifre"), "Eski", Role.MEMBER);
        var config =
                new LocalAccounts(
                        List.of(
                                new LocalAccounts.Account(
                                        "evsahibi", "evsahibi123", "Ev Sahibi", Role.OWNER, null),
                                new LocalAccounts.Account(
                                        "cocuk", "cocuk123", "Çocuk", Role.CHILD, "Çocuk Odası")));
        new LocalAccountsSeeder(users, encoder, config).run(null);

        assertThat(users.findAll())
                .extracting(UserDto::username)
                .containsExactlyInAnyOrder("evsahibi", "cocuk");
        User child = users.findByUsername("cocuk").orElseThrow();
        assertThat(child.role()).isEqualTo(Role.CHILD);
        assertThat(encoder.matches("cocuk123", child.passwordHash())).isTrue();
        assertThat(users.findRoomId(child.id())).isEqualTo(users.findRoomIdByName("Çocuk Odası"));
    }

    @Test
    void doesNothingWithoutConfiguredAccounts() {
        long before = users.count();
        new LocalAccountsSeeder(users, encoder, new LocalAccounts(null)).run(null);
        assertThat(users.count()).isEqualTo(before);
    }
}
