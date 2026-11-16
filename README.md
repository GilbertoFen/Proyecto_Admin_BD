# Proyecto: Administración de Bases de Datos

Entorno de desarrollo contenerizado con Docker Compose para administración, normalización y análisis de bases de datos.

---

## 🚀 Requisitos Previos

* [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado y en ejecución.
* Git.

---

## 🛠️ Cómo Levantar el Entorno

Para levantar todos los servicios, entra a la carpeta `development/` y ejecuta el script o Docker Compose directamente:

```bash
cd development
./Launcher.sh
```

O si prefieres usar Docker Compose en segundo plano (`detached`):

```bash
cd development
docker compose up -d
```

*(Si es la primera vez que se ejecuta, Docker Compose compilará automáticamente la imagen de PySpark con las librerías necesarias).*

Para detener los servicios:

```bash
cd development
docker compose down
```

---

## 🌐 Servicios y Accesos

| Servicio | URL / Host | Puerto | Credenciales por Defecto |
| :--- | :--- | :--- | :--- |
| **JupyterLab (PySpark)** | [http://localhost:8888](http://localhost:8888) | `8888` | Token: `6nMG38Df` |
| **PostgreSQL** | `localhost:5432` / host interno `postgres` | `5432` | User: `pasteboi` \| Pass: `8g4izJPX` \| DB: `movies` |
| **Databasus (Admin UI)** | [http://localhost:4005](http://localhost:4005) | `4005` | User: `admin@local.test` \| Pass: `9hRB46Tw` |
| **Neo4j Browser** | [http://localhost:7474](http://localhost:7474) | `7474` (Bolt: `7687`) | Auth desactivada (`none`) |
| **Grafana** | [http://localhost:3000](http://localhost:3000) | `3000` | User: `admin` \| Pass: `admin` |
| **Prometheus** | [http://localhost:9090](http://localhost:9090) | `9090` | Sin autenticación |
| **Ministack (AWS S3 local)** | [http://localhost:4566](http://localhost:4566) | `4566` | Key: `test` \| Secret: `test` |
| **Stackport UI** | [http://localhost:8080](http://localhost:8080) | `8080` | UI para Ministack |

---

## 📁 Estructura del Entorno de Trabajo (`development/lab`)

El servicio `pyspark` monta la carpeta local `development/lab` directamente en el directorio de trabajo de Jupyter:

* `development/lab/data/`: **Guarda aquí tus datasets** (`.csv`, `.parquet`, `.json`, etc.). Estarán disponibles dentro de Jupyter en la ruta `data/`.
* `development/lab/notebooks/`: Cuadernos Jupyter (`.ipynb`) para exploración, análisis y normalización.
* `development/lab/sql/`: Scripts SQL para creación de tablas, esquemas y consultas.

---

## 🐍 Conexión a PostgreSQL desde Python (en Jupyter)

Dentro de Jupyter ya están instaladas las librerías `psycopg2-binary`, `sqlalchemy`, `pandas` y `neo4j`. Puedes conectarte directamente así:

```python
import pandas as pd
from sqlalchemy import create_engine

# Conexión a PostgreSQL
engine = create_engine("postgresql://pasteboi:8g4izJPX@postgres:5432/movies")

# Cargar dataset
df = pd.read_csv("data/tu_dataset.csv")

# Guardar DataFrame a tabla en PostgreSQL
# df.to_sql("nombre_tabla", engine, if_exists="replace", index=False)
```
