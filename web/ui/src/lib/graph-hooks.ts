import { useEffect, useState } from "react";

/**
 * The force engine redraws continuously while particles move and the brain
 * shell can spin; honour the OS preference. `false` when matchMedia is absent
 * (jsdom, old browsers) so the richer view stays enabled there.
 */
export function usePrefersReducedMotion(): boolean {
  const matches = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [reduced, setReduced] = useState(matches);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}
