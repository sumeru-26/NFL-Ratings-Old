import { useId, useMemo, useState } from "react";
import { teamColor } from "../lib/teams.js";

const MAX_RESULTS = 10;
export const playerLabel = (p) => `${p.n} (${p.t})`;

/** Rank: full name starts with query, then any word starts with it, then contains it. */
function search(players, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = [];
  players.forEach((p, i) => {
    const name = p.n.toLowerCase();
    const label = playerLabel(p).toLowerCase();
    let score = -1;
    if (name.startsWith(q)) score = 0;
    else if (name.split(/[\s'.-]+/).some((w) => w.startsWith(q))) score = 1;
    else if (label.includes(q) || p.t.toLowerCase() === q) score = 2;
    if (score >= 0) scored.push({ i, score });
  });
  scored.sort((a, b) => a.score - b.score || players[a.i].n.localeCompare(players[b.i].n));
  return scored.slice(0, MAX_RESULTS).map((d) => d.i);
}

/** Show the matched part of the name in brighter ink. */
function Marked({ text, query }) {
  const q = query.trim();
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}

export default function PlayerSearch({ players, value, onChange }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const isExact = players.some((p) => playerLabel(p).toLowerCase() === value.trim().toLowerCase());
  const results = useMemo(() => (isExact ? [] : search(players, value)), [players, value, isExact]);
  const showList = open && value.trim() !== "" && !isExact;

  const choose = (i) => {
    onChange(playerLabel(players[i]));
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!showList) return setOpen(true);
      if (!results.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + results.length) % results.length);
    } else if (e.key === "Enter" && showList && results[active] != null) {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === "Escape") {
      if (showList) setOpen(false);
      else onChange("");
    }
  };

  return (
    <div className="search-box">
      <input
        id="find"
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results.length ? `${listId}-${active}` : undefined}
        placeholder="Type a name or team"
        autoComplete="off"
        spellCheck="false"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul className="suggest" id={listId} role="listbox" aria-label="Matching players">
          {results.length ? (
            results.map((i, k) => {
              const p = players[i];
              return (
                <li
                  key={i}
                  id={`${listId}-${k}`}
                  role="option"
                  aria-selected={k === active}
                  className={k === active ? "active" : undefined}
                  // mousedown (not click) so the input doesn't blur and close the list first
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(i);
                  }}
                  onMouseEnter={() => setActive(k)}
                >
                  <span className="s-name">
                    <Marked text={p.n} query={value} />
                  </span>
                  <span className="s-pos">{p.p}</span>
                  <span className="s-team" style={{ color: teamColor(p.t) }}>
                    {p.t}
                  </span>
                </li>
              );
            })
          ) : (
            <li className="s-empty" role="presentation">
              No players match “{value.trim()}”.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
