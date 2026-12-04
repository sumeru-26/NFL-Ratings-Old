import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { posHref, useIndex } from "../lib/data.js";

function Logo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="7" cy="12" r="4.5" fill="none" stroke="#4d8dff" strokeWidth="2" />
      <path d="M14 7.5l7 9M21 7.5l-7 9" stroke="#e4eaf6" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function TopBar({ current }) {
  const idx = useIndex();
  const curRef = useRef(null);
  useEffect(() => {
    curRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current]);

  const link = (p) => (
    <Link
      key={p.position}
      to={posHref(p.position)}
      title={p.name}
      aria-current={p.position === current ? "page" : undefined}
      ref={p.position === current ? curRef : undefined}
    >
      {p.position}
    </Link>
  );
  const off = idx.positions.filter((p) => p.side === "offense");
  const def = idx.positions.filter((p) => p.side !== "offense");

  return (
    <header className="topbar">
      <div className="wrap">
        <Link className="wordmark" to="/" aria-label="Home">
          <Logo />
          <span className="full">Starter Ratings</span>
          <span className="yr">{idx.season}</span>
        </Link>
        <nav className="posnav" aria-label="Positions">
          {off.map(link)}
          <span className="sep" aria-hidden="true" />
          {def.map(link)}
          <span className="sep" aria-hidden="true" />
          <Link
            className="doc-link"
            to="/method"
            aria-current={current === "method" ? "page" : undefined}
            ref={current === "method" ? curRef : undefined}
          >
            How it works
          </Link>
        </nav>
      </div>
    </header>
  );
}
