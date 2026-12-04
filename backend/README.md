# Mr. Prof — API (Laravel)

API RESTful del Sistema de Gestión Académica y Expedientes Mr. Prof.

**Documentación completa:** ver el [README de la raíz](../README.md).

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve          # http://localhost:8000
```

**Tests:** `php artisan test`

Este backend está construido sobre [Laravel](https://laravel.com) (MIT).
