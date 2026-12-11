package com.homepilot.simulation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class SimulationEngineTest {

    final SimulationEngine engine = new SimulationEngine();

    @AfterEach
    void stop() {
        engine.shutdown();
    }

    @Test
    void allTasksRunOnTheSingleEngineThread() throws Exception {
        Set<String> threads = ConcurrentHashMap.newKeySet();
        for (int i = 0; i < 50; i++) {
            engine.submit(() -> threads.add(Thread.currentThread().getName()))
                    .get(1, TimeUnit.SECONDS);
        }
        assertThat(threads).containsExactly("sim-engine");
    }

    @Test
    void failuresAreReportedToCallerAndEngineKeepsRunning() throws Exception {
        assertThatThrownBy(() ->
                        engine.submit(
                                        () -> {
                                            throw new IllegalStateException("boom");
                                        })
                                .get())
                .isInstanceOf(ExecutionException.class)
                .hasCauseInstanceOf(IllegalStateException.class);
        assertThat(engine.submit(() -> 42).get(1, TimeUnit.SECONDS)).isEqualTo(42);
    }
}
