package com.homepilot.automation.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import tools.jackson.databind.JsonNode;

@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @JsonSubTypes.Type(value = Action.DeviceCommand.class, name = "DEVICE_COMMAND"),
    @JsonSubTypes.Type(value = Action.RunScene.class, name = "RUN_SCENE"),
    @JsonSubTypes.Type(value = Action.Notify.class, name = "NOTIFY"),
})
public sealed interface Action {

    enum Level {
        INFO,
        WARNING
    }

    /** {@code value} komuta göre bool/sayı/metin ya da yok (LOCK, UNLOCK). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record DeviceCommand(long deviceId, String action, JsonNode value) implements Action {}

    record RunScene(long sceneId) implements Action {}

    /** Arayüz bildirimi. */
    record Notify(String message, Level level) implements Action {}
}
