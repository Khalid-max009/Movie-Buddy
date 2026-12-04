import { useState } from "react";
import { useTopPicks } from "../contexts/TopPicksContext";
import ShareTopFiveModal from "./ShareTopFiveModal";

export default function TopFiveTray() {
  const { picks, toast } = useTopPicks();
  const [modalOpen, setModalOpen] = useState(false);

  if ((!picks || picks.length === 0) && !toast) return null;

  return (
    <>
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: picks.length > 0 ? "76px" : "20px",
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#0f172a",
            color: "#f8fafc",
            border: "1px solid #fbbf24",
            padding: "8px 16px",
            borderRadius: "999px",
            fontSize: "0.85rem",
            fontWeight: "600",
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
            zIndex: 999,
            whiteSpace: "nowrap",
          }}
        >
          {toast}
        </div>
      )}

      {picks.length > 0 && (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          style={{
            position: "fixed",
            bottom: "18px",
            left: "18px",
            background: "linear-gradient(135deg, #f59e0b, #d97706)",
            color: "#090d16",
            border: "1.5px solid #fef08a",
            padding: "11px 18px",
            borderRadius: "999px",
            fontWeight: "700",
            fontSize: "0.88rem",
            cursor: "pointer",
            boxShadow: "0 8px 24px rgba(245, 158, 11, 0.4)",
            zIndex: 998,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span>🏆 Top 5 Picks ({picks.length}/5)</span>
          <span>• Share</span>
        </button>
      )}

      {modalOpen && (
        <ShareTopFiveModal
          availableMovies={picks}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}