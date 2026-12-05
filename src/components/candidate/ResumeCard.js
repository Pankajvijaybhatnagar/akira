"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileText, UploadCloud, Eye, Download, RefreshCw, Trash2, CheckCircle2 } from "lucide-react";
import { Button, ConfirmDialog, cx, fullDate, useToast } from "@/components/admin/ui";
import { RESUME_ACCEPT, RESUME_MAX_BYTES, checkResumeFile, formatBytes, toDate } from "@/lib/api-core";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { fmt } from "@/i18n/format";
import { deleteResume, downloadResume, uploadResume, viewResume } from "@/lib/candidate-api";

/**
 * Candidate resume: one file per candidate, uploading again replaces it.
 * POST/GET/DELETE /v1/candidate/resume — PDF, DOC or DOCX up to 5 MB.
 */
export default function ResumeCard({ resume, onChange }) {
  const toast = useToast();
  const t = useT().candidate.resume;
  const lang = useLocale();
  const uploadedOn = (v) => {
    if (lang !== "ja") return fullDate(v);
    const d = toDate(v);
    return d && !isNaN(d) ? d.toLocaleString("ja-JP", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  };
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(null); // file name while uploading
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(null); // "view" | "download"

  const upload = async (file) => {
    setError("");
    if (checkResumeFile(file)) {
      return setError(!file ? t.chooseFile : file.size > RESUME_MAX_BYTES ? fmt(t.tooBig, { size: formatBytes(file.size) }) : t.wrongType);
    }
    setUploading(file.name);
    try {
      const saved = await uploadResume(file);
      onChange(saved || { file_name: file.name, mime_type: file.type, size: file.size, uploaded_at: null });
      toast(resume ? t.replaced : t.uploaded);
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(null);
      if (input.current) input.current.value = "";
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    const file = e.dataTransfer.files?.[0];
    if (file) upload(file);
  };

  const run = async (kind, fn) => {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(null);
    }
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteResume();
      onChange(null);
      toast(t.deleted);
      setConfirm(false);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const picker = <input ref={input} type="file" accept={RESUME_ACCEPT} className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} aria-label={t.choose} />;

  return (
    <div>
      {picker}
      <AnimatePresence mode="wait">
        {uploading ? (
          <motion.div key="up" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-brand-600">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-900">{fmt(t.uploading, { name: uploading })}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100">
                <span className="block h-full w-1/3 animate-[admin-loader_1.1s_ease-in-out_infinite] rounded-full bg-brand-600" />
              </div>
            </div>
          </motion.div>
        ) : resume ? (
          <motion.div key="has" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
            <div className="flex items-center gap-4">
              <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
                <FileText className="h-6 w-6" />
                <CheckCircle2 className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-white text-emerald-600" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-900" title={resume.file_name}>{resume.file_name}</p>
                <p className="text-xs text-ink-700/60">
                  {[fileKind(resume), formatBytes(resume.size), resume.uploaded_at && fmt(t.uploadedOn, { date: uploadedOn(resume.uploaded_at) })].filter(Boolean).join(" · ")}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" loading={busy === "view"} onClick={() => run("view", viewResume)}>
                {busy !== "view" && <Eye className="h-3.5 w-3.5" />} {t.view}
              </Button>
              <Button size="sm" variant="secondary" loading={busy === "download"} onClick={() => run("download", downloadResume)}>
                {busy !== "download" && <Download className="h-3.5 w-3.5" />} {t.download}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>
                <RefreshCw className="h-3.5 w-3.5" /> {t.replace}
              </Button>
              <Button size="sm" variant="danger-ghost" onClick={() => setConfirm(true)}>
                <Trash2 className="h-3.5 w-3.5" /> {t.delete}
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.button
            key="empty"
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={cx(
              "flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all",
              drag ? "scale-[1.01] border-brand-500 bg-brand-50" : "border-brand-200 bg-white hover:border-brand-400 hover:bg-brand-50/50",
            )}
          >
            <span className={cx("grid h-14 w-14 place-items-center rounded-2xl transition-colors", drag ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-600")}>
              <UploadCloud className="h-7 w-7" />
            </span>
            <p className="mt-4 font-semibold text-ink-900">{drag ? t.drop : t.upload}</p>
            <p className="mt-1 text-sm text-ink-700/60">{t.dragStart} <span className="font-semibold text-brand-500">{t.browse}</span> {t.dragEnd}</p>
          </motion.button>
        )}
      </AnimatePresence>

      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <p className="mt-3 text-xs text-ink-700/50">{t.private}</p>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={onDelete} loading={deleting} title={t.confirmTitle} text={t.confirmText} confirmLabel={t.delete} cancelLabel={t.cancel} />
    </div>
  );
}

function fileKind(r) {
  const n = (r.file_name || "").toLowerCase();
  if (r.mime_type === "application/pdf" || n.endsWith(".pdf")) return "PDF";
  if (n.endsWith(".docx")) return "DOCX";
  if (n.endsWith(".doc")) return "DOC";
  return "";
}
