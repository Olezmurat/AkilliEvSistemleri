package com.homepilot.room;

import com.homepilot.device.DeviceDto;
import com.homepilot.device.DeviceRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/rooms")
public class RoomController {

    public record RoomDto(long id, String name, int sortOrder, List<DeviceDto> devices) {}

    private final RoomRepository rooms;
    private final DeviceRepository devices;

    public RoomController(RoomRepository rooms, DeviceRepository devices) {
        this.rooms = rooms;
        this.devices = devices;
    }

    @GetMapping
    public List<RoomDto> list() {
        Map<Long, List<DeviceDto>> byRoom = devices.findAll().stream()
                .map(DeviceDto::from)
                .collect(Collectors.groupingBy(DeviceDto::roomId));
        return rooms.findAllOrdered().stream()
                .map(r -> new RoomDto(r.id(), r.name(), r.sortOrder(), byRoom.getOrDefault(r.id(), List.of())))
                .toList();
    }
}
