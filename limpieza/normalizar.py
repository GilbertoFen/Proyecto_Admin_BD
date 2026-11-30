import ast
from pathlib import Path
import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
RAW = RAIZ / "data" / "raw"
CLEAN = RAIZ / "data" / "clean"

ESTADOS = {"Released", "Rumored", "Post Production", "In Production", "Planned", "Canceled"}
reporte = []

def anotar(texto):
  reporte.append(texto)
  print("-", texto)

def lista_json(valor):
  if not isinstance(valor, str) or not valor.startswith("["):
    return []
  try:
    resultado = ast.literal_eval(valor)
    return resultado if isinstance(resultado, list) else []
  except (ValueError, SyntaxError):
    return []

def dict_json(valor):
  if not isinstance(valor, str) or not valor.startswith("{"):
    return None
  try:
    resultado = ast.literal_eval(valor)
    return resultado if isinstance(resultado, dict) else None
  except (ValueError, SyntaxError):
    return None

def positivo_o_nulo(serie, tipo="Int64"):
  numeros = pd.to_numeric(serie, errors="coerce")
  return numeros.where(numeros > 0).round().astype(tipo)

def texto_o_nulo(serie):
  return serie.where(serie.notna() & (serie.astype(str).str.strip() != ""), None)

def guardar(df, tabla):
  CLEAN.mkdir(parents=True, exist_ok=True)
  df.to_csv(CLEAN / f"{tabla}.csv", index=False)
  anotar(f"{tabla}: {len(df):,} filas")

# ---movies---
crudo = pd.read_csv(RAW / "movies_metadata.csv", low_memory=False)
anotar(f"movies_metadata.csv: {len(crudo):,} filas leidas")

ids_validos = pd.to_numeric(crudo["id"], errors="coerce").notna()
anotar(f"filas corruptas (id que no es numero): {(~ids_validos).sum()}")
m = crudo[ids_validos].copy()
m["id"] = m["id"].astype(int)

duplicados = m["id"].duplicated()
anotar(f"peliculas con ids duplicados eliminadas: {duplicados.sum()}")
m = m[~duplicados]

sin_titulo = m["title"].isna()
anotar(f"peliculas sin titulo eliminadas: {sin_titulo.sum()}")
m = m[~sin_titulo]

links = pd.read_csv(RAW / "links_small.csv").dropna(subset=["tmdbId"])
links["tmdbId"] = links["tmdbId"].astype(int)
movielens_por_tmdb = links.set_index("tmdbId")["movieId"]

coleccion = m["belongs_to_collection"].apply(dict_json)
imdb = m["imdb_id"].where(m["imdb_id"].astype(str).str.fullmatch(r"tt\d{7,8}"), None)
estado = m["status"].where(m["status"].isin(ESTADOS), None)

peliculas = pd.DataFrame({
    "movie_id": m["id"],
    "movielens_id": m["id"].map(movielens_por_tmdb).astype("Int64"),
    "imdb_id": imdb,
    "title": m["title"],
    "original_title": texto_o_nulo(m["original_title"]),
    "original_language": texto_o_nulo(m["original_language"]),
    "overview": texto_o_nulo(m["overview"]),
    "tagline": texto_o_nulo(m["tagline"]),
    "release_date": pd.to_datetime(m["release_date"], errors="coerce").dt.date,
    "runtime_min": positivo_o_nulo(m["runtime"]),
    "budget_usd": positivo_o_nulo(m["budget"]),
    "revenue_usd": positivo_o_nulo(m["revenue"]),
    "tmdb_popularity": pd.to_numeric(m["popularity"], errors="coerce").round(4),
    "tmdb_vote_count": pd.to_numeric(m["vote_count"], errors="coerce").astype("Int64"),
    "tmdb_vote_average": pd.to_numeric(m["vote_average"], errors="coerce").round(1),
    "status": estado,
    "is_adult": m["adult"].astype(str).str.strip().eq("True"),
    "poster_path": texto_o_nulo(m["poster_path"]),
    "homepage": texto_o_nulo(m["homepage"]),
    "collection_id": coleccion.apply(lambda c: c["id"] if c else None).astype("Int64"),
})
anotar(f"duracion 0 convertida en NULL: {(pd.to_numeric(m["runtime"], errors="coerce") ==0).sum()}")
anotar(f"presupuesto 0 convertida en NULL: {(pd.to_numeric(m["budget"], errors="coerce") ==0).sum()}")

colecciones = pd.DataFrame([c for c in coleccion if c]).rename(columns={"id": "collection_id", "name": "name"})
colecciones = colecciones[["collection_id", "name", "poster_path", "backdrop_path"]].drop_duplicates("collection_id")

# ---tablas---
def desanidar(columna, llave, tabla_catalogo, col_id, tabla_puente):
  pares, catalogo = [], {}
  for pelicula_id, texto in zip(m["id"], m[columna]):
    for elemento in lista_json(texto):
      codigo = elemento.get(llave)
      if codigo is None:
        continue
      catalogo.setdefault(codigo, elemento.get("name") or None)
      pares.append((pelicula_id, codigo))
  cat = pd.DataFrame(list(catalogo.items()), columns=[col_id, "name"])
  puente = pd.DataFrame(pares, columns=["movie_id", col_id]).drop_duplicates()
  return cat, puente

generos, pelicula_genero = desanidar("genres", "id", "generos", "genre_id", "pelicula_genero")
companias, pelicula_compania = desanidar("production_companies", "id", "companias", "company_id", "pelicula_compania")
paises, pelicula_pais = desanidar("production_countries", "iso_3166_1", "paises", "country_iso", "pelicula_pais")
idiomas, pelicula_idioma = desanidar("spoken_languages", "iso_639_1", "idiomas", "language_iso", "pelicula_idioma")
companias["name"] = companias["name"].fillna("(sin nombre)")
paises["name"] = paises["name"].fillna("(sin nombre)")
anotar(f"películas sin género: {(~m['id'].isin(pelicula_genero['movie_id'])).sum()}")

# ---ratings---
ratings = pd.read_csv(RAW / "ratings_small.csv")
anotar(f"ratings_small.csv: {len(ratings):,} calificaciones leidas")
ratings["movie_id"] = ratings["movieId"].map(links.set_index("movieId")["tmdbId"])
validas = ratings["movie_id"].isin(peliculas["movie_id"])
anotar(f"calificaciones descartadas (pelicula sin metadatos): {(~validas).sum()}")
ratings = ratings[validas]

calificaciones = pd.DataFrame({
  "user_id": ratings["userId"],
  "movie_id": ratings["movie_id"].astype(int),
  "rating": ratings["rating"],
  "rated_at": pd.to_datetime(ratings["timestamp"], unit="s", utc=True)
                .dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
}).drop_duplicates(["user_id", "movie_id"])
usuarios = pd.DataFrame({"user_id": sorted(calificaciones["user_id"].unique())})

# guardar en db

for tabla, df in [
  ("collections", colecciones), ("movies", peliculas),
  ("genres", generos), ("movie_genres", pelicula_genero),
  ("companies", companias), ("movie_companies", pelicula_compania),
  ("countries", paises), ("movie_countries", pelicula_pais),
  ("languages", idiomas), ("movie_languages", pelicula_idioma),
  ("users", usuarios), ("ratings", calificaciones)
]:
  guardar(df, tabla)

(CLEAN / "reporte_calidad.txt").write_text("\n".join(reporte), encoding="utf-8")
print("Listo")