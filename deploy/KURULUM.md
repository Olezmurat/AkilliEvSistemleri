# HomePilot sunucu kurulumu

Tek bir ev için hazırlanmıştır. 1 vCPU ve 1 GB bellekli bir Linux sunucu (Ubuntu 24.04 veya Debian 12) yeterlidir.
Uygulama yalnızca `127.0.0.1:8080`'i dinler. Dışarıya HTTPS ile Caddy açılır ve sertifikayı kendisi alır.

Bu klasördeki dosyalar:

| Dosya | Sunucudaki yeri |
|---|---|
| `Caddyfile` | `/etc/caddy/Caddyfile` |
| (alan adı) | `/etc/caddy/homepilot-domain.env` |
| `homepilot.service` | `/etc/systemd/system/homepilot.service` |
| `../.env.example` | `/etc/homepilot/homepilot.env` (doldurulmuş hâli) |

## 1. Java 25, PostgreSQL 17 ve Caddy

```bash
sudo apt update
sudo apt install -y curl gnupg ca-certificates apt-transport-https debian-keyring debian-archive-keyring

# Java 25 (Eclipse Temurin)
curl -fsSL https://packages.adoptium.net/artifactory/api/gpg/key/public | sudo gpg --dearmor -o /usr/share/keyrings/adoptium.gpg
echo "deb [signed-by=/usr/share/keyrings/adoptium.gpg] https://packages.adoptium.net/artifactory/deb $(. /etc/os-release && echo $VERSION_CODENAME) main" \
  | sudo tee /etc/apt/sources.list.d/adoptium.list
# PostgreSQL 17 (PGDG deposu)
sudo install -d /usr/share/postgresql-common/pgdg
sudo curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(. /etc/os-release && echo $VERSION_CODENAME)-pgdg main" \
  | sudo tee /etc/apt/sources.list.d/pgdg.list
# Caddy
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt | sudo tee /etc/apt/sources.list.d/caddy-stable.list

sudo apt update
sudo apt install -y temurin-25-jre postgresql-17 caddy
java -version   # 25 görünmeli
```

## 2. Veritabanı ve kullanıcı

Şifreyi kendiniz üretin (ör. `openssl rand -base64 24`) ve bir sonraki adımda kullanmak üzere saklayın.

```bash
sudo -u postgres psql -c "CREATE USER homepilot WITH PASSWORD 'GÜÇLÜ-BİR-ŞİFRE';"
sudo -u postgres psql -c "CREATE DATABASE homepilot OWNER homepilot;"
```

Tablolar uygulama ilk açıldığında Flyway tarafından oluşturulur.

Uygulamayı çalıştıracak sistem kullanıcısı ve klasörler:

```bash
sudo useradd --system --home /opt/homepilot --shell /usr/sbin/nologin homepilot
sudo install -d -o homepilot -g homepilot /opt/homepilot /var/log/homepilot
sudo install -d -m 750 -o root -g homepilot /etc/homepilot
```

## 3. Ortam dosyası

Önce kurulum dosyalarını kendi bilgisayarınızdan (deponun kök klasöründen) sunucuya kopyalayın. Bu ve sonraki adımlardaki `sudo cp` komutları sunucuda bu klasörün içinde çalıştırılır:

```bash
ssh sunucu mkdir -p /tmp/homepilot-deploy
scp .env.example deploy/homepilot.service deploy/Caddyfile sunucu:/tmp/homepilot-deploy/
```

Sunucuda:

```bash
cd /tmp/homepilot-deploy
```


`.env.example`'ı `/etc/homepilot/homepilot.env` olarak kopyalayıp gerçek değerlerle doldurun:

```bash
sudo cp .env.example /etc/homepilot/homepilot.env
sudo nano /etc/homepilot/homepilot.env
sudo chown root:homepilot /etc/homepilot/homepilot.env
sudo chmod 640 /etc/homepilot/homepilot.env
```

- `SPRING_PROFILES_ACTIVE=prod` olarak kalmalı.
- `HOMEPILOT_DOMAIN`: evinizin alan adı, ör. `ev.ornek.com`. Uygulama bunu kullanmaz; aynı değeri aşağıda Caddy'nin dosyasına yazın.
- `DB_PASSWORD`: 2. adımda belirlediğiniz şifre.
- `HOMEPILOT_ADMIN_PASSWORD`: en az 10 karakter. Bu hesap yalnızca hiç kullanıcı yokken, ilk açılışta oluşturulur. Girişten sonra şifreyi **Ayarlar → Kullanıcılar**'dan değiştirebilirsiniz.

