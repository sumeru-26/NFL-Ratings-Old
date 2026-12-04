import { useEffect, useRef, useState } from "react";

/**
 * Sticky index of the sections on a page; highlights the one in view.
 * groups: [{ title, items: [{ id, label }] }]. Each id must match an element observed via `selector`.
 */
export default function Toc({ groups, selector, label = "On this page" }) {
  const [active, setActive] = useState(null);
  const navRef = useRef(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => en.isIntersecting && setActive(en.target.id)),
      { rootMargin: "-120px 0px -65% 0px" }
    );
    document.querySelectorAll(selector).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groups, selector]);

  // On narrow screens the index is a horizontal strip; keep the active item visible.
  useEffect(() => {
    if (!active || window.innerWidth > 900) return;
    navRef.current?.querySelector(`[data-target="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav className="toc" ref={navRef} aria-label={label}>
      {groups.map((g) => (
        <div key={g.title} style={{ display: "contents" }}>
          <div className="toc-h">{g.title}</div>
          {g.items.map(({ id, label: text }) => (
            <a
              key={id}
              href={`#${id}`}
              data-target={id}
              className={active === id ? "active" : undefined}
              onClick={(e) => {
                // Hash routing owns the URL hash, so scroll manually instead of navigating.
                e.preventDefault();
                document.getElementById(id)?.scrollIntoView();
              }}
            >
              {text}
            </a>
          ))}
        </div>
      ))}
    </nav>
  );
}
