package com.homepilot.simulation;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Ham sensör değerlerini dakikalık özetlere (ortalama/min/max) toplar. Yeni dakikaya geçilince
 * tamamlanan özet döndürülür. Yalnızca motor iş parçacığından kullanılır (thread-safe değildir).
 */
public class ReadingAggregator {

    public record Reading(long sensorId, Instant bucket, double avg, double min, double max) {}

    private static final class Acc {
        final Instant bucket;
        double sum;
        int count;
        double min = Double.POSITIVE_INFINITY;
        double max = Double.NEGATIVE_INFINITY;

        Acc(Instant bucket) {
            this.bucket = bucket;
        }

        void add(double v) {
            sum += v;
            count++;
            min = Math.min(min, v);
            max = Math.max(max, v);
        }

        Reading toReading(long sensorId) {
            return new Reading(sensorId, bucket, sum / count, min, max);
        }
    }

    private final Map<Long, Acc> open = new HashMap<>();

    public List<Reading> record(long sensorId, double value, Instant t) {
        Instant bucket = t.truncatedTo(ChronoUnit.MINUTES);
        Acc acc = open.get(sensorId);
        List<Reading> completed = List.of();
        if (acc != null && !acc.bucket.equals(bucket)) {
            completed = List.of(acc.toReading(sensorId));
            acc = null;
        }
        if (acc == null) {
            acc = new Acc(bucket);
            open.put(sensorId, acc);
        }
        acc.add(value);
        return completed;
    }

    /** Açık (henüz tamamlanmamış) tüm özetleri döndürür ve temizler. */
    public List<Reading> drain() {
        List<Reading> all = new ArrayList<>();
        open.forEach((id, acc) -> all.add(acc.toReading(id)));
        open.clear();
        return all;
    }
}
