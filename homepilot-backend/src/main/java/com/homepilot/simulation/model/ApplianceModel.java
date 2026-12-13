package com.homepilot.simulation.model;

import com.homepilot.device.CommandValidator;
import com.homepilot.device.Device;
import java.util.List;
import java.util.Optional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Kendi kendine zamanla değişen cihazlar: fırın ısınır ya da soğur, çamaşır ve bulaşık makinesi
 * geri sayar, robot süpürge odaları gezip istasyonuna döner. Buzdolabının iç sıcaklığı da burada
 * hesaplanır. Saf fonksiyonlardır; girdi durumunu değiştirmez.
 */
public final class ApplianceModel {

    static final double OVEN_HEAT_PER_MIN = 8;
    static final double OVEN_COOL_PER_MIN = 3;
    static final double VACUUM_MIN_PER_ROOM = 5;
    static final double VACUUM_RETURN_MIN = 2;
    static final double VACUUM_DRAIN_PER_MIN = 1;
    static final double VACUUM_CHARGE_PER_MIN = 2;
    static final double FRIDGE_TARGET = 4;

    private ApplianceModel() {}

    /**
     * Cihazın {@code dtMinutes} sonraki durumu; değişmediyse boş.
     *
     * @param roomTemp cihazın bulunduğu odanın sıcaklığı (kapalı fırın buna doğru soğur)
     * @param cleaningRoute robot süpürgenin sırayla gezeceği oda kimlikleri
     */
    public static Optional<JsonNode> advance(
            Device device, double dtMinutes, double roomTemp, List<Long> cleaningRoute) {
        JsonNode s = device.state();
        ObjectNode next = (ObjectNode) s.deepCopy();
        switch (device.type()) {
            case OVEN -> {
                double current = s.path("currentTemp").asDouble(roomTemp);
                double target =
                        s.path("on").asBoolean(false)
                                ? s.path("targetTemp").asDouble(roomTemp)
                                : roomTemp;
                double rate = s.path("on").asBoolean(false) ? OVEN_HEAT_PER_MIN : OVEN_COOL_PER_MIN;
                putNumber(next, "currentTemp", (approach(current, target, rate * dtMinutes)));
            }
            case WASHER -> {
                if (s.path("running").asBoolean(false)) {
                    double left = Math.max(0, s.path("remainingMin").asDouble(0) - dtMinutes);
                    putNumber(next, "remainingMin", (left));
                    if (left <= 0) {
                        next.put("running", false);
                    }
                }
            }
            case VACUUM -> vacuum(s, next, dtMinutes, cleaningRoute);
            default -> {}
        }
        return next.equals(s) ? Optional.empty() : Optional.of(next);
    }

    private static void vacuum(JsonNode s, ObjectNode next, double dt, List<Long> route) {
        String status = s.path("status").asString("DOCKED");
        double battery = s.path("battery").asDouble(100);
        double roomMin = s.path("roomMin").asDouble(0) + dt;
        switch (status) {
            case "DOCKED" -> {
                putNumber(next, "battery", (Math.min(100, battery + VACUUM_CHARGE_PER_MIN * dt)));
                return;
            }
            case "RETURNING" -> {
                battery -= VACUUM_DRAIN_PER_MIN * dt;
                if (roomMin >= VACUUM_RETURN_MIN) {
                    next.put("status", "DOCKED");
                    next.putNull("roomId");
                    roomMin = 0;
                }
            }
            default -> {
                // CLEANING: rotadaki sıradaki odaya geç ya da odada kal
                battery -= VACUUM_DRAIN_PER_MIN * dt;
                JsonNode roomNode = s.path("roomId");
                int index =
                        roomNode.isNull() || roomNode.isMissingNode()
                                ? -1
                                : route.indexOf(roomNode.asLong());
                if (index < 0) {
                    if (route.isEmpty()) {
                        next.put("status", "RETURNING");
                        roomMin = 0;
                    } else {
                        next.put("roomId", route.get(0));
                        roomMin = dt;
                    }
                } else if (roomMin >= VACUUM_MIN_PER_ROOM) {
                    if (index + 1 < route.size()) {
                        next.put("roomId", route.get(index + 1));
                        roomMin -= VACUUM_MIN_PER_ROOM;
                    } else {
                        next.put("status", "RETURNING");
                        roomMin = 0;
                    }
                }
                if (battery < CommandValidator.VACUUM_MIN_BATTERY
                        && "CLEANING".equals(next.path("status").asString())) {
                    next.put("status", "RETURNING");
                    roomMin = 0;
                }
            }
        }
        putNumber(next, "battery", (Math.max(0, battery)));
        putNumber(next, "roomMin", (roomMin));
    }

    /** Çalışan makine bu adımda bitti mi: running true → false */
    public static boolean finished(JsonNode before, JsonNode after) {
        return before.path("running").asBoolean(false) && !after.path("running").asBoolean(false);
    }

    /**
     * Buzdolabının iç sıcaklığı. Kapı kapalı ve buzdolabı çalışıyorsa 4 °C'ye doğru dakikada 0,5 °C
     * soğur; kapı açıksa dakikada 0,6 °C ısınır; buzdolabı kapalıysa mutfak sıcaklığına doğru
     * dakikada 0,3 °C yaklaşır. Bir ondalığa yuvarlanır.
     */
    public static double fridgeTemp(
            double current,
            boolean doorOpen,
            boolean powered,
            double kitchenTemp,
            double dtMinutes) {
        double next;
        if (!powered) {
            next = approach(current, kitchenTemp, 0.3 * dtMinutes);
        } else if (doorOpen) {
            next = Math.min(kitchenTemp, current + 0.6 * dtMinutes);
        } else {
            next = approach(current, FRIDGE_TARGET, 0.5 * dtMinutes);
        }
        return Math.round(next * 10) / 10.0;
    }

    /**
     * Ara değerler üç ondalıkla saklanır: hız 1'de bir adım 1/12 dakikadır, tam sayıya yuvarlamak
     * küçük adımları yutar (makine geri saymaz, pil bitmez).
     */
    private static double round3(double v) {
        return Math.round(v * 1000) / 1000.0;
    }

    /**
     * Tam değer tam sayı olarak yazılır: 100 ile 100.0 JSON'da farklıdır, boştaki cihaz "değişti"
     * sayılmasın.
     */
    private static void putNumber(ObjectNode node, String field, double value) {
        double v = round3(value);
        if (v == Math.rint(v)) {
            node.put(field, (int) v);
        } else {
            node.put(field, v);
        }
    }

    private static double approach(double from, double to, double step) {
        return from < to ? Math.min(to, from + step) : Math.max(to, from - step);
    }
}
