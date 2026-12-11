package com.homepilot.automation;

import static org.assertj.core.api.Assertions.assertThat;

import com.homepilot.IntegrationTest;
import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Op;
import com.homepilot.automation.model.Trigger;
import com.homepilot.device.CommandRequest;
import com.homepilot.device.DeviceCommandService;
import com.homepilot.event.AutomationChangedEvent;
import com.homepilot.event.AutomationFiredEvent;
import com.homepilot.event.EventBus;
import com.homepilot.event.SensorUpdatedEvent;
import com.homepilot.sensor.Sensor;
import com.homepilot.sensor.SensorDto;
import com.homepilot.simulation.HomeState;
import com.homepilot.simulation.SimClock;
import com.homepilot.simulation.SimulationEngine;
import com.homepilot.simulation.SimulationTicker;
import com.homepilot.simulation.TestSettings;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.node.JsonNodeFactory;

class AutomationEngineTest extends IntegrationTest {

    /** 12:00 İstanbul. */
    static final Instant NOON = Instant.parse("2026-12-11T09:00:00Z");

    static final JsonNodeFactory J = JsonNodeFactory.instance;

    @Autowired RuleRepository rules;
    @Autowired EventBus bus;
    @Autowired SimClock clock;
    @Autowired SimulationEngine engine;
    @Autowired SimulationTicker ticker;
    @Autowired DeviceCommandService commands;
    @Autowired HomeState home;
    @Autowired JdbcClient jdbc;

    final List<AutomationFiredEvent> fired = new CopyOnWriteArrayList<>();
    Runnable unsubscribe;

    @BeforeEach
    void setUp() throws Exception {
        ticker.setRng(() -> 0.5);
        ticker.reset();
        ticker.updateSettings(TestSettings.settings(1, false));
        clock.set(NOON);
        jdbc.sql("delete from automation_rules where name like 'T-%'").update();
        bus.publish(new AutomationChangedEvent());
        engine.awaitIdle();
        unsubscribe =
                bus.subscribe(e -> {
                    if (e instanceof AutomationFiredEvent f) fired.add(f);
                });
    }

    @AfterEach
    void tearDown() throws Exception {
        unsubscribe.run();
        jdbc.sql("delete from automation_rules where name like 'T-%'").update();
        bus.publish(new AutomationChangedEvent());
        ticker.setRng(com.homepilot.simulation.model.Rng.system());
        ticker.updateSettings(TestSettings.settings(1, false));
        engine.awaitIdle();
    }

    long id(String table, String name) {
        return jdbc.sql("select id from " + table + " where name = :n")
                .param("n", name)
                .query(Long.class)
                .single();
    }

    long admin() {
        return jdbc.sql("select id from users where username = 'admin'").query(Long.class).single();
    }

    long createRule(
            String name,
            Trigger trigger,
            List<Condition> conditions,
            List<Action> actions,
            int cooldown)
            throws Exception {
        long ruleId =
                rules.insert(
                        new RuleRequest("T-" + name, true, trigger, conditions, actions, cooldown));
        bus.publish(new AutomationChangedEvent());
        engine.awaitIdle();
        return ruleId;
    }

    Action notify(String message) {
        return new Action.Notify(message, Action.Level.INFO);
    }

    /** Sensör değerini simülasyon yayınlamış gibi bildirir. */
    void sensorChanges(String name, double value) throws Exception {
        Sensor s =
                home.sensors().stream()
                        .filter(x -> x.name().equals(name))
                        .findFirst()
                        .orElseThrow();
        Sensor next = s.withValue(value, clock.now());
        engine.submit(
                        () -> {
                            home.putSensor(next);
                            bus.publish(new SensorUpdatedEvent(SensorDto.from(next)));
                            return null;
                        })
                .get();
        engine.awaitIdle();
    }

    void command(String device, String action, tools.jackson.databind.JsonNode value)
            throws Exception {
        commands.execute(id("devices", device), new CommandRequest(action, value), admin());
        engine.awaitIdle();
    }

    List<String> messages() {
        return fired.stream().map(AutomationFiredEvent::message).toList();
    }

    Trigger mutfakAbove(double v) {
        return new Trigger.SensorThreshold(id("sensors", "Mutfak Sıcaklığı"), Op.GT, v);
    }

