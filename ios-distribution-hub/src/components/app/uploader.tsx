"use client";

import { FileArchive, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import * as tus from "tus-js-client";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { api } from "@/lib/client-api";
import { cn, formatBytes } from "@/lib/utils";

interface Ticket { id: string; bucket: string; path: string; token: string; endpoint: string }
type State =
  | { step: "idle" }
  | { step: "preparing" | "finishing"; file: File }
  | { step: "uploading"; file: File; sent: number }
  | { step: "error"; file: File | null; message: string }
  | { step: "done"; file: File };

const CHUNK = 6 * 1024 * 1024; // the size Supabase Storage requires for resumable uploads

/** Sends an IPA straight to private storage with progress, cancel, and retry that resumes. */
export function Uploader({ orgId, maxBytes, applicationId, recordId }: { orgId: string; maxBytes: number; applicationId?: string; recordId?: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const transfer = useRef<{ upload: tus.Upload; ticket: Ticket } | null>(null);
  const [state, setState] = useState<State>({ step: "idle" });
  const [over, setOver] = useState(false);
  const busy = state.step === "preparing" || state.step === "uploading" || state.step === "finishing";

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  async function start(file: File) {
    transfer.current = null;
    const fail = (message: string) => setState({ step: "error", file: null, message });
    if (!/\.ipa$/i.test(file.name)) return fail("Choose a file that ends in .ipa.");
    if (file.size > maxBytes) return fail(`This file is ${formatBytes(file.size)}. Your limit is ${formatBytes(maxBytes)}.`);
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (head[0] !== 0x50 || head[1] !== 0x4b) return fail("This file is not an IPA archive, even though its name ends in .ipa.");

    setState({ step: "preparing", file });
    try {
      const ticket = await api<Ticket>(`/api/orgs/${orgId}/uploads`, "POST", {
        file_name: file.name, file_size: file.size, application_id: applicationId ?? null, distribution_record_id: recordId ?? null,
      });
      const upload = new tus.Upload(file, {
        endpoint: ticket.endpoint,
        headers: { "x-signature": ticket.token },
        metadata: { bucketName: ticket.bucket, objectName: ticket.path, contentType: "application/octet-stream", cacheControl: "3600" },
        chunkSize: CHUNK,
        retryDelays: [0, 1000, 3000, 8000, 15000],
        uploadDataDuringCreation: true,
        storeFingerprintForResuming: false,
        onProgress: (sent) => setState({ step: "uploading", file, sent }),
        onSuccess: () => void finish(file, ticket),
        onError: () => setState({ step: "error", file, message: "The connection was interrupted. Retry to continue where it stopped." }),
      });
      transfer.current = { upload, ticket };
      setState({ step: "uploading", file, sent: 0 });
      upload.start();
    } catch (error) {
      setState({ step: "error", file, message: (error as Error).message });
    }
  }

  async function finish(file: File, ticket: Ticket) {
    setState({ step: "finishing", file });
    try {
      await api(`/api/orgs/${orgId}/uploads/${ticket.id}/complete`, "POST");
      transfer.current = null;
      setState({ step: "done", file });
    } catch (error) {
      setState({ step: "error", file, message: (error as Error).message });
    }
    router.refresh();
  }

  function retry(file: File) {
    if (!transfer.current) return void start(file);
    setState({ step: "uploading", file, sent: 0 });
    transfer.current.upload.start(); // resumes from the last byte storage confirmed
  }

  async function cancel() {
    const current = transfer.current;
    transfer.current = null;
    setState({ step: "idle" });
    if (!current) return;
    await current.upload.abort().catch(() => {});
    await api(`/api/orgs/${orgId}/uploads/${current.ticket.id}/cancel`, "POST").catch(() => {}); // expired uploads are also swept daily
    router.refresh();
  }

  function pick(files: FileList | null) {
    if (files?.[0] && !busy) void start(files[0]);
    if (input.current) input.current.value = "";
  }

  if (busy) {
    const percent = state.step === "uploading" ? Math.floor((state.sent / state.file.size) * 100) : state.step === "finishing" ? 100 : 0;
    const label = state.step === "uploading" ? `${percent}%` : state.step === "finishing" ? "Finishing…" : "Preparing…";
    return (
      <div className="rounded-lg border bg-surface p-5">
        <div className="flex items-center gap-3">
          <FileArchive aria-hidden className="size-5 shrink-0 text-muted" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{state.file.name}</p><p className="text-sm tabular-nums text-muted">{state.step === "uploading" ? `${formatBytes(state.sent)} of ${formatBytes(state.file.size)}` : formatBytes(state.file.size)}</p></div>
          <span aria-live="polite" className="text-sm tabular-nums">{label}</span>
          {state.step !== "finishing" && <Button size="sm" variant="outline" onClick={cancel}>Cancel</Button>}
        </div>
        <div role="progressbar" aria-label="Upload progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-4 h-1.5 overflow-hidden rounded-full bg-raised">
          <div className="h-full rounded-full bg-foreground transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {state.step === "error" && (
        <Alert tone="bad" title="Upload stopped" action={state.file && (
          <div className="flex gap-2"><Button size="sm" onClick={() => retry(state.file!)}>Retry</Button><Button size="sm" variant="outline" onClick={cancel}>Discard</Button></div>
        )}>{state.message}</Alert>
      )}
      {state.step === "done" && <Alert title="Upload finished">{state.file.name} is queued for validation. The result appears here and in your notifications.</Alert>}
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files); }}
        className={cn("flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center", over && "border-foreground bg-raised")}
      >
        <Upload aria-hidden className="size-5 text-muted" />
        <div><p className="text-sm font-medium">Drop an IPA here</p><p className="mt-1 text-sm text-muted">Signed by your own Apple Developer team. Up to {formatBytes(maxBytes)}.</p></div>
        <input ref={input} type="file" accept=".ipa,application/octet-stream" className="sr-only" tabIndex={-1} aria-label="IPA file" onChange={(e) => pick(e.target.files)} />
        <Button variant={state.step === "done" ? "outline" : "default"} onClick={() => input.current?.click()}>Choose file</Button>
      </div>
    </div>
  );
}
