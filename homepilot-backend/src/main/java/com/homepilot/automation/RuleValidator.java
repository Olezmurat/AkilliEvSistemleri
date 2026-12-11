package com.homepilot.automation;

import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Trigger;
import com.homepilot.common.ApiException.BadRequestException;
import com.homepilot.device.CommandRequest;
import com.homepilot.device.CommandValidator;
import com.homepilot.device.Device;
import com.homepilot.scene.SceneRepository;
import com.homepilot.simulation.HomeState;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import org.springframework.stereotype.Component;

/** Kural ve sahne gövdelerini doğrular; ilk hatada Türkçe mesajla 400 verir. */
@Component
public class RuleValidator {

    static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final HomeState home;
    private final CommandValidator commands;
    private final SceneRepository scenes;

    public RuleValidator(HomeState home, CommandValidator commands, SceneRepository scenes) {
        this.home = home;
        this.commands = commands;
        this.scenes = scenes;
    }

    public void validate(RuleRequest r) {
        name(r.name());
        if (r.cooldownSeconds() == null
                || r.cooldownSeconds() < 0
                || r.cooldownSeconds() > 86_400) {
            throw new BadRequestException("Bekleme süresi 0 ile 86400 saniye arasında olmalı");
        }
        if (r.trigger() == null) {
            throw new BadRequestException("Tetikleyici gerekli");
        }
        switch (r.trigger()) {
            case Trigger.SensorThreshold t -> {
                sensor(t.sensorId());
                required(t.op());
            }
            case Trigger.DeviceState t -> {
                device(t.deviceId());
                field(t.field());
            }
            case Trigger.Time t -> time(t.at());
        }
        List<Condition> conditions = r.conditionsOrEmpty();
        if (conditions.size() > 10) {
            throw new BadRequestException("En fazla 10 koşul olabilir");
        }
        for (Condition c : conditions) {
            switch (c) {
                case null -> throw new BadRequestException("Geçersiz koşul");
                case Condition.TimeRange tr -> {
                    time(tr.from());
                    time(tr.to());
                }
                case Condition.DeviceState d -> {
                    device(d.deviceId());
                    field(d.field());
                }
                case Condition.SensorCompare s -> {
                    sensor(s.sensorId());
                    required(s.op());
                }
            }
        }
        if (r.actions() == null || r.actions().isEmpty() || r.actions().size() > 10) {
            throw new BadRequestException("En az 1, en fazla 10 aksiyon olmalı");
        }
        for (Action a : r.actions()) {
            switch (a) {
                case null -> throw new BadRequestException("Geçersiz aksiyon");
                case Action.DeviceCommand dc -> deviceCommand(dc);
                case Action.RunScene rs -> {
                    if (!scenes.exists(rs.sceneId())) {
                        throw new BadRequestException("Sahne bulunamadı: " + rs.sceneId());
                    }
                }
                case Action.Notify n -> {
                    if (n.message() == null
                            || n.message().isBlank()
                            || n.message().length() > 200) {
                        throw new BadRequestException(
                                "Bildirim mesajı 1 ile 200 karakter arasında olmalı");
                    }
                    required(n.level());
                }
            }
        }
    }

    /** Sahne adı ve komutları (1–20 DEVICE_COMMAND). */
    public void validateScene(String name, List<Action.DeviceCommand> actions) {
        name(name);
        if (actions == null || actions.isEmpty() || actions.size() > 20) {
            throw new BadRequestException("En az 1, en fazla 20 komut olmalı");
        }
        actions.forEach(this::deviceCommand);
    }

    public void deviceCommand(Action.DeviceCommand dc) {
        if (dc == null || dc.action() == null || dc.action().isBlank()) {
            throw new BadRequestException("Geçersiz aksiyon");
        }
        Device d = device(dc.deviceId());
        // Komutu cihazın şimdiki durumuna kuru çalıştırarak doğrula (durum değişmez).
        commands.apply(d.type(), d.state(), new CommandRequest(dc.action(), dc.value()));
    }

    static void name(String name) {
        if (name == null || name.isBlank() || name.strip().length() > 100) {
            throw new BadRequestException("Ad 1 ile 100 karakter arasında olmalı");
        }
    }

    static LocalTime time(String hhmm) {
        try {
            if (hhmm == null || hhmm.length() != 5) {
                throw new DateTimeParseException("", "", 0);
            }
            return LocalTime.parse(hhmm, HH_MM);
        } catch (DateTimeParseException e) {
            throw new BadRequestException("Saat SS:dd biçiminde olmalı");
        }
    }

    private void sensor(long id) {
        home.sensor(id).orElseThrow(() -> new BadRequestException("Sensör bulunamadı: " + id));
    }

    private Device device(long id) {
        return home.get(id).orElseThrow(() -> new BadRequestException("Cihaz bulunamadı: " + id));
    }

    private static void field(String field) {
        if (field == null || field.isBlank()) {
            throw new BadRequestException("Cihaz alanı gerekli");
        }
    }

    private static void required(Object o) {
        if (o == null) {
            throw new BadRequestException("Eksik alan");
        }
    }
}
