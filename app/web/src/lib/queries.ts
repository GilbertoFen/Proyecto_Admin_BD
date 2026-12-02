import { getPool } from "./db";

export interface MovieItem {
  movie_id: number;
  title: string;
  release_year: number | null;
  poster_url: string | null;
  genres: string[];
  weighted_rating: number | null;
  avg_rating: number | null;
  reach: number;
  recommend_pct: number | null;
  is_hidden_gem: boolean;
  reason: string | null;
  overview: string | null;
  tagline: string | null;
  runtime_min: number | null;
  shelf?: string;
  slot?: number;
  segment?: string | null;
}

export interface SegmentItem {
  segment_id: number;
  genre_id: number;
  name: string;
  user_count: number;
}

export interface GenreItem {
  genre_id: number;
  name: string;
}

export interface InitialHomeData {
  everyone: MovieItem[];
  hiddenGems: MovieItem[];
  forYou: MovieItem[];
  segments: SegmentItem[];
  activeSegment: SegmentItem | null;
  genres: GenreItem[];
  totalMovies: number;
  ratedMovies: number;
}

function parseGenres(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(" / ")
    .map((g) => g.trim())
    .filter(Boolean);
}

function mapRow(row: Record<string, unknown>): MovieItem {
  return {
    movie_id: Number(row.movie_id),
    title: String(row.title ?? ""),
    release_year: row.release_year != null ? Number(row.release_year) : null,
    poster_url: row.poster_url ? String(row.poster_url) : null,
    genres: parseGenres(row.genres ? String(row.genres) : null),
    weighted_rating:
      row.weighted_rating != null ? Number(row.weighted_rating) : null,
    avg_rating: row.avg_rating != null ? Number(row.avg_rating) : null,
    reach: row.reach != null ? Number(row.reach) : 0,
    recommend_pct:
      row.recommend_pct != null ? Number(row.recommend_pct) : null,
    is_hidden_gem: Boolean(row.is_hidden_gem),
    reason: row.reason ? String(row.reason) : null,
    overview: row.overview ? String(row.overview) : null,
    tagline: row.tagline ? String(row.tagline) : null,
    runtime_min: row.runtime_min != null ? Number(row.runtime_min) : null,
    shelf: row.shelf ? String(row.shelf) : undefined,
    slot: row.slot != null ? Number(row.slot) : undefined,
    segment: row.segment ? String(row.segment) : null,
  };
}

export async function getForYouBySegment(segmentId: number): Promise<MovieItem[]> {
  const pool = getPool();
  const { rows } = await pool.query(
    `
    SELECT
      f.shelf,
      f.segment,
      f.slot,
      f.movie_id,
      f.title,
      f.release_year,
      f.poster_url,
      f.genres,
      f.weighted_rating,
      f.reach,
      f.recommend_pct,
      f.reason,
      m.overview,
      m.tagline,
      m.runtime_min,
      mm.avg_rating,
      mm.is_hidden_gem
    FROM v_home_feed f
    JOIN movies m ON m.movie_id = f.movie_id
    LEFT JOIN movie_metrics mm ON mm.movie_id = f.movie_id
    WHERE f.shelf = 'for_you' AND f.segment_id = $1
    ORDER BY f.slot ASC
    LIMIT 20
    `,
    [segmentId]
  );
  return rows.map(mapRow);
}

export async function getInitialHomeData(
  requestedSegmentId?: number
): Promise<InitialHomeData> {
  const pool = getPool();

  const [segmentsRes, genresRes, countsRes, generalShelvesRes] =
    await Promise.all([
      pool.query(
        `SELECT segment_id, genre_id, name, user_count
         FROM segments
         ORDER BY user_count DESC`
      ),
      pool.query(
        `SELECT g.genre_id, g.name
         FROM genres g
         ORDER BY g.name ASC`
      ),
      pool.query(
        `SELECT
           (SELECT count(*)::int FROM movies) AS total_movies,
           (SELECT count(*)::int FROM movie_metrics) AS rated_movies`
      ),
      pool.query(
        `SELECT
           f.shelf,
           f.segment,
           f.slot,
           f.movie_id,
           f.title,
           f.release_year,
           f.poster_url,
           f.genres,
           f.weighted_rating,
           f.reach,
           f.recommend_pct,
           f.reason,
           m.overview,
           m.tagline,
           m.runtime_min,
           mm.avg_rating,
           mm.is_hidden_gem
         FROM v_home_feed f
         JOIN movies m ON m.movie_id = f.movie_id
         LEFT JOIN movie_metrics mm ON mm.movie_id = f.movie_id
         WHERE f.shelf IN ('everyone', 'hidden_gems')
         ORDER BY f.shelf, f.slot ASC`
      ),
    ]);

  const segments: SegmentItem[] = segmentsRes.rows.map((r) => ({
    segment_id: Number(r.segment_id),
    genre_id: Number(r.genre_id),
    name: String(r.name),
    user_count: Number(r.user_count),
  }));

  const defaultSegment =
    (requestedSegmentId
      ? segments.find((s) => s.segment_id === requestedSegmentId)
      : undefined) ||
    segments.find((s) => s.name.toLowerCase().includes("science fiction")) ||
    segments[0] ||
    null;

  const forYou = defaultSegment
    ? await getForYouBySegment(defaultSegment.segment_id)
    : [];

  const allGeneral = generalShelvesRes.rows.map(mapRow);
  const everyone = allGeneral.filter((m) => m.shelf === "everyone");
  const hiddenGems = allGeneral.filter((m) => m.shelf === "hidden_gems");

  return {
    everyone,
    hiddenGems,
    forYou,
    segments,
    activeSegment: defaultSegment,
    genres: genresRes.rows.map((r) => ({
      genre_id: Number(r.genre_id),
      name: String(r.name),
    })),
    totalMovies: Number(countsRes.rows[0]?.total_movies ?? 0),
    ratedMovies: Number(countsRes.rows[0]?.rated_movies ?? 0),
  };
}

