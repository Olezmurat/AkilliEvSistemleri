package com.homepilot.simulation.model;

/** Dış sıcaklığın mevsimlik günlük aralığı: gece en soğuk (min), öğleden sonra en sıcak (max). */
public enum OutdoorProfile {
    KIS(-2, 6),
    BAHAR(6, 18),
    YAZ(20, 34),
    SONBAHAR(8, 16);

    final double min;
    final double max;

    OutdoorProfile(double min, double max) {
        this.min = min;
        this.max = max;
    }
}
