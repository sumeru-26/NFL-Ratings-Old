import { Link } from "react-router-dom";
import { useIndex, usePosHref } from "../lib/data.js";

/** Previous / next position links (wrapping around the list). */
export default function Pager({ pos }) {
  const { positions } = useIndex();
  const posHref = usePosHref();
  const k = positions.findIndex((p) => p.position === pos);
  const prev = positions[(k - 1 + positions.length) % positions.length];
  const next = positions[(k + 1) % positions.length];
  return (
    <nav className="pager" aria-label="Other positions">
      <Link className="prev" to={posHref(prev.position)}>
        <div className="dir">Previous</div>
        <div className="pn">
          <span>{prev.position}</span>
          {prev.name}
        </div>
      </Link>
      <Link className="next" to={posHref(next.position)}>
        <div className="dir">Next</div>
        <div className="pn">
          <span>{next.position}</span>
          {next.name}
        </div>
      </Link>
    </nav>
  );
}
