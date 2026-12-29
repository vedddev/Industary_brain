import { ChatBubbleLeftRightIcon, ClockIcon, Cog6ToothIcon, FolderOpenIcon } from "@heroicons/react/24/outline";

/** The main screens, in menu order. An open conversation ("/chat") belongs to Ask. */
export const SCREENS = [
  { id: "ask", path: "/", label: "Ask", icon: ChatBubbleLeftRightIcon },
  { id: "documents", path: "/documents", label: "Documents", icon: FolderOpenIcon },
  { id: "history", path: "/history", label: "History", icon: ClockIcon },
  { id: "settings", path: "/settings", label: "Settings", icon: Cog6ToothIcon },
];

/** Unknown addresses open Ask. */
export const viewOf = (path) => (path === "/chat" ? "chat" : SCREENS.find((screen) => screen.path === path)?.id ?? "ask");

export const isCurrent = (screen, view) => screen.id === (view === "chat" ? "ask" : view);

/** Follows a link inside the app, but leaves Ctrl-click, middle-click and the like to the browser. */
export const followLink = (navigate, path) => (event) => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(path);
};
