package com.homepilot.simulation.model;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.device.Device;
import com.homepilot.device.DeviceType;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ApplianceModelTest {

    static final JsonMapper json = JsonMapper.builder().build();
    static final List<Long> ROUTE = List.of(1L, 2L, 3L);

    static Device dev(DeviceType type, String state) {
        return new Device(7, 1, "x", type, json.readTree(state), 0, Instant.now());
    }

    static JsonNode advance(DeviceType type, String state, double minutes) {
        return ApplianceModel.advance(dev(type, state), minutes, 21, ROUTE).orElseThrow();
    }

    @Test
    void ovenHeatsAtMost8DegreesPerMinute() {
        JsonNode s =
                advance(DeviceType.OVEN, "{\"on\":true,\"targetTemp\":180,\"currentTemp\":21}", 1);
        assertThat(s.path("currentTemp").asInt()).isEqualTo(29);
        s = advance(DeviceType.OVEN, "{\"on\":true,\"targetTemp\":180,\"currentTemp\":176}", 5);
        assertThat(s.path("currentTemp").asInt()).isEqualTo(180);
    }

    @Test
    void ovenCoolsWhenOff() {
        JsonNode s =
                advance(
                        DeviceType.OVEN,
                        "{\"on\":false,\"targetTemp\":180,\"currentTemp\":100}",
                        2);
        assertThat(s.path("currentTemp").asInt()).isEqualTo(94);
        s = advance(DeviceType.OVEN, "{\"on\":false,\"targetTemp\":180,\"currentTemp\":22}", 10);
        assertThat(s.path("currentTemp").asInt()).isEqualTo(21);
    }

    @Test
    void washerFinishesAndStops() {
        String running = "{\"running\":true,\"program\":\"HIZLI\",\"remainingMin\":30}";
        JsonNode mid = advance(DeviceType.WASHER, running, 10);
        assertThat(mid.path("remainingMin").asInt()).isEqualTo(20);
        assertThat(mid.path("running").asBoolean()).isTrue();
        JsonNode done = advance(DeviceType.WASHER, running, 45);
        assertThat(done.path("running").asBoolean()).isFalse();
        assertThat(done.path("remainingMin").asInt()).isZero();
        assertThat(ApplianceModel.finished(json.readTree(running), done)).isTrue();
        assertThat(ApplianceModel.finished(json.readTree(running), mid)).isFalse();
    }

    @Test
    void vacuumVisitsRoomsThenReturns() {
        String start = "{\"status\":\"CLEANING\",\"battery\":100,\"roomId\":null,\"roomMin\":0}";
        JsonNode s = advance(DeviceType.VACUUM, start, 1);
        assertThat(s.path("roomId").asLong()).isEqualTo(1);
        // her odada 5 dakika
        s =
                ApplianceModel.advance(dev(DeviceType.VACUUM, s.toString()), 5, 21, ROUTE)
                        .orElseThrow();
        assertThat(s.path("roomId").asLong()).isEqualTo(2);
        s =
                ApplianceModel.advance(dev(DeviceType.VACUUM, s.toString()), 5, 21, ROUTE)
                        .orElseThrow();
        s =
                ApplianceModel.advance(dev(DeviceType.VACUUM, s.toString()), 5, 21, ROUTE)
                        .orElseThrow();
        assertThat(s.path("status").asString()).isEqualTo("RETURNING");
        s =
                ApplianceModel.advance(dev(DeviceType.VACUUM, s.toString()), 2, 21, ROUTE)
                        .orElseThrow();
        assertThat(s.path("status").asString()).isEqualTo("DOCKED");
        assertThat(s.path("roomId").isNull()).isTrue();
    }

    @Test
    void vacuumReturnsWhenBatteryLow() {
        JsonNode s =
                advance(
                        DeviceType.VACUUM,
                        "{\"status\":\"CLEANING\",\"battery\":21,\"roomId\":1,\"roomMin\":0}",
                        2);
        assertThat(s.path("status").asString()).isEqualTo("RETURNING");
        assertThat(s.path("battery").asInt()).isEqualTo(19);
    }

    @Test
    void dockedVacuumCharges() {
        JsonNode s =
                advance(
                        DeviceType.VACUUM,
                        "{\"status\":\"DOCKED\",\"battery\":50,\"roomId\":null,\"roomMin\":0}",
                        5);
        assertThat(s.path("battery").asInt()).isEqualTo(60);
        s =
                advance(
                        DeviceType.VACUUM,
                        "{\"status\":\"DOCKED\",\"battery\":99,\"roomId\":null,\"roomMin\":0}",
                        5);
        assertThat(s.path("battery").asInt()).isEqualTo(100);
    }

    @Test
    void idleDevicesReturnEmpty() {
        assertThat(
                        ApplianceModel.advance(
                                dev(
                                        DeviceType.WASHER,
                                        "{\"running\":false,\"program\":\"ECO\",\"remainingMin\":0}"),
                                5,
                                21,
                                ROUTE))
                .isEmpty();
        assertThat(
                        ApplianceModel.advance(
                                dev(
                                        DeviceType.VACUUM,
                                        "{\"status\":\"DOCKED\",\"battery\":100,\"roomId\":null,\"roomMin\":0}"),
                                5,
                                21,
                                ROUTE))
                .isEmpty();
        assertThat(
                        ApplianceModel.advance(
                                dev(
                                        DeviceType.OVEN,
                                        "{\"on\":false,\"targetTemp\":180,\"currentTemp\":21}"),
                                5,
                                21,
                                ROUTE))
                .isEmpty();
        assertThat(
                        ApplianceModel.advance(
                                dev(DeviceType.LIGHT, "{\"on\":true,\"brightness\":5}"),
                                5,
                                21,
                                ROUTE))
                .isEmpty();
    }

    @Test
    void fridgeWarmsWithDoorOpen() {
        assertThat(ApplianceModel.fridgeTemp(4, true, true, 21, 2)).isEqualTo(5.2);
        assertThat(ApplianceModel.fridgeTemp(6, false, true, 21, 2)).isEqualTo(5.0);
        assertThat(ApplianceModel.fridgeTemp(4.2, false, true, 21, 2)).isEqualTo(4.0);
        assertThat(ApplianceModel.fridgeTemp(4, false, false, 21, 10)).isEqualTo(7.0);
    }

    /** Hız 1'de bir adım 5 saniyedir (1/12 dk): küçük adımlar yuvarlamada kaybolmamalı. */
    static JsonNode tickMany(DeviceType type, String state, int ticks) {
        JsonNode s = json.readTree(state);
        for (int i = 0; i < ticks; i++) {
            JsonNode current = s;
            s =
                    ApplianceModel.advance(dev(type, current.toString()), 1.0 / 12, 21, ROUTE)
                            .orElse(current);
        }
        return s;
    }

    @Test
    void smallStepsAccumulate() {
        // 12 adım = 1 dakika
        JsonNode washer =
                tickMany(
                        DeviceType.WASHER,
                        "{\"running\":true,\"program\":\"HIZLI\",\"remainingMin\":30}",
                        12);
        assertThat(washer.path("remainingMin").asDouble())
                .isCloseTo(29, org.assertj.core.data.Offset.offset(0.05));
        JsonNode vac =
                tickMany(
                        DeviceType.VACUUM,
                        "{\"status\":\"CLEANING\",\"battery\":100,\"roomId\":1,\"roomMin\":0}",
                        24);
        assertThat(vac.path("battery").asDouble())
                .isCloseTo(98, org.assertj.core.data.Offset.offset(0.05));
        JsonNode oven =
                tickMany(
                        DeviceType.OVEN, "{\"on\":true,\"targetTemp\":180,\"currentTemp\":21}", 12);
        assertThat(oven.path("currentTemp").asDouble())
                .isCloseTo(29, org.assertj.core.data.Offset.offset(0.2));
    }
}
