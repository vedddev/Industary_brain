import { useCallback, useEffect, useRef, useState } from "react";

const PROBLEMS = {
  "not-allowed": "The microphone is blocked. Allow it in your browser settings, then try again.",
  "service-not-allowed": "Speech input is turned off in this browser.",
  "audio-capture": "No microphone was found.",
  network: "Speech input needs an internet connection.",
};

/** Turns speech into text with the browser's own recogniser. `onText` receives each finished phrase. */
export function useSpeech({ onText, onProblem }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const [listening, setListening] = useState(false);
  const current = useRef(null);
  const handlers = useRef({ onText, onProblem });
  useEffect(() => { handlers.current = { onText, onProblem }; });
  useEffect(() => () => { current.current?.abort(); current.current = null; }, []);

  const toggle = useCallback(() => {
    if (current.current) { current.current.stop(); return; }
    const recognition = new Recognition();
    const over = () => { if (current.current === recognition) { current.current = null; setListening(false); } };
    recognition.lang = navigator.language || "en";
    recognition.onresult = (event) => {
      if (current.current !== recognition) return;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) handlers.current.onText(event.results[i][0].transcript.trim());
      }
    };
    recognition.onerror = ({ error }) => {
      if (current.current !== recognition) return;
      if (error !== "aborted" && error !== "no-speech") handlers.current.onProblem(PROBLEMS[error] ?? "Speech input did not work. Please try again.");
      over();
    };
    recognition.onend = over;
    current.current = recognition;
    setListening(true);
    try { recognition.start(); } catch { over(); handlers.current.onProblem("Speech input did not work. Please try again."); }
  }, [Recognition]);

  return { supported: Boolean(Recognition), listening, toggle };
}
