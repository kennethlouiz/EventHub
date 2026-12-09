# syntax=docker/dockerfile:1
# Production uses Apache/mod_php, not PHP-FPM. Node remains for Inertia SSR;
# Supervisor owns web, queue, scheduler and Reverb processes in the app container.
FROM node:22-bookworm-slim AS node
FROM composer:2 AS composer

FROM php:8.4-apache-bookworm AS php-base

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        curl libfreetype6-dev libicu-dev libjpeg62-turbo-dev libonig-dev \
        libpng-dev libsqlite3-dev libwebp-dev libzip-dev unzip \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j"$(nproc)" \
        bcmath gd intl mbstring opcache pcntl pdo_mysql pdo_sqlite zip \
    && a2enmod rewrite headers \
    && sed -i 's/Listen 80/Listen 8080/' /etc/apache2/ports.conf \
    && rm -rf /var/lib/apt/lists/*

RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

WORKDIR /var/www/html

FROM php-base AS build
# Build commands use isolated in-memory Laravel configuration; no production
# .env is copied. See .dockerignore and docs/deployment.md for required inputs.

COPY --from=composer /usr/bin/composer /usr/local/bin/composer
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

ENV COMPOSER_ALLOW_SUPERUSER=1 \
    APP_ENV=production \
    APP_DEBUG=false \
    DB_CONNECTION=sqlite \
    DB_DATABASE=:memory: \
    CACHE_STORE=array \
    SESSION_DRIVER=array

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --no-progress

COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

COPY app ./app
COPY bootstrap ./bootstrap
COPY config/*.php ./config/
COPY database/factories ./database/factories
COPY database/seeders ./database/seeders
COPY public ./public
COPY resources ./resources
COPY routes ./routes
COPY artisan tsconfig.json vite.config.ts ./
RUN mkdir -p bootstrap/cache storage/app/public storage/app/private \
        storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs \
    && composer dump-autoload --no-dev --classmap-authoritative --no-interaction

ARG VITE_APP_NAME=EventHub
ENV VITE_APP_NAME=${VITE_APP_NAME}
COPY .gitignore ./
RUN npm run build:ssr \
    && npm prune --omit=dev --no-audit --no-fund

FROM php-base AS production
# Rebuild for PHP/frontend changes: OPcache timestamp checks are disabled and
# compiled client/SSR bundles are copied from the build stage.

ENV APP_ENV=production APP_DEBUG=false

RUN apt-get update \
    && apt-get install -y --no-install-recommends supervisor \
    && rm -rf /var/lib/apt/lists/*

COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=build --chown=www-data:www-data /var/www/html /var/www/html
COPY --chown=www-data:www-data database/migrations ./database/migrations
COPY config/docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY config/docker/php.ini /usr/local/etc/php/conf.d/eventhub.ini
COPY --chmod=755 config/docker/entrypoint.sh /usr/local/bin/eventhub-entrypoint
COPY --chmod=755 config/docker/healthcheck.sh /usr/local/bin/eventhub-healthcheck
COPY config/docker/supervisord.conf /etc/supervisor/eventhub.conf

RUN ln -s /var/www/html/storage/app/public /var/www/html/public/storage \
    && chown -R www-data:www-data /var/run/apache2 /var/lock/apache2 /var/log/apache2

COPY --chown=www-data:www-data Approved-2025-Intramurals-Proposal.pdf ./

USER www-data
EXPOSE 8080 8081
STOPSIGNAL SIGTERM
ENTRYPOINT ["eventhub-entrypoint"]
CMD ["/usr/bin/supervisord", "--configuration=/etc/supervisor/eventhub.conf"]

# A disposable Linux load generator. The production image above keeps its no-dev dependencies.
FROM build AS volttest-runner

COPY --from=composer /usr/bin/composer /usr/local/bin/composer
RUN apt-get update \
    && apt-get install -y --no-install-recommends libcurl4-openssl-dev \
    && docker-php-ext-install curl \
    && rm -rf /var/lib/apt/lists/*
RUN composer install --prefer-dist --no-interaction --no-progress
COPY tests/Fixtures ./tests/Fixtures
