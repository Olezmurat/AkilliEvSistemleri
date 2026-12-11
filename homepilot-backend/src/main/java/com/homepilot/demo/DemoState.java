package com.homepilot.demo;

import java.util.List;

/**
 * Sunum durumu. {@code step} hazırlıktan sonra 0, ardından uygulanan son adım (1–7); {@code
 * running} 4. adımın arka plan dizisi sürerken doğrudur.
 */
public record DemoState(boolean active, int step, boolean running, List<DemoStep> steps) {}
