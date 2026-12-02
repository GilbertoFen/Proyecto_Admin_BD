"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  InitialHomeData,
  MovieItem,
  SegmentItem,
} from "@/lib/queries";

type NavTab = "home" | "recommended" | "catalog" | "ratings";

interface Props {
  initialData: InitialHomeData;
  userEmail: string;
}

function formatScore(value: number | null): string {
  return value != null ? value.toFixed(1) : "—";
}

function formatMatch(movie: MovieItem): string | null {
  if (movie.recommend_pct != null) {
    return `${Math.round(movie.recommend_pct)}%`;
  }
  return null;
}

export default function StreamingHome({ initialData, userEmail }: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [activeSegment, setActiveSegment] = useState<SegmentItem | null>(
    initialData.activeSegment
  );
  const [forYouMovies, setForYouMovies] = useState<MovieItem[]>(
    initialData.forYou
  );
  const [loadingSegment, setLoadingSegment] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState("shelf");

  // Search results
  const [filteredMovies, setFilteredMovies] = useState<MovieItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Expanded shelves (5 by default, up to 20 when expanded)
  const [expandedShelves, setExpandedShelves] = useState<
    Record<string, boolean>
  >({});

  // Local user ratings & watchlist
  const [userRatings, setUserRatings] = useState<Record<number, number>>({});
  const [watchlist, setWatchlist] = useState<number[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Active movie modal
  const [activeMovie, setActiveMovie] = useState<MovieItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    try {
      const savedRatings = localStorage.getItem("meliodas_user_ratings");
      const savedWatchlist = localStorage.getItem("meliodas_watchlist");
      if (savedRatings) setUserRatings(JSON.parse(savedRatings));
      if (savedWatchlist) setWatchlist(JSON.parse(savedWatchlist));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeMovie && !dialog.open) {
      dialog.showModal();
    } else if (!activeMovie && dialog.open) {
      dialog.close();
    }
  }, [activeMovie]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setActiveMovie(null);
    };
    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss when native closedby="any" is unsupported (e.g. Safari)
    let cleanupFallback: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, []);

  const isDefaultShelfView =
    activeTab !== "ratings" &&
    searchQuery.trim() === "" &&
    selectedGenre === "all" &&
    minRating === 0 &&
    sortBy === "shelf";

  useEffect(() => {
    if (isDefaultShelfView || activeTab === "ratings") {
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams({
          q: searchQuery.trim(),
          genre: selectedGenre,
          minRating: String(minRating),
          sortBy: sortBy === "shelf" ? "rating" : sortBy,
          limit: "25",
        });
        const res = await fetch(`/api/movies?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setFilteredMovies(data.movies ?? []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Error buscando películas:", err);
        }
      } finally {
        setIsSearching(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, selectedGenre, minRating, sortBy, isDefaultShelfView, activeTab]);

  const handleSegmentChange = async (segmentId: number) => {
    const nextSeg =
      initialData.segments.find((s) => s.segment_id === segmentId) ?? null;
    setActiveSegment(nextSeg);
    if (!nextSeg) return;

    setLoadingSegment(true);
    try {
      const res = await fetch(`/api/movies?segmentId=${segmentId}`);
      if (res.ok) {
        const data = await res.json();
        setForYouMovies(data.forYou ?? []);
      }
    } catch (err) {
      console.error("Error cargando perfil:", err);
    } finally {
      setLoadingSegment(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  };

  const knownMoviesMap = useMemo(() => {
    const map = new Map<number, MovieItem>();
    for (const m of [
      ...initialData.everyone,
      ...initialData.hiddenGems,
      ...forYouMovies,
      ...filteredMovies,
    ]) {
      if (!map.has(m.movie_id)) map.set(m.movie_id, m);
    }
    return map;
  }, [initialData.everyone, initialData.hiddenGems, forYouMovies, filteredMovies]);

  const ratedMoviesList = useMemo(() => {
    const ids = new Set<number>([
      ...Object.keys(userRatings).map(Number),
      ...watchlist,
    ]);
    return Array.from(ids)
      .map((id) => knownMoviesMap.get(id))
      .filter((m): m is MovieItem => Boolean(m));
  }, [userRatings, watchlist, knownMoviesMap]);

  const heroMovie =
    forYouMovies[0] || initialData.everyone[0] || initialData.hiddenGems[0];

  const handleRateMovie = (movieId: number, stars: number) => {
    const next = { ...userRatings, [movieId]: stars };
    setUserRatings(next);
    try {
      localStorage.setItem("meliodas_user_ratings", JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    showToast(`Calificaste con ${stars} de 5 estrellas.`);
  };

  const handleToggleWatchlist = (movie: MovieItem) => {
    const exists = watchlist.includes(movie.movie_id);
    const next = exists
      ? watchlist.filter((id) => id !== movie.movie_id)
      : [...watchlist, movie.movie_id];
    setWatchlist(next);
    try {
      localStorage.setItem("meliodas_watchlist", JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    showToast(
      exists
        ? `"${movie.title}" eliminada de tu lista.`
        : `"${movie.title}" agregada a tu lista.`
    );
  };

  const handleNavClick = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === "home" || tab === "recommended") {
      setSearchQuery("");
      setSelectedGenre("all");
      setMinRating(0);
      setSortBy("shelf");
      const targetId = tab === "recommended" ? "catalogo" : "heroBanner";
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth" });
    } else if (tab === "catalog") {
      setSortBy("rating");
      document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const toggleExpandShelf = (shelfKey: string) => {
    setExpandedShelves((prev) => ({ ...prev, [shelfKey]: !prev[shelfKey] }));
  };

  const renderCard = (movie: MovieItem, highlight = false) => {
    const matchLabel = formatMatch(movie);
    return (
      <button
        type="button"
        key={`${movie.shelf ?? "grid"}-${movie.movie_id}`}
        className={`movie-card-poster ${highlight ? "active-outline" : ""}`}
        onClick={() => setActiveMovie(movie)}
      >
        {movie.poster_url && (
          <img
            className="poster-img"
            src={movie.poster_url}
            alt={movie.title}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.style.opacity = "0";
            }}
          />
        )}
        <div className="poster-gradient-overlay" />

        <div className="card-top-badges">
          {matchLabel ? (
            <span className="badge-match">{matchLabel}</span>
          ) : (
            <span />
          )}
          <span className="badge-year">{movie.release_year ?? "—"}</span>
        </div>

        <div className="card-content-bottom">
          <h4 className="card-title">{movie.title}</h4>
          <div className="card-meta-line">
            <span className="card-genre-tag">
              {movie.genres[0] ?? "Película"}
            </span>
            {movie.weighted_rating != null && (
              <span className="card-rating-tag">
                ★ {formatScore(movie.weighted_rating)}
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  const shelves = [
    {
      key: "everyone",
      title: "Lo que a todos les gusta",
      subtitle: "las favoritas de la comunidad",
      movies: initialData.everyone,
    },
    {
      key: "hidden_gems",
      title: "Joyas ocultas",
      subtitle: "muy bien calificadas, poco vistas",
      movies: initialData.hiddenGems,
    },
    {
      key: "for_you",
      title: activeSegment
        ? `Para ti: ${activeSegment.name}`
        : "Para ti",
      subtitle: "según tus gustos",
      movies: forYouMovies,
    },
  ];

  const isInWatchlist = heroMovie
    ? watchlist.includes(heroMovie.movie_id)
    : false;

  return (
    <>
      <header>
        <a
          href="#heroBanner"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick("home");
          }}
        >
          <div className="brand-icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
              <line x1="7" y1="2" x2="7" y2="22" />
              <line x1="17" y1="2" x2="17" y2="22" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <line x1="2" y1="7" x2="7" y2="7" />
              <line x1="2" y1="17" x2="7" y2="17" />
              <line x1="17" y1="17" x2="22" y2="17" />
              <line x1="17" y1="7" x2="22" y2="7" />
            </svg>
          </div>
          <div className="brand-name">
            meliodas<span>.mov</span>
          </div>
        </a>

        <nav aria-label="Navegación principal">
          <ul className="nav-links">
            <li>
              <button
                type="button"
                className={activeTab === "home" ? "active" : ""}
                onClick={() => handleNavClick("home")}
              >
                Inicio
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === "recommended" ? "active" : ""}
                onClick={() => handleNavClick("recommended")}
              >
                Recomendadas
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === "catalog" ? "active" : ""}
                onClick={() => handleNavClick("catalog")}
              >
                Catálogo
              </button>
            </li>
            <li>
              <button
                type="button"
                className={activeTab === "ratings" ? "active" : ""}
                onClick={() => handleNavClick("ratings")}
              >
                Mi Lista ({ratedMoviesList.length})
              </button>
            </li>
          </ul>
        </nav>

        <div className="header-right">
          <div className="user-profile" title={userEmail}>
            <div className="user-avatar" aria-hidden="true">
              {userEmail.charAt(0).toUpperCase()}
            </div>
            <select
              aria-label="Perfil de gustos"
              className="segment-select"
              value={activeSegment?.segment_id ?? ""}
              onChange={(e) => handleSegmentChange(Number(e.target.value))}
            >
              {initialData.segments.map((seg) => (
                <option key={seg.segment_id} value={seg.segment_id}>
                  {seg.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
            title="Cerrar sesión"
          >
            Salir
          </button>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        {heroMovie && (
          <section className="hero-banner" id="heroBanner">
            {heroMovie.poster_url && (
              <img
                className="hero-bg-img"
                src={heroMovie.poster_url}
                alt={heroMovie.title}
                fetchPriority="high"
              />
            )}
            <div className="hero-bg-gradient" />

            <div className="hero-content">
              <div className="hero-badge">Recomendada para ti</div>
              <h1 className="hero-title">{heroMovie.title}</h1>
              <div className="hero-meta">
                {heroMovie.recommend_pct != null && (
                  <span className="match-pill">
                    {Math.round(heroMovie.recommend_pct)}% recomendada
                  </span>
                )}
                <span>{heroMovie.release_year ?? "—"}</span>
                <span>•</span>
                <span>{heroMovie.genres.join(" / ") || "Película"}</span>
                {heroMovie.weighted_rating != null && (
                  <>
                    <span>•</span>
                    <span className="hero-rating">
                      ★ {formatScore(heroMovie.weighted_rating)}
                      {heroMovie.reach > 0
                        ? ` · ${heroMovie.reach.toLocaleString()} reseñas`
                        : ""}
                    </span>
                  </>
                )}
              </div>
              {heroMovie.overview && (
                <p className="hero-desc">{heroMovie.overview}</p>
              )}
              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setActiveMovie(heroMovie)}
                >
                  Ver Detalles y Calificar
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleToggleWatchlist(heroMovie)}
                >
                  {isInWatchlist ? "✓ En Mi Lista" : "+ Mi Lista"}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Filters & Search Controls */}
        <section className="controls-panel" aria-label="Filtros y búsqueda">
          <div className="search-row">
            <div className="search-box">
              <span className="search-icon" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                type="search"
                aria-label="Buscar película"
                placeholder="Buscar película por título o sinopsis..."
                enterKeyHint="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab === "ratings") setActiveTab("catalog");
                }}
              />
            </div>

            <div className="dropdown-group">
              <select
                aria-label="Filtrar por calificación mínima"
                className="filter-select"
                value={minRating}
                onChange={(e) => {
                  setMinRating(Number(e.target.value));
                  if (activeTab === "ratings") setActiveTab("catalog");
                }}
              >
                <option value={0}>Todas las calificaciones</option>
                <option value={4.2}>★ 4.2 o más</option>
                <option value={4.0}>★ 4.0 o más</option>
                <option value={3.8}>★ 3.8 o más</option>
              </select>

              <select
                aria-label="Ordenar catálogo"
                className="filter-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  if (activeTab === "ratings") setActiveTab("catalog");
                }}
              >
                <option value="shelf">Por secciones</option>
                <option value="affinity">Más recomendadas</option>
                <option value="rating">Mejor calificadas</option>
                <option value="year">Más recientes</option>
                <option value="votes">Más populares</option>
              </select>
            </div>
          </div>

          <div className="genre-chips" role="group" aria-label="Géneros">
            <button
              type="button"
              className={`chip ${selectedGenre === "all" ? "active" : ""}`}
              onClick={() => {
                setSelectedGenre("all");
                if (activeTab === "ratings") setActiveTab("home");
              }}
            >
              Todos los géneros
            </button>
            {initialData.genres.map((g) => (
              <button
                type="button"
                key={g.genre_id}
                className={`chip ${selectedGenre === g.name ? "active" : ""}`}
                onClick={() => {
                  setSelectedGenre(g.name);
                  if (activeTab === "ratings") setActiveTab("catalog");
                }}
              >
                {g.name}
              </button>
            ))}
          </div>
        </section>

        {/* Catalog / Shelves */}
        <section id="catalogo">
          <div className="section-header">
            <h2 className="section-title">
              {activeTab === "ratings"
                ? "Mi Lista y Calificaciones"
                : isDefaultShelfView
                  ? "Recomendaciones para ti"
                  : "Resultados"}
            </h2>

            {!isDefaultShelfView && (
              <span className="section-counter">
                {activeTab === "ratings"
                  ? `${ratedMoviesList.length} ${ratedMoviesList.length === 1 ? "película" : "películas"}`
                  : isSearching
                    ? "Buscando..."
                    : `${filteredMovies.length} ${filteredMovies.length === 1 ? "película" : "películas"}`}
              </span>
            )}
          </div>

          {activeTab === "ratings" ? (
            ratedMoviesList.length === 0 ? (
              <div className="empty-state">
                <h3>Aún no tienes películas guardadas</h3>
                <p>
                  Abre cualquier película para calificarla o agregarla a tu
                  lista.
                </p>
              </div>
            ) : (
              <div className="shelf-grid">
                {ratedMoviesList.map((movie) => renderCard(movie))}
              </div>
            )
          ) : isDefaultShelfView ? (
            <div className="shelves-container">
              {shelves.map((shelf) => {
                if (shelf.movies.length === 0) return null;
                const isExpanded = Boolean(expandedShelves[shelf.key]);
                const visible = isExpanded
                  ? shelf.movies
                  : shelf.movies.slice(0, 5);
                return (
                  <div className="shelf-block" key={shelf.key}>
                    <div className="shelf-header">
                      <div className="shelf-header-left">
                        <h3 className="shelf-title">{shelf.title}</h3>
                        <span className="shelf-subtitle">
                          · {shelf.subtitle}
                          {shelf.key === "for_you" && loadingSegment
                            ? " · actualizando..."
                            : ""}
                        </span>
                      </div>
                      {shelf.movies.length > 5 && (
                        <button
                          type="button"
                          className="shelf-toggle"
                          onClick={() => toggleExpandShelf(shelf.key)}
                        >
                          {isExpanded
                            ? "Ver menos"
                            : `Ver todas (${shelf.movies.length})`}
                        </button>
                      )}
                    </div>
                    <div className="shelf-grid">
                      {visible.map((movie, idx) =>
                        renderCard(
                          movie,
                          shelf.key === "everyone" && idx === 2
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : isSearching ? (
            <div className="empty-state">
              <h3>Buscando películas...</h3>
            </div>
          ) : filteredMovies.length === 0 ? (
            <div className="empty-state">
              <h3>No se encontraron películas</h3>
              <p>Intenta con otro título o ajusta los filtros.</p>
            </div>
          ) : (
            <div className="shelf-grid">
              {filteredMovies.map((movie) => renderCard(movie))}
            </div>
          )}
        </section>
      </main>

      {/* Native Modal Dialog for Details */}
      <dialog
        ref={dialogRef}
        className="movie-dialog"
        aria-labelledby="modalTitle"
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {activeMovie && (
          <>
            <div className="modal-header-img">
              {activeMovie.poster_url && (
                <img
                  className="modal-poster-bg"
                  src={activeMovie.poster_url}
                  alt={activeMovie.title}
                />
              )}
              <div className="modal-gradient" />
              <form method="dialog">
                <button
                  type="submit"
                  className="modal-close-btn"
                  aria-label="Cerrar detalles"
                  title="Cerrar"
                >
                  &times;
                </button>
              </form>
            </div>

            <div className="modal-body">
              <h1 className="modal-title" id="modalTitle">
                {activeMovie.title}
              </h1>
              {activeMovie.tagline && (
                <p className="modal-tagline">“{activeMovie.tagline}”</p>
              )}

              <div className="modal-tags">
                {activeMovie.release_year && (
                  <span className="modal-tag modal-tag-highlight">
                    {activeMovie.release_year}
                  </span>
                )}
                {activeMovie.runtime_min && (
                  <span className="modal-tag">
                    {activeMovie.runtime_min} min
                  </span>
                )}
                {activeMovie.is_hidden_gem && (
                  <span className="modal-tag modal-tag-highlight">
                    Joya oculta
                  </span>
                )}
                {activeMovie.genres.map((g) => (
                  <span className="modal-tag" key={g}>
                    {g}
                  </span>
                ))}
              </div>

              <p className="modal-overview">
                {activeMovie.overview || "Sin sinopsis disponible."}
              </p>

              {(activeMovie.weighted_rating != null ||
                activeMovie.reach > 0 ||
                activeMovie.recommend_pct != null) && (
                <div className="db-insight-box">
                  <h2>Valoración de la comunidad</h2>
                  <div className="db-metrics">
                    <div className="metric-item">
                      <span className="metric-label">Calificación</span>
                      <span className="metric-value">
                        {activeMovie.weighted_rating != null
                          ? `★ ${activeMovie.weighted_rating.toFixed(1)} / 5.0`
                          : "—"}
                      </span>
                    </div>
                    <div className="metric-item">
                      <span className="metric-label">Reseñas</span>
                      <span className="metric-value">
                        {activeMovie.reach.toLocaleString()}
                      </span>
                    </div>
                    {activeMovie.recommend_pct != null && (
                      <div className="metric-item">
                        <span className="metric-label">La recomiendan</span>
                        <span
                          className="metric-value"
                          style={{ color: "var(--accent-green)" }}
                        >
                          {Math.round(activeMovie.recommend_pct)}%
                        </span>
                      </div>
                    )}
                    {activeMovie.runtime_min && (
                      <div className="metric-item">
                        <span className="metric-label">Duración</span>
                        <span className="metric-value">
                          {activeMovie.runtime_min} min
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="user-rating-section">
                <p>¿Ya la viste? Califícala:</p>
                <div className="stars-input">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const current = userRatings[activeMovie.movie_id] ?? 0;
                    return (
                      <button
                        type="button"
                        key={star}
                        className={`star-btn ${star <= current ? "rated" : ""}`}
                        aria-label={`Calificar con ${star} de 5 estrellas`}
                        title={`${star} de 5`}
                        onClick={() =>
                          handleRateMovie(activeMovie.movie_id, star)
                        }
                      >
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                        </svg>
                      </button>
                    );
                  })}
                </div>
                {userRatings[activeMovie.movie_id] && (
                  <small className="rating-feedback">
                    Tu calificación: {userRatings[activeMovie.movie_id]} de 5
                    estrellas
                  </small>
                )}
              </div>

              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleToggleWatchlist(activeMovie)}
                >
                  {watchlist.includes(activeMovie.movie_id)
                    ? "✓ En Mi Lista"
                    : "+ Mi Lista"}
                </button>
                <form method="dialog">
                  <button type="submit" className="btn btn-primary" autoFocus>
                    Cerrar
                  </button>
                </form>
              </div>
            </div>
          </>
        )}
      </dialog>

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      <footer>
        <p>
          <strong>meliodas.mov</strong> — Tu plataforma de cine y
          recomendaciones
        </p>
      </footer>
    </>
  );
}
