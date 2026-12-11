package com.homepilot.demo;

import java.util.List;

/** Sunumun yedi adımı. Panel ve rehber bu listeyi kullanır (sıra ve başlıklar sabit). */
public final class DemoScenario {

    private DemoScenario() {}

    public static final List<DemoStep> STEPS =
            List.of(
                    new DemoStep(
                            "Akşam",
                            "Pano açık dursun; saat 18:00'e gelince salon ve koridor ışıkları yanar",
                            "Saat tetikleyicisi simüle saatin adım aralığına bakar; kural motoru"
                                    + " olay akışını dinler ve aksiyonları tek yazıcı iş"
                                    + " parçacığında uygular"),
                    new DemoStep(
                            "Elle kontrol",
                            "Salon Lambası parlaklığını kısın; dar penceredeki üye görünümü aynı"
                                    + " anda değişir",
                            "Komut REST ile gider, sonuç SSE ile bütün istemcilere yayılır;"
                                    + " sürüm alanı eşzamanlı yazmaları ayırır. Üye Ayarlar'ı"
                                    + " görmez: roller sunucuda denetlenir"),
                    new DemoStep(
                            "Hareket",
                            "Koridorda hareket algılanır; uyarı bildirimi gelir",
                            "Eşik tetikleyicisi yalnızca geçişte çalışır; bekleme süresi aynı"
                                    + " uyarının tekrarını engeller. İnternet varsa aynı uyarı"
                                    + " Web Push ile telefona da gider"),
                    new DemoStep(
                            "Soğuma",
                            "Salon 19 °C'nin altına iner, klima ısıtmaya geçer; Geçmiş'te 1 saat"
                                    + " aralığında Salon Sıcaklığı'nı açın",
                            "Sıcaklık modeli dış sıcaklığa, pencereye ve klimaya göre her adımda"
                                    + " hesaplanır; ölçümler dakikalık özetlenip PostgreSQL'e"
                                    + " yazılır"),
                    new DemoStep(
                            "İyi geceler",
                            "Sahneler bölümünden İyi geceler'i çalıştırın: ışıklar kapanır, kapı"
                                    + " kilitlenir",
                            "Sahne birden çok cihaz komutunu tek işlemde sırayla uygular; her"
                                    + " komut olay kaydına aktörüyle yazılır"),
                    new DemoStep(
                            "Geçmiş",
                            "Geçmiş sayfasında olay kaydına inin",
                            "Kim neyi değiştirdi: kullanıcı, sahne ve otomasyon ayrı görünür;"
                                    + " kayıtlar sayfalanır ve saklama süresi dolunca silinir"),
                    new DemoStep(
                            "Kapanış",
                            "Tema menüsünden Koyu'yu seçin",
                            "Karanlık tema renk değişkenleriyle yapılır; uygulama telefona"
                                    + " eklenebilir ve kapalıyken bildirim alır"));
}
