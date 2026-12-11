package com.homepilot.automation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.automation.model.Op;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class TriggerMatcherTest {

    static final ZoneId IST = ZoneId.of("Europe/Istanbul");
    final JsonMapper json = JsonMapper.builder().build();

    static ZonedDateTime at(int day, int h, int m) {
        return ZonedDateTime.of(2026, 12, day, h, m, 0, 0, IST); // 11.12.2026 cuma
    }

    @Test
    void sensorCrossesOnlyOnTransition() {
        assertThat(TriggerMatcher.sensorCrossed(Op.GT, 26, 25.9, 26.1)).isTrue();
        assertThat(TriggerMatcher.sensorCrossed(Op.GT, 26, 26.0, 26.1)).isTrue(); // eşitten yukarı
        assertThat(TriggerMatcher.sensorCrossed(Op.GT, 26, 26.1, 26.5)).isFalse(); // zaten üstte
        assertThat(TriggerMatcher.sensorCrossed(Op.GT, 26, 25.0, 26.0)).isFalse(); // eşit: geçmedi
        assertThat(TriggerMatcher.sensorCrossed(Op.LT, 5, 5.0, 4.9)).isTrue();
        assertThat(TriggerMatcher.sensorCrossed(Op.LT, 5, 4.9, 4.0)).isFalse();
    }

    @Test
    void timeWindowIsHalfOpenAndWrapsMidnight() {
        LocalTime t = LocalTime.of(12, 3);
        assertThat(TriggerMatcher.timeInWindow(t, at(11, 12, 0), at(11, 12, 5), null)).isTrue();
        assertThat(TriggerMatcher.timeInWindow(t, at(11, 12, 3), at(11, 12, 8), null))
                .isFalse(); // (from, to]
        assertThat(TriggerMatcher.timeInWindow(t, at(11, 11, 58), at(11, 12, 3), null)).isTrue();
        LocalTime midnight = LocalTime.of(0, 1);
        assertThat(TriggerMatcher.timeInWindow(midnight, at(11, 23, 58), at(12, 0, 3), null))
                .isTrue();
    }

    @Test
    void timeWindowRespectsDays() {
        LocalTime t = LocalTime.of(0, 1);
        // pencere cumartesi 00:01'i içeriyor
        assertThat(
                        TriggerMatcher.timeInWindow(
                                t, at(11, 23, 58), at(12, 0, 3), Set.of(DayOfWeek.SATURDAY)))
                .isTrue();
        assertThat(
                        TriggerMatcher.timeInWindow(
                                t, at(11, 23, 58), at(12, 0, 3), Set.of(DayOfWeek.FRIDAY)))
                .isFalse();
        assertThat(TriggerMatcher.timeInWindow(t, at(11, 23, 58), at(12, 0, 3), Set.of())).isTrue();
    }

    @Test
    void deviceBecameValueOnlyOnChange() {
        var off = json.readTree("{\"on\":false,\"brightness\":80}");
        var on = json.readTree("{\"on\":true,\"brightness\":80}");
        var on90 = json.readTree("{\"on\":true,\"brightness\":90}");
        var yes = json.readTree("true");
        assertThat(TriggerMatcher.deviceBecame(off, on, "on", yes)).isTrue();
        assertThat(TriggerMatcher.deviceBecame(on, on90, "on", yes)).isFalse();
        assertThat(TriggerMatcher.deviceBecame(on, off, "on", yes)).isFalse();
        assertThat(TriggerMatcher.deviceBecame(on, on90, "brightness", json.readTree("90.0")))
                .isTrue(); // sayı eşitliği
    }
}
