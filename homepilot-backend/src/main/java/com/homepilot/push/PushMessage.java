package com.homepilot.push;

import com.homepilot.automation.model.Action;

/** Bir NOTIFY aksiyonunun push yükü. */
public record PushMessage(
        String title, String body, Action.Level level, long ruleId, int actionIndex) {}
