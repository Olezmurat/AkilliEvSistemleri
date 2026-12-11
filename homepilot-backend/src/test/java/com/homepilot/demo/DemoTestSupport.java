package com.homepilot.demo;

import com.homepilot.simulation.SimulationTicker;
import com.homepilot.simulation.TestSettings;
import com.homepilot.simulation.model.Rng;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Sunum testlerinin ortak yardımcıları. */
final class DemoTestSupport {

    private DemoTestSupport() {}

    static long sensorId(JdbcClient jdbc, String name) {
        return jdbc.sql("select id from sensors where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    static double sensorValue(JdbcClient jdbc, String name) {
        return jdbc.sql("select last_value from sensors where name = :n")
                .param("n", name)
                .query(Double.class)
                .single();
    }

    static boolean deviceOn(JdbcClient jdbc, String name) {
        return jdbc.sql("select (state->>'on')::boolean from devices where name = :n")
                .param("n", name)
                .query(Boolean.class)
                .single();
    }

    static String deviceField(JdbcClient jdbc, String name, String field) {
        return jdbc.sql("select state->>:f from devices where name = :n")
                .param("f", field)
                .param("n", name)
                .query(String.class)
                .single();
    }

    static List<String> enabledRules(JdbcClient jdbc) {
        return jdbc.sql("select name from automation_rules where enabled")
                .query(String.class)
                .list();
    }

    /** Sunumdan önceki "dağınık" ev: lamba açık, salon soğuk, örnek bir kural açık. */
    static void disturb(
            JdbcClient jdbc,
            SimulationTicker ticker,
            com.homepilot.device.DeviceCommandService commands)
            throws Exception {
        long lamp =
                jdbc.sql("select id from devices where name = 'Salon Lambası'")
                        .query(Long.class)
                        .single();
        long admin =
                jdbc.sql("select id from users where username = 'admin'")
                        .query(Long.class)
                        .single();
        commands.execute(
                lamp,
                new com.homepilot.device.CommandRequest(
                        "SET_POWER",
                        tools.jackson.databind.node.JsonNodeFactory.instance.booleanNode(true)),
                admin);
        jdbc.sql("update automation_rules set enabled = true where name = 'Kapı açıldı'").update();
        ticker.setSensorValue(sensorId(jdbc, "Salon Sıcaklığı"), 17.0);
    }

    static void cleanUp(DemoService demo, JdbcClient jdbc, SimulationTicker ticker)
            throws Exception {
        demo.stop();
        jdbc.sql("delete from automation_rules where name like 'Sunum: %'").update();
        ticker.setRng(Rng.system());
        ticker.updateSettings(TestSettings.settings(1, false));
    }
}
