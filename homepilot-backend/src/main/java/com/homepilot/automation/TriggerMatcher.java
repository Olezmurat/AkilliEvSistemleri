package com.homepilot.automation;

import com.homepilot.automation.model.Op;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Set;
import tools.jackson.databind.JsonNode;

/** Tetikleyici eşleştirme kuralları (saf fonksiyonlar). */
public final class TriggerMatcher {

    private TriggerMatcher() {}

    /** Eşik geçildi mi? GT: önceki ≤ eşik &lt; yeni; LT: önceki ≥ eşik &gt; yeni. */
    public static boolean sensorCrossed(Op op, double threshold, double prev, double next) {
        return op == Op.GT
                ? prev <= threshold && next > threshold
                : prev >= threshold && next < threshold;
    }

    /**
     * {@code at} saati (yerel) {@code (from, to]} aralığına düşüyor mu? Aralık en fazla 24 saat
     * olmalı.
     */
    public static boolean timeInWindow(
            LocalTime at, ZonedDateTime from, ZonedDateTime to, Set<DayOfWeek> days) {
        return matchInWindow(at, from, to, days).isPresent();
    }

    /** Saat penceresi (from, to] içinde eşleşen an; koşullar bu anla değerlendirilir. */
    public static java.util.Optional<ZonedDateTime> matchInWindow(
            LocalTime at, ZonedDateTime from, ZonedDateTime to, Set<DayOfWeek> days) {
        ZonedDateTime candidate = from.toLocalDate().atTime(at).atZone(from.getZone());
        if (!candidate.isAfter(from)) {
            candidate = candidate.plusDays(1);
        }
        if (candidate.isAfter(to)
                || !(days == null || days.isEmpty() || days.contains(candidate.getDayOfWeek()))) {
            return java.util.Optional.empty();
        }
        return java.util.Optional.of(candidate);
    }

    /** Cihazın {@code field} alanı {@code value} oldu mu (önceden değilken)? */
    public static boolean deviceBecame(
            JsonNode prevState, JsonNode nextState, String field, JsonNode value) {
        return sameValue(nextState.get(field), value)
                && (prevState == null || !sameValue(prevState.get(field), value));
    }

    /** JSON değer eşitliği; sayılar türüne bakılmadan karşılaştırılır (26 = 26.0). */
    public static boolean sameValue(JsonNode a, JsonNode b) {
        if (a == null || b == null) {
            return false;
        }
        if (a.isNumber() && b.isNumber()) {
            return a.asDouble() == b.asDouble();
        }
        return a.equals(b);
    }
}
