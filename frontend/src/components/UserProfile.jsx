import {
  ArrowRightOnRectangleIcon,
  ArrowLeftOnRectangleIcon,
  CalendarDaysIcon,
  EnvelopeIcon,
  SparklesIcon,
  UserIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { useAuth } from "../AuthContext";
import { initials } from "../utils/user";
import Modal from "./Modal";

const GUEST = {
  name: "Guest User",
  email: "Sign in to save your conversations",
  plan: "Guest",
};

// "free" -> "Free plan", "pro" -> "Pro plan"; leaves already-formatted labels alone.
const planLabel = (plan) => {
  if (!plan) return "Free plan";
  const text = String(plan);
  return /plan/i.test(text) ? text : `${text[0].toUpperCase()}${text.slice(1)} plan`;
};

// Accepts a year ("2026"), an ISO date, or a timestamp.
const memberSince = (user) => {
  if (user?.memberSince) return String(user.memberSince);
  const created = user?.createdAt || user?.created_at; // the API sends created_at
  if (created) {
    const d = new Date(created);
    if (!Number.isNaN(d.getTime())) return String(d.getFullYear());
  }
  return "—";
};

function StatRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="flex items-center gap-2.5 text-sm text-[var(--color-muted)]">
        <Icon className="h-4 w-4 text-[var(--color-muted)]" />
        {label}
      </span>
      <span className="text-sm font-medium text-[var(--color-text)]">{value}</span>
    </div>
  );
}

/**
 * Props
 *  - open, onClose   : control visibility
 *  - onSignIn        : called when a guest clicks "Sign in" (e.g. () => navigate("/login"))
 *  - onSignOut       : optional, runs after the session is cleared (e.g. redirect to /login)
 *
 * The user comes from <AuthProvider> via useAuth(); a login page only has to call
 *   login({ name, email, plan, createdAt }, token)
 */
export default function UserProfile({ open, onClose, onSignIn, onSignOut }) {
  const { user, isAuthenticated, loading, logout } = useAuth();

  const profile = isAuthenticated
    ? {
        name: user.name || user.email || "Account",
        email: user.email || "",
        plan: planLabel(user.plan),
      }
    : GUEST;

  const handleSignOut = async () => {
    await logout();
    onClose();
    onSignOut?.();
  };

  const handleSignIn = () => {
    onClose();
    onSignIn?.();
  };

  if (!open) return null;
  return (
    <Modal labelledBy="profile-title" onClose={onClose} className="max-w-sm">
            {/* Cover */}
            <div className="-mx-4 -mt-4 h-20 sm:-mx-6 sm:-mt-6 bg-[var(--color-header)]" />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="absolute right-2 top-2 flex h-12 w-12 items-center justify-center rounded-lg text-[var(--color-on-header)] hover:bg-black/15 focus-visible:!outline-[var(--color-on-header)]"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>

            <div>
              {/* Avatar + identity */}
              <div className="-mt-9 flex flex-col items-center text-center">
                <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[var(--color-nav-active)] text-xl font-semibold text-white ring-4 ring-[var(--color-surface)]">
                  {isAuthenticated ? initials(user) : <UserIcon className="h-8 w-8" />}
                </div>
                <h2 id="profile-title" className="mt-3 text-lg font-semibold tracking-tight text-[var(--color-text)]">
                  {profile.name}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[var(--color-muted)]">
                  {isAuthenticated && <EnvelopeIcon className="h-4 w-4 text-[var(--color-muted)]" />}
                  {profile.email}
                </p>
                <span
                  className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
                    isAuthenticated
                      ? "bg-[var(--color-green-soft)] text-[var(--color-primary)] ring-[var(--color-accent)]"
                      : "bg-[var(--color-background)] text-[var(--color-muted)] ring-[var(--color-border)]"
                  }`}
                >
                  <SparklesIcon className="h-3.5 w-3.5" />
                  {profile.plan}
                </span>
              </div>

              {/* Account details (signed-in only) */}
              {isAuthenticated && (
                <div className="mt-6 divide-y divide-[var(--color-border)] overflow-hidden rounded-xl border border-[var(--color-border)]">
                  <StatRow icon={CalendarDaysIcon} label="Member since" value={memberSince(user)} />
                </div>
              )}

              {/* Actions */}
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="button-secondary flex-1"
                >
                  Close
                </button>
                  {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="button-primary flex-1"
                  >
                    <ArrowRightOnRectangleIcon className="h-4 w-4" />
                    Sign out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={loading}
                    className="button-primary flex-1"
                  >
                    <ArrowLeftOnRectangleIcon className="h-4 w-4" />
                    Sign in
                  </button>
                )}
              </div>
            </div>
    </Modal>
  );
}
