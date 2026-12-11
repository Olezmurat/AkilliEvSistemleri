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
