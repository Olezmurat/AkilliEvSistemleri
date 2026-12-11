package com.homepilot.sensor;

public enum SensorType {
    TEMPERATURE,
    HUMIDITY,
    MOTION,
    CONTACT,
    ENERGY;

    /** Bu değişimden küçük farklar kaydedilmez ve yayınlanmaz (gereksiz trafik olmasın). */
    public double changeThreshold() {
        return switch (this) {
            case TEMPERATURE -> 0.1;
            case HUMIDITY -> 0.5;
            case ENERGY -> 1.0;
            case MOTION, CONTACT -> 0.5; // 0/1 değerler: her değişim eşiği geçer
        };
    }
}
