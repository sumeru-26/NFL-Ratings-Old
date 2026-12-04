import { memo } from "react";
import { slug } from "../lib/charts.js";
import { teamColor } from "../lib/teams.js";

function ChartHead({ c }) {
  return (
    <>
      <div className="chart-head">
        <h3>{c.label}</h3>
        <span className="scale-note">{c.scaleNote || ""}</span>
      </div>
      {c.info && (
        <p className="method">
          Method: <code>{c.info}</code>
        </p>
      )}
    </>
  );
}

function Row({ c, d, players, hi, pinned }) {
  const p = players[d.i];
  const est = c.est && c.est(p);
  const pct = Math.max(0, Math.min(100, (d.v / c.scale.max) * 100));
  const cls = ["bar-row", d.i === hi && "hl", est && "est", pinned && "pinned"].filter(Boolean).join(" ");
  return (
    <div className={cls} data-i={d.i} data-k={c.key}>
      <span className="rk">{c.rank.get(d.i)}</span>
      <span className="who">
        {p.n}
        <span className="tm" style={{ color: teamColor(p.t) }}>
          {p.t}
        </span>
      </span>
      <span className="track">
        <span className="bar" style={{ width: `${pct}%` }} />
      </span>
      <span className="val">
        {c.fmt(d.v)}
        {est ? "*" : ""}
      </span>
    </div>
  );
}

/**
 * One rating as a horizontal bar chart.
 * top: 10 | 20 | 0 (all). team: "" or a team code (shows that team's players only).
 * hi: index of the highlighted player (-1 for none); pinned below the list if not shown.
 */
function BarChart({ c, players, pos, hi, team, top, expanded, onExpand, onCollapse }) {
  if (c.constant) {
    return (
      <section className="chart" id={slug(c.key)}>
        <ChartHead c={c} />
        <div className="empty-note">
          Every {pos} is set to the position average here, so there is nothing to compare yet. This rating needs
          player-tracking data that isn't in the current dataset.
        </div>
      </section>
    );
  }

  let rows;
  let capped = false;
  if (team) {
    rows = c.sorted.filter((d) => players[d.i].t === team);
  } else if (top && !expanded) {
    rows = c.sorted.slice(0, top);
    capped = c.sorted.length > top;
  } else {
    rows = c.sorted;
  }
  const pinned = hi >= 0 && !rows.some((d) => d.i === hi) ? c.sorted.find((d) => d.i === hi) || null : null;

  const pct = (v) => Math.max(0, Math.min(100, (v / c.scale.max) * 100));
  const tf = c.tickFmt || ((v) => v);
  const hasEst = c.est && (pinned ? [...rows, pinned] : rows).some((d) => c.est(players[d.i]));

  return (
    <section className="chart" id={slug(c.key)}>
      <ChartHead c={c} />
      <div className="bars" role="list" aria-label={`${c.label} by player`}>
        <div className="axis-row" aria-hidden="true">
          <span />
          <span />
          <span className="ticks">
            {c.scale.ticks.map((t) => (
              <span key={t} style={{ left: `${pct(t)}%` }}>
                {tf(t)}
              </span>
            ))}
          </span>
          <span />
        </div>
        <div className="plot-layer axis-row" aria-hidden="true" style={{ height: "auto" }}>
          <span />
          <span />
          <span className="area">
            {c.scale.ticks.slice(1).map((t) =>
              t === c.ref ? null : <div key={t} className="gridline" style={{ left: `${pct(t)}%` }} />
            )}
            {c.ref != null && <div className="refline" style={{ left: `${pct(c.ref)}%` }} />}
          </span>
          <span />
        </div>
        {rows.length ? (
          <>
            {rows.map((d) => (
              <Row key={d.i} c={c} d={d} players={players} hi={hi} />
            ))}
            {pinned && <Row c={c} d={pinned} players={players} hi={hi} pinned />}
          </>
        ) : (
          <div className="empty-note">No {team} players have a value for this rating.</div>
        )}
      </div>
      {capped && (
        <div className="more">
          <button type="button" onClick={() => onExpand(c.key)}>
            Show all {c.sorted.length}
          </button>
        </div>
      )}
      {!capped && expanded && top > 0 && !team && (
        <div className="more">
          <button type="button" onClick={() => onCollapse(c.key)}>
            Show top {top} only
          </button>
        </div>
      )}
      {hasEst && (
        <div className="more">
          <span className="legend-est">
            <i />* speed estimated from position average (no recorded 40)
          </span>
        </div>
      )}
    </section>
  );
}

export default memo(BarChart);
