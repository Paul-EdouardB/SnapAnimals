import { useState, useEffect, useRef } from "react";

const MIN_SIZE = 80;
const MAX_SIZE = 420;

export default function App() {
  const [animals, setAnimals] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [itemSize, setItemSize] = useState(130);

  // Refs pour éviter les closures périmées dans le wheel handler
  const hoveredRef = useRef(null);
  const selectedRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => { selectedRef.current = selected; }, [selected]);
  useEffect(() => { fetchAnimals(); }, []);

  // Wheel : zoom in/out sur la grille
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const onWheel = (e) => {
      if (selectedRef.current) return; // modal ouverte → pas de zoom
      e.preventDefault();

      setItemSize((prev) => {
        // Sur Mac trackpad : pinch out (écarter) = ctrlKey + deltaY positif
        // Scroll classique : scroll haut = deltaY négatif = zoom in
        const zoomIn = e.ctrlKey ? e.deltaY > 0 : e.deltaY < 0;
        const delta = zoomIn ? 20 : -20;
        const next = Math.max(MIN_SIZE, Math.min(MAX_SIZE, prev + delta));

        // Déjà au max et on zoom encore → ouvrir la fiche de l'image survolée
        if (prev >= MAX_SIZE && zoomIn && hoveredRef.current) {
          const animal = hoveredRef.current;
          fetch(`/animals/${animal.id}`)
            .then((r) => r.json())
            .then((data) => setSelected(data));
        }

        return next;
      });
    };

    grid.addEventListener("wheel", onWheel, { passive: false });
    return () => grid.removeEventListener("wheel", onWheel);
  }, []);

  async function fetchAnimals() {
    const res = await fetch("/animals");
    setAnimals(await res.json());
  }

  async function handleUpload(e) {
    e.preventDefault();
    setUploading(true);
    try {
      const res = await fetch("/animals", { method: "POST", body: new FormData(e.target) });
      if (!res.ok) throw new Error("Erreur upload");
      await fetchAnimals();
      setShowUpload(false);
      setPreview(null);
      e.target.reset();
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleCardClick(animal) {
    const res = await fetch(`/animals/${animal.id}`);
    setSelected(await res.json());
  }

  async function handleDelete(e, animalId) {
    e.stopPropagation();
    await fetch(`/animals/${animalId}`, { method: "DELETE" });
    setAnimals((prev) => prev.filter((a) => a.id !== animalId));
  }

  return (
    <div style={s.app}>
      <header style={s.header}>
        <h1 style={s.headerTitle}>Animals Gallery</h1>
        
      </header>

      {/* Grille photos */}
      <div
        ref={gridRef}
        style={{ ...s.grid, gridTemplateColumns: `repeat(auto-fill, minmax(${itemSize}px, 1fr))` }}
      >
        {animals.map((a) => (
          <div
            key={a.id}
            style={s.card}
            onClick={() => handleCardClick(a)}
            onMouseEnter={() => { hoveredRef.current = a; }}
            onMouseLeave={() => { hoveredRef.current = null; }}
          >
            <img src={`/uploads/${a.image_path}`} alt={a.name} style={s.cardImg} />
            <div style={s.cardOverlay}>
              <span style={s.cardName}>{a.name || "Inconnu"}</span>
              {a.location && <span style={s.cardLoc}>{a.location}</span>}
            </div>
            <button style={s.trashBtn} onClick={(e) => handleDelete(e, a.id)} title="Supprimer">
              <TrashIcon />
            </button>
          </div>
        ))}
      </div>

      {/* Bouton + */}
      <button style={s.fab} onClick={() => setShowUpload(true)} title="Ajouter">
        <span style={s.fabIcon}>+</span>
      </button>

      {/* Modal upload */}
      {showUpload && (
        <div style={s.overlay} onClick={() => !uploading && setShowUpload(false)}>
          <div style={s.sheet} onClick={(e) => e.stopPropagation()}>
            <div style={s.handle} />
            <h2 style={s.sheetTitle}>Nouvelle photo</h2>
            <form onSubmit={handleUpload} style={s.form}>
              <label style={s.fileZone}>
                {preview ? (
                  <img src={preview} alt="preview" style={s.previewImg} />
                ) : (
                  <div style={s.filePlaceholder}>
                    <svg width="32" height="32" fill="none" stroke="#8e8e93" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path d="M4 16l4-4 4 4 4-6 4 6" /><rect x="3" y="3" width="18" height="18" rx="3" />
                    </svg>
                    <span style={{ color: "#8e8e93", fontSize: 14, marginTop: 8 }}>Choisir une photo</span>
                  </div>
                )}
                <input
                  type="file" name="image" accept="image/*" required
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files[0];
                    if (f) setPreview(URL.createObjectURL(f));
                  }}
                />
              </label>
              <input name="name" placeholder="Nom de l'animal (optionnel)" style={s.input} />
              <input name="location" placeholder="Lieu (optionnel)" style={s.input} />
              <button type="submit" style={uploading ? { ...s.submitBtn, opacity: 0.6 } : s.submitBtn} disabled={uploading}>
                {uploading ? "Analyse en cours…" : "Ajouter"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal détail */}
      {selected && (
        <div style={s.overlay} onClick={() => setSelected(null)}>
          <div style={s.detail} onClick={(e) => e.stopPropagation()}>
            <div style={s.detailImgWrap}>
              <img src={`/uploads/${selected.image_path}`} alt={selected.name} style={s.detailImg} />
              <button style={s.closeBtn} onClick={() => setSelected(null)}>✕</button>
              <div style={s.detailGlass}>
                <h2 style={s.detailName}>{selected.name || "Animal inconnu"}</h2>
                {selected.location && <p style={s.detailLoc}>{selected.location}</p>}
              </div>
            </div>
            <div style={s.summaryScroll}>
              <Summary text={selected.summary} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4h6v2" />
    </svg>
  );
}

const SECTION_TITLES = ["species", "lifestyle", "diet", "behavior", "estimated population"];

function Summary({ text }) {
  const lines = text.split("\n").filter((l) => l.trim());
  return (
    <div style={s.summaryBox}>
      {lines.map((line, i) => {
        const clean = line.replace(/\*\*/g, "").replace(/\*/g, "").replace(/^#+\s*/, "").trim();
        const lower = clean.toLowerCase();
        const isHeading =
          clean.endsWith(":") ||
          SECTION_TITLES.some((t) => lower.startsWith(t));
        return isHeading
          ? <p key={i} style={s.summaryHeading}>{clean}</p>
          : <p key={i} style={s.summaryText}>{clean}</p>;
      })}
    </div>
  );
}

const s = {
  app: { minHeight: "100vh", background: "#f2f2f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', system-ui, sans-serif" },

  header: { padding: "52px 20px 16px", background: "#f2f2f7" },
  headerTitle: { color: "#1c1c1e", fontSize: 34, fontWeight: 700, margin: 0, letterSpacing: "-0.5px" },
  count: { color: "#8e8e93", fontSize: 15, display: "block", marginTop: 4 },

  grid: { display: "grid", gap: 6, padding: "4px 12px 100px", transition: "grid-template-columns 0.12s ease" },
  card: { position: "relative", aspectRatio: "1", cursor: "pointer", overflow: "hidden", background: "#e5e5ea", borderRadius: 10 },
  cardImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  cardOverlay: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    background: "linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 100%)",
    padding: "20px 8px 8px",
    display: "flex", flexDirection: "column",
  },
  trashBtn: {
    position: "absolute", top: 6, right: 6,
    width: 26, height: 26, borderRadius: "50%",
    background: "rgba(0,0,0,0.45)", backdropFilter: "blur(6px)",
    border: "none", color: "#fff", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    opacity: 0.75,
  },
  cardName: { color: "#fff", fontSize: 12, fontWeight: 600, letterSpacing: "0.1px" },
  cardLoc: { color: "rgba(255,255,255,0.65)", fontSize: 10, marginTop: 1 },

  fab: {
    position: "fixed", bottom: 32, right: 24, zIndex: 200,
    width: 56, height: 56, borderRadius: "50%",
    background: "#007aff", border: "none", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    boxShadow: "0 4px 20px rgba(0,122,255,0.4)",
  },
  fabIcon: { color: "#fff", fontSize: 32, lineHeight: 1, marginTop: "-2px" },

  overlay: {
    position: "fixed", inset: 0, zIndex: 100,
    background: "rgba(0,0,0,0.6)",
    backdropFilter: "blur(8px)",
    display: "flex", alignItems: "flex-end", justifyContent: "center",
  },

  sheet: {
    width: "100%", maxWidth: 480,
    background: "rgba(242,242,247,0.92)",
    backdropFilter: "blur(40px) saturate(180%)",
    borderRadius: "20px 20px 0 0",
    padding: "12px 20px 40px",
    border: "1px solid rgba(255,255,255,0.6)",
  },
  handle: { width: 36, height: 4, background: "rgba(0,0,0,0.15)", borderRadius: 2, margin: "0 auto 20px" },
  sheetTitle: { color: "#1c1c1e", fontSize: 20, fontWeight: 600, margin: "0 0 20px", textAlign: "center" },
  form: { display: "flex", flexDirection: "column", gap: 12 },
  fileZone: {
    display: "flex", alignItems: "center", justifyContent: "center",
    height: 180, borderRadius: 12, border: "1px dashed rgba(0,0,0,0.2)",
    cursor: "pointer", overflow: "hidden", background: "rgba(255,255,255,0.6)",
  },
  filePlaceholder: { display: "flex", flexDirection: "column", alignItems: "center" },
  previewImg: { width: "100%", height: "100%", objectFit: "cover" },
  input: {
    padding: "12px 14px", fontSize: 15, borderRadius: 10,
    border: "1px solid rgba(0,0,0,0.1)",
    background: "rgba(255,255,255,0.8)", color: "#1c1c1e",
    outline: "none",
  },
  submitBtn: {
    padding: "14px", fontSize: 16, fontWeight: 600,
    background: "#007aff", color: "#fff",
    border: "none", borderRadius: 12, cursor: "pointer", marginTop: 4,
  },

  detail: {
    width: "100%", maxWidth: 480,
    background: "#f2f2f7",
    borderRadius: "20px 20px 0 0",
    maxHeight: "92vh", overflow: "hidden",
    display: "flex", flexDirection: "column",
  },
  detailImgWrap: { position: "relative", flexShrink: 0 },
  detailImg: { width: "100%", height: 300, objectFit: "cover", display: "block" },
  closeBtn: {
    position: "absolute", top: 12, right: 12,
    width: 30, height: 30, borderRadius: "50%",
    background: "rgba(0,0,0,0.5)", backdropFilter: "blur(10px)",
    border: "none", color: "#fff", fontSize: 14, cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  detailGlass: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    padding: "32px 16px 16px",
    background: "linear-gradient(to top, rgba(28,28,30,1) 0%, transparent 100%)",
  },
  detailName: { color: "#fff", fontSize: 24, fontWeight: 700, margin: 0, letterSpacing: "-0.3px" },
  detailLoc: { color: "#8e8e93", fontSize: 14, margin: "4px 0 0" },

  summaryScroll: { overflowY: "auto", flex: 1 },
  summaryBox: { padding: "20px 20px 40px" },
  summaryHeading: { color: "#1c1c1e", fontSize: 15, fontWeight: 600, margin: "16px 0 4px", letterSpacing: "0.1px" },
  summaryText: { color: "#3a3a3c", fontSize: 15, lineHeight: 1.6, margin: "0 0 4px" },
};
