package com.homepilot.simulation;

import com.homepilot.simulation.model.OutdoorProfile;

/** Testler için kısa yol: mevsimi önemsiz olan ayarlar BAHAR ile kurulur. */
public final class TestSettings {

    private TestSettings() {}

    public static SimulationSettings settings(int speed, boolean paused) {
        return new SimulationSettings(speed, paused, OutdoorProfile.BAHAR);
    }
}
