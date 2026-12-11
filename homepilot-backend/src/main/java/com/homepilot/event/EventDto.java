package com.homepilot.event;

import java.time.Instant;
import tools.jackson.databind.JsonNode;

/**
 * Olay geçmişinin bir satırı. {@code actorName}: kullanıcının görünen adı, kuralın veya sahnenin
 * adı; simülasyon için ya da kaynak kayıt silinmişse null.
 */
public record EventDto(
        long id,
        long deviceId,
        String deviceName,
        String roomName,
        ActorType actorType,
        Long actorId,
        String actorName,
        String action,
        JsonNode payload,
        Instant createdAt) {}
