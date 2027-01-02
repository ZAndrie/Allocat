FROM dunglas/frankenphp:1-php8.4-alpine

# Install system utilities & PHP extensions for Laravel 13 + Neon PostgreSQL + Azure + Receipts
RUN apk add --no-cache bash curl \
    && install-php-extensions \
        pdo_pgsql \
        pdo_sqlite \
        bcmath \
        gd \
        intl \
        zip \
        opcache

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader --no-scripts

COPY . .

# Install Caddyfile & production PHP/OPcache config, normalize line endings for Windows checkouts,
# and pre-create the public storage symlink so cold starts avoid an extra PHP CLI boot
RUN cp docker/Caddyfile /etc/caddy/Caddyfile \
    && cp docker/php-opcache.ini /usr/local/etc/php/conf.d/99-allocat-production.ini \
    && sed -i 's/\r$//' docker/start.sh /etc/caddy/Caddyfile \
    && chmod +x docker/start.sh \
    && mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && ln -sfn /var/www/html/storage/app/public /var/www/html/public/storage \
    && composer dump-autoload --optimize --no-dev \
    && rm -f /usr/bin/composer

# Default port for Azure Container Apps, Azure App Service (WEBSITES_PORT=8000), Render, Railway & Compose
EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fsS "http://127.0.0.1:${PORT:-${WEBSITES_PORT:-8000}}/api/v1/health" >/dev/null 2>&1 || exit 1

CMD ["./docker/start.sh"]
