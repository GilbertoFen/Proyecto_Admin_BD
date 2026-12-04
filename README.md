# `meliodas.mov` — Proyecto de Administración de Bases de Datos

Plataforma integral de catálogo y recomendaciones de cine que cubre el ciclo completo de administración de datos: **limpieza y normalización **, **modelado OLTP y analítico en PostgreSQL 16 / Supabase**, **pipeline ETL Lakehouse (Medallion: Bronze → Silver → Gold)** con **PySpark + Apache Iceberg + Ministack (S3)**, **seguridad por roles**, **monitoreo SQL en Grafana**, **respaldos automatizados en Databasus** y **aplicación web en Next.js 15**.

---

## Arquitectura y Flujo de Datos

```text
[data/raw/*.csv]  (movies_metadata.csv, ratings_small.csv, links_small.csv)
       │
       ▼  limpieza/normalizar.py (Python + Pandas → 3FN)
[data/clean/*.csv] (12 CSVs normalizados + reporte_calidad.txt)
       │
       ▼  db/init/01_schema.sql + 02_carga.sql (COPY + ANALYZE)
[PostgreSQL 16 Local (postgres:5432 / meliodas)] ──► Migración opcional a Supabase
       │
       ▼  etl/meliodas_etl.ipynb (PySpark 3.5 + JDBC)
[Ministack S3 Local (ministack:4566 / bucket: lakehouse)]
  ├── Bronze: Parquet (movies, genres, movie_genres, users, ratings)
  ├── Silver: Iceberg lake.silver.ratings_by_genre
  └── Gold:   Iceberg lake.gold.{movie_metrics, segments, user_segments, home_feed}
       │
       ▼  Publicación de tablas Gold → PostgreSQL / Supabase
  ├──► [App Web Next.js]   http://localhost:3001  (catálogo, búsqueda, recomendaciones)
  ├──► [Grafana]           http://localhost:3000  (5 dashboards con monitoreo/sql/*.sql)
  └──► [Databasus]         http://localhost:4005  (respaldo lógico local diario 02:00 AM)
```

---

## Estructura del Repositorio

```text
Proyecto_Admin_BD/
├── docker-compose.yml              # Orquestación de los 6 servicios en la red bridge "meliodas"
├── Dockerfile                      # Imagen JupyterLab + PySpark 3.5 + Iceberg 1.10 + JDBC PG + S3A
├── .env.example                    # Plantilla de variables de entorno (sin credenciales reales)
├── requirements.txt                # Dependencias Python locales para el script de limpieza
├── .gitignore                      # Excluye .env, .venv, data/raw, data/clean, lakehouse/, node_modules
├── README.md                       # Documentación principal de instalación y uso
│
├── data/
│   ├── raw/                        # Datasets originales de The Movies Dataset (no versionados)
│   └── clean/                      # 12 CSVs normalizados + reporte_calidad.txt (no versionados)
│
├── limpieza/
│   └── normalizar.py               # Limpieza, validación y normalización a 3FN (raw -> clean)
│
├── db/
│   └── init/                       # Scripts ejecutados automáticamente al inicializar Postgres
│       ├── 01_schema.sql           # DDL: 12 tablas OLTP, 4 tablas analíticas y vista v_home_feed
│       └── 02_carga.sql            # Carga masiva con COPY desde /data/clean/*.csv + ANALYZE
│
├── etl/
│   └── meliodas_etl.ipynb          # Notebook PySpark + Iceberg: Bronze -> Silver -> Gold -> Postgres
│
├── seguridad/
│   └── sql/
│       ├── creacion_roles.sql      # Roles readonly/readwrite y usuarios etl_reader, grafana_reader, app_meliodas
│       └── verificar_permisos.sql  # Auditoría de roles y membresías en pg_roles / pg_auth_members
│
├── monitoreo/
│   └── sql/
│       ├── 01_conexiones_activas.sql           # Conexiones activas, idle, abortadas y % de uso
│       ├── 02_consultas_colgadas.sql           # Consultas activas o idle in transaction > 5s
│       ├── 03_tamano_bd_y_tablas.sql           # Tamaño de datos, índices y % de la BD por tabla
│       ├── 04_uso_de_indices_y_seq_scans.sql   # Escaneos secuenciales vs escaneos por índice
│       └── 05_indices_no_utilizados.sql        # Índices con menor uso y mayor tamaño
│
└── app/
    └── web/                        # Aplicación web Next.js 15 + React 19 + TypeScript + pg
        ├── Dockerfile              # Build multi-stage Node 20 Alpine (output standalone)
        ├── package.json            # Scripts y dependencias del frontend/API
        └── src/
            ├── lib/                # Pool PostgreSQL (db.ts) y consultas parametrizadas (queries.ts)
            ├── components/         # LoginView.tsx y StreamingHome.tsx
            └── app/                # App Router (page.tsx) y endpoints /api/auth/*, /api/movies/*
```

