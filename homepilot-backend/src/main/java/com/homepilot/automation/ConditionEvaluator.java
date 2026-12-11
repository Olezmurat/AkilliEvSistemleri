package com.homepilot.automation;

import com.homepilot.automation.model.Condition;
import java.time.LocalTime;
import java.util.List;
import java.util.function.Function;
import tools.jackson.databind.JsonNode;

/** Kural koşullarını değerlendirir (saf). Bilinmeyen cihaz/sensöre bağlı koşul sağlanmaz. */
public final class ConditionEvaluator {

    /** Cihaz kimliği → durum, sensör kimliği → değer (yoksa null). */
    public record Lookup(
            Function<Long, JsonNode> deviceState, Function<Long, Double> sensorValue) {}

    private ConditionEvaluator() {}

    public static boolean allMatch(List<Condition> conditions, Lookup lookup, LocalTime now) {
        return conditions.stream().allMatch(c -> matches(c, lookup, now));
    }

    public static boolean matches(Condition c, Lookup lookup, LocalTime now) {
        return switch (c) {
            case Condition.TimeRange tr -> timeInRange(tr, now);
            case Condition.DeviceState ds -> {
                JsonNode state = lookup.deviceState().apply(ds.deviceId());
                yield state != null && TriggerMatcher.sameValue(state.get(ds.field()), ds.value());
            }
            case Condition.SensorCompare sc -> {
                Double v = lookup.sensorValue().apply(sc.sensorId());
                yield v != null && sc.op().test(v, sc.value());
            }
        };
    }

    /** [from, to); to &lt; from ise gece yarısını aşar; from = to ise tüm gün. */
    public static boolean timeInRange(Condition.TimeRange tr, LocalTime now) {
        LocalTime from = LocalTime.parse(tr.from());
        LocalTime to = LocalTime.parse(tr.to());
        if (from.equals(to)) {
            return true;
        }
        return from.isBefore(to)
                ? !now.isBefore(from) && now.isBefore(to)
                : !now.isBefore(from) || now.isBefore(to);
    }
}
