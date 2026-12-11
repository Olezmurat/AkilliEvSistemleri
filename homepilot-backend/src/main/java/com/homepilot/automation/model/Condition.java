package com.homepilot.automation.model;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import tools.jackson.databind.JsonNode;

/** Kural tetiklendiğinde hepsi sağlanmalı. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
@JsonSubTypes({
    @JsonSubTypes.Type(value = Condition.TimeRange.class, name = "TIME_RANGE"),
    @JsonSubTypes.Type(value = Condition.DeviceState.class, name = "DEVICE_STATE"),
    @JsonSubTypes.Type(value = Condition.SensorCompare.class, name = "SENSOR_COMPARE"),
})
public sealed interface Condition {

    /** Simüle saat [from, to) içinde; to < from ise gece yarısını aşar (22:00–06:00). */
    record TimeRange(String from, String to) implements Condition {}

    record DeviceState(long deviceId, String field, JsonNode value) implements Condition {}

    record SensorCompare(long sensorId, Op op, double value) implements Condition {}
}
