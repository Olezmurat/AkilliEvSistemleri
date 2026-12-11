package com.homepilot.simulation.model;

/**
 * Oda sıcaklığı ve nemi. Sıcaklık, dış ortama ısı kaybı (zaman sabiti 180 dk, pencere açıkken 4 kat hızlı)
 * ile klimanın hedefe çekmesinin (zaman sabiti 20 dk) birleşimidir. Adım için kesin üstel çözüm kullanılır;
 * böylece 60× gibi büyük zaman adımlarında bile değer hedefi aşmaz ve salınmaz.
 */
public final class RoomClimateModel {

    static final double LOSS_TAU_MIN = 180;
    static final double WINDOW_FACTOR = 4;
    static final double HVAC_TAU_MIN = 20;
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

    public static double nextTemperature(double t, double outdoor, ThermostatSetting thermostat, boolean windowOpen,
                                         double dtMinutes, Rng rng) {
        double loss = (windowOpen ? WINDOW_FACTOR : 1) / LOSS_TAU_MIN;
        double hvac = isHvacActive(t, thermostat) ? 1 / HVAC_TAU_MIN : 0;
        double target = hvac > 0 ? thermostat.target() : outdoor;
        // dT/dt = loss·(dış − T) + hvac·(hedef − T)  →  denge noktası ve üstel yaklaşım
        double equilibrium = (loss * outdoor + hvac * target) / (loss + hvac);
        double next = equilibrium + (t - equilibrium) * Math.exp(-(loss + hvac) * dtMinutes);
        if (hvac > 0) {
            // Klima hedefe ulaşınca durur; adım içinde hedefin ötesine geçmesin.
            next = t < thermostat.target() ? Math.min(next, thermostat.target()) : Math.max(next, thermostat.target());
        }
        return clamp(next + rng.noise(TEMP_NOISE), MIN_TEMP, MAX_TEMP);
    }

    public static double nextHumidity(double h, boolean bathroom, int hour, double dtMinutes, Rng rng) {
        boolean shower = bathroom && (hour == 7 || hour == 22);
        double target = shower ? SHOWER_HUMIDITY : HUMIDITY_TARGET;
        double next = target + (h - target) * Math.exp(-dtMinutes / HUMIDITY_TAU_MIN);
        return clamp(next + rng.noise(HUMIDITY_NOISE), 20, 95);
    }

    static double clamp(double v, double min, double max) {
        return Math.max(min, Math.min(max, v));
    }
}
