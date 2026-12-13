package com.homepilot.device;

import com.homepilot.common.ApiException;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.event.ActorType;
import com.homepilot.event.DeviceEventRepository;
import com.homepilot.event.DeviceUpdatedEvent;
import com.homepilot.event.EventBus;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimulationEngine;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.ExecutionException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

@Service
public class DeviceCommandService {

    private final SimulationEngine engine;
    private final HomeState home;
    private final CommandValidator validator;
    private final DeviceRepository devices;
    private final DeviceEventRepository events;
    private final EventBus bus;
    private final TransactionTemplate tx;
    private final MeterRegistry meters;

    public DeviceCommandService(
            SimulationEngine engine,
            HomeState home,
            CommandValidator validator,
            DeviceRepository devices,
            DeviceEventRepository events,
            EventBus bus,
            TransactionTemplate tx,
            MeterRegistry meters) {
        this.meters = meters;
        // Etiketler önceden kaydedilir: hiç komut gelmemiş olsa da metrik listede görünsün.
        for (ActorType actor : List.of(ActorType.USER, ActorType.AUTOMATION, ActorType.SCENE)) {
            commandTimer(actor);
        }
        this.engine = engine;
        this.home = home;
        this.validator = validator;
        this.devices = devices;
        this.events = events;
        this.bus = bus;
        this.tx = tx;
    }

    public DeviceDto execute(long deviceId, CommandRequest cmd, long userId) {
        try {
            return engine.submit(() -> applyOnEngine(deviceId, cmd, ActorType.USER, userId)).get();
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
     * Komutu uygular, olay kaydını aktörüyle yazar ve {@code DeviceUpdatedEvent} yayınlar. Yalnızca
     * motor iş parçacığında çağrılmalıdır (sahneler ve otomasyonlar buradan çağırır).
     */
    public DeviceDto applyOnEngine(
            long deviceId, CommandRequest cmd, ActorType actorType, Long actorId) {
        Timer.Sample sample = Timer.start(meters);
        try {
            return applyAndRecord(deviceId, cmd, actorType, actorId);
        } finally {
            sample.stop(commandTimer(actorType));
        }
    }

    /**
     * Simülasyonun hesapladığı yeni durumu yazar (fırının ısınması, makinenin geri sayımı,
     * süpürgenin gezmesi) ve {@code DeviceUpdatedEvent} yayınlar. {@code eventAction} boş değilse
     * olay kaydına SIMULATION aktörüyle yazılır. Yalnızca motor iş parçacığında çağrılmalıdır.
     */
    public void applySimulationState(long deviceId, JsonNode next, String eventAction) {
        Device current = home.get(deviceId).orElse(null);
        if (current == null) {
            return;
        }
        Instant now = Instant.now();
        Boolean written =
                tx.execute(status -> {
                    if (devices.updateState(deviceId, next, current.version(), now) == 0) {
                        return false;
                    }
                    if (eventAction != null) {
                        events.insert(deviceId, ActorType.SIMULATION, null, eventAction, null);
                    }
                    return true;
                });
        if (!Boolean.TRUE.equals(written)) {
            devices.findById(deviceId).ifPresent(home::put);
            return;
        }
        Device updated = current.withState(next, current.version() + 1, now);
        home.put(updated);
        bus.publish(new DeviceUpdatedEvent(DeviceDto.from(updated)));
    }

    private Timer commandTimer(ActorType actor) {
        return Timer.builder("homepilot.device.command")
                .description("Bir cihaz komutunun motor içindeki süresi")
                .tag("actor", actor.name())
                .register(meters);
    }

    private DeviceDto applyAndRecord(
            long deviceId, CommandRequest cmd, ActorType actorType, Long actorId) {
        Device current =
                home.get(deviceId).orElseThrow(() -> new NotFoundException("Cihaz bulunamadı"));
        JsonNode next = validator.apply(current.type(), current.state(), cmd);
        Instant now = Instant.now();

        Boolean written =
                tx.execute(status -> {
                    if (devices.updateState(deviceId, next, current.version(), now) == 0) {
                        return false;
                    }
                    events.insert(deviceId, actorType, actorId, cmd.action(), cmd.value());
                    return true;
                });
        if (!Boolean.TRUE.equals(written)) {
            // Bellek ile veritabanı ayrışmış: cihazı veritabanından tazele, istemci tekrar denesin.
            devices.findById(deviceId).ifPresent(home::put);
            throw new ApiException(
                    HttpStatus.CONFLICT, "Cihaz durumu değişti, lütfen tekrar deneyin");
        }

        Device updated = current.withState(next, current.version() + 1, now);
        home.put(updated);
        DeviceDto dto = DeviceDto.from(updated);
        bus.publish(new DeviceUpdatedEvent(dto));
        return dto;
    }
}
