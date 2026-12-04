import { forwardRef } from "react";
import { prettySample } from "../lib/charts.js";

// Every season in the data (2022 onward) has a 17-game regular season.
const GAMES_PER_SEASON = 17;

/** Hover card for a bar. Positioned imperatively by the parent through the forwarded ref. */
const Tooltip = forwardRef(function Tooltip({ chart: c, player: p, index: i }, ref) {
  const show = Boolean(c && p);
  let body = null;
  if (show) {
    const v = c.get(p);
    const z = c.z ? c.z(p) : null;
    const rows = [
      ["Games started", `${p.gs}/${GAMES_PER_SEASON}`],
    ];
    const rel = c.rel && !c.noRel ? c.rel(p) : null;
    if (rel != null) rows.push(["Reliability", rel.toFixed(2)]);
    rows.push(
      [c.label, c.fmt(v)],
      ["Rank", `${c.rank.get(i)} of ${c.sorted.length}`]
    );
    if (z != null) rows.push(["z-score", `${z >= 0 ? "+" : ""}${z.toFixed(2)}`]);
    if (c.group === "skill") Object.entries(p.s || {}).forEach(([k, val]) => rows.push([prettySample(k), val]));

    body = (
      <>
        <div className="t-name">{p.n}</div>
        <div className="t-sub">
          {p.t}, {p.p}
        </div>
        <dl>
          {rows.map(([k, val]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt>{k}</dt>
              <dd>{val}</dd>
            </div>
          ))}
        </dl>
        {c.flagNote && c.flag(p) && <div className="t-note">{c.flagNote}</div>}
        {!c.flagNote && c.flag && c.flag(p) && <div className="t-note">Low reliability: small sample.</div>}
      </>
    );
  }
  return (
    <div ref={ref} className={`tip${show ? " show" : ""}`} role="tooltip">
      {body}
    </div>
  );
});

export default Tooltip;
