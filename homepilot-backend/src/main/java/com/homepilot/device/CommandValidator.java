package com.homepilot.device;

import com.homepilot.common.ApiException.BadRequestException;
import java.util.Set;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Komutu cihaz tipine göre doğrular ve yeni durumu üretir. Saf fonksiyondur; girdi durumunu
 * değiştirmez.
 */
@Component
public class CommandValidator {

    static final String INVALID_COMMAND = "Bu cihaz tipi için geçersiz komut";
    static final String INVALID_BOOL = "Değer true veya false olmalı";
    static final String INVALID_BRIGHTNESS = "Parlaklık 0 ile 100 arasında olmalı";
    static final String INVALID_TEMP = "Hedef sıcaklık 16 ile 30 arasında, 0,5 adımlarla olmalı";
    static final String INVALID_MODE = "Geçersiz mod";
    static final String INVALID_POSITION = "Perde konumu 0 ile 100 arasında olmalı";

    static final Set<String> MODES = Set.of("OFF", "HEAT", "COOL", "AUTO");

    public JsonNode apply(DeviceType type, JsonNode currentState, CommandRequest cmd) {
        ObjectNode next = (ObjectNode) currentState.deepCopy();
        JsonNode v = cmd.value();
        switch (type) {
            case LIGHT -> {
                switch (cmd.action()) {
                    case "SET_POWER" -> next.put("on", bool(v));
                    case "SET_BRIGHTNESS" ->
                            next.put("brightness", intInRange(v, 0, 100, INVALID_BRIGHTNESS));
                    default -> throw new BadRequestException(INVALID_COMMAND);
                }
            }
            case THERMOSTAT -> {
                switch (cmd.action()) {
                    case "SET_MODE" -> {
                        if (v == null || !v.isString() || !MODES.contains(v.asString())) {
                            throw new BadRequestException(INVALID_MODE);
                        }
                        next.put("mode", v.asString());
                    }
                    case "SET_TARGET_TEMP" -> next.put("targetTemp", temperature(v));
                    default -> throw new BadRequestException(INVALID_COMMAND);
                }
            }
            case CURTAIN -> {
                if (!"SET_POSITION".equals(cmd.action())) {
                    throw new BadRequestException(INVALID_COMMAND);
                }
                next.put("position", intInRange(v, 0, 100, INVALID_POSITION));
            }
            case PLUG -> {
                if (!"SET_POWER".equals(cmd.action())) {
                    throw new BadRequestException(INVALID_COMMAND);
                }
                boolean on = bool(v);
                next.put("on", on);
                next.put("powerW", on ? currentState.path("nominalW").asInt(0) : 0);
            }
            case LOCK -> {
                switch (cmd.action()) {
                    case "LOCK" -> next.put("locked", true);
                    case "UNLOCK" -> next.put("locked", false);
                    default -> throw new BadRequestException(INVALID_COMMAND);
                }
            }
        }
        return next;
    }

    private static boolean bool(JsonNode v) {
        if (v == null || !v.isBoolean()) {
            throw new BadRequestException(INVALID_BOOL);
        }
        return v.asBoolean();
    }

    private static int intInRange(JsonNode v, int min, int max, String message) {
        if (v == null
                || !v.isIntegralNumber()
                || !v.canConvertToInt()
                || v.asInt() < min
                || v.asInt() > max) {
            throw new BadRequestException(message);
        }
        return v.asInt();
    }

    private static double temperature(JsonNode v) {
        if (v == null || !v.isNumber()) {
            throw new BadRequestException(INVALID_TEMP);
        }
        double t = v.asDouble();
        if (t < 16 || t > 30 || t * 2 != Math.rint(t * 2)) {
            throw new BadRequestException(INVALID_TEMP);
        }
        return t;
    }
}
