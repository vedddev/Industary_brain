import { ArrowPathIcon, DocumentTextIcon, ExclamationCircleIcon, XMarkIcon } from "@heroicons/react/24/outline";

const TEXT = { waiting: "Waiting", uploading: "Uploading", reading: "Reading. Large files can take a minute." };

function Upload({ job, onRetry, onDismiss }) {
  const failed = job.status === "failed";
  const Icon = failed ? ExclamationCircleIcon : DocumentTextIcon;
  return (
    <li className="upload-row">
      <Icon className={`h-5 w-5 shrink-0 ${failed ? "text-[var(--color-danger)]" : "text-[var(--color-progress)]"}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold" title={job.name}>{job.name}</p>
        {failed
          ? <p role="alert" className="text-sm text-[var(--color-danger)]">{`Failed. ${job.error}`}</p>
          : <p role="status" className="text-sm text-[var(--color-progress)]">{TEXT[job.status]}</p>}
        {job.status === "uploading" && <progress value={job.progress} max={1} aria-label={`Upload of ${job.name}`} />}
      </div>
      {failed && (
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={onRetry} aria-label={`Retry ${job.name}`} className="button-secondary"><ArrowPathIcon className="h-4 w-4" />Retry</button>
          <button type="button" onClick={onDismiss} aria-label={`Remove ${job.name} from the list`} className="icon-button"><XMarkIcon className="h-4 w-4" /></button>
        </div>
      )}
    </li>
  );
}

/** Files on their way in. `uploads` is the result of useUploads(). */
export default function UploadList({ uploads, className = "" }) {
  if (!uploads?.jobs.length) return null;
  return (
    <ul aria-label="Uploads" className={`card divide-y divide-[var(--color-border)] ${className}`}>
      {uploads.jobs.map((job) => <Upload key={job.id} job={job} onRetry={() => uploads.retry(job.id)} onDismiss={() => uploads.dismiss(job.id)} />)}
    </ul>
  );
}