export interface SearchMoviesParams {
  query?: string;
  genre?: string;
  minRating?: number;
  sortBy?: string;
  limit?: number;
}

export async function searchMovies({
  query = "",
  genre = "all",
  minRating = 0,
  sortBy = "rating",
  limit = 25,
}: SearchMoviesParams): Promise<MovieItem[]> {
  const pool = getPool();
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (query.trim()) {
    values.push(`%${query.trim()}%`);
    const p = `$${values.length}`;
    conditions.push(`(m.title ILIKE ${p} OR COALESCE(m.overview, '') ILIKE ${p})`);
  }

  if (genre && genre !== "all") {
    values.push(genre);
    const p = `$${values.length}`;
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM movie_genres mg2
        JOIN genres g2 ON g2.genre_id = mg2.genre_id
        WHERE mg2.movie_id = m.movie_id AND g2.name = ${p}
      )`
    );
  }

  if (minRating > 0) {
    values.push(minRating);
    const p = `$${values.length}`;
    conditions.push(`mm.weighted_rating >= ${p}`);
  } else if (!query.trim()) {
    conditions.push(`mm.movie_id IS NOT NULL`);
  }

  let orderBy = "mm.weighted_rating DESC NULLS LAST, mm.reach DESC NULLS LAST";
  switch (sortBy) {
    case "affinity":
      orderBy = "mm.recommend_pct DESC NULLS LAST, mm.weighted_rating DESC NULLS LAST";
      break;
    case "rating":
      orderBy = "mm.weighted_rating DESC NULLS LAST, mm.reach DESC NULLS LAST";
      break;
    case "year":
      orderBy = "m.release_date DESC NULLS LAST, mm.weighted_rating DESC NULLS LAST";
      break;
    case "votes":
      orderBy = "mm.reach DESC NULLS LAST, mm.weighted_rating DESC NULLS LAST";
      break;
    default:
      orderBy = "mm.weighted_rating DESC NULLS LAST, mm.reach DESC NULLS LAST";
  }

  values.push(Math.min(Math.max(limit, 1), 60));
  const limitParam = `$${values.length}`;

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const { rows } = await pool.query(
    `
    SELECT
      m.movie_id,
      m.title,
      EXTRACT(YEAR FROM m.release_date)::INT AS release_year,
      CASE
        WHEN m.poster_path IS NOT NULL THEN 'https://image.tmdb.org/t/p/w500' || m.poster_path
        ELSE NULL
      END AS poster_url,
      (
        SELECT string_agg(g.name, ' / ' ORDER BY g.name)
        FROM movie_genres mg
        JOIN genres g ON g.genre_id = mg.genre_id
        WHERE mg.movie_id = m.movie_id
      ) AS genres,
      mm.weighted_rating,
      mm.avg_rating,
      COALESCE(mm.reach, 0) AS reach,
      mm.recommend_pct,
      COALESCE(mm.is_hidden_gem, false) AS is_hidden_gem,
      CASE
        WHEN mm.weighted_rating IS NOT NULL
          THEN to_char(mm.weighted_rating, 'FM9.00') || ' · ' || mm.reach || ' reseñas'
        ELSE NULL
      END AS reason,
      m.overview,
      m.tagline,
      m.runtime_min
    FROM movies m
    LEFT JOIN movie_metrics mm ON mm.movie_id = m.movie_id
    ${whereClause}
    ORDER BY ${orderBy}
    LIMIT ${limitParam}
    `,
    values
  );

  return rows.map(mapRow);
}

export async function getMovieById(movieId: number): Promise<MovieItem | null> {
  const pool = getPool();
  const { rows } = await pool.query(
    `
    SELECT
      m.movie_id,
      m.title,
      EXTRACT(YEAR FROM m.release_date)::INT AS release_year,
      CASE
        WHEN m.poster_path IS NOT NULL THEN 'https://image.tmdb.org/t/p/w500' || m.poster_path
        ELSE NULL
      END AS poster_url,
      (
        SELECT string_agg(g.name, ' / ' ORDER BY g.name)
        FROM movie_genres mg
        JOIN genres g ON g.genre_id = mg.genre_id
        WHERE mg.movie_id = m.movie_id
      ) AS genres,
      mm.weighted_rating,
      mm.avg_rating,
      COALESCE(mm.reach, 0) AS reach,
      mm.recommend_pct,
      COALESCE(mm.is_hidden_gem, false) AS is_hidden_gem,
      CASE
        WHEN mm.weighted_rating IS NOT NULL
          THEN to_char(mm.weighted_rating, 'FM9.00') || ' · ' || mm.reach || ' reseñas'
        ELSE NULL
      END AS reason,
      m.overview,
      m.tagline,
      m.runtime_min
    FROM movies m
    LEFT JOIN movie_metrics mm ON mm.movie_id = m.movie_id
    WHERE m.movie_id = $1
    LIMIT 1
    `,
    [movieId]
  );

  return rows[0] ? mapRow(rows[0]) : null;
}
