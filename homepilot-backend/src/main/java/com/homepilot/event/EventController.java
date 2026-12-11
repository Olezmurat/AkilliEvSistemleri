package com.homepilot.event;

import com.homepilot.common.ApiException.BadRequestException;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.device.DeviceRepository;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** "Bu lamba neden açıldı?": cihaz olaylarının en yeniden eskiye, imleçle sayfalanmış listesi. */
@RestController
@RequestMapping("/api/v1/events")
public class EventController {

    static final int DEFAULT_LIMIT = 50;
    static final int MAX_LIMIT = 100;

    private final DeviceEventRepository events;
    private final DeviceRepository devices;

    public EventController(DeviceEventRepository events, DeviceRepository devices) {
        this.events = events;
        this.devices = devices;
    }

    @GetMapping
    public EventPage list(
            @RequestParam(required = false) Long deviceId,
            @RequestParam(required = false) Long before,
            @RequestParam(defaultValue = "" + DEFAULT_LIMIT) int limit) {
        if (limit < 1 || limit > MAX_LIMIT) {
            throw new BadRequestException("Sayfa boyutu 1 ile 100 arasında olmalı");
        }
        if (deviceId != null && devices.findById(deviceId).isEmpty()) {
            throw new NotFoundException("Cihaz bulunamadı");
        }
        List<EventDto> rows = events.page(deviceId, before, limit + 1);
        if (rows.size() <= limit) {
            return new EventPage(rows, null);
        }
        List<EventDto> items = rows.subList(0, limit);
        return new EventPage(items, items.get(limit - 1).id());
    }
}
