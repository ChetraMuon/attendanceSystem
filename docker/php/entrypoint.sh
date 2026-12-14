#!/usr/bin/env sh
set -e

cd /var/www/html

echo "Waiting for database at ${DB_HOST}:${DB_PORT}..."
until php -r '
    try {
        new PDO(
            "mysql:host=".getenv("DB_HOST").";port=".getenv("DB_PORT").";dbname=".getenv("DB_DATABASE"),
            getenv("DB_USERNAME"),
            getenv("DB_PASSWORD"),
            [PDO::ATTR_TIMEOUT => 3]
        );
        exit(0);
    } catch (Throwable $e) {
        exit(1);
    }
' 2>/dev/null; do
  sleep 2
done

# Ensure writable runtime folders exist (bind mounts / fresh volumes)
mkdir -p storage/app/private storage/app/public storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache

if [ ! -L public/storage ]; then
  php artisan storage:link || true
fi

php artisan migrate --force

if [ "${APP_SEED:-false}" = "true" ]; then
  USER_COUNT=$(php -r '
      try {
          $pdo = new PDO(
              "mysql:host=".getenv("DB_HOST").";port=".getenv("DB_PORT").";dbname=".getenv("DB_DATABASE"),
              getenv("DB_USERNAME"),
              getenv("DB_PASSWORD")
          );
          echo (int) $pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
      } catch (Throwable $e) {
          echo "error";
      }
  ')

  if [ "$USER_COUNT" = "0" ]; then
    echo "Fresh database detected - seeding demo data..."
    php artisan db:seed --force
  else
    echo "Existing data found (${USER_COUNT} users) - skipping demo seed."
  fi
fi

php artisan optimize:clear >/dev/null 2>&1 || true

exec "$@"
