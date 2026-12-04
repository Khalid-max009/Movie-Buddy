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
  const [posterPreview, setPosterPreview] = useState("");
  const canvasRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (picks && picks.length > 0) {
      setSelected(picks.slice(0, 5));
    }
  }, [picks]);

  useEffect(() => {
    return () => {
      if (posterPreview) URL.revokeObjectURL(posterPreview);
    };
  }, [posterPreview]);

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

  const copyShareCaption = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      return true;
    } catch {
      return false;
    }
  };

  const generatePosterBlob = async () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.width = 1080;
    canvas.height = 1350;

    const grad = ctx.createLinearGradient(0, 0, 0, 1350);
    grad.addColorStop(0, "#111827");
    grad.addColorStop(1, "#090d16");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = "#ef4444";
    ctx.fillRect(60, 56, 8, 76);

    ctx.fillStyle = "#f87171";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("MOVIEBUDDY • TOP 5 PICKS", 82, 82);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 42px sans-serif";
    ctx.fillText((listTitle || "My Top 5 Picks").slice(0, 32), 82, 130);

    const loadImg = (url) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });

    const slots = [
      { x: 60, y: 185, w: 300, h: 420 },
      { x: 390, y: 185, w: 300, h: 420 },
      { x: 720, y: 185, w: 300, h: 420 },
      { x: 225, y: 695, w: 300, h: 420 },
      { x: 555, y: 695, w: 300, h: 420 }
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
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(
          (movie.title || movie.name || "Movie").slice(0, 18),
          slot.x + 18,
          slot.y + 200
        );
      }

      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(slot.x + 12, slot.y + 12, 54, 42);
      ctx.fillStyle = "#090d16";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(`#${i + 1}`, slot.x + 20, slot.y + 41);

      const titleText = (movie.title || movie.name || "Untitled").slice(0, 24);
      const yearText = (movie.release_date || movie.first_air_date || "").slice(0, 4);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(titleText, slot.x, slot.y + slot.h + 28);

      if (yearText) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "19px sans-serif";
        ctx.fillText(yearText, slot.x, slot.y + slot.h + 52);
      }
    }

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(60, 1245);
    ctx.lineTo(1020, 1245);
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "22px sans-serif";
    ctx.fillText(`Curated on MovieBuddy • ${window.location.host}`, 60, 1290);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not generate image.");
    return blob;
  };

  const handleShareCardImage = async (platformLabel = "WhatsApp / Instagram") => {
    if (selected.length === 0 || generating) return false;
    setGenerating(true);
    setShareStatus("");

    try {
      const copied = await copyShareCaption();
      const blob = await generatePosterBlob();
      const previewUrl = URL.createObjectURL(blob);
      setPosterPreview(previewUrl);

      const file = new File([blob], "moviebuddy-top5.png", { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: listTitle,
          text: `Check out ${listTitle} on MovieBuddy!`,
          files: [file]
        });
        completeShareFlow();
        return true;
      }

      const a = document.createElement("a");
      a.href = previewUrl;
      a.download = "moviebuddy-top5.png";
      a.click();
      setShareStatus(
        `${copied ? "Caption & link copied! " : ""}Poster preview ready & moviebuddy-top5.png downloaded! Attach the image and paste in ${platformLabel}, then tap "Finish & Reset Top 5".`
      );
      return true;
    } catch (err) {
      if (err?.name !== "AbortError") {
        setShareStatus("Couldn't share image directly. Try downloading the poster or sending the link.");
      }
      return false;
    } finally {
      setGenerating(false);
    }
  };

  const handleShareWhatsApp = async () => {
    if (selected.length === 0 || generating) return;
    setGenerating(true);
    setShareStatus("");

    const copied = await copyShareCaption();
    const blob = await generatePosterBlob().catch(() => null);

    if (blob) {
      const file = new File([blob], "moviebuddy-top5.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: listTitle,
            text: buildShareText(),
            files: [file]
          });
          setGenerating(false);
          completeShareFlow();
          return;
        } catch (err) {
          if (err?.name === "AbortError") {
            setGenerating(false);
            setShareStatus(
              copied
                ? "Caption & /shared link copied to clipboard! Choose WhatsApp in the share sheet or paste directly."
                : "Share canceled."
            );
            return;
          }
        }
      }

      const url = URL.createObjectURL(blob);
      setPosterPreview(url);
      const a = document.createElement("a");
      a.href = url;
      a.download = "moviebuddy-top5.png";
      a.click();
    }

    setGenerating(false);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(buildShareText())}`,
      "_blank",
      "noopener,noreferrer"
    );
    setShareStatus(
      `${copied ? "Caption & link copied! " : ""}WhatsApp opened & moviebuddy-top5.png downloaded—attach the image in WhatsApp, then tap "Finish & Reset Top 5".`
    );
  };

  const handleShareFacebook = async () => {
    if (selected.length === 0) return;
    await copyShareCaption();
    const url = encodeURIComponent(buildShareUrl());
    const quote = encodeURIComponent(`🎬 ${listTitle} — Check out my Top 5 picks on MovieBuddy!`);
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${quote}`,
      "_blank",
      "noopener,noreferrer"
    );
    completeShareFlow();
  };

  const handleShareLinkedIn = async () => {
    if (selected.length === 0) return;
    await copyShareCaption();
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
    await copyShareCaption();
    const ok = await handleShareCardImage("Instagram");
    if (ok) {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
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

        {posterPreview && (
          <div style={{ marginBottom: "12px", textAlign: "center" }}>
            <img
              src={posterPreview}
              alt="Generated Top 5 Poster Preview"
              style={{
                maxHeight: "240px",
                width: "auto",
                borderRadius: "10px",
                border: "1px solid #334155"
              }}
            />
          </div>
        )}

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
            onClick={() => handleShareCardImage("WhatsApp / Instagram")}
            disabled={selected.length === 0 || generating}
          >
            {generating ? "Creating Image..." : "📲 Share 5-Card Image (WhatsApp / IG)"}
          </button>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              className="share-wa-btn"
              onClick={handleShareWhatsApp}
              disabled={selected.length === 0 || generating}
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
              onClick={completeShareFlow}
            >
              Finish & Reset Top 5
            </button>
          )}
        </div>

        <canvas ref={canvasRef} style={{ display: "none" }} />
      </div>
    </div>
  );
}