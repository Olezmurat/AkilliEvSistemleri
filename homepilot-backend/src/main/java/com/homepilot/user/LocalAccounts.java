package com.homepilot.user;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Yerel kurulumun sabit hesapları ({@code homepilot.local-accounts}). Yalnızca yerel profilde
 * tanımlanır; üretimde boştur ve hiçbir şey yapmaz.
 *
 * @param accounts evde bulunacak hesapların tamamı: listede olmayan hesaplar açılışta silinir
 */
@ConfigurationProperties("homepilot.local-accounts")
public record LocalAccounts(List<Account> accounts) {

    public LocalAccounts {
        accounts = accounts == null ? List.of() : List.copyOf(accounts);
    }

    /**
     * @param room yalnızca çocuk hesabında: kullanabileceği odanın adı
     */
    public record Account(
            String username, String password, String displayName, Role role, String room) {}
}
