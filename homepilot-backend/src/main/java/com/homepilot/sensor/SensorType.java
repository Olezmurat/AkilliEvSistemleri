package com.homepilot.sensor;

public enum SensorType {
    TEMPERATURE,
    HUMIDITY,
    MOTION,
    CONTACT,
    ENERGY,
    SMOKE,
    GAS,
    WATER_LEAK,
    /** Güneş paneli anlık üretimi, W */
    SOLAR,
    /** Ev bataryasının doluluğu, % */
    BATTERY;

    /** Bu değişimden küçük farklar kaydedilmez ve yayınlanmaz (gereksiz trafik olmasın). */
    public double changeThreshold() {
        return switch (this) {
            case TEMPERATURE -> 0.1;
            case HUMIDITY -> 0.5;
            case ENERGY -> 1.0;
            case SOLAR -> 5.0;
            case BATTERY -> 0.5;
            case MOTION, CONTACT, SMOKE, GAS, WATER_LEAK ->
                    0.5; // 0/1 değerler: her değişim eşiği geçer
        };
    }
}
