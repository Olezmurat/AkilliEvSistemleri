package com.homepilot.device;

import com.homepilot.common.ApiException.NotFoundException;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/devices")
public class DeviceController {

    private final DeviceRepository devices;

    public DeviceController(DeviceRepository devices) {
        this.devices = devices;
    }

    @GetMapping
    public List<DeviceDto> list(@RequestParam(required = false) Long roomId) {
        return devices.findAll().stream()
                .filter(d -> roomId == null || d.roomId() == roomId)
                .map(DeviceDto::from)
                .toList();
    }

    @GetMapping("/{id}")
    public DeviceDto get(@PathVariable long id) {
        return devices.findById(id).map(DeviceDto::from).orElseThrow(() -> new NotFoundException("Cihaz bulunamadı"));
    }
}
