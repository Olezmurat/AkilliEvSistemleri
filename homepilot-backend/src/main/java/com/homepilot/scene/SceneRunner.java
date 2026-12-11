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
import java.util.concurrent.ExecutionException;
import org.springframework.stereotype.Service;

@Service
public class SceneRunner {

    private final SceneRepository scenes;
    private final DeviceCommandService commands;
    private final SimulationEngine engine;

    public SceneRunner(
            SceneRepository scenes, DeviceCommandService commands, SimulationEngine engine) {
        this.scenes = scenes;
        this.commands = commands;
        this.engine = engine;
    }

    /**
     * Kullanıcı isteğiyle: motor iş parçacığında çalıştırır ve sonucu bekler. Olaylar SCENE
     * aktörüyle yazılır.
     */
    public SceneRunResult run(long sceneId) {
        try {
            return engine.submit(() -> runOnEngine(sceneId)).get();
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
                applied.add(
                        commands.applyOnEngine(
                                dc.deviceId(),
                                new CommandRequest(dc.action(), dc.value()),
                                ActorType.SCENE,
                                sceneId));
            } catch (RuntimeException e) {
                failed.add(new SceneRunResult.Failure(dc.deviceId(), e.getMessage()));
            }
        }
        return new SceneRunResult(sceneId, applied, failed);
    }
}
