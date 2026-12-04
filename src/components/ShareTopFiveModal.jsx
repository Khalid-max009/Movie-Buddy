import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTopPicks } from "../contexts/TopPicksContext";
import "../css/ShareTopFiveModal.css";

const GENRE_MAP = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10762: "Kids",
  10765: "Sci-Fi & Fantasy",
  10768: "War & Politics"
};

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  if (!text) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  let str = text.trim();
  while (str.length > 1 && ctx.measureText(`${str}…`).width > maxWidth) {
    str = str.slice(0, -1).trimEnd();
  }
  return `${str}…`;
}

function formatRuntime(mins) {
  if (!mins || Number(mins) <= 0) return "";
  const total = Number(mins);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatGenres(movie) {
  if (Array.isArray(movie.genres) && movie.genres.length > 0) {
    return movie.genres
      .slice(0, 3)
      .map((g) => g.name)
      .filter(Boolean)
      .join(" / ");
  }
  if (Array.isArray(movie.genre_ids) && movie.genre_ids.length > 0) {
    return movie.genre_ids
      .slice(0, 3)
      .map((id) => GENRE_MAP[id])
      .filter(Boolean)
      .join(" / ");
  }
  return movie.media_type === "tv" || movie.first_air_date ? "TV Series" : "Cinema";
}

function formatQuote(movie) {
  if (movie.tagline && movie.tagline.trim()) {
    return `“${movie.tagline.trim()}”`;
  }
  if (movie.overview && movie.overview.trim()) {
    const firstSentence = movie.overview.trim().split(/(?<=[.!?])\s+/)[0];
    return `“${firstSentence}”`;
  }
  return "“Some stories stay with you long after the credits.”";
}

export default function ShareTopFiveModal({ availableMovies = [], onClose }) {
  const { picks, clearPicks } = useTopPicks();
  const [selected, setSelected] = useState([]);
  const [listTitle, setListTitle] = useState("My Top 5 Movies");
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

  const getMediaType = (movie) =>
    movie.media_type || (movie.first_air_date ? "tv" : "movie");

  // Update path below if your movie detail route differs (e.g. /details/:id)
  const buildMovieUrl = (movie) =>
    `${window.location.origin}/movie/${getMediaType(movie)}/${movie.id}`;

  const buildShareUrl = () => {
    const ids = selected.map((m) => `${getMediaType(m)}:${m.id}`).join(",");
    return `${window.location.origin}/shared?picks=${encodeURIComponent(ids)}&title=${encodeURIComponent(listTitle)}`;
  };

  const buildShareText = () => {
    const items = selected.map((m, i) => {
      const title = m.title || m.name || "Untitled";
      const year =
        m.release_date || m.first_air_date
          ? ` (${(m.release_date || m.first_air_date).slice(0, 4)})`
          : "";
      const rating = m.vote_average ? ` • ★ ${Number(m.vote_average).toFixed(1)}` : "";
      return `${i + 1}. ${title}${year}${rating}\n👉 ${buildMovieUrl(m)}`;
    });

    return `🎬 ${listTitle}\n\n${items.join("\n\n")}\n\n✨ Full Top 5 List:\n${buildShareUrl()}\n\nCreate yours on MovieBuddy — ${window.location.origin}`;
  };

  const handleCopyLink = async () => {
    if (selected.length === 0) return;
    const shareLink = buildShareUrl();
    try {
      await navigator.clipboard.writeText(shareLink);
      setShareStatus("Shared Top 5 link copied to clipboard!");
    } catch {
      setShareStatus(`Copy this link: ${shareLink}`);
    }
  };

  const generatePosterBlob = async () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.width = 1080;
    canvas.height = 1920; // Story / Status 9:16 portrait

    const loadImg = (url) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });

    // Optional backdrop from #1 pick + moody twilight gradient
    const firstBackdropUrl = selected[0]?.backdrop_path
      ? `https://image.tmdb.org/t/p/w1280${selected[0].backdrop_path}`
      : null;
    const backdropImg = firstBackdropUrl ? await loadImg(firstBackdropUrl) : null;

    const baseGrad = ctx.createLinearGradient(0, 0, 0, 1920);
    baseGrad.addColorStop(0, "#090d16");
    baseGrad.addColorStop(0.45, "#111827");
    baseGrad.addColorStop(0.78, "#271b14");
    baseGrad.addColorStop(1, "#090d16");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1080, 1920);

    if (backdropImg) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const scale = Math.max(1080 / backdropImg.width, 1920 / backdropImg.height);
      const bw = backdropImg.width * scale;
      const bh = backdropImg.height * scale;
      ctx.drawImage(backdropImg, (1080 - bw) / 2, (1920 - bh) / 2, bw, bh);
      ctx.restore();

      const overlay = ctx.createLinearGradient(0, 0, 0, 1920);
      overlay.addColorStop(0, "rgba(9, 13, 22, 0.78)");
      overlay.addColorStop(0.5, "rgba(15, 23, 42, 0.68)");
      overlay.addColorStop(0.82, "rgba(34, 22, 15, 0.72)");
      overlay.addColorStop(1, "rgba(9, 13, 22, 0.92)");
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, 1080, 1920);
    }

    // Header title & subtitle
    ctx.textAlign = "center";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "italic bold 64px Georgia, 'Times New Roman', serif";
    const cleanHeading = fitText(ctx, (listTitle || "My Top 5 Movies").trim(), 940);
    ctx.fillText(cleanHeading, 540, 155);

    // Subtle underline accent
    ctx.strokeStyle = "rgba(248, 250, 252, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(410, 182);
    ctx.lineTo(670, 174);
    ctx.stroke();

    ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
    ctx.font = "italic 28px Georgia, 'Times New Roman', serif";
    ctx.fillText("Different worlds. Same love for great stories.", 540, 230);

    ctx.textAlign = "left";

    // 5 stacked horizontal cards
    const cardX = 88;
    const cardW = 904;
    const cardH = 266;
    const startY = 272;
    const gap = 22;

    for (let i = 0; i < selected.length; i++) {
      const movie = selected[i];
      const y = startY + i * (cardH + gap);

      // Card surface
      ctx.save();
      roundRect(ctx, cardX, y, cardW, cardH, 24);
      ctx.fillStyle = "rgba(15, 23, 42, 0.76)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // Poster on left
      const posterW = 166;
      const posterH = 226;
      const posterX = cardX + 20;
      const posterY = y + 20;

      const posterUrl = movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : null;
      const posterImg = posterUrl ? await loadImg(posterUrl) : null;

      ctx.save();
      roundRect(ctx, posterX, posterY, posterW, posterH, 16);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.clip();

      if (posterImg) {
        const pScale = Math.max(posterW / posterImg.width, posterH / posterImg.height);
        const dw = posterImg.width * pScale;
        const dh = posterImg.height * pScale;
        ctx.drawImage(
          posterImg,
          posterX + (posterW - dw) / 2,
          posterY + (posterH - dh) / 2,
          dw,
          dh
        );
      } else {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText("No Poster", posterX + 36, posterY + 118);
      }
      ctx.restore();

      // Right column text
      const textX = posterX + posterW + 28;
      const textMaxW = cardX + cardW - textX - 24;

      // Rank badge (#1 - #5)
      const badgeSize = 44;
      const badgeY = y + 22;
      ctx.save();
      roundRect(ctx, textX, badgeY, badgeSize, badgeSize, 12);
      ctx.fillStyle = "rgba(51, 65, 85, 0.9)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(`${i + 1}`, textX + 15, badgeY + 30);

      // Title
      const title = movie.title || movie.name || "Untitled";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 34px sans-serif";
      ctx.fillText(fitText(ctx, title, textMaxW), textX, badgeY + 84);

      // Year • Genre • Runtime
      const year = (movie.release_date || movie.first_air_date || "").slice(0, 4);
      const genres = formatGenres(movie);
      const runtime = formatRuntime(movie.runtime);
      const metaParts = [year, genres, runtime].filter(Boolean);
      const metaLine = metaParts.length > 0
        ? metaParts.join("  •  ")
        : movie.vote_average
        ? `★ ${Number(movie.vote_average).toFixed(1)} / 10`
        : "MovieBuddy Pick";

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "22px sans-serif";
      ctx.fillText(fitText(ctx, metaLine, textMaxW), textX, badgeY + 122);

      // Italic quote / tagline
      ctx.fillStyle = "rgba(203, 213, 225, 0.78)";
      ctx.font = "italic 22px Georgia, 'Times New Roman', serif";
      ctx.fillText(fitText(ctx, formatQuote(movie), textMaxW), textX, badgeY + 178);
    }

    // Footer branding & promo
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(226, 232, 240, 0.7)";
    ctx.font = "600 20px sans-serif";
    ctx.letterSpacing = "3px";
    ctx.fillText(
      `MOVIEBUDDY  •  ${window.location.host.toUpperCase()}`,
      540,
      1742
    );

    ctx.fillStyle = "rgba(148, 163, 184, 0.65)";
    ctx.font = "18px sans-serif";
    ctx.fillText("Tap any title link in the caption to explore & watch", 540, 1776);
    ctx.textAlign = "left";

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not generate image.");
    return blob;
  };

  const handleShareCardImage = async (platformLabel = "WhatsApp / Instagram") => {
    if (selected.length === 0 || generating) return false;
    setGenerating(true);
    setShareStatus("");

    try {
      const blob = await generatePosterBlob();
      const previewUrl = URL.createObjectURL(blob);
      setPosterPreview(previewUrl);

      const file = new File([blob], "moviebuddy-top5.png", { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: listTitle,
          text: buildShareText(),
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
        `Poster preview ready & moviebuddy-top5.png downloaded! Attach it in ${platformLabel}, use "Copy Link" if needed, then tap "Finish & Reset Top 5".`
      );
      return true;
    } catch (err) {
      if (err?.name !== "AbortError") {
        setShareStatus("Couldn't share image directly. Try downloading the poster or copying the link.");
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
            setShareStatus('Share sheet closed. Tap "Copy Link" if you want the share link.');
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
      'WhatsApp opened with movie links & moviebuddy-top5.png downloaded—attach the poster in WhatsApp, then tap "Finish & Reset Top 5".'
    );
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
                maxHeight: "280px",
                width: "auto",
                borderRadius: "14px",
                border: "1px solid #334155",
                boxShadow: "0 12px 28px rgba(0,0,0,0.45)"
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

          <button
            type="button"
            onClick={handleCopyLink}
            disabled={selected.length === 0}
            style={{
              backgroundColor: "#1e293b",
              color: "#f8fafc",
              border: "1px solid #475569",
              fontWeight: 700
            }}
          >
            📋 Copy Link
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