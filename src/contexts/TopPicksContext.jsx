import { createContext, useContext, useState, useEffect } from "react";

const TopPicksContext = createContext();
const STORAGE_KEY = "moviebuddy_top5_picks";

export function TopPicksProvider({ children }) {
  const [picks, setPicks] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [toast, setToast] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(picks));
    } catch (err) {
      console.error("Failed to save Top 5 picks:", err);
    }
  }, [picks]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const togglePick = (movie) => {
    if (!movie?.id) return;

    setPicks((prev) => {
      const exists = prev.some((m) => m.id === movie.id);
      if (exists) {
        showToast(`Removed "${movie.title || movie.name}" from Top 5`);
        return prev.filter((m) => m.id !== movie.id);
      }
      if (prev.length >= 5) {
        showToast("Top 5 pack is full! Remove one or share now.");
        return prev;
      }

      const compactMovie = {
        id: movie.id,
        title: movie.title || movie.name,
        poster_path: movie.poster_path || null,
        release_date: movie.release_date || movie.first_air_date || "",
        media_type: movie.media_type || (movie.first_air_date ? "tv" : "movie")
      };

      const next = [...prev, compactMovie];
      showToast(`Added to Top 5 (${next.length}/5)`);
      return next;
    });
  };

  const removePick = (id) => {
    setPicks((prev) => prev.filter((m) => m.id !== id));
  };

  const clearPicks = () => setPicks([]);

  const getPickRank = (id) => {
    const idx = picks.findIndex((m) => m.id === id);
    return idx === -1 ? null : idx + 1;
  };

  return (
    <TopPicksContext.Provider
      value={{ picks, togglePick, removePick, clearPicks, getPickRank, toast }}
    >
      {children}
    </TopPicksContext.Provider>
  );
}

export function useTopPicks() {
  return useContext(TopPicksContext);
}