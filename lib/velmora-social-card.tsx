import type { CSSProperties } from "react";

const styles: Record<string, CSSProperties> = {
  root: {
    width: "1200px", height: "630px", display: "flex", flexDirection: "column",
    justifyContent: "space-between", padding: "64px 76px", color: "#171719",
    background: "linear-gradient(125deg,#fff 0%,#faf7f5 58%,#f5e8e9 100%)",
    fontFamily: "Arial, Helvetica, sans-serif", position: "relative", overflow: "hidden",
  },
  glow: {
    position: "absolute", width: "570px", height: "570px", right: "-130px", top: "-130px",
    borderRadius: "50%", background: "radial-gradient(circle,rgba(201,20,45,.16),rgba(201,20,45,0) 68%)",
  },
  top: { display: "flex", alignItems: "center", justifyContent: "space-between", zIndex: 1 },
  brand: { display: "flex", alignItems: "baseline", fontSize: "48px", fontWeight: 900, letterSpacing: "-4px" },
  dot: { color: "#c9142d" },
  pill: { border: "1px solid #e7d6d8", borderRadius: "999px", padding: "12px 20px", fontSize: "15px", fontWeight: 700, color: "#9c1428", letterSpacing: "2px" },
  middle: { display: "flex", flexDirection: "column", gap: "22px", maxWidth: "860px", zIndex: 1 },
  eyebrow: { fontSize: "18px", color: "#c9142d", letterSpacing: "5px", fontWeight: 800 },
  heading: { fontSize: "76px", lineHeight: 1.03, letterSpacing: "-4px", fontWeight: 800, margin: 0 },
  sub: { fontSize: "26px", lineHeight: 1.45, color: "#68646a", maxWidth: "760px" },
  bottom: { display: "flex", justifyContent: "space-between", alignItems: "center", zIndex: 1, borderTop: "1px solid #e8e0de", paddingTop: "22px", color: "#6b676a", fontSize: "17px" },
  accent: { display: "flex", alignItems: "center", gap: "12px", fontWeight: 700, color: "#c9142d" },
  mark: { width: "12px", height: "12px", borderRadius: "50%", background: "#c9142d" },
};

export function VelmoraSocialCard() {
  return (
    <div style={styles.root}>
      <div style={styles.glow} />
      <div style={styles.top}>
        <div style={styles.brand}>velmora<span style={styles.dot}>.</span></div>
        <div style={styles.pill}>DISCOVER MORE · LIVE BETTER</div>
      </div>
      <div style={styles.middle}>
        <div style={styles.eyebrow}>THOUGHTFULLY SELECTED FOR EVERYDAY</div>
        <h1 style={styles.heading}>Find more of<br/>what makes life better.</h1>
        <div style={styles.sub}>Explore lifestyle essentials, useful finds and everyday favourites at Velmora.</div>
      </div>
      <div style={styles.bottom}>
        <div style={styles.accent}><span style={styles.mark}/> A more thoughtful way to shop</div>
        <div>velmora-six-woad.vercel.app</div>
      </div>
    </div>
  );
}
