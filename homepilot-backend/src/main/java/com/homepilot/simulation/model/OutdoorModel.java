package com.homepilot.simulation.model;

import java.time.ZonedDateTime;

/** Günlük sinüs profili: 03:00'te profilin en düşük, 15:00'te en yüksek değeri. */
public final class OutdoorModel {

    private OutdoorModel() {}

    public static double temperature(ZonedDateTime t, OutdoorProfile profile) {
        double mean = (profile.min + profile.max) / 2;
        double amplitude = (profile.max - profile.min) / 2;
        double hour = t.getHour() + t.getMinute() / 60.0 + t.getSecond() / 3600.0;
        return mean + amplitude * Math.sin(2 * Math.PI * (hour - 9) / 24);
    }
}
