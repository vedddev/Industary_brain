import { useEffect, useRef, useState } from "react";

/** Full-page 3D background. It loads after the form; a flat logo stands in if 3D is unavailable. */
export default function DocumentScene({ stageRef }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let remove;
    import("../three/infinityScene")
      .then(({ createInfinityScene }) => { if (active) remove = createInfinityScene(containerRef.current, stageRef.current); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; remove?.(); };
  }, [stageRef]);

  return (
    <div className="auth-scene" ref={containerRef} aria-hidden="true">
      {failed && (
        <svg viewBox="0 0 200 100" fill="none" stroke="#ffb800" strokeWidth="16">
          <path d="M100 50C82 24 66 14 48 14a36 36 0 0 0 0 72c18 0 34-10 52-36s34-36 52-36a36 36 0 0 1 0 72c-18 0-34-10-52-36Z" />
        </svg>
      )}
    </div>
  );
}
