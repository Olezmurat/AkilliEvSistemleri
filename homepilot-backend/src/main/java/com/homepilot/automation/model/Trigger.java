package com.homepilot.automation.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.time.DayOfWeek;
import java.util.Set;
import tools.jackson.databind.JsonNode;

/** Kuralı başlatan olay. JSON'da {@code type} alanıyla ayırt edilir. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @JsonSubTypes.Type(value = Trigger.SensorThreshold.class, name = "SENSOR_THRESHOLD"),
    @JsonSubTypes.Type(value = Trigger.DeviceState.class, name = "DEVICE_STATE"),
    @JsonSubTypes.Type(value = Trigger.Time.class, name = "TIME"),
})
@JsonInclude(JsonInclude.Include.NON_NULL)
public sealed interface Trigger {

    /** Sensör değeri eşiği geçince (yalnızca geçiş anında). */
    record SensorThreshold(long sensorId, Op op, double value) implements Trigger {}

    /** Cihaz durumundaki {@code field} alanı {@code value} olunca. */
    record DeviceState(long deviceId, String field, JsonNode value) implements Trigger {}

    /** Simüle saat {@code at} (SS:dd) olunca; {@code days} boşsa her gün. */
    record Time(String at, Set<DayOfWeek> days) implements Trigger {}
}
