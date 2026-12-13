package com.homepilot.user;

public enum Role {
    OWNER,
    MEMBER,
    /** Yalnızca kendi odasındaki cihazları kullanır; evin geri kalanını görür, değiştiremez. */
    CHILD
}
