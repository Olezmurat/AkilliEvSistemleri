package com.homepilot.room;

import com.homepilot.device.DeviceDto;
import com.homepilot.simulation.HomeState;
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
    private final HomeState home;

    public RoomController(RoomRepository rooms, HomeState home) {
        this.rooms = rooms;
        this.home = home;
    }

    @GetMapping
    public List<RoomDto> list() {
        Map<Long, List<DeviceDto>> byRoom = home.snapshot().stream()
                .map(DeviceDto::from)
                .collect(Collectors.groupingBy(DeviceDto::roomId));
        return rooms.findAllOrdered().stream()
                .map(r -> new RoomDto(r.id(), r.name(), r.sortOrder(), byRoom.getOrDefault(r.id(), List.of())))
                .toList();
    }
}
