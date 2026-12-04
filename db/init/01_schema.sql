--Schema de normalizacion (OLTP)
CREATE TABLE collections (
    collection_id  INT PRIMARY KEY,                
    name           TEXT NOT NULL,
    poster_path    TEXT,
    backdrop_path  TEXT
);

CREATE TABLE movies (
    movie_id           INT PRIMARY KEY,           
    movielens_id       INT UNIQUE,               
    imdb_id            VARCHAR(9) UNIQUE,     
    title              TEXT NOT NULL,
    original_title     TEXT,
    original_language  VARCHAR(2),             
    overview           TEXT,
    tagline            TEXT,
    release_date       DATE,
    runtime_min        SMALLINT CHECK (runtime_min > 0),       
    budget_usd         BIGINT   CHECK (budget_usd > 0),        
    revenue_usd        BIGINT   CHECK (revenue_usd > 0),   
    tmdb_popularity    NUMERIC(10,4) CHECK (tmdb_popularity >= 0),
    tmdb_vote_count    INT CHECK (tmdb_vote_count >= 0),
    tmdb_vote_average  NUMERIC(3,1) CHECK (tmdb_vote_average BETWEEN 0 AND 10),
    status             TEXT CHECK (status IN ('Released','Rumored','Post Production',
                                              'In Production','Planned','Canceled')),
    is_adult           BOOLEAN NOT NULL DEFAULT false,
    poster_path        TEXT,                   
    homepage           TEXT,
    collection_id      INT REFERENCES collections(collection_id)
);

CREATE TABLE genres (
    genre_id  INT PRIMARY KEY,                 
    name      TEXT NOT NULL UNIQUE
);

CREATE TABLE movie_genres (                       
    movie_id  INT NOT NULL REFERENCES movies(movie_id) ON DELETE CASCADE,
    genre_id  INT NOT NULL REFERENCES genres(genre_id),
    PRIMARY KEY (movie_id, genre_id)
);

CREATE TABLE companies (
    company_id  INT PRIMARY KEY,              
    name        TEXT NOT NULL
);

CREATE TABLE movie_companies (                      
    movie_id    INT NOT NULL REFERENCES movies(movie_id) ON DELETE CASCADE,
    company_id  INT NOT NULL REFERENCES companies(company_id),
    PRIMARY KEY (movie_id, company_id)
);

CREATE TABLE countries (
    country_iso  CHAR(2) PRIMARY KEY,               
    name         TEXT NOT NULL
);

CREATE TABLE movie_countries (                   
    movie_id     INT     NOT NULL REFERENCES movies(movie_id) ON DELETE CASCADE,
    country_iso  CHAR(2) NOT NULL REFERENCES countries(country_iso),
    PRIMARY KEY (movie_id, country_iso)
);

CREATE TABLE languages (
    language_iso  VARCHAR(2) PRIMARY KEY,       
    name          TEXT                         
);

CREATE TABLE movie_languages (                     
    movie_id      INT        NOT NULL REFERENCES movies(movie_id) ON DELETE CASCADE,
    language_iso  VARCHAR(2) NOT NULL REFERENCES languages(language_iso),
    PRIMARY KEY (movie_id, language_iso)
);

CREATE TABLE users (
    user_id  INT PRIMARY KEY
);

CREATE TABLE ratings (
    user_id   INT NOT NULL REFERENCES users(user_id),
    movie_id  INT NOT NULL REFERENCES movies(movie_id),
    rating    NUMERIC(2,1) NOT NULL
              CHECK (rating BETWEEN 0.5 AND 5
                     AND rating * 2 = TRUNC(rating * 2)),         
    rated_at  TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, movie_id)              
);

--Metricas (Tablas UI)
CREATE TABLE movie_metrics (
    movie_id         INT PRIMARY KEY REFERENCES movies(movie_id) ON DELETE CASCADE,
    reach            INT NOT NULL CHECK (reach > 0),                
    avg_rating       NUMERIC(3,2) NOT NULL,                      
    weighted_rating  NUMERIC(3,2) NOT NULL,                        
    recommend_pct    NUMERIC(5,2) NOT NULL CHECK (recommend_pct BETWEEN 0 AND 100), 
    is_hidden_gem    BOOLEAN NOT NULL DEFAULT false,
    computed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE segments (
    segment_id  SMALLINT PRIMARY KEY,
    genre_id    INT NOT NULL UNIQUE REFERENCES genres(genre_id),
    name        TEXT NOT NULL,                 
    user_count  INT NOT NULL DEFAULT 0
);

CREATE TABLE user_segments (
    user_id     INT PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    segment_id  SMALLINT NOT NULL REFERENCES segments(segment_id),
    affinity    NUMERIC(6,3) NOT NULL              
);

CREATE TABLE home_feed (
    shelf         TEXT NOT NULL CHECK (shelf IN ('everyone','hidden_gems','for_you')),
    segment_id    SMALLINT REFERENCES segments(segment_id),       
    slot          SMALLINT NOT NULL CHECK (slot > 0),
    movie_id      INT NOT NULL REFERENCES movies(movie_id) ON DELETE CASCADE,
    score         NUMERIC(6,3) NOT NULL,
    reason        TEXT,                                               
    generated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((shelf = 'for_you') = (segment_id IS NOT NULL))
);
CREATE UNIQUE INDEX home_feed_unique_slot ON home_feed (shelf, COALESCE(segment_id, 0), slot);

CREATE VIEW v_home_feed WITH (security_invoker = on) AS
SELECT f.shelf,
       f.segment_id,
       s.name                                       AS segment,
       f.slot,
       m.movie_id,
       m.title,
       EXTRACT(YEAR FROM m.release_date)::INT       AS release_year,
       'https://image.tmdb.org/t/p/w500' || m.poster_path AS poster_url,
       (SELECT string_agg(g.name, ' / ' ORDER BY g.name)
          FROM movie_genres mg JOIN genres g ON g.genre_id = mg.genre_id
         WHERE mg.movie_id = m.movie_id)            AS genres,
       mm.weighted_rating,
       mm.reach,
       mm.recommend_pct,
       f.reason
FROM home_feed f
JOIN movies m              ON m.movie_id = f.movie_id
LEFT JOIN segments s       ON s.segment_id = f.segment_id
LEFT JOIN movie_metrics mm ON mm.movie_id = f.movie_id;
