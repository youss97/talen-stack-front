"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Info, Mic, Square, Download, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ui/modal/ConfirmModal";
import { formatDateTime } from "@/utils/dateFormat";
import { useSaveCallRecordingMutation, useDeleteCallRecordingMutation } from "@/lib/services/recruiterApi";

interface Props {
  applicationId: string;
  recordingUrl?: string | null;
  recordingCreatedAt?: string | null;
}

const MAX_SECONDS = 600; // 10 min - un échange téléphonique peut être plus long qu'un message vocal

/**
 * Enregistrement de l'échange téléphonique avec le candidat (RH uniquement, "sous Compte rendu").
 * Flux : haut-parleur du téléphone -> clic "Enregistrer" -> parle -> "Arrêter" -> envoi immédiat
 * au serveur -> réécoute/téléchargement/suppression. Supprimé automatiquement 7 jours après
 * l'envoi (cf. ApplicationsService.cleanupExpiredCallRecordings côté backend).
 */
export default function CallRecordingField({ applicationId, recordingUrl, recordingCreatedAt }: Props) {
  const t = useTranslations("common.callRecording");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  // État local pour refléter immédiatement le résultat des mutations sans dépendre d'un
  // re-fetch du parent (le modal d'édition ne recharge pas forcément `recruiter` après coup).
  const [localUrl, setLocalUrl] = useState<string | null | undefined>(recordingUrl);
  const [localCreatedAt, setLocalCreatedAt] = useState<string | null | undefined>(recordingCreatedAt);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [saveCallRecording, { isLoading: isUploading }] = useSaveCallRecordingMutation();
  const [deleteCallRecording, { isLoading: isDeleting }] = useDeleteCallRecordingMutation();

  const supported = typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

  useEffect(() => {
    setLocalUrl(recordingUrl);
    setLocalCreatedAt(recordingCreatedAt);
  }, [recordingUrl, recordingCreatedAt]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const stop = () => {
    recorderRef.current?.stop();
  };

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size === 0) return;
        try {
          const saved = await saveCallRecording({ id: applicationId, audio: blob }).unwrap();
          setLocalUrl(saved.call_recording_url ?? null);
          setLocalCreatedAt(saved.call_recording_created_at ?? null);
        } catch {
          setError(t("uploadError"));
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) recorder.state === "recording" && recorder.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError(t("permissionError"));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteCallRecording({ id: applicationId }).unwrap();
      setLocalUrl(null);
      setLocalCreatedAt(null);
      setConfirmDeleteOpen(false);
    } catch {
      setError(t("deleteError"));
    }
  };

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const expiresAt = localCreatedAt ? new Date(new Date(localCreatedAt).getTime() + 7 * 24 * 60 * 60 * 1000) : null;

  if (!supported) {
    // Jamais invisible silencieusement : le micro n'est accessible qu'en HTTPS (ou localhost) -
    // sans ce message, la fonctionnalité semblait absente plutôt qu'indisponible ici.
    return (
      <div>
        <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("label")}</p>
        <p className="text-xs text-gray-400">{t("unsupported")}</p>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">{t("label")}</p>
      <div className="mb-3 flex items-start gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-white/[0.03]">
        <Info size={16} className="mt-0.5 shrink-0 text-gray-400" />
        <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t("notice")}</p>
      </div>

      {localUrl ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <audio controls src={localUrl} className="h-9 flex-1 min-w-0" />
            <a
              href={localUrl}
              download
              title={t("download")}
              aria-label={t("download")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-300 text-gray-500 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
            >
              <Download size={15} strokeWidth={1.8} />
            </a>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={isDeleting}
              title={t("delete")}
              aria-label={t("delete")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-300 text-gray-500 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:hover:bg-gray-800"
            >
              <Trash2 size={15} strokeWidth={1.8} />
            </button>
          </div>
          <p className="text-xs text-gray-400">
            {localCreatedAt && t("savedOn", { date: formatDateTime(localCreatedAt) })}
            {expiresAt && ` · ${t("expiresOn", { date: formatDateTime(expiresAt.toISOString()) })}`}
          </p>
          <p className="text-xs italic text-gray-400">{t("transcriptionComingSoon")}</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={recording ? stop : start}
          disabled={isUploading}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
            recording
              ? "border-red-500 bg-red-500 text-white animate-pulse"
              : "border-gray-300 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          }`}
        >
          {recording ? <Square size={13} fill="currentColor" /> : <Mic size={14} strokeWidth={1.8} />}
          {isUploading ? t("uploading") : recording ? t("stopRecording", { time: fmtTime(seconds) }) : t("record")}
        </button>
      )}
      {error && <p className="mt-1 text-xs text-error-500">{error}</p>}

      <ConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title={t("deleteConfirmTitle")}
        message={t("deleteConfirmMessage")}
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
