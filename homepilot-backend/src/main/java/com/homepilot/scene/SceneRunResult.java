package com.homepilot.scene;

import com.homepilot.device.DeviceDto;
import java.util.List;

/** Sahne çalıştırma sonucu: uygulanan cihazlar ve uygulanamayanlar (hata mesajıyla). */
public record SceneRunResult(long sceneId, List<DeviceDto> applied, List<Failure> failed) {

    public record Failure(long deviceId, String message) {}
}
