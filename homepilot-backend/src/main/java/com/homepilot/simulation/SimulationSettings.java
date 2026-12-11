package com.homepilot.simulation;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Simülasyon hızı (1–60×) ve duraklatma durumu. */
public record SimulationSettings(@Min(1) @Max(60) int speed, boolean paused) {}
