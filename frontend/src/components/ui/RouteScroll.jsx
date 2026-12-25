import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// Back/forward should also start at the top of a different route, not restore
// an offset associated with an earlier screen. Local UI state is unaffected.
const RouteScroll = () => {
  const { pathname, hash, key } = useLocation();
  const previousPath = useRef(pathname);
  // Re-clicking a public home link should scroll to its top even if the URL is unchanged.
  const publicNavigationKey = pathname === "/" || pathname === "/enterprise" ? key : null;

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    if (previous === undefined) return;
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    const samePage = previousPath.current === pathname;
    previousPath.current = pathname;
    const scrollToAnchor = () => {
      if (!hash || hash === "#") return false;
      let id = hash.slice(1);
      try { id = decodeURIComponent(id); } catch { /* Use the literal fragment. */ }
      const anchor = document.getElementById(id);
      if (!anchor) return false;
      anchor.scrollIntoView({
        block: "start",
        behavior: samePage && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant",
      });
      return true;
    };

    if (scrollToAnchor()) return;

    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    // Only page-level scroll containers: never touch the independent lists,
    // questions, results, or cards inside the screen.
    document.querySelectorAll("main, [role='main'], [data-page-scroll]").forEach((element) => {
      if (element.scrollTop || element.scrollLeft) {
        element.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    });

    // Lazy/dynamic landing sections may mount on the next frame. One bounded
    // retry preserves the fragment without an endless animation callback.
    if (hash && hash !== "#") {
      const frame = window.requestAnimationFrame(scrollToAnchor);
      return () => window.cancelAnimationFrame(frame);
    }
  }, [pathname, hash, publicNavigationKey]);

  return null;
};

export default RouteScroll;
