import { useEffect, useState } from "react";
import api from "./api";

const unavailable = { essayAiAvailable: false, loading: false, verified: false };
let snapshot = null;
let request = null;

function load() {
  if (!request) {
    request = api.get("/public/features", { timeout: 5000 }).then(({ data }) => {
      if (typeof data?.essayAiAvailable !== "boolean") return unavailable;
      return { essayAiAvailable: data.essayAiAvailable, loading: false, verified: true };
    }).catch(() => unavailable).then(result => {
      snapshot = { value: result, time: Date.now() };
      return result;
    }).finally(() => { request = null; });
  }
  return request;
}

export function usePublicFeatures() {
  const [state, setState] = useState(() => snapshot?.value ?? { ...unavailable, loading: true });
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (snapshot && Date.now() - snapshot.time < 20000) {
        if (active) setState(snapshot.value);
        return;
      }
      load().then(result => { if (active) setState(result); });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, []);
  return state;
}
