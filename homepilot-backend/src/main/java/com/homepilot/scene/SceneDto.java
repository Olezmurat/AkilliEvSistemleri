package com.homepilot.scene;

import com.homepilot.automation.model.Action;
import java.util.List;

public record SceneDto(long id, String name, int sortOrder, List<Action.DeviceCommand> actions) {

    public static SceneDto from(Scene s) {
        return new SceneDto(s.id(), s.name(), s.sortOrder(), s.actions());
    }
}
