"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import CVInfiniteSelect from "@/components/form/CVInfiniteSelect";
import { useGetCVsForSelectInfiniteQuery } from "@/lib/services/cvApi";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (cvId: string) => Promise<void>;
  isCreating: boolean;
  /** Lien public généré après création - affiché à la place du formulaire. */
  createdLink: string | null;
}

/**
 * Nouvelle évaluation TALOPSIA Profile : sélection d'un CV existant (jamais de recréation de
 * candidat - spec §1), puis génération du lien public à partager.
 */
export default function NewAssessmentModal({ isOpen, onClose, onCreate, isCreating, createdLink }: Props) {
  const t = useTranslations("evaluations.newModal");
  const [cvId, setCvId] = useState<string | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  const handleClose = () => {
    setCvId(undefined);
    setCopied(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} className="max-w-md">
      <div className="p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white">{t("title")}</h2>
        <p className="mt-1 mb-4 text-sm text-gray-500 dark:text-gray-400">{t("subtitle")}</p>

        {createdLink ? (
          <div>
            <Label>{t("linkLabel")}</Label>
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 dark:border-gray-700">
              <span className="min-w-0 flex-1 truncate text-sm text-gray-700 dark:text-gray-300">{createdLink}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(createdLink);
                  setCopied(true);
                }}
                className="shrink-0 p-1.5 text-gray-400 hover:text-brand-600"
              >
                {copied ? <Check size={15} strokeWidth={1.8} /> : <Copy size={15} strokeWidth={1.8} />}
              </button>
            </div>
            <p className="mt-2 text-xs text-gray-400">{t("linkHint")}</p>
            <div className="mt-5 flex justify-end">
              <Button onClick={handleClose}>{t("done")}</Button>
            </div>
          </div>
        ) : (
          <div>
            <Label>{t("cvLabel")}</Label>
            <CVInfiniteSelect
              label=""
              value={cvId || ""}
              onChange={(value) => setCvId(Array.isArray(value) ? value[0] : value)}
              useInfiniteQuery={useGetCVsForSelectInfiniteQuery}
              placeholder={t("cvPlaceholder")}
              emptyMessage={t("cvEmpty")}
            />
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="outline" onClick={handleClose}>{t("cancel")}</Button>
              <Button onClick={() => cvId && onCreate(cvId)} disabled={!cvId || isCreating}>
                {isCreating ? t("creating") : t("create")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
