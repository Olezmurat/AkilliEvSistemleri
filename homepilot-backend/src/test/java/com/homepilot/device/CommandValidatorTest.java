package com.homepilot.device;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.homepilot.common.ApiException.BadRequestException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class CommandValidatorTest {

    static final JsonMapper json = JsonMapper.builder().build();
    final CommandValidator validator = new CommandValidator();

    static JsonNode node(String s) {
        return json.readTree(s);
    }

    static CommandRequest cmd(String action, String valueJson) {
        return new CommandRequest(action, valueJson == null ? null : node(valueJson));
    }

    @Test
    void lightPowerAndBrightness() {
        JsonNode s = node("{\"on\":false,\"brightness\":80}");
        assertThat(validator.apply(DeviceType.LIGHT, s, cmd("SET_POWER", "true")))
                .isEqualTo(node("{\"on\":true,\"brightness\":80}"));
        assertThat(validator.apply(DeviceType.LIGHT, s, cmd("SET_BRIGHTNESS", "40")))
                .isEqualTo(node("{\"on\":false,\"brightness\":40}"));
        assertThat(s).isEqualTo(node("{\"on\":false,\"brightness\":80}")); // girdi değişmez
    }

    @Test
    void thermostatModeAndTarget() {
        JsonNode s = node("{\"mode\":\"OFF\",\"targetTemp\":22.0}");
        assertThat(
                        validator
                                .apply(DeviceType.THERMOSTAT, s, cmd("SET_MODE", "\"COOL\""))
                                .get("mode")
                                .asString())
                .isEqualTo("COOL");
        assertThat(
                        validator
                                .apply(DeviceType.THERMOSTAT, s, cmd("SET_TARGET_TEMP", "22.5"))
                                .get("targetTemp")
                                .asDouble())
                .isEqualTo(22.5);
    }

    @Test
    void curtainPlugAndLock() {
        assertThat(
                        validator.apply(
                                DeviceType.CURTAIN,
                                node("{\"position\":0}"),
                                cmd("SET_POSITION", "65")))
                .isEqualTo(node("{\"position\":65}"));
        assertThat(
                        validator.apply(
                                DeviceType.PLUG,
                                node("{\"on\":false,\"powerW\":0,\"nominalW\":120}"),
                                cmd("SET_POWER", "true")))
                .isEqualTo(node("{\"on\":true,\"powerW\":120,\"nominalW\":120}"));
        assertThat(
                        validator.apply(
                                DeviceType.PLUG,
                                node("{\"on\":true,\"powerW\":120,\"nominalW\":120}"),
                                cmd("SET_POWER", "false")))
                .isEqualTo(node("{\"on\":false,\"powerW\":0,\"nominalW\":120}"));
        assertThat(validator.apply(DeviceType.LOCK, node("{\"locked\":true}"), cmd("UNLOCK", null)))
                .isEqualTo(node("{\"locked\":false}"));
        assertThat(validator.apply(DeviceType.LOCK, node("{\"locked\":false}"), cmd("LOCK", null)))
                .isEqualTo(node("{\"locked\":true}"));
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {
                "LIGHT|{\"on\":false,\"brightness\":80}|SET_BRIGHTNESS|150|Parlaklık 0 ile 100 arasında olmalı",
                "LIGHT|{\"on\":false,\"brightness\":80}|SET_BRIGHTNESS|\"50\"|Parlaklık 0 ile 100 arasında olmalı",
                "LIGHT|{\"on\":false,\"brightness\":80}|SET_POWER|1|Değer true veya false olmalı",
                "LIGHT|{\"on\":false,\"brightness\":80}|LOCK||Bu cihaz tipi için geçersiz komut",
                "THERMOSTAT|{\"mode\":\"OFF\",\"targetTemp\":22.0}|SET_TARGET_TEMP|\"abc\"|Hedef sıcaklık 16 ile 30 arasında, 0,5 adımlarla olmalı",
                "THERMOSTAT|{\"mode\":\"OFF\",\"targetTemp\":22.0}|SET_TARGET_TEMP|22.3|Hedef sıcaklık 16 ile 30 arasında, 0,5 adımlarla olmalı",
                "THERMOSTAT|{\"mode\":\"OFF\",\"targetTemp\":22.0}|SET_TARGET_TEMP|31|Hedef sıcaklık 16 ile 30 arasında, 0,5 adımlarla olmalı",
                "THERMOSTAT|{\"mode\":\"OFF\",\"targetTemp\":22.0}|SET_MODE|\"FAN\"|Geçersiz mod",
                "CURTAIN|{\"position\":0}|SET_POSITION|-1|Perde konumu 0 ile 100 arasında olmalı",
                "LOCK|{\"locked\":true}|SET_POWER|true|Bu cihaz tipi için geçersiz komut",
            })
    void rejectsInvalidCommands(
            DeviceType type, String state, String action, String value, String message) {
        assertThatThrownBy(() -> validator.apply(type, node(state), cmd(action, value)))
                .isInstanceOf(BadRequestException.class)
                .hasMessage(message);
    }

    static final JsonNode OVEN = node("{\"on\":false,\"targetTemp\":180,\"currentTemp\":21}");
    static final JsonNode WASHER_IDLE =
            node("{\"running\":false,\"program\":\"ECO\",\"remainingMin\":0}");

    @Test
    void ovenRejectsOutOfRangeTemp() {
        assertThat(
                        validator
                                .apply(DeviceType.OVEN, OVEN, cmd("SET_TARGET_TEMP", "200"))
                                .path("targetTemp")
                                .asInt())
                .isEqualTo(200);
        assertThat(
                        validator
                                .apply(DeviceType.OVEN, OVEN, cmd("SET_POWER", "true"))
                                .path("on")
                                .asBoolean())
                .isTrue();
        for (String bad : new String[] {"45", "255", "182", "\"x\""}) {
            assertThatThrownBy(() ->
                            validator.apply(DeviceType.OVEN, OVEN, cmd("SET_TARGET_TEMP", bad)))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessage(CommandValidator.INVALID_OVEN_TEMP);
        }
    }

    @Test
    void washerStartSetsProgramDuration() {
        JsonNode next = validator.apply(DeviceType.WASHER, WASHER_IDLE, cmd("START", "\"NORMAL\""));
        assertThat(next)
                .isEqualTo(node("{\"running\":true,\"program\":\"NORMAL\",\"remainingMin\":90}"));
        assertThat(
                        validator
                                .apply(DeviceType.WASHER, WASHER_IDLE, cmd("START", "\"HIZLI\""))
                                .path("remainingMin")
                                .asInt())
                .isEqualTo(30);
        assertThatThrownBy(() ->
                        validator.apply(DeviceType.WASHER, WASHER_IDLE, cmd("START", "\"KAYNAT\"")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void stopOnIdleWasherIsNoOp() {
        assertThat(validator.apply(DeviceType.WASHER, WASHER_IDLE, cmd("STOP", null)))
                .isEqualTo(WASHER_IDLE);
        JsonNode running = node("{\"running\":true,\"program\":\"ECO\",\"remainingMin\":40}");
        assertThat(validator.apply(DeviceType.WASHER, running, cmd("STOP", null)))
                .isEqualTo(node("{\"running\":false,\"program\":\"ECO\",\"remainingMin\":0}"));
    }

    @Test
    void startWhileRunningIsRejected() {
        JsonNode running = node("{\"running\":true,\"program\":\"ECO\",\"remainingMin\":40}");
        assertThatThrownBy(() ->
                        validator.apply(DeviceType.WASHER, running, cmd("START", "\"HIZLI\"")))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Makine çalışıyor");
    }

    @Test
    void fanSpeedRange() {
        JsonNode fan = node("{\"on\":false,\"speed\":2}");
        assertThat(
                        validator
                                .apply(DeviceType.FAN, fan, cmd("SET_SPEED", "3"))
                                .path("speed")
                                .asInt())
                .isEqualTo(3);
        assertThat(
                        validator
                                .apply(DeviceType.FAN, fan, cmd("SET_POWER", "true"))
                                .path("on")
                                .asBoolean())
                .isTrue();
        for (String bad : new String[] {"0", "4"}) {
            assertThatThrownBy(() -> validator.apply(DeviceType.FAN, fan, cmd("SET_SPEED", bad)))
                    .isInstanceOf(BadRequestException.class);
        }
    }

    @Test
    void vacuumStartNeedsBattery() {
        JsonNode docked =
                node("{\"status\":\"DOCKED\",\"battery\":100,\"roomId\":null,\"roomMin\":0}");
        assertThat(
                        validator
                                .apply(DeviceType.VACUUM, docked, cmd("START", null))
                                .path("status")
                                .asString())
                .isEqualTo("CLEANING");
        JsonNode weak =
                node("{\"status\":\"DOCKED\",\"battery\":15,\"roomId\":null,\"roomMin\":0}");
        assertThatThrownBy(() -> validator.apply(DeviceType.VACUUM, weak, cmd("START", null)))
                .isInstanceOf(BadRequestException.class)
                .hasMessage("Pil yetersiz");
    }

    @Test
    void dockWhileDockedIsNoOp() {
        JsonNode docked =
                node("{\"status\":\"DOCKED\",\"battery\":80,\"roomId\":null,\"roomMin\":0}");
        assertThat(validator.apply(DeviceType.VACUUM, docked, cmd("DOCK", null))).isEqualTo(docked);
        JsonNode cleaning =
                node("{\"status\":\"CLEANING\",\"battery\":80,\"roomId\":1,\"roomMin\":2}");
        assertThat(
                        validator
                                .apply(DeviceType.VACUUM, cleaning, cmd("DOCK", null))
                                .path("status")
                                .asString())
                .isEqualTo("RETURNING");
    }
}
