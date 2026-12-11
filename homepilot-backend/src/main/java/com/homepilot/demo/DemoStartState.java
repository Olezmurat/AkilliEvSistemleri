package com.homepilot.demo;

import java.util.Map;

/**
 * Sunumun başlangıç durumu: örnek evin (V2 cihazları, V3 sensörleri) ilk değerleri. {@code
 * DemoStartStateTest} bunları boş veritabanıyla karşılaştırır; kopya kayarsa test düşer.
 */
public final class DemoStartState {

    private DemoStartState() {}

    public static final Map<String, String> DEVICES =
            Map.ofEntries(
                    Map.entry("Salon Lambası", "{\"on\":false,\"brightness\":80}"),
                    Map.entry("Salon Kliması", "{\"mode\":\"OFF\",\"targetTemp\":22.0}"),
                    Map.entry("Salon Perdesi", "{\"position\":0}"),
                    Map.entry("TV Prizi", "{\"on\":false,\"powerW\":0,\"nominalW\":120}"),
                    Map.entry("Mutfak Lambası", "{\"on\":false,\"brightness\":80}"),
                    Map.entry(
                            "Kahve Makinesi Prizi",
                            "{\"on\":false,\"powerW\":0,\"nominalW\":1000}"),
                    Map.entry("Yatak Odası Lambası", "{\"on\":false,\"brightness\":80}"),
                    Map.entry("Yatak Odası Kliması", "{\"mode\":\"OFF\",\"targetTemp\":22.0}"),
                    Map.entry("Yatak Odası Perdesi", "{\"position\":0}"),
                    Map.entry("Banyo Lambası", "{\"on\":false,\"brightness\":80}"),
                    Map.entry("Koridor Lambası", "{\"on\":false,\"brightness\":80}"),
                    Map.entry("Giriş Kapısı Kilidi", "{\"locked\":true}"));

    public static final Map<String, Double> SENSORS =
            Map.ofEntries(
                    Map.entry("Salon Sıcaklığı", 21.5),
                    Map.entry("Salon Nemi", 45.0),
                    Map.entry("Salon Hareket", 0.0),
                    Map.entry("Salon Penceresi", 0.0),
                    Map.entry("Mutfak Sıcaklığı", 21.0),
                    Map.entry("Mutfak Hareket", 0.0),
                    Map.entry("Yatak Odası Sıcaklığı", 20.5),
                    Map.entry("Yatak Odası Nemi", 45.0),
                    Map.entry("Yatak Odası Hareket", 0.0),
                    Map.entry("Yatak Odası Penceresi", 0.0),
                    Map.entry("Banyo Sıcaklığı", 22.0),
                    Map.entry("Banyo Nemi", 55.0),
                    Map.entry("Koridor Hareket", 0.0),
                    Map.entry("Giriş Kapısı", 0.0),
                    Map.entry("Dış Sıcaklık", 8.0),
                    Map.entry("Toplam Güç", 80.0));
}
