import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon } from "@heroicons/react/24/outline";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { findPassage, markPieces } from "../utils/passage";
import PassageNotFound from "./PassageNotFound";

const ZOOMS = [0.75, 1, 1.25, 1.5, 2, 3];
const FIT_LIMIT = 1.5; // a small page is not blown up to fill a wide window

/** Marks the passage in the invisible text that pdf.js lays over the page. */
function markText(layer, passage) {
  const strings = layer.textContentItemsStr;
  const ranges = findPassage(strings.join("\n"), passage);
  let from = 0;
  strings.forEach((text, i) => {
    const pieces = markPieces(text, ranges, from);
    if (pieces.some((piece) => piece.marked)) {
      layer.textDivs[i].replaceChildren(...pieces.map((piece) => {
        if (!piece.marked) return document.createTextNode(piece.text);
        const mark = document.createElement("mark");
        mark.textContent = piece.text;
        return mark;
      }));
    }
    from += text.length + 1;
  });
}

/** One page of a PDF at a time, starting at `page`, with `passage` marked there. Loaded only when a PDF is opened. */
export default function PdfPages({ blob, page = 1, passage, name }) {
  const [pdf, setPdf] = useState(null);
  const [failed, setFailed] = useState(false);
  const [number, setNumber] = useState(page);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [unmarked, setUnmarked] = useState(false);
  const scroller = useRef(null);
  const sheet = useRef(null);

  useEffect(() => {
    let task;
    let active = true;
    Promise.all([import("pdfjs-dist"), blob.arrayBuffer()]).then(([pdfjs, data]) => {
      if (!active) return undefined;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      task = pdfjs.getDocument({ data });
      return task.promise.then((document) => { if (active) { setNumber((n) => Math.min(n, document.numPages)); setPdf({ document, TextLayer: pdfjs.TextLayer }); } });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; task?.destroy(); };
  }, [blob]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(scroller.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !width) return undefined;
    let active = true;
    let painting;
    let layer;
    const draw = async () => {
      const current = await pdf.document.getPage(number);
      if (!active) return;
      const scale = Math.min(width / current.getViewport({ scale: 1 }).width, FIT_LIMIT) * zoom;
      const viewport = current.getViewport({ scale });
      const canvas = document.createElement("canvas");
      const sharp = current.getViewport({ scale: scale * Math.min(window.devicePixelRatio || 1, 2) });
      canvas.width = Math.floor(sharp.width);
      canvas.height = Math.floor(sharp.height);
      painting = current.render({ canvas, viewport: sharp });
      const text = document.createElement("div");
      text.className = "pdf-text";
      layer = new pdf.TextLayer({ textContentSource: await current.getTextContent(), container: text, viewport });
      await Promise.all([painting.promise, layer.render()]);
      if (!active) return;
      const marking = passage && number === page;
      if (marking) markText(layer, passage);
      sheet.current.style.width = `${viewport.width}px`;
      sheet.current.style.height = `${viewport.height}px`;
      sheet.current.style.setProperty("--total-scale-factor", scale);
      sheet.current.replaceChildren(canvas, text);
      const mark = text.querySelector("mark");
      setUnmarked(Boolean(marking) && !mark);
      if (mark) mark.scrollIntoView({ block: "center" });
      else scroller.current.scrollTo(0, 0);
    };
    draw().catch((error) => { if (active && error?.name !== "RenderingCancelledException") setFailed(true); });
    return () => { active = false; painting?.cancel(); layer?.cancel(); };
  }, [pdf, number, page, passage, width, zoom]);

  const count = pdf?.document.numPages ?? 0;
  const zoomBy = (step) => setZoom((value) => ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(value) + step))]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setNumber(number - 1)} disabled={number <= 1} aria-label="Previous page" className="icon-button"><ChevronLeftIcon className="h-4 w-4" /></button>
          <span aria-live="polite">{count ? `Page ${number} of ${count}` : "Loading…"}</span>
          <button type="button" onClick={() => setNumber(number + 1)} disabled={number >= count} aria-label="Next page" className="icon-button"><ChevronRightIcon className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => zoomBy(-1)} disabled={zoom === ZOOMS[0]} aria-label="Zoom out" className="icon-button"><MinusIcon className="h-4 w-4" /></button>
          <button type="button" onClick={() => zoomBy(1)} disabled={zoom === ZOOMS.at(-1)} aria-label="Zoom in" className="icon-button"><PlusIcon className="h-4 w-4" /></button>
        </div>
      </div>
      {unmarked && number === page && <PassageNotFound passage={passage} />}
      <div ref={scroller} tabIndex={0} role="region" aria-label={`Page ${number} of ${name}`} className="min-h-0 flex-1 overflow-auto p-4">
        {failed && <p role="alert" className="p-6 text-center text-sm">This PDF could not be shown here. Try "Open in new tab".</p>}
        <div ref={sheet} hidden={failed} className="pdf-sheet" />
      </div>
    </div>
  );
}
