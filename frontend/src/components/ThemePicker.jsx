import { SwatchIcon } from "@heroicons/react/24/outline";
import { nextTheme, THEMES } from "../utils/theme";

/** Moves to the next theme, so all of them can be tried from any screen. */
export function ThemeButton({ theme, onChange }) {
  const next = nextTheme(theme);
  return (
    <button type="button" onClick={() => onChange(next.id)} aria-label={`Change theme to ${next.label}`} title={`Change theme to ${next.label}`} className="rail-button">
      <SwatchIcon className="h-5 w-5" />
    </button>
  );
}

/** All themes with a small picture of each. */
export default function ThemePicker({ theme, onChange }) {
  return (
    <fieldset className="card mt-5 p-5 md:p-6">
      <legend className="float-left w-full font-semibold">Theme</legend>
      <p className="clear-both text-sm text-[var(--color-muted)]">Saved on this device.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {THEMES.map(({ id, label }) => (
          <label key={id} className="theme-option">
            <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => onChange(id)} className="sr-only" />
            <span data-theme={id} className="theme-picture" aria-hidden="true"><i /><i /></span>
            <span className="text-sm font-medium">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
