/** The app's symbol: a hex nut that is also a speech bubble. It takes the colour of the text around it. public/favicon.svg and the icons repeat this shape. */
export default function Logo({ className }) {
  return (
    <svg viewBox="5 7 54 56" className={className} aria-hidden="true">
      <path d="M20.5 11H43.5L55 31 43.5 51H31L20 59V50.2L9 31ZM19.5 31a12.5 12.5 0 1 0 25 0a12.5 12.5 0 1 0-25 0Z" fill="currentColor" fillRule="evenodd" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}
