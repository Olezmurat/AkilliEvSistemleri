package com.homepilot.device;

import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.simulation.HomeState;
import com.homepilot.user.User;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/devices")
public class DeviceController {

    private final HomeState home;
    private final DeviceCommandService commands;
    private final DeviceAccess access;

    public DeviceController(HomeState home, DeviceCommandService commands, DeviceAccess access) {
        this.home = home;
        this.commands = commands;
        this.access = access;
    }

    @GetMapping
    public List<DeviceDto> list(@RequestParam(required = false) Long roomId) {
        return home.snapshot().stream()
                .filter(d -> roomId == null || d.roomId() == roomId)
                .map(DeviceDto::from)
                .toList();
    }

    @GetMapping("/{id}")
    public DeviceDto get(@PathVariable long id) {
        return home.get(id)
                .map(DeviceDto::from)
                .orElseThrow(() -> new NotFoundException("Cihaz bulunamadı"));
    }

    @PostMapping("/{id}/commands")
    public DeviceDto command(
            @PathVariable long id,
            @Valid @RequestBody CommandRequest cmd,
            @AuthenticationPrincipal User user) {
        access.requireControl(user, id, cmd);
        return commands.execute(id, cmd, user.id());
    }
}
