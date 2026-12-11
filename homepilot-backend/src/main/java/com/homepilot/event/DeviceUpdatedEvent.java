package com.homepilot.event;

import com.homepilot.device.DeviceDto;

public record DeviceUpdatedEvent(DeviceDto device) {}