    @Test
    void thresholdRuleFiresOnceOnCrossing() throws Exception {
        sensorChanges("Mutfak Sıcaklığı", 21);
        createRule("eşik", mutfakAbove(26), List.of(), List.of(notify("sıcak")), 0);

        sensorChanges("Mutfak Sıcaklığı", 25);
        sensorChanges("Mutfak Sıcaklığı", 27);
        sensorChanges("Mutfak Sıcaklığı", 28);
        assertThat(messages()).containsExactly("sıcak");

        sensorChanges("Mutfak Sıcaklığı", 24);
        sensorChanges("Mutfak Sıcaklığı", 26.5);
        assertThat(messages()).containsExactly("sıcak", "sıcak");
    }

    @Test
    void cooldownSuppressesRefire() throws Exception {
        sensorChanges("Mutfak Sıcaklığı", 21);
        createRule("bekleme", mutfakAbove(26), List.of(), List.of(notify("sıcak")), 600);

        sensorChanges("Mutfak Sıcaklığı", 27);
        sensorChanges("Mutfak Sıcaklığı", 24);
        sensorChanges("Mutfak Sıcaklığı", 27);
        assertThat(messages()).hasSize(1);

        clock.set(NOON.plusSeconds(601));
        sensorChanges("Mutfak Sıcaklığı", 24);
        sensorChanges("Mutfak Sıcaklığı", 27);
        assertThat(messages()).hasSize(2);
        assertThat(rules.findById(fired.getFirst().ruleId()).orElseThrow().lastFiredAt())
                .isEqualTo(NOON.plusSeconds(601));
    }

    @Test
    void conditionsGateFiring() throws Exception {
        sensorChanges("Mutfak Sıcaklığı", 21);
        createRule(
                "gece",
                mutfakAbove(26),
                List.of(new Condition.TimeRange("22:00", "06:00")),
                List.of(notify("gece")),
                0);
        createRule(
                "kilitli",
                mutfakAbove(26),
                List.of(
                        new Condition.DeviceState(
                                id("devices", "Giriş Kapısı Kilidi"),
                                "locked",
                                J.booleanNode(true))),
                List.of(notify("kilitli")),
                0);

        sensorChanges("Mutfak Sıcaklığı", 27); // 12:00: gece kuralı sağlanmaz
        assertThat(messages()).containsExactly("kilitli");
    }

    @Test
    void chainStopsAtDepthThree() throws Exception {
        long lamp = id("devices", "Salon Lambası");
        command("Salon Lambası", "SET_POWER", J.booleanNode(false));
        createRule(
                "kapat",
                new Trigger.DeviceState(lamp, "on", J.booleanNode(true)),
                List.of(),
                List.of(new Action.DeviceCommand(lamp, "SET_POWER", J.booleanNode(false))),
                0);
        createRule(
                "aç",
                new Trigger.DeviceState(lamp, "on", J.booleanNode(false)),
                List.of(),
                List.of(new Action.DeviceCommand(lamp, "SET_POWER", J.booleanNode(true))),
                0);
        long before = automationEvents();

        command("Salon Lambası", "SET_POWER", J.booleanNode(true)); // derinlik 1

        // kapat (1) → aç (2) → kapat (3) → [derinlik 4 değerlendirilmez]
        assertThat(fired).hasSize(3);
        assertThat(automationEvents() - before).isEqualTo(3);
        assertThat(home.get(lamp).orElseThrow().state().get("on").asBoolean()).isFalse();
    }

    long automationEvents() {
        return jdbc.sql("select count(*) from device_events where actor_type = 'AUTOMATION'")
                .query(Long.class)
                .single();
    }

    @Test
    void timeTriggerFiresOnceWithinTickWindow() throws Exception {
        createRule("saat", new Trigger.Time("12:03", null), List.of(), List.of(notify("12:03")), 0);
        ticker.updateSettings(TestSettings.settings(60, false)); // tick = 5 simüle dakika

        ticker.runTick(); // (12:00, 12:05]
        engine.awaitIdle();
        ticker.runTick(); // (12:05, 12:10]
        engine.awaitIdle();

        assertThat(messages()).containsExactly("12:03");
    }

    @Test
    void timeRuleConditionsUseTriggerTimeNotTickEnd() throws Exception {
        // 60x: tick (12:00, 12:05] biter; kural 12:03'te, koşul aralığı 12:04'te bitiyor
        createRule(
                "saat-koşul",
                new Trigger.Time("12:03", null),
                List.of(new Condition.TimeRange("11:00", "12:04")),
                List.of(notify("aralıkta")),
                0);
        ticker.updateSettings(TestSettings.settings(60, false));

        ticker.runTick();
        engine.awaitIdle();

        assertThat(messages()).containsExactly("aralıkta");
    }

