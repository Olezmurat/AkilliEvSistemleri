package com.homepilot.simulation.model;

import java.time.ZonedDateTime;

/**
 * Çatıdaki güneş panelinin anlık üretimi (W): gün doğumundan batımına yarım sinüs, öğlen en yüksek.
 * Bulut geçişlerini andırmak için küçük bir dalgalanma eklenir; gece üretim sıfırdır.
 */
public final class SolarModel {

    /** Panel gücü: 10 panel × 400 W, kayıplarla öğlen ≈3,2 kW */
    static final double PEAK_W = 3200;

    static final double SUNRISE = 7.0;
    static final double SUNSET = 17.5;

    /** Bulut dalgalanması: tepe gücün en çok ±%8'i */
    static final double CLOUD = 0.08;

    private SolarModel() {}

    public static double watts(ZonedDateTime t, Rng rng) {
        double hour = t.getHour() + t.getMinute() / 60.0;
        if (hour <= SUNRISE || hour >= SUNSET) {
            return 0;
        }
        double sun = Math.sin(Math.PI * (hour - SUNRISE) / (SUNSET - SUNRISE));
        double clouds = 1 + CLOUD * (rng.nextDouble() * 2 - 1);
        return Math.max(0, PEAK_W * sun * clouds);
    }
}
