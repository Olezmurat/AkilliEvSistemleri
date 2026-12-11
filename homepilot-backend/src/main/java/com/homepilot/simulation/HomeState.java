package com.homepilot.simulation;

import com.homepilot.device.Device;
import com.homepilot.device.DeviceRepository;
import com.homepilot.sensor.Sensor;
import com.homepilot.sensor.SensorRepository;
import jakarta.annotation.PostConstruct;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Evin bellekteki anlık durumu. Yalnızca SimulationEngine iş parçacığı yazar; herkes okuyabilir.
 */
@Component
public class HomeState {

    private final DeviceRepository devices;
    private final SensorRepository sensors;
    private final Map<Long, Device> devicesById = new ConcurrentHashMap<>();
    private final Map<Long, Sensor> sensorsById = new ConcurrentHashMap<>();

    public HomeState(DeviceRepository devices, SensorRepository sensors) {
        this.devices = devices;
        this.sensors = sensors;
    }

    @PostConstruct
    public void load() {
        devicesById.clear();
        devices.findAll().forEach(this::put);
        sensorsById.clear();
        sensors.findAll().forEach(this::putSensor);
    }

    public List<Device> snapshot() {
        return devicesById.values().stream().sorted(Comparator.comparingLong(Device::id)).toList();
    }

    public Optional<Device> get(long id) {
        return Optional.ofNullable(devicesById.get(id));
    }

    public void put(Device device) {
        devicesById.put(device.id(), device);
    }

    public List<Sensor> sensors() {
        return sensorsById.values().stream().sorted(Comparator.comparingLong(Sensor::id)).toList();
    }

    public Optional<Sensor> sensor(long id) {
        return Optional.ofNullable(sensorsById.get(id));
    }

    public void putSensor(Sensor sensor) {
        sensorsById.put(sensor.id(), sensor);
    }
}
