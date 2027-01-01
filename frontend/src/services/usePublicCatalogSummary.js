import { useEffect, useState } from "react";
import api from "./api";

// A real, dated snapshot of the public personal catalog, not a marketing target.
// This keeps the landing useful during rolling deploys or a brief API outage.
export const catalogSnapshot = Object.freeze({
  simulations: 292, questions: 6381, enemSimulations: 45,
  availableBrands: ["enem"], updatedAt: "2026-12-27T16:34:00.000Z", verified: false,
});
let last = null, pending = null;
export function validPublicCatalogSummary(data) {
  return data && [data.questions, data.simulations, data.enemSimulations].every(x => Number.isSafeInteger(x) && x >= 0)
    && data.enemSimulations <= data.simulations && Array.isArray(data.availableBrands)
    && data.availableBrands.every(x => typeof x === "string") && !Number.isNaN(Date.parse(data.updatedAt));
}
function refreshSummary() {
  if (!pending) pending = api.get("/public/catalog-summary", { timeout: 4000 }).then(({ data }) => {
    if (!validPublicCatalogSummary(data)) throw new Error("invalid public catalog summary");
    last = { value: { ...data, verified: true }, at: Date.now() };
    return last.value;
  }).catch(() => last ? { ...last.value, verified: false } : catalogSnapshot).finally(() => { pending = null; });
  return pending;
}
export function usePublicCatalogSummary() {
  const [summary, setSummary] = useState(() => last?.value ?? catalogSnapshot);
  useEffect(() => {
    let active = true;
    const update = () => {
      if (last && Date.now() - last.at < 5000) return;
      refreshSummary().then(value => { if (active) setSummary(value); });
    };
    update();
    window.addEventListener("focus", update);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") update(); }, 15000);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, []);
  return summary;
}
