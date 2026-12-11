package com.homepilot.automation;

import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Trigger;
import java.time.Instant;
import java.util.List;

/** Otomasyon kuralı. {@code lastFiredAt} simüle zamandır. */
public record Rule(
        long id,
        String name,
        boolean enabled,
        Trigger trigger,
        List<Condition> conditions,
        List<Action> actions,
        int cooldownSeconds,
        Instant lastFiredAt) {

    public Rule withLastFiredAt(Instant at) {
        return new Rule(id, name, enabled, trigger, conditions, actions, cooldownSeconds, at);
    }
}
