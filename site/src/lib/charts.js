// Turns a position's data file into a list of chart definitions:
// skill ratings first (in ratings_info order), physical measures last.

const SPECIAL = { yac: "Yards After Catch", rb: "RB", qb: "QB" };

export function labelFor(key) {
  let pre = "";
  if (key.startsWith("receiving_")) {
    pre = "Receiving: ";
    key = key.slice(10);
  }
  const s = key.split("_").map((w) => SPECIAL[w] || w).join(" ");
  return pre ? pre + s : s.charAt(0).toUpperCase() + s.slice(1);
}

export const slug = (k) => "r-" + k.replace(/[^a-z0-9]+/gi, "-");

export const prettySample = (k) =>
  k.replace(/^(def|off)_/, "").replace(/_/g, " ").replace(/\bdb\b/, "dropback").replace(/\bcov\b/, "coverage");

function niceScale(max) {
  if (max <= 0) return { max: 1, ticks: [0, 1] };
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let t = 0; t <= top + step / 2; t += step) ticks.push(+t.toPrecision(10));
  return { max: top, ticks };
}

const fmtHeight = (inches) => `${Math.floor(inches / 12)}′${Math.round(inches % 12)}″`;

// Ratings below this reliability are marked with an asterisk.
export const LOW_RELIABILITY = 0.3;

export function buildCharts(D) {
  const players = D.players;
  const charts = [];

  Object.keys(D.ratings_info).forEach((key) => {
    const sample = players.find((p) => p.r[key] != null);
    const isRate = sample && !Array.isArray(sample.r[key]);
    const get = isRate
      ? (p) => (p.r[key] && p.r[key].v != null ? p.r[key].v : null)
      : (p) => (Array.isArray(p.r[key]) ? p.r[key][0] : null);
    const def = {
      key,
      group: "skill",
      label: labelFor(key),
      info: D.ratings_info[key],
      get,
      z: isRate ? null : (p) => (Array.isArray(p.r[key]) ? p.r[key][1] : null),
      rel: isRate
        ? (p) => (p.r[key] && p.r[key].rel != null ? p.r[key].rel : null)
        : (p) => (Array.isArray(p.r[key]) && p.r[key][2] != null ? p.r[key][2] : null),
    };
    // Fallback ratings carry reliability 0 for everyone: no score to show or flag.
    def.noRel = !players.some((p) => def.rel(p) > 0);
    def.flag = def.noRel ? null : (p) => def.rel(p) != null && def.rel(p) < LOW_RELIABILITY;
    if (isRate) {
      const max = Math.max(...players.map(get).filter((v) => v != null));
      const dp = max < 0.02 ? 2 : 1;
      def.kind = "rate";
      def.fmt = (v) => (v * 100).toFixed(dp) + "%";
      def.tickFmt = (v) => +(v * 100).toFixed(2) + "%";
      def.scaleNote = key.includes("penalty") ? "rate per snap, lower is better" : "rate, higher = more often";
    } else {
      def.kind = "ovr";
      def.fmt = (v) => String(v);
      def.scaleNote = "0–99, 50 = average starter";
    }
    charts.push(def);
  });

  const PI = D.physical_info || {};
  const estSpeed = (p) => Boolean(p.ph.src && p.ph.src !== "combine");
  // Physical reliability is 1 when every input was measured; below 1 means part is the position average.
  const missing = (k) => (p) => p.ph[k] != null && p.ph[k] < 1;
  const physical = [
    { key: "spd", label: "Top speed", info: PI.top_speed_yps, get: (p) => (p.ph.spd != null ? p.ph.spd * 2.04545 : null),
      fmt: (v) => v.toFixed(1) + " mph", tickFmt: (v) => v, scaleNote: "mph, from the 40-yard dash", flag: estSpeed,
      flagNote: "No recorded 40-yard dash; position average used." },
    { key: "acc", label: "Acceleration", info: PI.acceleration_yps2, get: (p) => p.ph.acc,
      fmt: (v) => v.toFixed(1), tickFmt: (v) => v, scaleNote: "yd/s²", flag: estSpeed,
      flagNote: "No recorded 40-yard dash; position average used." },
    { key: "agi", label: "Agility", info: PI.agility, get: (p) => p.ph.agi, kind: "ovr",
      fmt: String, scaleNote: "0–99, 50 = position average", rel: (p) => p.ph.agiRel, flag: missing("agiRel"),
      flagNote: "Missing 3-cone or shuttle time; position average used." },
    { key: "str", label: "Strength", info: PI.strength, get: (p) => p.ph.str, kind: "ovr",
      fmt: String, scaleNote: "0–99, 50 = position average", rel: (p) => p.ph.strRel, flag: missing("strRel"),
      flagNote: "No recorded bench press; position average used for that part." },
    { key: "wt", label: "Weight", get: (p) => (p.ph.kg != null ? p.ph.kg * 2.20462 : null),
      fmt: (v) => Math.round(v) + " lb", tickFmt: (v) => v, scaleNote: "pounds" },
    { key: "ht", label: "Height", get: (p) => p.ph.ht, fmt: fmtHeight, tickFmt: (v) => v + "″", scaleNote: "feet and inches" },
    { key: "reach", label: "Standing reach", info: PI.reach, get: (p) => p.ph.reach,
      fmt: (v) => v.toFixed(1) + "″", tickFmt: (v) => v + "″", scaleNote: "inches, estimated from height" },
    { key: "catch", label: "Max catch height", info: PI.reach, get: (p) => p.ph.catch,
      fmt: (v) => v.toFixed(1) + "″", tickFmt: (v) => v + "″", scaleNote: "inches, reach + vertical" },
    { key: "rad", label: "Catch radius", info: PI.reach, get: (p) => p.ph.rad,
      fmt: (v) => v.toFixed(2) + " yd", tickFmt: (v) => v, scaleNote: "yards" },
  ].map((d) => ({ group: "physical", kind: d.kind || "measure", ...d }));
  charts.push(...physical);

  // Sorted order + league rank (ties share a rank) for every chart.
  charts.forEach((c) => {
    const vals = players.map((p, i) => ({ i, v: c.get(p) })).filter((d) => d.v != null);
    vals.sort((a, b) => b.v - a.v || players[a.i].n.localeCompare(players[b.i].n));
    const rank = new Map();
    vals.forEach((d, k) => rank.set(d.i, k > 0 && vals[k - 1].v === d.v ? rank.get(vals[k - 1].i) : k + 1));
    c.sorted = vals;
    c.rank = rank;
    c.constant = new Set(vals.map((d) => d.v)).size <= 1;
    if (c.kind === "ovr") {
      c.scale = { max: 100, ticks: [0, 25, 50, 75, 100] };
      c.ref = 50;
      c.tickFmt = (v) => (v === 50 ? "avg 50" : v);
    } else {
      c.scale = niceScale(vals.length ? vals[0].v : 1);
    }
  });

  return charts;
}
