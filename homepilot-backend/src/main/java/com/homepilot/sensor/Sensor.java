package com.homepilot.sensor;

import java.time.Instant;

/**
 * Sensör ve son değeri. {@code roomId} null ise sensör tüm eve aittir (dış sıcaklık, toplam güç).
 */
public record Sensor(
        long id,
        Long roomId,
        String name,
        SensorType type,
        String unit,
        double value,
        Instant updatedAt) {

    public Sensor withValue(double newValue, Instant at) {
        return new Sensor(id, roomId, name, type, unit, newValue, at);
    }
}
