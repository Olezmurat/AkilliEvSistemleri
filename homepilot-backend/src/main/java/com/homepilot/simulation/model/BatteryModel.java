package com.homepilot.simulation.model;

/**
 * Ev bataryası (doluluk %, 0–100). Güneşin evin tükettiğinden fazlası bataryayı doldurur; güneş yetmezse
 * eksik bataryadan karşılanır. Batarya rezervin altına inmez: o noktada ev şebekeden beslenir
 * (kesinti için ayrılan pay). Hem dolum hem boşalma inverter gücüyle sınırlıdır.
 */
public final class BatteryModel {

    /** Kullanılabilir kapasite, Wh (10 kWh) */
    public static final double CAPACITY_WH = 10_000;

    /** İnverterin en yüksek dolum/boşaltma gücü, W */
    public static final double MAX_W = 5_000;

    /** Kesinti için ayrılan pay: ev bu doluluğun altına bataryadan beslenmez */
    public static final double RESERVE_PCT = 20;

    /** Dolum verimi: güneşten gelen her 1 Wh'nin ancak bu kadarı depolanır */
    static final double CHARGE_EFFICIENCY = 0.95;

    private BatteryModel() {}

    /**
     * @param soc şu anki doluluk, %
     * @param solarW güneş üretimi, W
     * @param loadW evin toplam tüketimi, W
     * @param hours geçen (simüle) süre, saat
     * @return yeni doluluk, %
     */
    public static double step(double soc, double solarW, double loadW, double hours) {
        double surplus = solarW - loadW;
        double wh;
        if (surplus > 0) {
            wh = Math.min(surplus, MAX_W) * hours * CHARGE_EFFICIENCY;
        } else {
            double usable = Math.max(0, (soc - RESERVE_PCT) / 100 * CAPACITY_WH);
            wh = -Math.min(Math.min(-surplus, MAX_W) * hours, usable);
        }
        double next = soc + wh / CAPACITY_WH * 100;
        return Math.max(0, Math.min(100, next));
    }
}
