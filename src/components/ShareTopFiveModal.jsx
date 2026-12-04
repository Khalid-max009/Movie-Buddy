 import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTopPicks } from "../contexts/TopPicksContext";
import "../css/ShareTopFiveModal.css";

export default function ShareTopFiveModal({ availableMovies = [], onClose }) {
  const { picks, clearPicks } = useTopPicks();
  const [selected, setSelected] = useState([]);
  const [listTitle, setListTitle] = useState("My Top 5 Must-Watch Picks");
  const [generating, setGenerating] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const canvasRef = useRef(null);
  const navigate = useNavigate();

  // Sync any movies pre-selected via "+ Top 5" on movie cards
  useEffect(() => {
    if (picks && picks.length > 0) {
      setSelected(picks.slice(0, 5));
    }
  }, [picks]);

  const completeShareFlow = () => {
    setSelected([]);
    clearPicks();
    onClose();
    navigate("/home");
  };

  const toggleMovie = (movie) => {
    setShareStatus("");
    setSelected((prev) => {
      const exists = prev.some((m) => m.id === movie.id);
      if (exists) return prev.filter((m) => m.id !== movie.id);
      if (prev.length >= 5) {
        setShareStatus("Maximum of 5 cards reached. Tap a selected movie to remove it.");
        return prev;
      }
      return [...prev, movie];
    });
  };

  const buildShareUrl = () => {
    const ids = selected
      .map((m) => `${m.media_type || (m.first_air_date ? "tv" : "movie")}:${m.id}`)
      .join(",");
    return `${window.location.origin}/shared?picks=${encodeURIComponent(ids)}&title=${encodeURIComponent(listTitle)}`;
  };

  const buildShareText = () => {
    const lines = selected.map(
      (m, i) =>
        `${i + 1}. ${m.title || m.name}${
          m.release_date || m.first_air_date
            ? ` (${(m.release_date || m.first_air_date).slice(0, 4)})`
            : ""
        }`
    );
    return `🎬 ${listTitle}\n\n${lines.join("\n")}\n\n👉 View cards on MovieBuddy:\n${buildShareUrl()}`;
  };

  const handleShareWhatsApp = () => {
    if (selected.length === 0) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(buildShareText())}`,
      "_blank",
      "noopener,noreferrer"
    );
    completeShareFlow();
  };

  const handleShareFacebook = () => {
    if (selected.length === 0) return;
    const url = encodeURIComponent(buildShareUrl());
    const quote = encodeURIComponent(`🎬 ${listTitle} — Check out my Top 5 picks on MovieBuddy!`);
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${quote}`,
      "_blank",
      "noopener,noreferrer"
    );
    completeShareFlow();
  };

  const handleShareLinkedIn = () => {
    if (selected.length === 0) return;
    const url = encodeURIComponent(buildShareUrl());
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      "_blank",
      "noopener,noreferrer"
    );
    completeShareFlow();
  };

  const handleShareInstagram = async () => {
    if (selected.length === 0 || generating) return;
    try {
      await navigator.clipboard.writeText(buildShareText());
    } catch {
      // Ignore clipboard restrictions
    }
    const shared = await handleShareCardImage("Instagram", false);
    if (shared) {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
      completeShareFlow();
    }
  };

  const handleShareCardImage = async (platformLabel = "WhatsApp / Instagram", autoFinish = true) => {
    if (selected.length === 0 || generating) return false;
    setGenerating(true);
    setShareStatus("");

    try {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      canvas.width = 1080;
      canvas.height = 1350; // 4:5 portrait — ideal for WhatsApp Status, Instagram & chats

      // Background
      const grad = ctx.createLinearGradient(0, 0, 0, 1350);
      grad.addColorStop(0, "#0f172a");
      grad.addColorStop(1, "#090d16");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Header
      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText("MOVIEBUDDY • TOP PICKS", 60, 85);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 44px sans-serif";
      ctx.fillText((listTitle || "My Top 5 Picks").slice(0, 34), 60, 145);

      // Load posters with CORS enabled
      const loadImg = (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = url;
        });

      const slots = [
        { x: 60, y: 200, w: 300, h: 450 },
        { x: 390, y: 200, w: 300, h: 450 },
        { x: 720, y: 200, w: 300, h: 450 },
        { x: 225, y: 700, w: 300, h: 450 },
        { x: 555, y: 700, w: 300, h: 450 }
      ];

      for (let i = 0; i < selected.length; i++) {
        const movie = selected[i];
        const slot = slots[i];
        const posterUrl = movie.poster_path
          ? `https://image.tmdb.org/t/p/w342${movie.poster_path}`
          : null;
        const img = posterUrl ? await loadImg(posterUrl) : null;

        ctx.fillStyle = "#1e293b";
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

        if (img) {
          ctx.drawImage(img, slot.x, slot.y, slot.w, slot.h);
        } else {
          ctx.fillStyle = "#cbd5e1";
          ctx.font = "bold 24px sans-serif";
          ctx.fillText(
            (movie.title || movie.name || "Movie").slice(0, 18),
            slot.x + 20,
            slot.y + 220
          );
        }

        // Number badge
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(slot.x + 12, slot.y + 12, 48, 48);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 26px sans-serif";
        ctx.fillText(`#${i + 1}`, slot.x + 20, slot.y + 45);
      }

      // Footer watermark
      ctx.fillStyle = "#94a3b8";
      ctx.font = "24px sans-serif";
      ctx.fillText(`Curated on MovieBuddy • ${window.location.host}`, 60, 1285);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not generate image.");

      const file = new File([blob], "moviebuddy-top5.png", { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: listTitle,
          text: `Check out ${listTitle} on MovieBuddy!`,
          files: [file]
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "moviebuddy-top5.png";
        a.click();
        URL.revokeObjectURL(url);
        setShareStatus(`Image downloaded! Open ${platformLabel} to post it to your Status or feed.`);
      }

      if (autoFinish) {
        completeShareFlow();
      }
      return true;
    } catch (err) {
      if (err?.name !== "AbortError") {
        setShareStatus("Couldn't share image directly. Try sharing the list link on WhatsApp.");
      }
      return false;
    } finally {
      setGenerating(false);
    }
  };

  const displayMovies = [
    ...picks,
    ...availableMovies.filter((m) => !picks.some((p) => p.id === m.id))
  ];

  return (
    <div className="share-modal-backdrop" onClick={onClose}>
      <div className="share-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="share-modal-header">
          <h3>Share Your 5 Movie Cards ({selected.length}/5)</h3>
          <button type="button" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <input
          type="text"
          value={listTitle}
          onChange={(e) => setListTitle(e.target.value)}
          placeholder="Name your 5-card pack (e.g. Weekend Sci-Fi Picks)"
        />

        {shareStatus && <p className="share-status-note">{shareStatus}</p>}

        <div className="share-picker-grid">
          {displayMovies.map((movie) => {
            const pickedIndex = selected.findIndex((m) => m.id === movie.id);
            const active = pickedIndex !== -1;
            return (
              <button
                key={movie.id}
                type="button"
                className={`share-pick-item ${active ? "selected" : ""}`}
                onClick={() => toggleMovie(movie)}
              >
                {active && <span className="share-pick-rank">#{pickedIndex + 1}</span>}
                {movie.poster_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
                    alt={movie.title || movie.name}
                    loading="lazy"
                  />
                ) : (
                  <div className="share-no-poster">No Poster</div>
                )}
                <span>{movie.title || movie.name}</span>
              </button>
            );
          })}
        </div>

        <div className="share-actions">
          <button
            type="button"
            className="share-img-btn"
            onClick={() => handleShareCardImage("WhatsApp / Instagram", true)}
            disabled={selected.length === 0 || generating}
          >
            {generating ? "Creating Image..." : "📲 Share 5-Card Image (WhatsApp / IG)"}
          </button>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              className="share-wa-btn"
              onClick={handleShareWhatsApp}
              disabled={selected.length === 0}
              style={{ backgroundColor: "#25D366", color: "#090d16", fontWeight: 700 }}
            >
              💬 WhatsApp
            </button>

            <button
              type="button"
              onClick={handleShareFacebook}
              disabled={selected.length === 0}
              style={{ backgroundColor: "#1877F2", color: "#ffffff", fontWeight: 700 }}
            >
              📘 Facebook
            </button>

            <button
              type="button"
              onClick={handleShareInstagram}
              disabled={selected.length === 0 || generating}
              style={{
                background: "linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)",
                color: "#ffffff",
                fontWeight: 700
              }}
            >
              📸 Instagram
            </button>

            <button
              type="button"
              onClick={handleShareLinkedIn}
              disabled={selected.length === 0}
              style={{ backgroundColor: "#0A66C2", color: "#ffffff", fontWeight: 700 }}
            >
              💼 LinkedIn
            </button>
          </div>

          {selected.length > 0 && (
            <button
              type="button"
              className="share-reset-btn"
              onClick={() => {
                setSelected([]);
                clearPicks();
              }}
            >
              Reset Selection
            </button>
          )}
        </div>

        <canvas ref={canvasRef} style={{ display: "none" }} />
      </div>
    </div>
  );
}