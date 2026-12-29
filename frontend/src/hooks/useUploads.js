import { useCallback, useEffect, useRef, useState } from "react";
import { getApiError, uploadDocuments } from "../api/chatApi";

let lastId = 0;

/**
 * Uploads files one after another, so each has its own state: "waiting", "uploading" (with `progress`, 0 to 1),
 * "reading" (the server is working on it) or "failed" (with `error`). A finished file leaves the list once
 * `onAdded(name)` has shown the document. Failed files stay here to retry until the page is closed.
 */
export function useUploads(onAdded) {
  const [jobs, setJobs] = useState([]);
  const running = useRef(null);
  const added = useRef(onAdded);
  useEffect(() => { added.current = onAdded; });
  useEffect(() => () => { running.current?.abort(); running.current = null; }, []);

  const change = useCallback((id, patch) => setJobs((current) => current.map((job) => job.id === id ? { ...job, ...patch } : job)), []);
  const dismiss = useCallback((id) => setJobs((current) => current.filter((job) => job.id !== id)), []);

  useEffect(() => {
    const next = jobs.find((job) => job.status === "waiting");
    if (running.current || !next) return;
    const controller = new AbortController();
    running.current = controller;
    change(next.id, { status: "uploading", progress: 0 });
    const onProgress = (progress) => change(next.id, progress < 1 ? { progress } : { status: "reading" });
    uploadDocuments([next.file], { signal: controller.signal, onProgress })
      .then(() => added.current(next.name))
      .then(() => dismiss(next.id))
      .catch((error) => { if (!controller.signal.aborted) change(next.id, { status: "failed", error: getApiError(error, "The upload failed. Please try again.") }); })
      .finally(() => {
        if (running.current !== controller) return;
        running.current = null;
        setJobs((current) => [...current]); // look for the next waiting file
      });
  }, [jobs, change, dismiss]);

  const add = useCallback((files) => setJobs((current) => [...current, ...files.map((file) => ({ id: (lastId += 1), file, name: file.name, status: "waiting" }))]), []);
  const retry = useCallback((id) => change(id, { status: "waiting", error: undefined }), [change]);
  return { jobs, add, retry, dismiss };
}
