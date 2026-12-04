import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useIndex, useRatingsFile, useSeason } from "../lib/data.js";
import { buildCharts, slug } from "../lib/charts.js";
import TopBar from "../components/TopBar.jsx";
import Footer from "../components/Footer.jsx";
import BarChart from "../components/BarChart.jsx";
import Tooltip from "../components/Tooltip.jsx";
import Toc from "../components/Toc.jsx";
import Pager from "../components/Pager.jsx";
import PlayerSearch, { playerLabel } from "../components/PlayerSearch.jsx";
import SeasonSelect from "../components/SeasonSelect.jsx";

const TOP_OPTIONS = [10, 20, 0];
const DEFAULT_TOP = 20;

export default function Position({ pos }) {
  const idx = useIndex();
  const { season } = useSeason();
  const meta = idx.positions.find((p) => p.position === pos);
  // keepPrevious: switching seasons keeps the current charts (and filters) on screen until the new data arrives
  const { data, error, loading } = useRatingsFile(meta ? `${season}/${pos}` : null, { keepPrevious: true });

  useEffect(() => {
    if (meta) document.title = `${meta.name} Ratings`;
  }, [meta]);

  let body;
  if (!meta) {
    body = (
      <p className="error">
        There is no position called “{pos}”. <Link to="/">Choose a position from the home page.</Link>
      </p>
    );
  } else if (error) {
    body = (
      <p className="error">
        The data file ratings/{season}/{pos}.json is missing. Run <code>python site/build_data.py</code> to rebuild it.
      </p>
    );
  } else if (!data) {
    body = <p className="loading">Loading ratings…</p>;
  }

  return (
    <>
      <TopBar current={meta ? pos : null} />
      {body ? <main className="wrap">{body}</main> : <PositionView D={data} meta={meta} loading={loading} />}
    </>
  );
}

