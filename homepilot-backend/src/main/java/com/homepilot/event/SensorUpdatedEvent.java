package com.homepilot.event;

import com.homepilot.sensor.SensorDto;

public record SensorUpdatedEvent(SensorDto sensor) {}
