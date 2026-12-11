package com.homepilot.simulation;

import com.homepilot.device.Device;
import com.homepilot.device.DeviceRepository;
import jakarta.annotation.PostConstruct;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** Evin bellekteki anlık durumu. Yalnızca SimulationEngine iş parçacığı yazar; herkes okuyabilir. */
@Component
public class HomeState {

    private final DeviceRepository devices;
    private final Map<Long, Device> byId = new ConcurrentHashMap<>();

    public HomeState(DeviceRepository devices) {
        this.devices = devices;
    }

    @PostConstruct
    public void load() {
        byId.clear();
        devices.findAll().forEach(this::put);
    }

    public List<Device> snapshot() {
        return byId.values().stream().sorted(Comparator.comparingLong(Device::id)).toList();
    }

    public Optional<Device> get(long id) {
        return Optional.ofNullable(byId.get(id));
    }

    public void put(Device device) {
        byId.put(device.id(), device);
    }
}
