"use client";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useGetManagerRequestSiblingsQuery } from "@/lib/services/clientManagerApi";

interface Props {
  requestId: string;
  /** Vue courante à conserver lors de la navigation ("candidates" = liste, "kanban" = kanban). */
  basePath: "candidates" | "kanban";
}

/**
 * Flèches « demande précédente / demande suivante » pour le compte client - navigue entre les
 * demandes du manager connecté, par ordre de création, en restant dans la même vue (liste ou
 * kanban). N'affiche rien tant qu'il n'y a ni précédent ni suivant disponible pour éviter un
 * bloc vide.
 */
export default function RequestPrevNextNav({ requestId, basePath }: Props) {
  const t = useTranslations("myRequests.nav");
  const router = useRouter();
  const { data } = useGetManagerRequestSiblingsQuery(requestId, { skip: !requestId });

  if (!data || (!data.previousId && !data.nextId)) return null;

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={!data.previousId}
        title={data.previousTitle || t("previous")}
        aria-label={t("previous")}
        onClick={() => data.previousId && router.push(`/my-requests/${data.previousId}/${basePath}`)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-500 hover:text-brand-600 hover:border-brand-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-gray-500 disabled:hover:border-gray-300 dark:border-gray-700 dark:text-gray-400"
      >
        <ChevronLeft size={16} strokeWidth={1.8} className="rtl:rotate-180" />
      </button>
      <button
        type="button"
        disabled={!data.nextId}
        title={data.nextTitle || t("next")}
        aria-label={t("next")}
        onClick={() => data.nextId && router.push(`/my-requests/${data.nextId}/${basePath}`)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-gray-500 hover:text-brand-600 hover:border-brand-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-gray-500 disabled:hover:border-gray-300 dark:border-gray-700 dark:text-gray-400"
      >
        <ChevronRight size={16} strokeWidth={1.8} className="rtl:rotate-180" />
      </button>
    </div>
  );
}
