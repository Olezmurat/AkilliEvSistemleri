package com.homepilot.simulation.model;

/** Hareket, pencere ve giriş kapısı davranışları (tick başına olasılıklar). */
public final class OccupancyModel {

    static final double WINDOW_OPEN_P = 0.001;
    static final double WINDOW_CLOSE_P = 0.02;
    static final double DOOR_OPEN_P = 0.002;
    static final double DOOR_CLOSE_P = 0.2;

    private OccupancyModel() {}

    static double motionProbability(int hour) {
        if (hour <= 6) return 0.01;
        if (hour <= 9) return 0.30;
        if (hour <= 17) return 0.10;
        return 0.40;
    }

    public static boolean motion(int hour, Rng rng) {
        return rng.nextDouble() < motionProbability(hour);
    }

    public static boolean nextWindow(boolean open, Rng rng) {
        double r = rng.nextDouble();
        return open ? r >= WINDOW_CLOSE_P : r < WINDOW_OPEN_P;
    }

    /** Kilit kilitliyken giriş kapısı açılamaz; açık kalmışsa kapanır. */
    public static boolean nextEntranceDoor(boolean open, boolean locked, Rng rng) {
        if (locked) {
            return false;
        }
        double r = rng.nextDouble();
        return open ? r >= DOOR_CLOSE_P : r < DOOR_OPEN_P;
    }
}
