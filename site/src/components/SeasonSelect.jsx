import { useEffect, useId, useRef, useState } from "react";
import { useSeason } from "../lib/data.js";

/**
 * Season picker styled like the player search dropdown.
 * Button opens a listbox; ↑/↓ move, Enter/Space choose, Esc or Tab close.
 * counts (optional): { [season]: text } shown on the right of each option.
 */
export default function SeasonSelect({ id = "season", counts }) {
  const { season, setSeason, seasons, defaultSeason } = useSeason();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const btnRef = useRef(null);

  const openList = () => {
    setActive(Math.max(0, seasons.indexOf(season)));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  };
  const choose = (s) => {
    if (s !== season) setSeason(s);
    close();
  };

  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) close(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const onButtonKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openList();
    }
  };
  const onListKey = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + seasons.length) % seasons.length);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : seasons.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(seasons[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  return (
    <div className="search-box season-box" ref={wrapRef}>
      <button
        ref={btnRef}
        id={id}
        type="button"
        className="select-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onButtonKey}
      >
        <span>{season}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          ref={listRef}
          className="suggest season-list"
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label="Season"
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onListKey}
        >
          {seasons.map((s, k) => (
            <li
              key={s}
              id={`${listId}-${k}`}
              role="option"
              aria-selected={s === season}
              className={[k === active && "active", s === season && "chosen"].filter(Boolean).join(" ") || undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(s);
              }}
              onMouseEnter={() => setActive(k)}
            >
              <span className="s-name">{s}</span>
              <span className="s-pos">{s === defaultSeason ? "latest" : ""}</span>
              <span className="s-team s-count">{counts?.[s] ?? ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
