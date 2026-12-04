import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTopPicks } from "../contexts/TopPicksContext";
import "../css/ShareTopFiveModal.css";

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitTextSingleLine(ctx, text, maxWidth, ellipsis = "…") {
  if (!text) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + ellipsis).width > maxWidth) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return trimmed + ellipsis;
}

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

  const getMediaType = (movie) =>
    movie.media_type || (movie.first_air_date ? "tv" : "movie");

  const buildMovieUrl = (movie) =>
    `${window.location.origin}/movie/${getMediaType(movie)}/${movie.id}`;

  const buildShareUrl = () => {
    const ids = selected
      .map((m) => `${getMediaType(m)}:${m.id}`)
      .join(",");
    return `${window.location.origin}/shared?picks=${encodeURIComponent(ids)}&title=${encodeURIComponent(listTitle)}`;
  };

  const buildShareText = () => {
    const lines = selected.map((m, i) => {
      const year =
        m.release_date || m.first_air_date
          ? ` (${(m.release_date || m.first_air_date).slice(0, 4)})`
          : "";
      const rating = m.vote_average ? ` ★${Number(m.vote_average).toFixed(1)}` : "";
      return `${i + 1}. ${m.title || m.name}${year}${rating}\n   🔗 ${buildMovieUrl(m)}`;
    });

    return `🎬 ${listTitle}\n\n${lines.join("\n\n")}\n\n✨ Full Top 5 list:\n${buildShareUrl()}`;
  };

  const handleCopyLink = async () => {
    if (selected.length === 0) return;
    const shareLink = buildShareUrl();
    try {
      await navigator.clipboard.writeText(shareLink);
      setShareStatus("Shared list link copied to clipboard!");
    } catch {
      setShareStatus(`Copy this link: ${shareLink}`);
    }
  };

  const generatePosterBlob = async () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.width = 1080;
    canvas.height = 1350; // 4:5 portrait

    // Rich dark backdrop + ambient red/amber glow
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
    bgGrad.addColorStop(0, "#0b1120");
    bgGrad.addColorStop(0.55, "#111827");
    bgGrad.addColorStop(1, "#070a12");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1350);

    const topGlow = ctx.createRadialGradient(220, 90, 20, 220, 90, 520);
    topGlow.addColorStop(0, "rgba(239, 68, 68, 0.22)");
    topGlow.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, 1080, 650);

    // Header badge & list title
    ctx.fillStyle = "#ef4444";
    drawRoundedRect(ctx, 60, 54, 10, 82, 5);
    ctx.fill();

    ctx.fillStyle = "#fca5a5";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("MOVIEBUDDY  •  TOP 5 CURATED PICKS", 86, 80);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px sans-serif";
    const cleanTitle = fitTextSingleLine(
      ctx,
      (listTitle || "My Top 5 Must-Watch Picks").trim(),
      930
    );
    ctx.fillText(cleanTitle, 86, 128);

    const loadImg = (url) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      });

    // 3 cards on row 1, 2 centered cards on row 2
    const slots = [
      { x: 60, y: 185, w: 300, h: 425 },
      { x: 390, y: 185, w: 300, h: 425 },
      { x: 720, y: 185, w: 300, h: 425 },
      { x: 225, y: 705, w: 300, h: 425 },
      { x: 555, y: 705, w: 300, h: 425 }
    ];

    for (let i = 0; i < selected.length; i++) {
      const movie = selected[i];
      const slot = slots[i];
      const posterUrl = movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : null;
      const img = posterUrl ? await loadImg(posterUrl) : null;

      // Subtle card backing & border
      ctx.save();
      drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 18);
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.clip();

      if (img) {
        ctx.drawImage(img, slot.x, slot.y, slot.w, slot.h);
        // Bottom vignette for readability
        const vignette = ctx.createLinearGradient(0, slot.y + slot.h - 110, 0, slot.y + slot.h);
        vignette.addColorStop(0, "rgba(9, 13, 22, 0)");
        vignette.addColorStop(1, "rgba(9, 13, 22, 0.72)");
        ctx.fillStyle = vignette;
        ctx.fillRect(slot.x, slot.y + slot.h - 110, slot.w, 110);
      } else {
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(
          fitTextSingleLine(ctx, movie.title || movie.name || "Movie", slot.w - 36),
          slot.x + 18,
          slot.y + 210
        );
      }

      // Rank pill (#1 - #5)
      drawRoundedRect(ctx, slot.x + 14, slot.y + 14, 62, 42, 12);
      ctx.fillStyle = i === 0 ? "#ef4444" : "#f59e0b";
      ctx.fill();

      ctx.fillStyle = i === 0 ? "#ffffff" : "#090d16";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(`#${i + 1}`, slot.x + 25, slot.y + 43);

      // Rating chip in top-right if available
      if (movie.vote_average && Number(movie.vote_average) > 0) {
        drawRoundedRect(ctx, slot.x + slot.w - 86, slot.y + 14, 72, 38, 11);
        ctx.fillStyle = "rgba(9, 13, 22, 0.78)";
        ctx.fill();

        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText(`★ ${Number(movie.vote_average).toFixed(1)}`, slot.x + slot.w - 75, slot.y + 40);
      }

      ctx.restore();

      // Clean frame stroke
      ctx.save();
      drawRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, 18);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Title + year caption below each card
      const titleText = fitTextSingleLine(
        ctx,
        movie.title || movie.name || "Untitled",
        slot.w
      );
      const yearText = (movie.release_date || movie.first_air_date || "").slice(0, 4);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 23px sans-serif";
      ctx.fillText(titleText, slot.x, slot.y + slot.h + 30);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "19px sans-serif";
      ctx.fillText(yearText || "MovieBuddy Pick", slot.x, slot.y + slot.h + 55);
    }

    // Footer bar
    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(60, 1245);
    ctx.lineTo(1020, 1245);
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 23px sans-serif";
    ctx.fillText(`Curated on MovieBuddy • ${window.location.host}`, 60, 1290);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "21px sans-serif";
    ctx.fillText("Tap link to explore & watch", 740, 1290);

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
                maxHeight: "250px",
                width: "auto",
                borderRadius: "12px",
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