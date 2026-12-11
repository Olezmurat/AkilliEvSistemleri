package com.homepilot.automation;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.homepilot.automation.model.Action;
import com.homepilot.automation.model.Condition;
import com.homepilot.automation.model.Trigger;
import java.util.List;

/**
 * Kural oluşturma/güncelleme gövdesi. {@code enabled} verilmezse true. Doğrulama: {@link
 * RuleValidator}.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RuleRequest(
        String name,
        Boolean enabled,
        Trigger trigger,
        List<Condition> conditions,
        List<Action> actions,
        Integer cooldownSeconds) {

    public List<Condition> conditionsOrEmpty() {
        return conditions == null ? List.of() : conditions;
    }
}
