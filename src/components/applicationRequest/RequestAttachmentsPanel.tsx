"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from "lucide-react";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import type { RequestAttachment } from "@/types/applicationRequest";

const MAX_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

interface RequestAttachmentsPanelProps {
  attachments: RequestAttachment[];
  onUpload: (file: File) => Promise<unknown>;
  onDelete: (publicId: string) => Promise<unknown>;
  onDownload: (publicId: string) => Promise<{ url: string; filename: string }>;
  /** Max 10 côté serveur - désactive l'ajout au-delà pour un retour immédiat sans round-trip. */
  maxCount?: number;
  /** Composant partagé RH/client, chacun avec son propre namespace i18n (sections distinctes). */
  translationNamespace?: string;
}

/**
 * Pièces jointes d'une demande de recrutement (fiche de poste, cahier des charges...). Chaque
 * ajout vient s'additionner aux précédents - aucune pièce jointe n'est jamais remplacée par un
 * envoi ultérieur, la suppression est une action explicite et individuelle.
 */
export default function RequestAttachmentsPanel({
  attachments,
  onUpload,
  onDelete,
  onDownload,
  maxCount = 10,
  translationNamespace = "recruitmentRequests.form.attachments",
}: RequestAttachmentsPanelProps) {
  const t = useTranslations(translationNamespace);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(t("errorType"));
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError(t("errorSize"));
      return;
    }
    setIsUploading(true);
    try {
      await onUpload(file);
    } catch {
      setError(t("errorUpload"));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (publicId: string) => {
    if (!window.confirm(t("confirmDelete"))) return;
    setDeletingId(publicId);
    setError(null);
    try {
      await onDelete(publicId);
    } catch {
      setError(t("errorDelete"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = async (attachment: RequestAttachment) => {
    try {
      const { url } = await onDownload(attachment.public_id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setError(t("errorDownload"));
    }
  };

  const atLimit = attachments.length >= maxCount;

  return (
    <div>
      <Label>{t("label")}</Label>

      {attachments.length > 0 && (
        <ul className="mb-2 space-y-2">
          {attachments.map((a) => (
            <li
              key={a.public_id}
              className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-gray-700"
            >
              {a.mime_type.startsWith("image/") ? (
                <ImageIcon size={16} strokeWidth={1.8} className="shrink-0 text-gray-400" />
              ) : (
                <FileText size={16} strokeWidth={1.8} className="shrink-0 text-gray-400" />
              )}
              <button
                type="button"
                onClick={() => handleDownload(a)}
                className="min-w-0 flex-1 truncate text-start text-brand-600 hover:underline dark:text-brand-400"
                title={a.filename}
              >
                {a.filename}
              </button>
              <span className="shrink-0 text-xs text-gray-400">{formatSize(a.size)}</span>
              <button
                type="button"
                onClick={() => handleDelete(a.public_id)}
                disabled={deletingId === a.public_id}
                title={t("delete")}
                className="shrink-0 p-1 text-gray-400 hover:text-error-500 disabled:opacity-50"
              >
                <Trash2 size={15} strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_TYPES.join(",")}
        onChange={handleFileChange}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isUploading || atLimit}
        onClick={() => fileInputRef.current?.click()}
        startIcon={isUploading ? <Upload size={14} strokeWidth={1.8} className="animate-pulse" /> : <Paperclip size={14} strokeWidth={1.8} />}
      >
        {isUploading ? t("uploading") : t("add")}
      </Button>
      <p className="mt-1 text-xs text-gray-400">{atLimit ? t("limitReached", { max: maxCount }) : t("hint")}</p>
      {error && <p className="mt-1 text-sm text-error-500">{error}</p>}
    </div>
  );
}
