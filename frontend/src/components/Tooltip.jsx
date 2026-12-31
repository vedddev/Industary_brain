import { useId } from "react";

/** Text shown on hover and keyboard focus. `children` receives the id to use as aria-describedby. */
export default function Tooltip({ text, side = "bottom", align, children }) {
  const id = useId();
  if (!text) return children(undefined);
  return (
    <span className="tooltip" data-side={side} data-align={align}>
      {children(id)}
      <span role="tooltip" id={id}>{text}</span>
    </span>
  );
}
