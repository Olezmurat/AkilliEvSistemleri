package com.homepilot.simulation;

import com.homepilot.simulation.model.OutdoorProfile;
import java.time.Instant;

public record SimulationStatus(
        Instant simTime, int speed, boolean paused, OutdoorProfile outdoorProfile) {}
