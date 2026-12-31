import { findConversations } from "../utils/history";
import { initials } from "../utils/user";
import { followLink, isCurrent, SCREENS } from "../utils/routes";
import Logo from "./Logo";
import { ThemeButton } from "./ThemePicker";

const RECENT = 7;

/** The menu at the side of every screen, narrow on tablets. On phones it is a row with the screen's name, and BottomNav has the menu. */
export default function TopBar({ view, user, navigate, chats = [], openChatId, onOpenChat, theme, onThemeChange, onOpenProfile }) {
  const title = SCREENS.find((screen) => isCurrent(screen, view))?.label;
  const recent = findConversations(chats).slice(0, RECENT);
  const name = user ? user.name || user.email : "Guest";
  return (
    <header className="rail">
      <a href="/" onClick={followLink(navigate, "/")} aria-label="Industrial Intelligence Brain, home" className="brand">
        <Logo className="brand-mark" /><span className="brand-name rail-wide">Industrial <br />Intelligence Brain</span>
      </a>
      <p className="min-w-0 flex-1 truncate text-lg font-semibold md:hidden">{title}</p>
      <nav aria-label="Main" className="hidden w-full content-start gap-1 md:grid">
        {SCREENS.map((screen) => {
          const Icon = screen.icon;
          return <a key={screen.id} href={screen.path} onClick={followLink(navigate, screen.path)} aria-current={isCurrent(screen, view) ? "page" : undefined} className="rail-link"><Icon className="h-[22px] w-[22px]" />{screen.label}</a>;
        })}
      </nav>
      <div className="rail-recent">
        {recent.length > 0 && (
          <section aria-label="Recent conversations" className="rail-wide">
            <h2>Recent</h2>
            <ul>{recent.map((chat) => <li key={chat.id}><button type="button" onClick={() => onOpenChat(chat.id)} aria-current={chat.id === openChatId ? "true" : undefined} title={chat.title}>{chat.title}</button></li>)}</ul>
          </section>
        )}
      </div>
      <div className="rail-end">
        <ThemeButton theme={theme} onChange={onThemeChange} />
        <button type="button" onClick={onOpenProfile} aria-label={`Account: ${user ? name : "guest"}`} className="account-button">{initials(user)}</button>
      </div>
    </header>
  );
}