function PositionView({ D, meta, loading }) {
  const pos = meta.position;
  const { season, defaultSeason } = useSeason();
  const players = D.players;
  const charts = useMemo(() => buildCharts(D), [D]);
  const skillCharts = charts.filter((c) => c.group === "skill");
  const physCharts = charts.filter((c) => c.group === "physical");
  const teams = useMemo(() => [...new Set(players.map((p) => p.t))].sort(), [players]);
  const tocGroups = useMemo(() => {
    const items = (group) => charts.filter((c) => c.group === group).map((c) => ({ id: slug(c.key), label: c.label }));
    return [
      { title: "Skills", items: items("skill") },
      { title: "Physical", items: items("physical") },
    ];
  }, [charts]);

  // ---- state, seeded from (and mirrored to) the URL query ----
  const [params, setParams] = useSearchParams();
  const [top, setTop] = useState(() => {
    const t = Number(params.get("top") ?? DEFAULT_TOP);
    return TOP_OPTIONS.includes(t) ? t : DEFAULT_TOP;
  });
  const [team, setTeam] = useState(() => (teams.includes(params.get("team")) ? params.get("team") : ""));
  const [playerInput, setPlayerInput] = useState(() => params.get("player") || "");
  const [expanded, setExpanded] = useState(() => new Set());

  const hi = useMemo(() => {
    const q = playerInput.trim().toLowerCase();
    if (!q) return -1;
    const exact = players.findIndex((p) => playerLabel(p).toLowerCase() === q || p.n.toLowerCase() === q);
    if (exact >= 0) return exact;
    // Same player in another season may be on a different team: fall back to the name alone.
    const name = q.replace(/\s*\([a-z]{2,3}\)$/, "");
    return players.findIndex((p) => p.n.toLowerCase() === name);
  }, [playerInput, players]);

  useEffect(() => {
    const q = new URLSearchParams();
    if (season !== defaultSeason) q.set("season", season);
    if (top !== DEFAULT_TOP) q.set("top", top);
    if (team) q.set("team", team);
    if (hi >= 0) q.set("player", playerInput.trim());
    if (q.toString() !== params.toString()) setParams(q, { replace: true });
  }, [season, defaultSeason, top, team, hi, playerInput, params, setParams]);

  const chooseTop = (t) => {
    setTop(t);
    setExpanded(new Set());
  };
  const onExpand = useCallback((key) => setExpanded((s) => new Set(s).add(key)), []);
  const onCollapse = useCallback((key) => {
    setExpanded((s) => {
      const n = new Set(s);
      n.delete(key);
      return n;
    });
    setTimeout(() => document.getElementById(slug(key))?.scrollIntoView({ block: "start" }), 0);
  }, []);
  const clearFilters = () => {
    setTeam("");
    setPlayerInput("");
  };

  // ---- tooltip: one shared card, content via state, position via direct style writes ----
  const tipRef = useRef(null);
  const tipRow = useRef(null);
  const mouse = useRef({ x: 0, y: 0 });
  const [tip, setTip] = useState(null); // { k, i }
  const chartByKey = useMemo(() => Object.fromEntries(charts.map((c) => [c.key, c])), [charts]);

  const placeTip = useCallback(() => {
    const el = tipRef.current;
    if (!el) return;
    const { x, y } = mouse.current;
    const r = el.getBoundingClientRect();
    let left = x + 16;
    let topPx = y + 16;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 16;
    if (topPx + r.height > window.innerHeight - 8) topPx = y - r.height - 16;
    el.style.left = Math.max(8, left) + "px";
    el.style.top = Math.max(8, topPx) + "px";
  }, []);
  useLayoutEffect(placeTip, [tip, placeTip]);

  const hideTip = useCallback(() => {
    tipRow.current = null;
    setTip(null);
  }, []);
  const onMouseMove = (e) => {
    mouse.current = { x: e.clientX, y: e.clientY };
    const row = e.target.closest(".bar-row");
    if (!row) {
      if (tipRow.current) hideTip();
      return;
    }
    if (row !== tipRow.current) {
      tipRow.current = row;
      setTip({ k: row.dataset.k, i: Number(row.dataset.i) });
    }
    placeTip();
  };
  useEffect(hideTip, [D, hideTip]);
  useEffect(() => {
    window.addEventListener("scroll", hideTip, { passive: true });
    return () => window.removeEventListener("scroll", hideTip);
  }, [hideTip]);

  const chartProps = (c) => ({
    c,
    players,
    pos,
    hi,
    team,
    top,
    expanded: expanded.has(c.key),
    onExpand,
    onCollapse,
  });

  return (
    <>
      <main className="wrap">
        <section className="pos-head">
          <div className="crumb">
            <Link to="/">All positions</Link> / {meta.side === "offense" ? "Offense" : "Defense"}
          </div>
          <div className="pos-title">
            <span className="code">{pos}</span>
            <h1>{D.name}</h1>
          </div>
          <p className="pos-sub">
            {players.length} players who started at least one regular-season game that season, compared on{" "}
            {skillCharts.length} skill ratings and {physCharts.length} physical measures. Hover any bar for details,
            or read <Link to="/method">how the ratings are calculated</Link>. Ratings with a low reliability score due
            to sample size are marked (*).
          </p>
          <div className="controls">
            <div className="ctl">
              <label htmlFor="season">Season</label>
              <SeasonSelect />
            </div>
            <div className="ctl">
              <span className="lbl" id="lbl-top">Show</span>
              <div className="seg" role="group" aria-labelledby="lbl-top">
                {TOP_OPTIONS.map((t) => (
                  <button key={t} type="button" aria-pressed={top === t} onClick={() => chooseTop(t)}>
                    {t ? `Top ${t}` : `All ${players.length}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="ctl">
              <label htmlFor="team">Team</label>
              <select id="team" value={team} onChange={(e) => setTeam(e.target.value)}>
                <option value="">All teams</option>
                {teams.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="ctl search">
              <label htmlFor="find">Highlight a player</label>
              <PlayerSearch players={players} value={playerInput} onChange={setPlayerInput} />
            </div>
            <button type="button" className="clear-btn" hidden={!team && !playerInput} onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </section>

        <div className="layout">
          <Toc groups={tocGroups} selector=".chart" label="Ratings on this page" />
          <div id="charts" className={loading ? "is-loading" : undefined} aria-busy={loading} onMouseMove={onMouseMove} onMouseLeave={hideTip}>
            {skillCharts.map((c) => (
              <BarChart key={c.key} {...chartProps(c)} />
            ))}
            <div className="section-break">
              <h2>Physical</h2>
              <p>
                Based on combine testing, height and weight. Players with missing data get the position average
                statistics and are marked (*).
              </p>
            </div>
            {physCharts.map((c) => (
              <BarChart key={c.key} {...chartProps(c)} />
            ))}
            <Pager pos={pos} />
          </div>
        </div>
      </main>
      <Footer lines={[D.scale, D.attribution && `Data: ${D.attribution}`]} />
      <Tooltip ref={tipRef} chart={tip && chartByKey[tip.k]} player={tip && players[tip.i]} index={tip?.i} />
    </>
  );
}
