package com.homepilot.push;

public record PushSubscription(
        long id, long userId, String endpoint, String p256dh, String auth, PushLevel level) {}
