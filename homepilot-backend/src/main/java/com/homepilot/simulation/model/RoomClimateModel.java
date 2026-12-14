package com.homepilot.simulation.model;

/**
 * Oda sıcaklığı ve nemi. Klima çalışırken oda hedefe yaklaşır (zaman sabiti 20 dk). Çalışmazken oda
 * dış sıcaklığa değil, yalıtımlı bir evin "pasif denge" sıcaklığına yaklaşır (zaman sabiti 180 dk):
 * duvarlar, komşu odalar ve evdekilerin ısısı yüzünden ısıtılmayan oda bile kışın ~16 °C civarında
 * kalır, dışarıyla aynı olmaz. Pencere açıkken oda dışarıya 4 kat hızlı ısı kaybeder. Adım için
 * kesin üstel çözüm kullanılır; böylece 60× gibi büyük zaman adımlarında bile değer hedefi aşmaz ve
 * salınmaz.
 */
public final class RoomClimateModel {

    static final double LOSS_TAU_MIN = 180;
    static final double WINDOW_FACTOR = 4;
    static final double HVAC_TAU_MIN = 20;

    /** Pasif denge: 21 °C'lik ev içi tabanına dış sıcaklığın %20'si eklenir (yalıtım). */
    static final double INDOOR_BASE = 21;

    static final double OUTDOOR_SHARE = 0.2;
    static final double AUTO_DEADBAND = 0.5;
    static final double TEMP_NOISE = 0.02;
    static final double MIN_TEMP = -10;
    static final double MAX_TEMP = 45;

    static final double HUMIDITY_TARGET = 45;
    static final double SHOWER_HUMIDITY = 75;
    static final double HUMIDITY_TAU_MIN = 30;
    static final double HUMIDITY_NOISE = 0.3;

    /** Odadaki termostatın modu (OFF, HEAT, COOL, AUTO) ve hedef sıcaklığı. */
    public record ThermostatSetting(String mode, double target) {}

    private RoomClimateModel() {}

    public static boolean isHvacActive(double t, ThermostatSetting s) {
        if (s == null) {
            return false;
        }
        return switch (s.mode()) {
            case "HEAT" -> t < s.target();
            case "COOL" -> t > s.target();
            case "AUTO" -> Math.abs(t - s.target()) > AUTO_DEADBAND;
            default -> false;
        };
    }

    public static double nextTemperature(
            double t,
            double outdoor,
            ThermostatSetting thermostat,
            boolean windowOpen,
            double dtMinutes,
            Rng rng) {
        double next;
        if (isHvacActive(t, thermostat)) {
            // Klima ısı kaybını karşılayacak güçtedir: oda hedefe üstel yaklaşır ve hedefte durur.
            double target = thermostat.target();
            next = target + (t - target) * Math.exp(-dtMinutes / HVAC_TAU_MIN);
            next = t < target ? Math.min(next, target) : Math.max(next, target);
        } else {
            // dT/dt = (denge − T) / τ  →  kesin üstel çözüm (büyük adımda da kararlı).
            // Pencere açıkken denge doğrudan dış sıcaklıktır ve kayıp 4 kat hızlıdır.
            double equilibrium = windowOpen ? outdoor : passiveEquilibrium(outdoor);
            double loss = (windowOpen ? WINDOW_FACTOR : 1) / LOSS_TAU_MIN;
            next = equilibrium + (t - equilibrium) * Math.exp(-loss * dtMinutes);
        }
        return clamp(next + rng.noise(TEMP_NOISE), MIN_TEMP, MAX_TEMP);
    }

    /** Isıtılıp soğutulmayan, penceresi kapalı odanın uzun sürede ulaşacağı sıcaklık. */
    public static double passiveEquilibrium(double outdoor) {
        return INDOOR_BASE + (outdoor - INDOOR_BASE) * OUTDOOR_SHARE;
    }

    public static double nextHumidity(
            double h, boolean bathroom, int hour, double dtMinutes, Rng rng) {
        boolean shower = bathroom && (hour == 7 || hour == 22);
        double target = shower ? SHOWER_HUMIDITY : HUMIDITY_TARGET;
        double next = target + (h - target) * Math.exp(-dtMinutes / HUMIDITY_TAU_MIN);
        return clamp(next + rng.noise(HUMIDITY_NOISE), 20, 95);
    }

    static double clamp(double v, double min, double max) {
        return Math.max(min, Math.min(max, v));
    }
}
