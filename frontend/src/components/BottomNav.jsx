import { followLink, isCurrent, SCREENS } from "../utils/routes";

/** Navigation for phones, always at the bottom of the screen. */
export default function BottomNav({ view, navigate }) {
  return (
    <nav aria-label="Main" className="bottom-nav md:hidden">
      {SCREENS.map((screen) => {
        const Icon = screen.icon;
        return (
          <a key={screen.id} href={screen.path} onClick={followLink(navigate, screen.path)} aria-current={isCurrent(screen, view) ? "page" : undefined}>
            <span><Icon className="h-6 w-6" /></span>
            {screen.label}
          </a>
        );
      })}
    </nav>
  );
}
