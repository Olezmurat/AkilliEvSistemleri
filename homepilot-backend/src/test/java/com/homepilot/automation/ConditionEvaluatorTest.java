package com.homepilot.automation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Op;
import java.time.LocalTime;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ConditionEvaluatorTest {

    final JsonMapper json = JsonMapper.builder().build();

    @Test
    void timeRangeWrapsMidnight() {
        var night = new Condition.TimeRange("22:00", "06:00");
        assertThat(ConditionEvaluator.timeInRange(night, LocalTime.of(23, 0))).isTrue();
        assertThat(ConditionEvaluator.timeInRange(night, LocalTime.of(5, 59))).isTrue();
        assertThat(ConditionEvaluator.timeInRange(night, LocalTime.of(6, 0))).isFalse();
        assertThat(ConditionEvaluator.timeInRange(night, LocalTime.of(12, 0))).isFalse();
        var day = new Condition.TimeRange("08:00", "23:00");
        assertThat(ConditionEvaluator.timeInRange(day, LocalTime.of(8, 0))).isTrue();
        assertThat(ConditionEvaluator.timeInRange(day, LocalTime.of(23, 0))).isFalse();
        assertThat(
                        ConditionEvaluator.timeInRange(
                                new Condition.TimeRange("10:00", "10:00"), LocalTime.of(3, 0)))
                .isTrue();
    }

    @Test
    void deviceAndSensorConditions() {
        Map<Long, JsonNode> devices = Map.of(12L, json.readTree("{\"locked\":true}"));
        Map<Long, Double> sensors = Map.of(15L, 4.0);
        ConditionEvaluator.Lookup lookup =
                new ConditionEvaluator.Lookup(devices::get, sensors::get);

        assertThat(
                        ConditionEvaluator.matches(
                                new Condition.DeviceState(12, "locked", json.readTree("true")),
                                lookup,
                                LocalTime.NOON))
                .isTrue();
        assertThat(
                        ConditionEvaluator.matches(
                                new Condition.DeviceState(12, "locked", json.readTree("false")),
                                lookup,
                                LocalTime.NOON))
                .isFalse();
        assertThat(
                        ConditionEvaluator.matches(
                                new Condition.SensorCompare(15, Op.LT, 5), lookup, LocalTime.NOON))
                .isTrue();
        assertThat(
                        ConditionEvaluator.matches(
                                new Condition.SensorCompare(15, Op.GT, 5), lookup, LocalTime.NOON))
                .isFalse();
        // bilinmeyen cihaz/sensör: koşul sağlanmaz
        assertThat(
                        ConditionEvaluator.matches(
                                new Condition.SensorCompare(99, Op.GT, 0), lookup, LocalTime.NOON))
                .isFalse();
    }
}
