package com.homepilot.event;

import java.time.Instant;

/** Simülasyon bir adım ilerledi: simüle zaman {@code (from, to]}. Duraklatılmışken yayınlanmaz. */
public record SimulationTickedEvent(Instant from, Instant to) {}
