# Mr. Prof - Sistema de Gestión Académica y Expedientes

## Stack

- **Frontend:** Next.js 14 (App Router) + TypeScript + Tailwind CSS + Axios
- **Backend:** Laravel 11 (API RESTful) + Sanctum (auth por tokens) + PostgreSQL
- **Autoguardado:** TanStack-style con debounce (`useGradeMatrix`)

## Estructura

```
Mr.Prof/
├── backend/                  # Laravel
│   ├── app/Http/Controllers/Api/   # Auth, Subjects, Grades, Students, Documents, Notifications
│   ├── app/Models/                 # Eloquent models con UUIDs
│   ├── database/migrations/        # Esquema completo
│   └── routes/api.php              # Rutas REST
├── frontend/                 # Next.js
│   └── src/
│       ├── app/                    # login, dashboard, subjects (matriz), students (expedientes)
│       ├── components/             # GradebookTable (estilo Excel)
│       ├── hooks/                  # useAuth, useGradeMatrix (autoguardado silencioso)
│       ├── lib/api.ts              # Cliente axios con token
│       └── types/                  # Tipos TypeScript
├── docker-compose.yml        # PostgreSQL
└── README.md
```

## Puesta en marcha

### 1. Backend (Laravel)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite   # ya viene configurado con SQLite
php artisan migrate --seed       # crea tablas + usuario demo
php artisan serve                # http://localhost:8000
```

**Usuario demo:** `docente@mrprof.test` / `password`

> Ya está configurado con **SQLite** (listo para probar sin instalar nada más).
> Para usar PostgreSQL, edita `DB_*` en `.env` y usa `docker compose up -d db`.

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local       # configura NEXT_PUBLIC_API_URL
npm run dev                      # http://localhost:3000
```

> `.env.local` no se sube al repositorio. Ajusta `NEXT_PUBLIC_API_URL` si tu API no está en `http://localhost:8000/api`.

### 3. Respaldos automáticos (opcional)

El programador revisa a diario quién tiene respaldo pendiente según su frecuencia
(diario/semanal/mensual, elegida en Configuración).

```bash
cd backend
php artisan schedule:work        # mantiene el programador activo (desarrollo)
# En producción usa cron: * * * * * php /ruta/artisan schedule:run
```

También puedes forzar la generación con `php artisan backups:run --force`.

## Endpoints principales

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Iniciar sesión |
| GET | `/api/auth/me` | Usuario actual |
| GET/POST | `/api/subjects` | Listar/crear materias |
| GET | `/api/subjects/{id}/matrix` | Matriz de notas completa |
| POST | `/api/subjects/{id}/grades/cell` | Guardar 1 celda (autoguardado) |
| POST | `/api/subjects/{id}/grades/batch` | Guardar varias celdas |
| GET/POST | `/api/students` | Expedientes |
| POST | `/api/students/{id}/enroll` | Inscribir en materia |
| POST | `/api/students/{id}/documents` | Subir documento |
| GET | `/api/notifications` | Notificaciones |

## Diseño ("Clean Academic")

- **Sistema de temas** con variables CSS + Tailwind: *Celeste Académico* (por defecto), *Océano Profundo* y *Bosque*, cada uno con variante **modo oscuro**. Se elige en `/settings` y se guarda en `localStorage`.
- **Autoguardado silencioso:** sin botones de guardar por celda. Debounce de 800ms + flush al salir/cambiar de pestaña, con una **pastilla flotante** (`SaveIndicator`) que muestra *Cambios sin guardar / Guardando / Guardado / Error*.
- **Matriz tipo Excel:** navegación con flechas (`↑ ↓ ← →`) y `Enter` para moverse entre celdas; números en fuente monoespaciada y alineados.
- Paletas y componentes definidos en `frontend/src/app/globals.css` y `tailwind.config.js`.

## Funcionalidades implementadas

- **RF-01** Autenticación (login/registro con tokens)
- **RF-02** Materias gestionadas directamente por el docente (sin periodos)
- **RF-03** Materias y rúbricas de evaluación
- **RF-04** Matriz de notas estilo Excel con autoguardado silencioso (debounce 800ms + flush al salir)
- **RF-05** Expedientes de alumnos con promedio general
- **RF-06** Documentos categorizados con upload (10MB máx)
- **RF-07** Inscripción alumnos ↔ materias (individual, creación rápida y **importación CSV**)
- **RF-08** Notificaciones (estructura lista)
- **RF-09/10** Permisos por usuario (cada usuario solo ve sus datos)
- **RF-11** Creación de materia en un solo paso
- **RF-12** Estudiantes: solo nombre obligatorio, cédula opcional
- **RF-13** Seguridad: editar perfil, cambiar contraseña, cerrar todas las sesiones
- **RF-14** Respaldos: descarga manual (JSON), historial y respaldo automático (diario/semanal/mensual), guardado en el servidor (local) y descargable desde la web

## CI

Cada push a `main` ejecuta `.github/workflows/ci.yml`: los tests de Laravel (PHP 8.2/8.3) y el build de Next.js (incluye type-check).

## Licencia

[MIT](LICENSE). Construido sobre [Laravel](https://laravel.com) (MIT) y [Next.js](https://nextjs.org).

