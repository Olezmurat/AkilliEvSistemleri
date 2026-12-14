package com.homepilot.device;

import com.homepilot.common.ApiException.ForbiddenException;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.event.ActorType;
import com.homepilot.event.DeviceEventRepository;
import com.homepilot.user.Role;
import com.homepilot.user.User;
import com.homepilot.user.UserRepository;
import org.springframework.stereotype.Component;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * Cihaz kullanma izni. Ev sahibi ve üye her cihazı kullanır; çocuk hesabı yalnızca kendi odasındaki
 * cihazları. Oda her denetimde veritabanından okunur: ev sahibi odayı değiştirince hemen geçerli
 * olur. Reddedilen denemeler olay geçmişine {@code ACCESS_DENIED} olarak yazılır ("Ece salon
 * ışığını açmaya çalıştı").
 */
@Component
public class DeviceAccess {

    static final String CHILD_DENIED = "Bu cihaz senin odanda değil; ev sahibinden izin iste";
    public static final String DENIED_ACTION = "ACCESS_DENIED";

    private final UserRepository users;
    private final DeviceRepository devices;
    private final DeviceEventRepository events;

    public DeviceAccess(
            UserRepository users, DeviceRepository devices, DeviceEventRepository events) {
        this.users = users;
        this.devices = devices;
        this.events = events;
    }

    public void requireControl(User user, long deviceId, CommandRequest attempted) {
        if (user.role() != Role.CHILD) {
            return;
        }
        long deviceRoom =
                devices.findById(deviceId)
                        .map(Device::roomId)
                        .orElseThrow(() -> new NotFoundException("Cihaz bulunamadı"));
        Long own = users.findRoomId(user.id()).orElse(null);
        if (own == null || own != deviceRoom) {
            ObjectNode payload = JsonNodeFactory.instance.objectNode();
            payload.put("action", attempted.action());
            payload.set("value", attempted.value());
            events.insert(deviceId, ActorType.USER, user.id(), DENIED_ACTION, payload);
            throw new ForbiddenException(CHILD_DENIED);
        }
    }
}