---

## Requisitos Previos

- **Docker Desktop** (con Docker Compose v2) instalado y en ejecución.
- **Python 3.10+** (para ejecutar `limpieza/normalizar.py` antes del primer arranque).
- **Git**.
- Datasets originales de *The Movies Dataset* (TMDB + MovieLens) colocados en `data/raw/`:
  - `data/raw/movies_metadata.csv`
  - `data/raw/ratings_small.csv`
  - `data/raw/links_small.csv`

---

## Instalación y Uso Paso a Paso

### 1. Clonar el repositorio y configurar variables de entorno

```bash
git clone <URL_DEL_REPOSITORIO>
cd Proyecto_Admin_BD
```

Crea tu archivo `.env` a partir de la plantilla `.env.example` en la raíz del proyecto (`.env` está ignorado por Git y **no** debe subirse al repositorio):

```bash
cp .env.example .env
```

Luego edita `.env` con tus valores:

```env
# PostgreSQL local (Docker)
POSTGRES_USER=tu_usuario
POSTGRES_DB=meliodas
POSTGRES_PASSWORD=tu_password_seguro

# JupyterLab (PySpark)
JUPYTER_TOKEN=tu_token_jupyter

# Usuario de lectura para el ETL
ETL_PG_USER=etl_reader
ETL_PG_PASSWORD=tu_password_etl

# Conexión usada por app/web (Supabase o PostgreSQL local)
DATABASE_URL="postgresql://usuario:password@host:5432/meliodas"
DIRECT_URL="postgresql://usuario:password@host:5432/meliodas"

# Opcionales para Databasus (si no se definen, usa los defaults de docker-compose.yml)
DATABASUS_NAME=databasus
DATABASUS_EMAIL=admin@local.test
DATABASUS_PASSWORD=tu_password_databasus
```

### 2. Limpiar y normalizar los datasets (3FN)

Este paso transforma los 3 archivos crudos en 12 CSVs relacionales limpios dentro de `data/clean/` y genera `data/clean/reporte_calidad.txt`:

```bash
python3 -m venv .venv
source .venv/bin/activate        # En Windows: .venv\Scripts\activate
pip install -r requirements.txt
python limpieza/normalizar.py
```

### 3. Levantar los servicios con Docker Compose

```bash
docker compose up -d --build
```

> Al iniciarse por primera vez, el contenedor `postgres` ejecuta automáticamente `db/init/01_schema.sql` y `db/init/02_carga.sql`, creando el esquema completo y cargando los 12 CSVs de `data/clean/`.

Verifica que todos los contenedores estén activos:

```bash
docker compose ps
```

Para detener los servicios (conservando los volúmenes de datos):

```bash
docker compose down
```

### 4. Ejecutar el pipeline ETL Lakehouse (Bronze → Silver → Gold)

1. Abre **JupyterLab** en `http://localhost:8888` e ingresa el `JUPYTER_TOKEN` definido en `.env`.
2. Abre `work/etl/meliodas_etl.ipynb` y ejecuta las celdas en orden:
   - Crea el bucket `lakehouse` en Ministack S3 (`http://ministack:4566`).
   - Extrae tablas OLTP desde PostgreSQL hacia **Bronze** (Parquet).
   - Genera **Silver** (`lake.silver.ratings_by_genre` en Apache Iceberg).
   - Calcula **Gold** (`movie_metrics`, `segments`, `user_segments`, `home_feed`) con suavizado bayesiano, detección de joyas ocultas y afinidad por género.
   - Publica las 4 tablas Gold en PostgreSQL y valida la vista `v_home_feed`.

### 5. Aplicar roles de seguridad y verificar permisos

Aplica el esquema de mínimo privilegio (`readonly`, `readwrite` y usuarios dedicados):

```bash
docker exec -i postgres psql -U "$POSTGRES_USER" -d meliodas < seguridad/sql/creacion_roles.sql
docker exec -i postgres psql -U "$POSTGRES_USER" -d meliodas < seguridad/sql/verificar_permisos.sql
```

### 6. Monitoreo SQL en Grafana