Caddy yalnızca alan adını bilmelidir. Veritabanı ve admin şifreleri internete açık vekilin ortamına girmesin diye ona ayrı, tek satırlık bir dosya verin:

```bash
echo "HOMEPILOT_DOMAIN=ev.ornek.com" | sudo tee /etc/caddy/homepilot-domain.env
sudo systemctl edit caddy
# açılan dosyaya şu iki satırı yazın:
# [Service]
# EnvironmentFile=/etc/caddy/homepilot-domain.env
```

İlk girişten sonra `HOMEPILOT_ADMIN_PASSWORD` satırını `homepilot.env`'den silebilirsiniz. Bu değer yalnızca hiç kullanıcı yokken okunur.

## 4. JAR'ı derleme ve kopyalama

Kendi bilgisayarınızda (JDK 25 ve Node.js LTS kurulu olmalı):

```bash
cd homepilot-backend
./mvnw -B -Pwith-frontend package -DskipTests
scp target/homepilot-backend-*.jar sunucu:/tmp/homepilot.jar
```

GitHub'a gönderildiğinde CI'daki `package` işi aynı JAR'ı `homepilot-jar` adıyla da üretir.

Sunucuda:

```bash
sudo install -o homepilot -g homepilot -m 640 /tmp/homepilot.jar /opt/homepilot/homepilot.jar
```

## 5. systemd ile başlatma

```bash
sudo cp homepilot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now homepilot
sudo journalctl -u homepilot -f     # loglar JSON biçimindedir
```

"İlk OWNER hesabı oluşturuldu" satırı ve `Started HomePilotApplication` görülmelidir.

## 6. DNS ve otomatik sertifika

1. Alan adınız için bir `A` kaydı (IPv6 varsa `AAAA` da) oluşturup sunucunun IP adresine yönlendirin.
2. Güvenlik duvarında yalnızca 22, 80 ve 443 açık olsun. 8080 dışarıya açılmamalıdır.

   ```bash
   sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
   ```

3. Caddy yapılandırmasını yerleştirin:

   ```bash
   sudo cp Caddyfile /etc/caddy/Caddyfile
   sudo systemctl restart caddy
   sudo journalctl -u caddy -f      # "certificate obtained successfully" beklenir
   ```

`https://ALAN-ADINIZ` adresini açıp ev sahibi hesabıyla giriş yapın.

## 7. Güncelleme ve yedekleme

Güncelleme için 4. adımdaki gibi yeni JAR'ı kopyalayın ve uygulamayı yeniden başlatın. Veritabanı değişiklikleri açılışta kendiliğinden uygulanır.

```bash
sudo install -o homepilot -g homepilot -m 640 /tmp/homepilot.jar /opt/homepilot/homepilot.jar
sudo systemctl restart homepilot
```

Yedekleme için her gece bir `pg_dump` alın ve son 14 günü saklayın:

```bash
sudo install -d -o postgres -g postgres -m 700 /var/backups/homepilot
sudo tee /etc/cron.d/homepilot-backup > /dev/null <<'CRON'
15 3 * * * postgres pg_dump -Fc homepilot > /var/backups/homepilot/homepilot-$(date +\%F).dump && find /var/backups/homepilot -name '*.dump' -mtime +14 -delete
CRON
```

Geri yüklemek için:

```bash
sudo systemctl stop homepilot
sudo -u postgres pg_restore --clean --if-exists -d homepilot /var/backups/homepilot/homepilot-TARIH.dump
sudo systemctl start homepilot
```

Yedekleri sunucu dışına da kopyalayın.

## 8. Sağlık kontrolü

```bash
curl -s https://ALAN-ADINIZ/actuator/health     # {"status":"UP"}
systemctl status homepilot caddy
```

`/actuator/metrics` yalnızca ev sahibi oturumuyla açılır. Uygulamaya özgü metrikler:

- `homepilot.simulation.tick`
- `homepilot.sse.connections`
- `homepilot.device.command`
