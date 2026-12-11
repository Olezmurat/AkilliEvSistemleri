package com.homepilot.simulation;

import java.time.Instant;

public record SimulationStatus(Instant simTime, int speed, boolean paused) {}
