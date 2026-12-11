package com.homepilot.simulation;

import jakarta.annotation.PreDestroy;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import org.springframework.stereotype.Component;

/**
 * Evin durumunu değiştiren her işi (kullanıcı komutları, ileride simülasyon adımları ve otomasyonlar)
 * tek bir iş parçacığında sırayla çalıştırır. Böylece kilit gerekmeden yarış durumları önlenir.
 */
@Component
public class SimulationEngine {

    private final ScheduledExecutorService executor = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "sim-engine");
        t.setDaemon(true);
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

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }
}
