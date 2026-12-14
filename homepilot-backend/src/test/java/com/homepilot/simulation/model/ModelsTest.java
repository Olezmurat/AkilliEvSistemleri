package com.homepilot.simulation.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.homepilot.device.Device;
import com.homepilot.device.DeviceType;
import com.homepilot.simulation.model.RoomClimateModel.ThermostatSetting;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class ModelsTest {

    static final ZoneId IST = ZoneId.of("Europe/Istanbul");

    /** Gürültüsüz: (0.5 − 0.5) = 0. */
    static final Rng MID = () -> 0.5;

    static Rng fixed(double v) {
        return () -> v;
    }

    @Test
    void profilesHitTheirMinAndMax() {
        ZonedDateTime cold = ZonedDateTime.of(2026, 12, 11, 3, 0, 0, 0, IST);
        ZonedDateTime warm = ZonedDateTime.of(2026, 12, 11, 15, 0, 0, 0, IST);
        double[][] expected = {{-2, 6}, {6, 18}, {20, 34}, {8, 16}};
        OutdoorProfile[] profiles = {
            OutdoorProfile.KIS, OutdoorProfile.BAHAR, OutdoorProfile.YAZ, OutdoorProfile.SONBAHAR
        };
        for (int i = 0; i < profiles.length; i++) {
            assertThat(OutdoorModel.temperature(cold, profiles[i]))
                    .isCloseTo(expected[i][0], within(0.01));
            assertThat(OutdoorModel.temperature(warm, profiles[i]))
                    .isCloseTo(expected[i][1], within(0.01));
        }
    }

    @Test
    void baharMatchesPreviousCurve() {
        assertThat(
                        OutdoorModel.temperature(
                                ZonedDateTime.of(2026, 12, 11, 15, 0, 0, 0, IST),
                                OutdoorProfile.BAHAR))
                .isCloseTo(18.0, within(0.01));
        assertThat(
                        OutdoorModel.temperature(
                                ZonedDateTime.of(2026, 12, 11, 3, 0, 0, 0, IST),
                                OutdoorProfile.BAHAR))
                .isCloseTo(6.0, within(0.01));
        assertThat(
                        OutdoorModel.temperature(
                                ZonedDateTime.of(2026, 12, 11, 9, 0, 0, 0, IST),
                                OutdoorProfile.BAHAR))
                .isCloseTo(12.0, within(0.01));
    }

    @Test
    void closedRoomDriftsTowardPassiveEquilibrium() {
        double eq = RoomClimateModel.passiveEquilibrium(10); // 21 + (10 − 21) × 0,2 = 18,8
        assertThat(eq).isCloseTo(18.8, within(0.001));
        double t = RoomClimateModel.nextTemperature(20, 10, null, false, 60, MID);
        assertThat(t).isCloseTo(eq + (20 - eq) * Math.exp(-60.0 / 180), within(0.001));
    }

    @Test
    void unheatedRoomInWinterStaysFarAboveOutdoor() {
        // Dışarısı −2 °C, klima yok, pencere kapalı: günlerce beklense de oda donmaz.
        double t = RoomClimateModel.nextTemperature(21, -2, null, false, 100_000, MID);
        assertThat(t).isCloseTo(16.4, within(0.01));
    }

    @Test
    void openWindowLosesHeatFourTimesFaster() {
        double t = RoomClimateModel.nextTemperature(20, 10, null, true, 60, MID);
        assertThat(t).isCloseTo(10 + 10 * Math.exp(-4 * 60.0 / 180), within(0.001));
    }

    @Test
    void heatingPullsTowardTarget() {
        double t =
                RoomClimateModel.nextTemperature(
                        18, 18, new ThermostatSetting("HEAT", 22), false, 20, MID);
        assertThat(t).isGreaterThan(19.5).isLessThan(22);
    }

    @Test
    void heatingReachesTargetDespiteHeatLoss() {
        // Dışarısı 16 °C iken 26 °C hedef: ısı kaybı klimayı hedefin altında bir dengede tutmamalı.
        double t =
                RoomClimateModel.nextTemperature(
                        25, 16, new ThermostatSetting("HEAT", 26), false, 200, MID);
        assertThat(t).isCloseTo(26, within(0.001));
    }

    @Test
    void coolIgnoredWhenBelowTarget() {
        ThermostatSetting cool = new ThermostatSetting("COOL", 24);
        assertThat(RoomClimateModel.isHvacActive(20, cool)).isFalse();
        // klima çalışmaz: oda yalnızca pasif dengeye (20,8 °C) doğru çok az ısınır
        assertThat(RoomClimateModel.nextTemperature(20, 20, cool, false, 30, MID))
                .isBetween(20.0, 20.8);
        assertThat(RoomClimateModel.isHvacActive(25, cool)).isTrue();
    }

    @Test
    void autoUsesHalfDegreeDeadbandAndOffNeverRuns() {
        assertThat(RoomClimateModel.isHvacActive(22.3, new ThermostatSetting("AUTO", 22)))
                .isFalse();
        assertThat(RoomClimateModel.isHvacActive(22.6, new ThermostatSetting("AUTO", 22))).isTrue();
        assertThat(RoomClimateModel.isHvacActive(10, new ThermostatSetting("OFF", 22))).isFalse();
    }

    @Test
    void largeTimeStepDoesNotOvershoot() {
        // 60× hızın çok üstü: 500 simüle dakikalık tek adım bile hedefi aşmamalı.
        double t =
                RoomClimateModel.nextTemperature(
                        18, 10, new ThermostatSetting("HEAT", 22), false, 500, MID);
        assertThat(t).isGreaterThan(18).isLessThanOrEqualTo(22);
        double hot = RoomClimateModel.nextTemperature(18, 30, null, true, 10_000, MID);
        assertThat(hot).isCloseTo(30, within(0.001));
    }

    @Test
    void temperatureIsClamped() {
        assertThat(RoomClimateModel.nextTemperature(44.99, 80, null, true, 10_000, MID))
                .isEqualTo(45);
    }

    @Test
    void bathroomHumidityRisesAtShowerHours() {
        assertThat(RoomClimateModel.nextHumidity(55, true, 7, 10, MID)).isGreaterThan(55);
        assertThat(RoomClimateModel.nextHumidity(55, true, 12, 10, MID))
                .isLessThan(55)
                .isGreaterThan(45);
        assertThat(RoomClimateModel.nextHumidity(55, false, 7, 10, MID)).isLessThan(55);
    }

    @Test
    void motionProbabilityFollowsHourProfile() {
        Rng r = fixed(0.2);
        assertThat(OccupancyModel.motion(8, r)).isTrue(); // 0.30
        assertThat(OccupancyModel.motion(3, r)).isFalse(); // 0.01
        assertThat(OccupancyModel.motion(12, r)).isFalse(); // 0.10
        assertThat(OccupancyModel.motion(20, r)).isTrue(); // 0.40
    }

    @Test
    void windowOpensRarelyAndClosesSooner() {
        assertThat(OccupancyModel.nextWindow(false, fixed(0.0005))).isTrue();
        assertThat(OccupancyModel.nextWindow(false, fixed(0.01))).isFalse();
        assertThat(OccupancyModel.nextWindow(true, fixed(0.01))).isFalse();
        assertThat(OccupancyModel.nextWindow(true, fixed(0.5))).isTrue();
    }

    @Test
    void lockedDoorNeverOpens() {
        assertThat(OccupancyModel.nextEntranceDoor(false, true, fixed(0.0))).isFalse();
        assertThat(OccupancyModel.nextEntranceDoor(true, true, fixed(0.99))).isFalse();
        assertThat(OccupancyModel.nextEntranceDoor(false, false, fixed(0.001))).isTrue();
        assertThat(OccupancyModel.nextEntranceDoor(true, false, fixed(0.1))).isFalse();
    }

    @Test
    void energySumsDevices() {
        JsonMapper json = JsonMapper.builder().build();
        Instant now = Instant.now();
        List<Device> devices =
                List.of(
                        new Device(
                                1,
                                1,
                                "Salon Lambası",
                                DeviceType.LIGHT,
                                json.readTree("{\"on\":true,\"brightness\":80}"),
                                0,
                                now),
                        new Device(
                                5,
                                2,
                                "Mutfak Lambası",
                                DeviceType.LIGHT,
                                json.readTree("{\"on\":false,\"brightness\":80}"),
                                0,
                                now),
                        new Device(
                                4,
                                1,
                                "TV Prizi",
                                DeviceType.PLUG,
                                json.readTree("{\"on\":true,\"powerW\":120,\"nominalW\":120}"),
                                0,
                                now),
                        new Device(
                                2,
                                1,
                                "Salon Kliması",
                                DeviceType.THERMOSTAT,
                                json.readTree("{\"mode\":\"COOL\",\"targetTemp\":22.0}"),
                                0,
                                now),
                        new Device(
                                8,
                                3,
                                "Yatak Odası Kliması",
                                DeviceType.THERMOSTAT,
                                json.readTree("{\"mode\":\"HEAT\",\"targetTemp\":20.0}"),
                                0,
                                now),
                        new Device(
                                12,
                                5,
                                "Kilit",
                                DeviceType.LOCK,
                                json.readTree("{\"locked\":true}"),
                                0,
                                now));

        double watts = EnergyModel.totalWatts(devices, Map.of(1L, 25.0, 3L, 21.0));

        // taban 80 + lamba 8 + priz 120 + çalışan klima 1200 + boşta bekleyen klima 50
        assertThat(watts).isCloseTo(80 + 8 + 120 + 1200 + 50, within(0.001));
    }

    private static double watts(DeviceType type, String state) {
        Device d =
                new Device(
                        1,
                        1,
                        "x",
                        type,
                        JsonMapper.builder().build().readTree(state),
                        0,
                        Instant.now());
        return EnergyModel.totalWatts(List.of(d), Map.of()) - EnergyModel.BASE_LOAD_W;
    }

    @Test
    void ovenDrawsFullPowerWhileHeating() {
        assertThat(watts(DeviceType.OVEN, "{\"on\":true,\"targetTemp\":180,\"currentTemp\":100}"))
                .isEqualTo(2000);
        assertThat(watts(DeviceType.OVEN, "{\"on\":true,\"targetTemp\":180,\"currentTemp\":179}"))
                .isEqualTo(600);
        assertThat(watts(DeviceType.OVEN, "{\"on\":false,\"targetTemp\":180,\"currentTemp\":100}"))
                .isEqualTo(0);
    }

    @Test
    void washerDraws1200WhileRunning() {
        assertThat(
                        watts(
                                DeviceType.WASHER,
                                "{\"running\":true,\"program\":\"ECO\",\"remainingMin\":40}"))
                .isEqualTo(1200);
        assertThat(
                        watts(
                                DeviceType.WASHER,
                                "{\"running\":false,\"program\":\"ECO\",\"remainingMin\":0}"))
                .isEqualTo(0);
    }

    @Test
    void fanScalesWithSpeed() {
        assertThat(watts(DeviceType.FAN, "{\"on\":true,\"speed\":3}")).isEqualTo(45);
        assertThat(watts(DeviceType.FAN, "{\"on\":false,\"speed\":3}")).isEqualTo(0);
    }

    @Test
    void dockedVacuumChargesAt30W() {
        assertThat(
                        watts(
                                DeviceType.VACUUM,
                                "{\"status\":\"DOCKED\",\"battery\":60,\"roomId\":null,\"roomMin\":0}"))
                .isEqualTo(30);
        assertThat(
                        watts(
                                DeviceType.VACUUM,
                                "{\"status\":\"DOCKED\",\"battery\":100,\"roomId\":null,\"roomMin\":0}"))
                .isEqualTo(0);
        assertThat(
                        watts(
                                DeviceType.VACUUM,
                                "{\"status\":\"CLEANING\",\"battery\":60,\"roomId\":1,\"roomMin\":0}"))
                .isEqualTo(0);
    }
}
