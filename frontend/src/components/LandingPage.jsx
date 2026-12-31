import { useEffect } from "react";
import { followLink } from "../utils/routes";
import AnswerDemo from "./AnswerDemo";
import Logo from "./Logo";
import { ThemeButton } from "./ThemePicker";

const STEPS = [
  ["Add your documents", "Manuals, SOPs, maintenance logs and safety reports, as PDF, DOCX, TXT, MD or CSV."],
  ["Ask in your own words", "Search everything, or only one plant, machine or type of document."],
  ["Check the source", "Open the exact passage behind the answer. If your documents do not say, the app tells you so."],
];

/** What a visitor sees before signing in. */
export default function LandingPage({ navigate, theme, onThemeChange }) {
  useEffect(() => { document.title = "Industrial Intelligence Brain"; }, []);
  const link = (path, label, className) => <a href={path} onClick={followLink(navigate, path)} className={className}>{label}</a>;
  return (
    <div className="landing">
      <header className="landing-bar">
        <span className="brand"><Logo className="brand-mark" /><span className="brand-name">Industrial <br />Intelligence Brain</span></span>
        <span className="flex-1" />
        <ThemeButton theme={theme} onChange={onThemeChange} />
        {link("/login", "Sign in", "button-secondary")}
        {link("/register", "Create account", "button-primary max-sm:!hidden")}
      </header>
      <main>
        <section className="landing-hero">
          <h1>Ask your manuals. <br />See the page that answers.</h1>
          <p>Find the torque, the lockout step or the cause of the last failure in seconds, with the source next to every answer.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {link("/register", "Create account", "button-primary button-large")}
            {link("/login", "Sign in", "button-secondary button-large")}
          </div>
        </section>
        <AnswerDemo />
        <section className="landing-steps">
          <h2>From a shelf of paper to one question</h2>
          <ol>{STEPS.map(([title, text], i) => <li key={title}><span className="step-number" aria-hidden="true">{i + 1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol>
        </section>
        <section className="landing-end">
          <h2>Try it with the sample documents</h2>
          <p>A pump manual, a lockout procedure, a maintenance log and a safety report are ready to load after you sign up.</p>
          {link("/register", "Create account", "button-primary button-large mt-7")}
        </section>
      </main>
    </div>
  );
}
