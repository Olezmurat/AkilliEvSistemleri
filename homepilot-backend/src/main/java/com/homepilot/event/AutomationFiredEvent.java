package com.homepilot.event;

import com.homepilot.automation.model.Action;
import java.time.Instant;

/**
 * Bir kural çalıştı. {@code message}/{@code level} yalnızca NOTIFY aksiyonu varsa dolu. {@code
 * firedAt} simüle zamandır.
 */
public record AutomationFiredEvent(
        long ruleId, String ruleName, Instant firedAt, String message, Action.Level level) {}
