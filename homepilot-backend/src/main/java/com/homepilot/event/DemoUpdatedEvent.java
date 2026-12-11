package com.homepilot.event;

import com.homepilot.demo.DemoState;

/** Sunum durumu değişti; SSE {@code demo.updated} olarak yayılır. */
public record DemoUpdatedEvent(DemoState state) {}
