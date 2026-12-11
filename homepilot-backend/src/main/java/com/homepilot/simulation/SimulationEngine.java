package com.homepilot.simulation;

import jakarta.annotation.PreDestroy;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.RunnableScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Evin durumunu değiştiren her işi (kullanıcı komutları, simülasyon adımları, sahneler ve
 * otomasyonlar) tek bir iş parçacığında sırayla çalıştırır. Böylece kilit gerekmeden yarış
 * durumları önlenir.
 */
@Component
public class SimulationEngine {

    private static final Logger log = LoggerFactory.getLogger(SimulationEngine.class);

    private volatile Thread engineThread;
    private final ScheduledThreadPoolExecutor executor =
            new ScheduledThreadPoolExecutor(
                    1,
                    r -> {
                        Thread t = new Thread(r, "sim-engine");
                        t.setDaemon(true);
                        engineThread = t;
                        return t;
                    });

    public <T> CompletableFuture<T> submit(Callable<T> task) {
        CompletableFuture<T> result = new CompletableFuture<>();
        executor.execute(() -> {
            try {
                result.complete(task.call());
            } catch (Throwable t) {
                result.completeExceptionally(t);
            }
        });
        return result;
    }

    /** Çağıran iş parçacığı motor iş parçacığı mı? */
    public boolean isEngineThread() {
        return Thread.currentThread() == engineThread;
    }

    /**
     * Kuyruktaki tek seferlik işler (ve onların kuyruğa eklediği işler) bitene kadar bekler.
     * Testler içindir. Motor iş parçacığından çağrılmamalı.
     */
    public void awaitIdle() throws InterruptedException, ExecutionException {
        for (int i = 0; i < 100; i++) {
            // Kontrol motor iş parçacığında yapılır: o an başka iş çalışmıyordur, yalnızca kuyruğa
            // bakmak yeter.
            // Periyodik tick görevi kuyrukta hep durur; yalnızca tek seferlik işler sayılır.
            boolean idle =
                    submit(() ->
                                    executor.getQueue().stream()
                                            .allMatch(r ->
                                                    r instanceof RunnableScheduledFuture<?> f
                                                            && f.isPeriodic()))
                            .get();
            if (idle) {
                return;
            }
        }
        throw new IllegalStateException("Motor kuyruğu boşalmadı");
    }

    /**
     * Görevi motor iş parçacığında düzenli aralıklarla çalıştırır; bir çalıştırmanın hatası
     * sonrakileri durdurmaz.
     */
    public void scheduleAtFixedRate(Runnable task, long periodMs) {
        executor.scheduleAtFixedRate(
                () -> {
                    try {
                        task.run();
                    } catch (RuntimeException e) {
                        log.error("Simülasyon adımı başarısız", e);
                    }
                },
                periodMs,
                periodMs,
                TimeUnit.MILLISECONDS);
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }
}
