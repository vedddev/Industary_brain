/** Up to two initials; "GU" (guest) when there is no signed-in user. */
export const initials = (user) =>
  (user?.name || user?.email || "Guest User").split(" ").filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
