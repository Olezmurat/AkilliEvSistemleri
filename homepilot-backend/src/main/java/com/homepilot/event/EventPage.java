package com.homepilot.event;

import java.util.List;

/**
 * @param nextBefore sonraki sayfa için {@code before} değeri; başka sayfa yoksa null
 */
public record EventPage(List<EventDto> items, Long nextBefore) {}
