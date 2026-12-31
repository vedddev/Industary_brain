import { useEffect, useRef, useState } from "react";
import Logo from "./Logo";

const WIDE = "(min-width: 900px)"; // auth.css shows the scene from this width; phones never load it

/** The turning 3D logo beside the sign-in form. It loads after the form; the flat logo stands in if 3D is unavailable. */
export default function LogoScene({ theme }) {
  const stageRef = useRef(null);
  const [wide, setWide] = useState(() => window.matchMedia?.(WIDE).matches ?? false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.(WIDE);
    const update = () => setWide(query.matches);
    query?.addEventListener("change", update);
    return () => query?.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!wide) return undefined;
    let active = true;
    let remove;
    import("../three/logoScene")
      .then(({ createLogoScene }) => {
        if (active) remove = createLogoScene(stageRef.current, getComputedStyle(document.documentElement).getPropertyValue("--color-primary").trim());
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; remove?.(); };
  }, [wide, theme]);

  return <div className="auth-stage" ref={stageRef} aria-hidden="true">{failed && <Logo className="auth-stage-flat" />}</div>;
}
