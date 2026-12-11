package com.homepilot.scene;

import com.homepilot.automation.model.Action;
import java.util.List;

/** Tek dokunuşla uygulanan cihaz komutları. Aksiyonlar yalnızca DEVICE_COMMAND'dır. */
public record Scene(long id, String name, int sortOrder, List<Action.DeviceCommand> actions) {}
