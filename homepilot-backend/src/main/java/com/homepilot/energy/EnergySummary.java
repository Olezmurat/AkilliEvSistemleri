package com.homepilot.energy;

import java.time.Instant;
import java.util.List;

public record EnergySummary(String period, double totalKwh, List<Bucket> buckets) {

    public record Bucket(Instant start, double kwh) {}
}
