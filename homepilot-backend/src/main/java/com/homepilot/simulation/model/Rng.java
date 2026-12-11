package com.homepilot.simulation.model;

import java.util.concurrent.ThreadLocalRandom;

/** [0, 1) aralığında rastgele sayı kaynağı. Testlerde sabit değerle değiştirilir. */
@FunctionalInterface
public interface Rng {

    double nextDouble();

    static Rng system() {
        return () -> ThreadLocalRandom.current().nextDouble();
    }

    /** [−amplitude, +amplitude] aralığında gürültü; nextDouble()=0.5 iken 0. */
    default double noise(double amplitude) {
        return (nextDouble() - 0.5) * 2 * amplitude;
    }
}
