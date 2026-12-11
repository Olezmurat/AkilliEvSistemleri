-- Kullanıcı adı büyük/küçük harf duyarsız benzersiz: "Admin" ile "admin" aynı kişidir.
CREATE UNIQUE INDEX users_username_lower ON users (lower(username));
