package com.homepilot.automation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Op;
import com.homepilot.automation.model.Trigger;
import java.time.DayOfWeek;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class RuleJsonTest {

    final JsonMapper json = JsonMapper.builder().build();

    /** Teknik dokümandaki örnek kural. */
    static final String SPEC_EXAMPLE =
            """
            {
              "name": "Salon çok sıcak",
              "trigger": { "type": "SENSOR_THRESHOLD", "sensorId": 3, "op": "GT", "value": 26 },
              "conditions": [ { "type": "TIME_RANGE", "from": "08:00", "to": "23:00" } ],
              "actions": [ { "type": "DEVICE_COMMAND", "deviceId": 7, "action": "SET_MODE", "value": "COOL" } ],
              "cooldownSeconds": 600
            }\
            """;

    @Test
    void roundTripsSpecExample() {
        RuleRequest rule = json.readValue(SPEC_EXAMPLE, RuleRequest.class);

        assertThat(rule.trigger()).isEqualTo(new Trigger.SensorThreshold(3, Op.GT, 26));
        assertThat(rule.conditions()).containsExactly(new Condition.TimeRange("08:00", "23:00"));
        assertThat(rule.actions())
                .singleElement()
                .isInstanceOfSatisfying(
                        Action.DeviceCommand.class,
                        a -> assertThat(a.value().asString()).isEqualTo("COOL"));

        JsonNode back = json.valueToTree(rule);
        assertThat(back.at("/trigger/type").asString()).isEqualTo("SENSOR_THRESHOLD");
        assertThat(back.at("/trigger/sensorId").asLong()).isEqualTo(3);
        assertThat(back.at("/trigger/op").asString()).isEqualTo("GT");
        assertThat(back.at("/trigger/value").asDouble()).isEqualTo(26.0);
        assertThat(back.get("actions").toString())
                .isEqualTo(json.readTree(SPEC_EXAMPLE).get("actions").toString());
    }

    @Test
    void roundTripsAllOtherTypes() {
        String src =
                """
                {
                  "name": "x",
                  "trigger": { "type": "TIME", "at": "07:30", "days": ["MONDAY", "FRIDAY"] },
                  "conditions": [
                    { "type": "DEVICE_STATE", "deviceId": 12, "field": "locked", "value": true },
                    { "type": "SENSOR_COMPARE", "sensorId": 15, "op": "LT", "value": 5.5 }
                  ],
                  "actions": [
                    { "type": "RUN_SCENE", "sceneId": 2 },
                    { "type": "NOTIFY", "message": "Günaydın", "level": "INFO" },
                    { "type": "DEVICE_COMMAND", "deviceId": 12, "action": "LOCK" }
                  ],
                  "cooldownSeconds": 0
                }\
                """;
        RuleRequest rule = json.readValue(src, RuleRequest.class);

        assertThat(rule.trigger())
                .isEqualTo(new Trigger.Time("07:30", Set.of(DayOfWeek.MONDAY, DayOfWeek.FRIDAY)));
        assertThat(rule.actions()).hasSize(3);
        assertThat(json.readValue(json.writeValueAsString(rule), RuleRequest.class))
                .isEqualTo(rule);
        assertThat(json.valueToTree(rule.actions().get(2)).has("value"))
                .isFalse(); // null alanlar yazılmaz
    }

    @Test
    void deviceStateTriggerKeepsJsonValue() {
        Trigger t =
                json.readValue(
                        "{\"type\":\"DEVICE_STATE\",\"deviceId\":1,\"field\":\"on\",\"value\":true}",
                        Trigger.class);
        assertThat(t)
                .isInstanceOfSatisfying(
                        Trigger.DeviceState.class, d -> assertThat(d.value().asBoolean()).isTrue());
    }
}
