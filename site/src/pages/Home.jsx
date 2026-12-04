import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { posHref, useIndex } from "../lib/data.js";
import Footer from "../components/Footer.jsx";
import Playbook from "../components/Playbook.jsx";

const readable = (k) => k.replace(/_/g, " ").replace(/^receiving /, "");

function Readout({ pos }) {
  if (!pos) return <div className="r-hint">Hover a position group, then click to open its ratings.</div>;
  const shown = pos.ratings.slice(0, 6).map(readable).join(", ");
  const more = pos.ratings.length > 6 ? ` and ${pos.ratings.length - 6} more` : "";
  return (
    <>
      <div className="r-pos">{pos.position}</div>
      <div className="r-name">{pos.name}</div>
      <div className="r-meta">
        {pos.n_players} starters across {pos.teams} teams. {pos.ratings.length} ratings: {shown}
        {more}.
      </div>
    </>
  );
}

function DirectoryColumn({ title, positions, active, setActive }) {
  return (
    <div>
      <h2>{title}</h2>
      <ol>
        {positions.map((p) => (
          <li key={p.position}>
            <Link
              to={posHref(p.position)}
              className={active === p.position ? "on" : undefined}
              onMouseEnter={() => setActive(p.position)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(p.position)}
              onBlur={() => setActive(null)}
            >
              <span className="code">{p.position}</span>
              <span className="nm">{p.name}</span>
              <span className="ct">{p.n_players} players</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Home() {
  const idx = useIndex();
  const [active, setActive] = useState(null);
  useEffect(() => {
    document.title = `NFL Starter Ratings ${idx.season}`;
  }, [idx.season]);

  const byPos = Object.fromEntries(idx.positions.map((p) => [p.position, p]));
  const totalPlayers = idx.positions.reduce((a, p) => a + p.n_players, 0);
  const totalRatings = idx.positions.reduce((a, p) => a + p.ratings.length, 0);

  return (
    <>
      <main className="wrap">
        <section className="hero">
          <h1>Every NFL starter, rated by position.</h1>
          <p>
            Pick a position on the field or from the list to see how its starters compare, skill by skill, on a 0–99 scale
            where 50 is an average starter. <Link to="/method">See how the ratings are calculated.</Link>
          </p>
          <div className="figures">
            <span><b>{totalPlayers.toLocaleString()}</b> starters</span>
            <span><b>{idx.positions.length}</b> position groups</span>
            <span><b>{totalRatings}</b> skill ratings</span>
            <span><b>{idx.season}</b> regular season</span>
          </div>
        </section>

        <figure className="playbook" style={{ margin: 0 }}>
          <span className="side-key o">O offense</span>
          <span className="side-key x">X defense</span>
          <Playbook byPos={byPos} active={active} setActive={setActive} />
          <div className="readout" aria-live="polite">
            <Readout pos={active ? byPos[active] : null} />
          </div>
        </figure>

        <section className="directory" aria-label="All positions">
          <DirectoryColumn title="Offense" positions={idx.positions.filter((p) => p.side === "offense")} active={active} setActive={setActive} />
          <DirectoryColumn title="Defense" positions={idx.positions.filter((p) => p.side !== "offense")} active={active} setActive={setActive} />
        </section>
      </main>
      <Footer
        lines={[
          `Population: players who started at least one ${idx.season} regular-season game. Ratings are z-scores within each position, shown as 0–99 where 50 is an average starter.`,
          idx.attribution && `Data: ${idx.attribution}`,
        ]}
      />
    </>
  );
}
