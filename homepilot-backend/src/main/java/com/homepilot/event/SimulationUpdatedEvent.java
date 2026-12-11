package com.homepilot.event;

import com.homepilot.simulation.SimulationStatus;

public record SimulationUpdatedEvent(SimulationStatus status) {}
