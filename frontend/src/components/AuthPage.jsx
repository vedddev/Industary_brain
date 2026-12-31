import { useRef, useState } from "react";
import { CheckIcon, ExclamationCircleIcon, EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import { getApiError, loginAccount, registerAccount } from "../api/authApi";
import { useAuth } from "../AuthContext";
import { followLink } from "../utils/routes";
import Logo from "./Logo";
import LogoScene from "./LogoScene";
import { ThemeButton } from "./ThemePicker";

const emailPattern = /^\S+@\S+\.\S+$/;

// Keep in step with validate_password() in backend/src/auth.py.
const PASSWORD_RULES = [
  { label: "12 to 128 characters", test: (value) => value.length >= 12 && value.length <= 128 },
  { label: "An upper-case letter", test: (value) => /[A-Z]/.test(value) },
  { label: "A lower-case letter", test: (value) => /[a-z]/.test(value) },
  { label: "A number", test: (value) => /\d/.test(value) },
  { label: "A symbol", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

const COPY = {
  login: {
    heading: "Welcome back",
    intro: "Open your documents and pick up where you left off.",
    action: "Sign in", busy: "Signing in…",
  },
  register: {
    heading: "Create your account",
    intro: "Then add your files and ask across all of them.",
    action: "Create account", busy: "Creating account…",
  },
};

const PAGES = [{ mode: "login", path: "/login", label: "Sign in" }, { mode: "register", path: "/register", label: "Create account" }];

function FieldError({ id, children }) {
  return <p className="field-error" id={id}><ExclamationCircleIcon />{children}</p>;
}

function AuthForm({ mode, onNavigate }) {
  const { login } = useAuth();
  const isRegister = mode === "register";
  const copy = COPY[mode] || COPY.login;
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setServerError("");
  };

  const validate = () => {
    const found = {};
    if (!emailPattern.test(form.email.trim())) found.email = "Enter a valid email address, like you@company.com.";
    if (!form.password) found.password = isRegister ? "Choose a password." : "Enter your password.";
    else if (isRegister && !PASSWORD_RULES.every((rule) => rule.test(form.password))) found.password = "The password still needs the items below.";
    return found;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    const found = validate();
    if (Object.keys(found).length) {
      setErrors(found);
      (found.email ? emailRef : passwordRef).current?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      const authenticate = isRegister ? registerAccount : loginAccount;
      login(await authenticate(form.email.trim(), form.password));
      onNavigate?.("/");
    } catch (error) {
      setServerError(getApiError(error, "We could not complete that request. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordHelp = [errors.password && "password-error", isRegister && "password-rules"].filter(Boolean).join(" ") || undefined;

  return (
    <>
      <h1 id="auth-heading">{copy.heading}</h1>
      <p className="auth-intro">{copy.intro}</p>

      <form className="auth-form" onSubmit={submit} noValidate>
        {serverError && <p className="auth-error" role="alert"><ExclamationCircleIcon />{serverError}</p>}

        <div className="auth-field">
          <label htmlFor="auth-email">Email</label>
          <input ref={emailRef} id="auth-email" name="email" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
          {errors.email && <FieldError id="email-error">{errors.email}</FieldError>}
        </div>

        <div className="auth-field">
          <label htmlFor="auth-password">Password</label>
          <div className="password-field">
            <input ref={passwordRef} id="auth-password" name="password" type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} value={form.password} onChange={(event) => updateField("password", event.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby={passwordHelp} />
            <button type="button" aria-label={showPassword ? "Hide characters" : "Show characters"} onClick={() => setShowPassword((current) => !current)}>{showPassword ? <EyeSlashIcon /> : <EyeIcon />}</button>
          </div>
          {errors.password && <FieldError id="password-error">{errors.password}</FieldError>}
          {isRegister && (
            <ul className="password-rules" id="password-rules">
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(form.password);
                return <li key={rule.label} data-met={met}>{met && <CheckIcon aria-hidden="true" />}<span>{rule.label}</span>{met && <span className="sr-only">, done</span>}</li>;
              })}
            </ul>
          )}
        </div>

        <button className="button-primary button-large auth-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? copy.busy : copy.action}</button>
      </form>
    </>
  );
}

export default function AuthPage({ mode = "login", onNavigate, theme, onThemeChange }) {
  return (
    <div className="auth-shell">
      <div className="auth-side">
        <header className="auth-bar">
          <a href="/" onClick={followLink(onNavigate, "/")} aria-label="Industrial Intelligence Brain, home" className="brand"><Logo className="brand-mark" /><span className="brand-name">Industrial <br />Intelligence Brain</span></a>
          <ThemeButton theme={theme} onChange={onThemeChange} />
        </header>
        <main className="auth-main">
          <nav aria-label="Account" className="auth-switch">
            {PAGES.map((page) => <a key={page.mode} href={page.path} onClick={followLink(onNavigate, page.path)} aria-current={page.mode === mode ? "page" : undefined}>{page.label}</a>)}
          </nav>
          <AuthForm key={mode} mode={mode} onNavigate={onNavigate} />
        </main>
      </div>
      <aside className="auth-show">
        <LogoScene theme={theme} />
        <p>Ask all your documents. <br />See where the answer came from.</p>
      </aside>
    </div>
  );
}
