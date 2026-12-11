import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

/**
 * Sunum veritabanını oluşturur ya da siler (psql yok; JDBC ile). Yalnızca yerel PostgreSQL.
 *
 * <p>Kullanım: {@code java -cp <postgresql.jar> scripts/SunumDb.java create|drop [veritabanı]}
 *
 * <p>Süper kullanıcı şifresi {@code scripts/setup-postgres.sh}'teki yerel değerdir; {@code
 * PG_SUPERUSER_PASSWORD} ile değiştirilebilir.
 */
public class SunumDb {
    public static void main(String[] args) throws Exception {
        String action = args.length > 0 ? args[0] : "create";
        String db = args.length > 1 ? args[1] : "homepilot_sunum";
        if (!db.matches("[a-z_0-9]+")) {
            throw new IllegalArgumentException("Geçersiz veritabanı adı: " + db);
        }
        String password = System.getenv().getOrDefault("PG_SUPERUSER_PASSWORD", "homepilot_dev");
        try (Connection c =
                        DriverManager.getConnection(
                                "jdbc:postgresql://localhost:5432/postgres", "postgres", password);
                Statement s = c.createStatement()) {
            boolean exists;
            try (ResultSet r =
                    s.executeQuery("select 1 from pg_database where datname = '" + db + "'")) {
                exists = r.next();
            }
            switch (action) {
                case "create" -> {
                    if (exists) {
                        System.out.println(db + " zaten var");
                    } else {
                        s.execute("CREATE DATABASE " + db + " OWNER homepilot");
                        System.out.println(db + " oluşturuldu");
                    }
                }
                case "drop" -> {
                    s.execute("DROP DATABASE IF EXISTS " + db + " WITH (FORCE)");
                    System.out.println(db + " silindi");
                }
                default -> throw new IllegalArgumentException("create ya da drop: " + action);
            }
        }
    }
}
