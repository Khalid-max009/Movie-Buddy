import { useState } from "react";
import ShareTopFiveModal from "./ShareTopFiveModal";

export default function ShareTopFiveButton({
  movies = [],
  label = "📲 Share Top 5 Cards",
  className = ""
}) {
  const [open, setOpen] = useState(false);

  if (!movies || movies.length === 0) return null;

  return (
    <>
      <button
        type="button"
        className={`share-top5-trigger ${className}`.trim()}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>

      {open && (
        <ShareTopFiveModal
          availableMovies={movies}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}