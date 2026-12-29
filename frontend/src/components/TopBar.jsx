import { initials } from "../utils/user";
import { followLink, isCurrent, SCREENS } from "../utils/routes";
import DocumentUpload from "./DocumentUpload";

/** The green bar on every screen. Phones show the screen's name here and navigate from BottomNav instead. */
export default function TopBar({ view, user, navigate, onUpload, onOpenProfile }) {
  const title = SCREENS.find((screen) => isCurrent(screen, view))?.label;
  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <a href="/" onClick={followLink(navigate, "/")} aria-label="Industrial Intelligence Brain, home" className="brand">
          <span className="brand-mark" aria-hidden="true">IIB</span>
          <span className="hidden lg:block" aria-hidden="true">Industrial Intelligence Brain</span>
        </a>
        <p className="min-w-0 flex-1 truncate text-lg font-semibold md:hidden">{title}</p>
        <nav aria-label="Main" className="hidden flex-1 gap-1 md:flex">
          {SCREENS.map((screen) => <a key={screen.id} href={screen.path} onClick={followLink(navigate, screen.path)} aria-current={isCurrent(screen, view) ? "page" : undefined} className="top-link">{screen.label}</a>)}
        </nav>
        <div className="top-upload hidden md:block"><DocumentUpload compact onUpload={onUpload} /></div>
        <button type="button" onClick={onOpenProfile} aria-label={`Account: ${user ? user.name || user.email : "guest"}`} className="account-button">{initials(user)}</button>
      </div>
    </header>
  );
}
