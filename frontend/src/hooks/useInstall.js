import { useEffect, useState } from "react";

// The browser offers installing once, often before Settings is open, so the offer is kept here.
let offer = null;
const listeners = new Set();
const setOffer = (next) => { offer = next; listeners.forEach((listener) => listener(next)); };

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); setOffer(event); });
  window.addEventListener("appinstalled", () => setOffer(null));
}

/** A function that asks to install the app, or null when the browser does not offer it. */
export function useInstall() {
  const [current, setCurrent] = useState(offer);
  useEffect(() => { listeners.add(setCurrent); setCurrent(offer); return () => listeners.delete(setCurrent); }, []);
  return current && (async () => { setOffer(null); await current.prompt(); });
}
