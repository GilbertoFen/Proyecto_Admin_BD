#!/usr/bin/env bash

# Cambiar al directorio del script
cd "$(dirname "$0")"

# dist (si existe setup.py)
if [ -f setup.py ]; then
    python3 setup.py bdist_wheel
    find . | grep -E "(build|tools.egg-info$)" | xargs rm -rf 2>/dev/null || true
fi

# Show env vars
if [ -f .env ]; then
    echo "=== Variables de entorno detectadas (.env) ==="
    grep -v '^#' .env
fi

# Drop unnecessary files
find . | grep -E "(__pycache__|\.pyc|\.pyo$)" | xargs rm -rf 2>/dev/null || true

# Docker
echo "=== Deteniendo contenedores previos ==="
docker compose down

echo "=== Levantando servicios con Docker Compose ==="
docker compose up
