package com.homepilot.scene;

import com.homepilot.automation.model.Action;
import java.util.List;

public record SceneRequest(String name, List<Action.DeviceCommand> actions) {}
