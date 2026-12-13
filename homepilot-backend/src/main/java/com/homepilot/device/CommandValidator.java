package com.homepilot.device;

import com.homepilot.common.ApiException.BadRequestException;
import java.util.Map;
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

    static final String INVALID_OVEN_TEMP = "Fırın sıcaklığı 50 ile 250 arasında, 5'in katı olmalı";
    static final String INVALID_PROGRAM = "Geçersiz program";
    static final String INVALID_SPEED = "Hız 1 ile 3 arasında olmalı";
    static final String WASHER_RUNNING = "Makine çalışıyor";
    static final String LOW_BATTERY = "Pil yetersiz";

    /** Çamaşır ve bulaşık makinesi programlarının süresi, dakika */
    public static final Map<String, Integer> PROGRAM_MINUTES =
            Map.of("HIZLI", 30, "NORMAL", 90, "ECO", 150, "YOGUN", 120);

    /** Robot süpürge bu pil yüzdesinin altında temizliğe başlamaz, temizlikteyse istasyona döner */
    public static final int VACUUM_MIN_BATTERY = 20;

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
            case OVEN -> {
                switch (cmd.action()) {
                    case "SET_POWER" -> next.put("on", bool(v));
                    case "SET_TARGET_TEMP" -> {
                        int t = intInRange(v, 50, 250, INVALID_OVEN_TEMP);
                        if (t % 5 != 0) {
                            throw new BadRequestException(INVALID_OVEN_TEMP);
                        }
                        next.put("targetTemp", t);
                    }
                    default -> throw new BadRequestException(INVALID_COMMAND);
                }
            }
            case WASHER -> {
                boolean running = currentState.path("running").asBoolean(false);
                switch (cmd.action()) {
                    case "START" -> {
                        if (v == null
                                || !v.isString()
                                || !PROGRAM_MINUTES.containsKey(v.asString())) {
                            throw new BadRequestException(INVALID_PROGRAM);
                        }
                        if (running) {
                            throw new BadRequestException(WASHER_RUNNING);
                        }
                        next.put("running", true);
                        next.put("program", v.asString());
                        next.put("remainingMin", PROGRAM_MINUTES.get(v.asString()));
                    }
                    case "STOP" -> {
                        // duran makineye STOP: durum aynen kalır
                        if (running) {
                            next.put("running", false);
                            next.put("remainingMin", 0);
                        }
                    }
                    default -> throw new BadRequestException(INVALID_COMMAND);
                }
            }
            case FAN -> {
                switch (cmd.action()) {
                    case "SET_POWER" -> next.put("on", bool(v));
                    case "SET_SPEED" -> next.put("speed", intInRange(v, 1, 3, INVALID_SPEED));
                    default -> throw new BadRequestException(INVALID_COMMAND);
                }
            }
            case VACUUM -> {
                String status = currentState.path("status").asString("DOCKED");
                switch (cmd.action()) {
                    case "START" -> {
                        if (currentState.path("battery").asInt(0) < VACUUM_MIN_BATTERY) {
                            throw new BadRequestException(LOW_BATTERY);
                        }
                        next.put("status", "CLEANING");
                    }
                    case "DOCK" -> {
                        // istasyondaki süpürgeye DOCK: durum aynen kalır
                        if (!"DOCKED".equals(status)) {
                            next.put("status", "RETURNING");
                        }
                    }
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
