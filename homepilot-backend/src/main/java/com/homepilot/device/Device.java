package com.homepilot.device;

import java.time.Instant;
import tools.jackson.databind.JsonNode;

/** Cihaz kaydı. {@code state} tipe göre değişen JSON durumudur; paylaşılırken değiştirilmez. */
public record Device(
        long id,
        long roomId,
        String name,
        DeviceType type,
        JsonNode state,
        int version,
        Instant updatedAt) {

    public Device withState(JsonNode newState, int newVersion, Instant at) {
        return new Device(id, roomId, name, type, newState, newVersion, at);
    }
}
