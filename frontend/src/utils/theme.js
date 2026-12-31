/** Colours are in theme.css under the same ids. `page` is what the phone's status bar takes on. */
export const THEMES = [
  { id: "green", label: "Green", page: "#F7FAF8" },
  { id: "blueprint", label: "Blue", page: "#F6F8FE" },
  { id: "control", label: "Dark", page: "#0E1519" },
  { id: "safety", label: "Orange", page: "#FCF9F6" },
];
const KEY = "iib-theme"; // a choice for this device, so it outlives signing out

const known = (id) => THEMES.find((theme) => theme.id === id) ?? THEMES[0];

export function savedTheme() {
  try { return known(localStorage.getItem(KEY)).id; } catch { return THEMES[0].id; }
}

export function saveTheme(id) {
  try { localStorage.setItem(KEY, id); } catch { /* private window: the choice lasts until the page is closed */ }
}

export const nextTheme = (id) => THEMES[(THEMES.indexOf(known(id)) + 1) % THEMES.length];

/** Sign-in pages keep their own green room, so they pass no id. */
export function applyTheme(id) {
  document.documentElement.dataset.theme = id ?? THEMES[0].id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", id ? known(id).page : "#0F3D2C");
}
