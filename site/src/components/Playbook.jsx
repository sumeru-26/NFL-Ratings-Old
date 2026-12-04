import { Link } from "react-router-dom";
import { usePosHref } from "../lib/data.js";

// Offense (O) left of the line of scrimmage, defense (X) right. viewBox 1000 x 540.
const FORMATION = [
  { pos: "OL", side: "o", marks: [[470, 190], [470, 230], [470, 270], [470, 310], [470, 350]], tag: [420, 200] },
  { pos: "TE", side: "o", marks: [[470, 395]], tag: [420, 400] },
  { pos: "WR", side: "o", marks: [[470, 80], [430, 140], [470, 490]], tag: [400, 95] },
  { pos: "QB", side: "o", marks: [[395, 270]], tag: [380, 240] },
  { pos: "RB", side: "o", marks: [[310, 270]], tag: [295, 240] },
  { pos: "DL", side: "x", marks: [[535, 250], [535, 300]], tag: [520, 225] },
  { pos: "EDGE", side: "x", marks: [[535, 170], [535, 380]], tag: [562, 387] },
  { pos: "LB", side: "x", marks: [[630, 200], [630, 275], [630, 350]], tag: [660, 280] },
  { pos: "CB", side: "x", marks: [[548, 100], [548, 455]], tag: [574, 106] },
  { pos: "S", side: "x", marks: [[790, 170], [790, 385]], tag: [815, 176] },
];

const ROUTES = [
  [[492, 78], [560, 52], [880, 52]], // outside release go
  [[452, 140], [660, 140], [720, 95]], // slot corner
  [[492, 490], [650, 490], [745, 430]], // post
  [[290, 285], [300, 430], [400, 470]], // RB swing
];

const YARD_NUMS = ["10", "20", "30", "40", "50", "40", "30", "20", "10"];

function Field() {
  const hashes = [];
  for (let x = 20; x < 1000; x += 20) {
    if (x % 100 === 0) continue;
    hashes.push(
      <g key={x}>
        <line className="hash" x1={x} y1="205" x2={x} y2="215" />
        <line className="hash" x1={x} y1="325" x2={x} y2="335" />
      </g>
    );
  }
  return (
    <>
      {YARD_NUMS.map((n, i) => {
        const x = (i + 1) * 100;
        return (
          <g key={x}>
            <line className="yard" x1={x} y1="0" x2={x} y2="540" />
            <text className="yardnum" x={x} y="30" textAnchor="middle">{n}</text>
          </g>
        );
      })}
      {hashes}
      <line className="los" x1="502" y1="10" x2="502" y2="530" />
    </>
  );
}

function Route({ pts, i }) {
  let len = 0;
  for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
  const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  return (
    <>
      <polyline
        className="route draw"
        style={{ "--len": len.toFixed(0), animationDelay: `${0.5 + i * 0.15}s` }}
        points={pts.map((p) => p.join(",")).join(" ")}
      />
      <polygon
        className="route-head"
        style={{ animationDelay: `${1.7 + i * 0.15}s` }}
        points="0,-7 13,0 0,7"
        transform={`translate(${b[0]},${b[1]}) rotate(${ang.toFixed(1)})`}
      />
    </>
  );
}

function Group({ f, info, on, setActive }) {
  const posHref = usePosHref();
  return (
    <Link
      className={`grp ${f.side === "o" ? "off" : "def"}${on ? " on" : ""}`}
      to={posHref(f.pos)}
      aria-label={`${info.name}: ${info.n_players} starters`}
      onMouseEnter={() => setActive(f.pos)}
      onMouseLeave={() => setActive(null)}
      onFocus={() => setActive(f.pos)}
      onBlur={() => setActive(null)}
    >
      {f.marks.map(([x, y], k) => (
        <circle key={`h${k}`} className="halo" cx={x} cy={y} r="28" />
      ))}
      {f.marks.map(([x, y], k) => (
        <g key={k}>
          <circle className="hit" cx={x} cy={y} r="34" />
          {f.side === "o" ? (
            <circle className="mark" cx={x} cy={y} r="13" />
          ) : (
            <path
              className="mark"
              strokeLinecap="round"
              d={`M${x - 11},${y - 11}L${x + 11},${y + 11}M${x + 11},${y - 11}L${x - 11},${y + 11}`}
            />
          )}
        </g>
      ))}
      <text className="tag" x={f.tag[0]} y={f.tag[1]} textAnchor={f.side === "o" ? "end" : "start"}>
        {f.pos}
      </text>
    </Link>
  );
}

export default function Playbook({ byPos, active, setActive }) {
  return (
    <svg viewBox="0 0 1000 540" role="group" aria-label="Formation diagram. Each position group links to its ratings page.">
      <Field />
      {ROUTES.map((pts, i) => (
        <Route key={i} pts={pts} i={i} />
      ))}
      {FORMATION.filter((f) => byPos[f.pos]).map((f) => (
        <Group key={f.pos} f={f} info={byPos[f.pos]} on={active === f.pos} setActive={setActive} />
      ))}
    </svg>
  );
}
