import { useEffect, useRef, useState } from "react";
import { slug } from "../lib/charts.js";

/** Sticky index of the charts on the page; highlights the section in view. */
export default function Toc({ skill, physical }) {
  const [active, setActive] = useState(null);
  const navRef = useRef(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => en.isIntersecting && setActive(en.target.id)),
      { rootMargin: "-120px 0px -65% 0px" }
    );
    document.querySelectorAll(".chart").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [skill, physical]);

  // On narrow screens the index is a horizontal strip; keep the active item visible.
  useEffect(() => {
    if (!active || window.innerWidth > 900) return;
    navRef.current?.querySelector(`[data-target="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  const link = (c) => {
    const id = slug(c.key);
    return (
      <a
        key={c.key}
        href={`#${id}`}
        data-target={id}
        className={active === id ? "active" : undefined}
        onClick={(e) => {
          // Hash routing owns the URL hash, so scroll manually instead of navigating.
          e.preventDefault();
          document.getElementById(id)?.scrollIntoView();
        }}
      >
        {c.label}
      </a>
    );
  };

  return (
    <nav className="toc" ref={navRef} aria-label="Ratings on this page">
      <div className="toc-h">Skills</div>
      {skill.map(link)}
      <div className="toc-h">Physical</div>
      {physical.map(link)}
    </nav>
  );
}
