package com.homepilot.device;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.JsonNode;

/** Cihaz komutu. {@code value} komuta göre bool, sayı, metin olabilir ya da hiç olmayabilir. */
public record CommandRequest(@NotBlank @Size(max = 40) String action, JsonNode value) {}
