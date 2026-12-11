package com.homepilot.sensor;

import java.time.Instant;

public record SensorDto(
        long id,
        Long roomId,
        String name,
        SensorType type,
        String unit,
        double value,
        Instant updatedAt) {

    public static SensorDto from(Sensor s) {
        return new SensorDto(
                s.id(), s.roomId(), s.name(), s.type(), s.unit(), s.value(), s.updatedAt());
    }
}
