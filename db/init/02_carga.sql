COPY collections       FROM '/data/clean/collections.csv'       WITH (FORMAT csv, HEADER true);
COPY movies            FROM '/data/clean/movies.csv'         WITH (FORMAT csv, HEADER true);
COPY genres             FROM '/data/clean/genres.csv'           WITH (FORMAT csv, HEADER true);
COPY movie_genres       FROM '/data/clean/movie_genres.csv'   WITH (FORMAT csv, HEADER true);
COPY companies         FROM '/data/clean/companies.csv'         WITH (FORMAT csv, HEADER true);
COPY movie_companies FROM '/data/clean/movie_companies.csv' WITH (FORMAT csv, HEADER true);
COPY countries            FROM '/data/clean/countries.csv'            WITH (FORMAT csv, HEADER true);
COPY movie_countries     FROM '/data/clean/movie_countries.csv'     WITH (FORMAT csv, HEADER true);
COPY languages           FROM '/data/clean/languages.csv'           WITH (FORMAT csv, HEADER true);
COPY movie_languages   FROM '/data/clean/movie_languages.csv'   WITH (FORMAT csv, HEADER true);
COPY users          FROM '/data/clean/users.csv'          WITH (FORMAT csv, HEADER true);
COPY ratings    FROM '/data/clean/ratings.csv'    WITH (FORMAT csv, HEADER true);

ANALYZE;