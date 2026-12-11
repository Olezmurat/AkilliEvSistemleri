package com.homepilot.automation;

import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Trigger;
import java.time.Instant;
import java.util.List;

public record RuleDto(
        long id,
        String name,
        boolean enabled,
        Trigger trigger,
        List<Condition> conditions,
        List<Action> actions,
        int cooldownSeconds,
        Instant lastFiredAt) {

    public static RuleDto from(Rule r) {
        return new RuleDto(
                r.id(),
                r.name(),
                r.enabled(),
                r.trigger(),
                r.conditions(),
                r.actions(),
                r.cooldownSeconds(),
                r.lastFiredAt());
    }
}
