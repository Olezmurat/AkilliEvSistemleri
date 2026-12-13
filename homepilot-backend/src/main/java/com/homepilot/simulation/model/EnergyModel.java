package com.homepilot.simulation.model;

import com.homepilot.device.Device;
import com.homepilot.simulation.model.RoomClimateModel.ThermostatSetting;
import java.util.List;
import java.util.Map;

/** Evin anlık toplam güç tüketimi (W). */
public final class EnergyModel {

    static final double BASE_LOAD_W = 80; // buzdolabı, modem vb.
    static final double LIGHT_MAX_W = 10;
    static final double HVAC_RUNNING_W = 1200;
    static final double HVAC_IDLE_W = 50;
    static final double OVEN_HEATING_W = 2000;
    static final double OVEN_HOLDING_W = 600;
    static final double WASHER_RUNNING_W = 1200;
    static final double FAN_STEP_W = 15;
    static final double VACUUM_CHARGING_W = 30;

    private EnergyModel() {}

    /**
     * @param roomTemps oda kimliği → oda sıcaklığı (klimanın çalışıp çalışmadığını belirlemek için)
     */
    public static double totalWatts(List<Device> devices, Map<Long, Double> roomTemps) {
        double total = BASE_LOAD_W;
        for (Device d : devices) {
            var s = d.state();
            total +=
                    switch (d.type()) {
                        case LIGHT ->
                                s.path("on").asBoolean(false)
                                        ? LIGHT_MAX_W * s.path("brightness").asDouble(0) / 100
                                        : 0;
                        case PLUG ->
                                s.path("on").asBoolean(false) ? s.path("nominalW").asDouble(0) : 0;
                        case THERMOSTAT -> {
                            ThermostatSetting setting = thermostatSetting(d);
                            if ("OFF".equals(setting.mode())) {
                                yield 0;
                            }
                            Double temp = roomTemps.get(d.roomId());
                            yield temp != null && RoomClimateModel.isHvacActive(temp, setting)
                                    ? HVAC_RUNNING_W
                                    : HVAC_IDLE_W;
                        }
                        case OVEN ->
                                !s.path("on").asBoolean(false)
                                        ? 0
                                        : s.path("currentTemp").asDouble(0)
                                                        < s.path("targetTemp").asDouble(0) - 2
                                                ? OVEN_HEATING_W
                                                : OVEN_HOLDING_W;
                        case WASHER -> s.path("running").asBoolean(false) ? WASHER_RUNNING_W : 0;
                        case FAN ->
                                s.path("on").asBoolean(false)
                                        ? FAN_STEP_W * s.path("speed").asInt(1)
                                        : 0;
                        case VACUUM ->
                                "DOCKED".equals(s.path("status").asString(""))
                                                && s.path("battery").asInt(100) < 100
                                        ? VACUUM_CHARGING_W
                                        : 0;
                        case CURTAIN, LOCK -> 0;
                    };
        }
        return total;
    }

    public static ThermostatSetting thermostatSetting(Device thermostat) {
        return new ThermostatSetting(
                thermostat.state().path("mode").asString("OFF"),
                thermostat.state().path("targetTemp").asDouble(22));
    }
}
