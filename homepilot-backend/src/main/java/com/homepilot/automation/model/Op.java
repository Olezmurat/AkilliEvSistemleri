package com.homepilot.automation.model;

/** Karşılaştırma: GT = büyüktür ("üstüne çıkınca"), LT = küçüktür ("altına inince"). */
public enum Op {
    GT,
    LT;

    public boolean test(double value, double threshold) {
        return this == GT ? value > threshold : value < threshold;
    }
}
