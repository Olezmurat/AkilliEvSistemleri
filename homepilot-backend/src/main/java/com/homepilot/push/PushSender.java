package com.homepilot.push;

/** Tek bir aboneliğe push gönderir. İstisna fırlatmaz; sonucu döner. */
public interface PushSender {

    Result send(PushSubscription sub, PushMessage msg);

    enum Result {
        SENT,
        /** Push servisi 404/410 döndü: tarayıcı aboneliği bıraktı. */
        GONE,
        FAILED
    }
}
