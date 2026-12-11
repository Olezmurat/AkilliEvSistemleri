package com.homepilot.push;

import com.homepilot.automation.model.Action;

/** Bir cihazın hangi bildirimleri alacağı: yalnızca uyarılar ya da hepsi. */
public enum PushLevel {
    WARNING,
    ALL;

    public boolean accepts(Action.Level level) {
        return this == ALL || level == Action.Level.WARNING;
    }
}
