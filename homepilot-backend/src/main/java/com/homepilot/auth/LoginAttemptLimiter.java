package com.homepilot.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Kullanıcı adı başına 15 dakikada 5 hatalı giriş denemesine izin verir (bellek içi; tek sunucu
 * için yeterli).
 */
@Component
public class LoginAttemptLimiter {

    static final int MAX_FAILURES = 5;
    static final Duration WINDOW = Duration.ofMinutes(15);

    private record Window(Instant start, int failures) {}

    private final Map<String, Window> failures = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginAttemptLimiter() {
        this(Clock.systemUTC());
    }

    LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    public boolean isBlocked(String username) {
        Window w = failures.get(key(username));
        return w != null && !expired(w) && w.failures() >= MAX_FAILURES;
    }

    public void recordFailure(String username) {
        failures.compute(
                key(username),
                (k, w) ->
                        w == null || expired(w)
                                ? new Window(clock.instant(), 1)
                                : new Window(w.start(), w.failures() + 1));
    }

    public void reset(String username) {
        failures.remove(key(username));
    }

    private boolean expired(Window w) {
        return w.start().plus(WINDOW).isBefore(clock.instant());
    }

    private static String key(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }
}
