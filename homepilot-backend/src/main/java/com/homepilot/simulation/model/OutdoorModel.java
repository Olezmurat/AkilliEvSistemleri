package com.homepilot.simulation.model;

import java.time.ZonedDateTime;

/** Günlük sinüs profili: 03:00'te en soğuk (6 °C), 15:00'te en sıcak (18 °C). */
public final class OutdoorModel {

    static final double MEAN = 12;
    static final double AMPLITUDE = 6;

    private OutdoorModel() {}

    public static double temperature(ZonedDateTime t) {
        double hour = t.getHour() + t.getMinute() / 60.0 + t.getSecond() / 3600.0;
        return MEAN + AMPLITUDE * Math.sin(2 * Math.PI * (hour - 9) / 24);
    }
}
