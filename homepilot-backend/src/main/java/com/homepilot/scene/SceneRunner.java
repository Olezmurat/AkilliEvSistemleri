package com.homepilot.scene;

import com.homepilot.automation.model.Action;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.device.CommandRequest;
import com.homepilot.device.DeviceCommandService;
import com.homepilot.device.DeviceDto;
import com.homepilot.event.ActorType;
import com.homepilot.simulation.SimulationEngine;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class SceneRunner {

    private final SceneRepository scenes;
    private final DeviceCommandService commands;
    private final SimulationEngine engine;

    /**
     * Kullanıcının çalıştırdığı sahnede cihazlar arası bekleme: ışıklar, perdeler tek tek değişir
     */
    private final long staggerMs;

    public SceneRunner(
            SceneRepository scenes,
            DeviceCommandService commands,
            SimulationEngine engine,
            @Value("${homepilot.scenes.stagger-ms:140}") long staggerMs) {
        this.scenes = scenes;
        this.commands = commands;
        this.engine = engine;
        this.staggerMs = staggerMs;
    }

    /**
     * Kullanıcı isteğiyle: komutları sırayla, her birini motor iş parçacığında uygular ve aralarda
     * {@code staggerMs} bekler (bekleme istek iş parçacığında: simülasyon durmaz). Her komut ayrı
     * yayınlandığı için bağlı bütün ekranlarda cihazlar tek tek, kademeli değişir. Olaylar SCENE
     * aktörüyle yazılır.
     */
    public SceneRunResult run(long sceneId) {
        Scene scene =
                onEngine(() -> scenes.findById(sceneId))
                        .orElseThrow(() -> new NotFoundException("Sahne bulunamadı"));
        List<DeviceDto> applied = new ArrayList<>();
        List<SceneRunResult.Failure> failed = new ArrayList<>();
        boolean first = true;
        for (Action.DeviceCommand dc : scene.actions()) {
            if (!first && staggerMs > 0) {
                pause();
            }
            first = false;
            try {
                applied.add(onEngine(() -> apply(dc, sceneId)));
            } catch (RuntimeException e) {
                failed.add(new SceneRunResult.Failure(dc.deviceId(), e.getMessage()));
            }
        }
        return new SceneRunResult(sceneId, applied, failed);
    }

    private void pause() {
        try {
            Thread.sleep(staggerMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private DeviceDto apply(Action.DeviceCommand dc, long sceneId) {
        return commands.applyOnEngine(
                dc.deviceId(),
                new CommandRequest(dc.action(), dc.value()),
                ActorType.SCENE,
                sceneId);
    }

    private <T> T onEngine(Callable<T> task) {
        try {
            return engine.submit(task).get();
        } catch (ExecutionException e) {
            if (e.getCause() instanceof RuntimeException re) {
                throw re;
            }
            throw new IllegalStateException(e.getCause());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    /**
     * Sahnenin komutlarını sırayla uygular; biri başarısız olsa da diğerleri uygulanır. Yalnızca
     * motor iş parçacığında.
     */
    public SceneRunResult runOnEngine(long sceneId) {
        Scene scene =
                scenes.findById(sceneId)
                        .orElseThrow(() -> new NotFoundException("Sahne bulunamadı"));
        List<DeviceDto> applied = new ArrayList<>();
        List<SceneRunResult.Failure> failed = new ArrayList<>();
        for (Action.DeviceCommand dc : scene.actions()) {
            try {
                applied.add(apply(dc, sceneId));
            } catch (RuntimeException e) {
                failed.add(new SceneRunResult.Failure(dc.deviceId(), e.getMessage()));
            }
        }
        return new SceneRunResult(sceneId, applied, failed);
    }
}