1. Abre **Grafana** en `http://localhost:3000` (credenciales por defecto: `admin` / `admin`).
2. Agrega un datasource de **PostgreSQL** en **Connections → Data sources**:
   - **Host URL:** `postgres:5432` *(nombre del servicio dentro de la red Docker `meliodas`)*
   - **Database:** `meliodas`
   - **Username / Password:** usuario de PostgreSQL (ej. superusuario local o `grafana_reader` con `GRANT pg_monitor`)
   - **TLS/SSL Mode:** `disable`
3. Crea los paneles/dashboards usando las 5 consultas ubicadas en `monitoreo/sql/`:
   - `01_conexiones_activas.sql`
   - `02_consultas_colgadas.sql`
   - `03_tamano_bd_y_tablas.sql`
   - `04_uso_de_indices_y_seq_scans.sql`
   - `05_indices_no_utilizados.sql`

### 7. Respaldos y recuperación en Databasus

1. Abre **Databasus** en `http://localhost:4005`.
2. Crea un almacenamiento local (`Local storage`) guardado en el volumen persistente `databasus_data`.
3. Registra la base de datos PostgreSQL (`postgres:5432`, BD `meliodas`, SSL `Disable`) y programa el respaldo lógico automático diario a las **02:00 AM** con retención y cifrado habilitados.

### 8. Aplicación Web (`meliodas.mov`)

La aplicación web queda disponible automáticamente en `http://localhost:3001` al levantar Docker Compose.

- **Acceso demo por defecto:** `usuario@meliodas.mov` / `123456` (configurable mediante `APP_USER_EMAIL` y `APP_USER_PASSWORD`).
- **Funcionalidades:** inicio/cierre de sesión con cookie `httpOnly`, exploración de recomendaciones (`Lo que a todos les gusta`, `Joyas ocultas`, `Para ti`), cambio en vivo de segmento/perfil, búsqueda y filtros por género/calificación/orden, vista de detalle con métricas de la comunidad y gestión local de `Mi Lista`.

Si deseas ejecutarla fuera de Docker en modo desarrollo:

```bash
cd app/web
npm install
npm run dev
```

---

## Servicios y Puertos (`docker-compose.yml`)

| Servicio | Contenedor | Puerto Host | URL / Conexión | Propósito |
| :--- | :--- | :---: | :--- | :--- |
| **`web`** | `meliodas-web` | `3001` | `http://localhost:3001` | Aplicación web Next.js 15 (`meliodas.mov`) |
| **`grafana`** | `meliodas-grafana` | `3000` | `http://localhost:3000` | Dashboards de monitoreo SQL |
| **`databasus`** | `meliodas-databasus` | `4005` | `http://localhost:4005` | Respaldos programados y recuperación de BD |
| **`pyspark`** | `pyspark` | `8888` | `http://localhost:8888` | JupyterLab + PySpark 3.5 + Iceberg 1.10 |
| **`ministack`** | `ministack` | `4566` | `http://localhost:4566` | Emulador local de AWS S3 para el Lakehouse |
| **`postgres`** | `postgres` | `5432` | `postgres:5432` (red `meliodas`) | Base de datos relacional PostgreSQL 16 (`meliodas`) |

---

## Resumen del Modelo de Datos

- **Parte A · Tablas OLTP en 3FN (12 tablas):** `collections`, `movies` (`45,430` filas), `genres` (`20`), `movie_genres`, `companies`, `movie_companies`, `countries`, `movie_countries`, `languages`, `movie_languages`, `users` (`671`) y `ratings` (`99,810`).
- **Parte B · Tablas Analíticas / Gold (4 tablas + 1 vista):** `movie_metrics`, `segments` (`19` segmentos de afinidad), `user_segments`, `home_feed` y la vista `v_home_feed` (`WITH (security_invoker = on)`).

---

## Buenas Prácticas del Repositorio

- **Organización modular:** separación clara por responsabilidad (`limpieza/`, `db/init/`, `etl/`, `seguridad/sql/`, `monitoreo/sql/`, `app/web/`).
- **Código documentado:** comentarios en español explicando reglas de limpieza, restricciones de integridad en `01_schema.sql`, propósito de cada consulta en `monitoreo/sql/` y lógica de seguridad en `seguridad/sql/`.
- **Flujo de Git y commits:** trabajo por ramas temáticas (`main`, `fase1`, `web`) con commits descriptivos por entrega y protección de credenciales/datos mediante `.gitignore`.
