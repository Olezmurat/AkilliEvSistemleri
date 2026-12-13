package com.homepilot.device;

import com.homepilot.common.ApiException.ForbiddenException;
import com.homepilot.common.ApiException.NotFoundException;
import com.homepilot.user.Role;
import com.homepilot.user.User;
import com.homepilot.user.UserRepository;
import org.springframework.stereotype.Component;

/**
 * Cihaz kullanma izni. Ev sahibi ve üye her cihazı kullanır; çocuk hesabı yalnızca kendi odasındaki
 * cihazları. Oda her denetimde veritabanından okunur: ev sahibi odayı değiştirince hemen geçerli
 * olur.
 */
@Component
public class DeviceAccess {

    static final String CHILD_DENIED = "Bu cihaz senin odanda değil; ev sahibinden izin iste";

    private final UserRepository users;
    private final DeviceRepository devices;

    public DeviceAccess(UserRepository users, DeviceRepository devices) {
        this.users = users;
        this.devices = devices;
    }

    public void requireControl(User user, long deviceId) {
        if (user.role() != Role.CHILD) {
            return;
        }
        long deviceRoom =
                devices.findById(deviceId)
                        .map(Device::roomId)
                        .orElseThrow(() -> new NotFoundException("Cihaz bulunamadı"));
        Long own = users.findRoomId(user.id()).orElse(null);
        if (own == null || own != deviceRoom) {
            throw new ForbiddenException(CHILD_DENIED);
        }
    }
}
