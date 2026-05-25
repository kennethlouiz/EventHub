# EventHub

A centralized web-based event management system for **CSPC student organizations**.

> **Tech stack:** Laravel 13 + Inertia.js v3 + React 19 + TypeScript + Vite + Tailwind CSS

---

## Overview

EventHub helps student organizations manage events from planning to participation. It provides a single place to create and publish events, manage attendees, and streamline organization workflows.

### Key Features (high level)

- Organization-managed events (create, edit, publish)
- Centralized event listings for students
- Authentication and user management (Laravel Fortify)
- Social login support (Google via Laravel Socialite)
- Modern SPA-like UI using Inertia.js + React

> Note: The exact feature set may evolve—see the codebase for current capabilities.

---

## Requirements

- **PHP** 8.4+
- **Composer**
- **Node.js** + npm
- A database (default configuration uses **SQLite**)

Optional:
- **Laravel Sail** (Docker-based dev environment)

---

## Getting Started (Local Development)

### 1) Clone the repository

```bash
git clone https://github.com/kennethlouiz/EventHub.git
cd EventHub
```

### 2) Install backend dependencies

```bash
composer install
```

### 3) Configure environment

Copy the example env file and generate the app key:

```bash
cp .env.example .env
php artisan key:generate
```

### 4) Configure the database

By default, `.env.example` uses **SQLite**:

```dotenv
DB_CONNECTION=sqlite
```

Create the SQLite database file if it does not exist:

```bash
touch database/database.sqlite
```

Then run migrations:

```bash
php artisan migrate
```

### 5) Install frontend dependencies

```bash
npm install
```

### 6) Run the app

This project ships with a convenient Composer script that starts:

- Laravel dev server (`php artisan serve`)
- Queue worker (`php artisan queue:listen`)
- Vite dev server (`npm run dev`)

Run:

```bash
composer run dev
```

Then open:

- `http://localhost:8000`

---

## Social Login (Google)

If you want to enable Google OAuth, set the following in your `.env`:

```dotenv
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI="${APP_URL}/auth/google/callback"
```

---

## Useful Commands

### Frontend

```bash
npm run dev
npm run build
npm run types
npm run lint
npm run format
```

### Backend

```bash
php artisan migrate
php artisan queue:listen
php artisan test
```

### Lint / Format

```bash
composer run lint
npm run lint
npm run format
```

---

## Testing

This project uses **Pest**.

```bash
php artisan test
```

---

## Deployment Notes

- A `nixpacks.toml` is included for Nixpacks-based deployment.
- Ensure `APP_ENV`, `APP_KEY`, database credentials, and queue/cache drivers are configured for production.

---

## License

No license file is currently included in this repository. If you plan to open-source the project, consider adding a license (e.g., MIT, Apache-2.0, GPL-3.0).
