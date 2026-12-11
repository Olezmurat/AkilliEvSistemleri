package com.homepilot.device;

import java.time.Instant;
import tools.jackson.databind.JsonNode;

public record DeviceDto(
        long id,
        long roomId,
        String name,
        DeviceType type,
        JsonNode state,
        int version,
        Instant updatedAt) {

    public static DeviceDto from(Device d) {
        return new DeviceDto(
                d.id(), d.roomId(), d.name(), d.type(), d.state(), d.version(), d.updatedAt());
    }
}