    @Test
    void failingActionDoesNotStopOthers() throws Exception {
        // doğrulamayı atlayarak doğrudan kaydedilmiş bozuk aksiyon: lambaya SET_MODE
        sensorChanges("Mutfak Sıcaklığı", 21);
        createRule(
                "bozuk",
                mutfakAbove(26),
                List.of(),
                List.of(
                        new Action.DeviceCommand(
                                id("devices", "Mutfak Lambası"), "SET_MODE", J.stringNode("COOL")),
                        notify("yine de")),
                0);

        sensorChanges("Mutfak Sıcaklığı", 27);

        assertThat(messages()).containsExactly("yine de");
    }

    @Test
    void disabledOrEditedRuleUsesLatestVersion() throws Exception {
        sensorChanges("Mutfak Sıcaklığı", 21);
        long ruleId = createRule("sürüm", mutfakAbove(26), List.of(), List.of(notify("v1")), 0);
        rules.update(
                ruleId,
                new RuleRequest(
                        "T-sürüm", true, mutfakAbove(26), List.of(), List.of(notify("v2")), 0));
        bus.publish(new AutomationChangedEvent());
        engine.awaitIdle();

        sensorChanges("Mutfak Sıcaklığı", 27);
        assertThat(messages()).containsExactly("v2");

        rules.setEnabled(ruleId, false);
        bus.publish(new AutomationChangedEvent());
        engine.awaitIdle();
        sensorChanges("Mutfak Sıcaklığı", 24);
        sensorChanges("Mutfak Sıcaklığı", 27);
        assertThat(messages()).containsExactly("v2");
    }

    @Test
    void deviceStateRuleWorksWhilePaused() throws Exception {
        long lamp = id("devices", "Banyo Lambası");
        command("Banyo Lambası", "SET_POWER", J.booleanNode(false));
        createRule(
                "banyo",
                new Trigger.DeviceState(lamp, "on", J.booleanNode(true)),
                List.of(),
                List.of(notify("banyo açık")),
                0);
        createRule("saat", new Trigger.Time("12:00", null), List.of(), List.of(notify("saat")), 0);
        ticker.updateSettings(TestSettings.settings(60, true));

        ticker.runTick();
        command("Banyo Lambası", "SET_POWER", J.booleanNode(true));

        assertThat(messages()).containsExactly("banyo açık");
        command("Banyo Lambası", "SET_POWER", J.booleanNode(false));
    }

    @Test
    void notifyCarriesActionIndex() throws Exception {
        long lamp = id("devices", "Koridor Lambası");
        sensorChanges("Mutfak Sıcaklığı", 21);
        createRule(
                "sıra",
                mutfakAbove(26),
                List.of(),
                List.of(
                        notify("ilk"),
                        new Action.DeviceCommand(lamp, "SET_POWER", J.booleanNode(true)),
                        new Action.Notify("son", Action.Level.WARNING)),
                0);

        sensorChanges("Mutfak Sıcaklığı", 27);

        assertThat(fired)
                .extracting(AutomationFiredEvent::message, AutomationFiredEvent::actionIndex)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("ilk", 0),
                        org.assertj.core.groups.Tuple.tuple("son", 2));
    }

    @Test
    void firingPublishesAutomationFiredAndLogsActor() throws Exception {
        long lamp = id("devices", "Koridor Lambası");
        command("Koridor Lambası", "SET_POWER", J.booleanNode(false));
        sensorChanges("Mutfak Sıcaklığı", 21);
        long ruleId =
                createRule(
                        "koridor",
                        mutfakAbove(26),
                        List.of(),
                        List.of(new Action.DeviceCommand(lamp, "SET_POWER", J.booleanNode(true))),
                        0);

        sensorChanges("Mutfak Sıcaklığı", 27);

        assertThat(fired)
                .singleElement()
                .satisfies(f -> {
                    assertThat(f.ruleId()).isEqualTo(ruleId);
                    assertThat(f.ruleName()).isEqualTo("T-koridor");
                    assertThat(f.message()).isNull();
                    assertThat(f.actionIndex()).isEqualTo(-1);
                    assertThat(f.firedAt()).isEqualTo(NOON);
                });
        var last =
                jdbc.sql(
                                "select actor_type, actor_id from device_events where device_id = :d order by id desc limit 1")
                        .param("d", lamp)
                        .query((rs, n) -> rs.getString(1) + ":" + rs.getLong(2))
                        .single();
        assertThat(last).isEqualTo("AUTOMATION:" + ruleId);
        assertThat(home.get(lamp).orElseThrow().state().get("on").asBoolean()).isTrue();
        command("Koridor Lambası", "SET_POWER", J.booleanNode(false));
    }
}
