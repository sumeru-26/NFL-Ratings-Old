import { memo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/**
 * LaTeX via KaTeX. `block` renders display-style math in its own box.
 * Blocks use inline mode with \displaystyle (not KaTeX display mode) so long formulas can wrap
 * after a top-level + or = on narrow screens instead of overflowing.
 */
function Tex({ children, block = false }) {
  const src = block ? `\\displaystyle ${children}` : String(children);
  const html = katex.renderToString(src, {
    displayMode: false,
    throwOnError: false, // a bad formula shows in red instead of crashing the page
    strict: "ignore",
  });
  return block ? (
    <div className="formula" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="tex" dangerouslySetInnerHTML={{ __html: html }} />
  );
}

export default memo(Tex);
