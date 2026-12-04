import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY;

export default function SharedTopFive() {
  const [searchParams] = useSearchParams();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  const rawPicks = searchParams.get("picks") || "";
  const listTitle = searchParams.get("title") || "Shared Top 5 Picks";

  useEffect(() => {
    async function loadSharedPicks() {
      const items = rawPicks
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
        .slice(0, 5);

      if (items.length === 0) {
        setMovies([]);
        setLoading(false);
        return;
      }

      try {
        const results = await Promise.all(
          items.map(async (item) => {
            const [type, id] = item.includes(":") ? item.split(":") : ["movie", item];
            const mediaType = type === "tv" ? "tv" : "movie";
            const res = await fetch(
              `https://api.themoviedb.org/3/${mediaType}/${id}?api_key=${TMDB_API_KEY}`
            );
            if (!res.ok) return null;
            const data = await res.json();
            return { ...data, media_type: mediaType };
          })
        );
        setMovies(results.filter(Boolean));
      } catch (err) {
        console.error("Error loading shared picks:", err);
      } finally {
        setLoading(false);
      }
    }

    loadSharedPicks();
  }, [rawPicks]);

  return (
    <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "28px 16px 60px" }}>
      <div style={{ textAlign: "center", marginBottom: "28px" }}>
        <span
          style={{
            display: "inline-block",
            background: "rgba(245, 158, 11, 0.15)",
            color: "#fbbf24",
            border: "1px solid rgba(251, 191, 36, 0.4)",
            padding: "5px 14px",
            borderRadius: "999px",
            fontSize: "0.8rem",
            fontWeight: "700",
            marginBottom: "10px",
          }}
        >
          🏆 MOVIEBUDDY TOP 5 LIST
        </span>
        <h1 style={{ fontSize: "1.8rem", margin: "0 0 8px" }}>{listTitle}</h1>
        <p style={{ color: "#94a3b8", fontSize: "0.95rem" }}>
          Curated recommendations shared via MovieBuddy
        </p>
      </div>

      {loading ? (
        <p style={{ textAlign: "center", color: "#94a3b8" }}>Loading shared picks...</p>
      ) : movies.length === 0 ? (
        <p style={{ textAlign: "center", color: "#94a3b8" }}>
          No movies found in this shared link.
        </p>
      ) : (
        <div className="movies-grid" style={{ justifyContent: "center" }}>
          {movies.map((movie, index) => (
            <div key={`${movie.media_type}-${movie.id}`} className="MovieCard">
              <div className="poster-container">
                <img
                  src={
                    movie.poster_path
                      ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                      : "https://via.placeholder.com/500x750?text=No+Poster"
                  }
                  alt={movie.title || movie.name}
                />
                <span className="top5-card-btn active">🏆 #{index + 1}</span>
              </div>
              <div className="who">
                <h2>{movie.title || movie.name}</h2>
                <span className="release-year">
                  {(movie.release_date || movie.first_air_date || "").slice(0, 4) || "N/A"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: "36px" }}>
        <Link
          to="/home"
          style={{
            display: "inline-block",
            backgroundColor: "#e50914",
            color: "#ffffff",
            padding: "12px 24px",
            borderRadius: "999px",
            fontWeight: "700",
            textDecoration: "none",
          }}
        >
          🎬 Build & Share Your Own Top 5 on MovieBuddy
        </Link>
      </div>
    </div>
  );
}