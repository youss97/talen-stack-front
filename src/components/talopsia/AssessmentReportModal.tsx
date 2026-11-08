"use client";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/modal";
import Badge from "@/components/ui/badge/Badge";
import { useGetTalopsiaRecruiterReportQuery } from "@/lib/services/talopsiaApi";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  assessmentId: string | null;
}

const LEVEL_COLOR: Record<number, string> = {
  1: "bg-gray-200 dark:bg-gray-700",
  2: "bg-gray-300 dark:bg-gray-600",
  3: "bg-brand-200 dark:bg-brand-900/40",
  4: "bg-brand-400 dark:bg-brand-700",
  5: "bg-brand-600 dark:bg-brand-500",
};

/** Rapport recruteur TALOPSIA Profile : 15 dimensions + 60 facettes, patterns, alignment, guide d'entretien. */
export default function AssessmentReportModal({ isOpen, onClose, assessmentId }: Props) {
  const t = useTranslations("evaluations.report");
  const { data, isFetching } = useGetTalopsiaRecruiterReportQuery(assessmentId || "", { skip: !isOpen || !assessmentId });

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-3xl">
      <div className="max-h-[90vh] overflow-y-auto p-6">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-white">{t("title")}</h2>
        <p className="mt-1 mb-5 text-sm text-gray-500 dark:text-gray-400">{t("subtitle")}</p>

        {isFetching || !data ? (
          <div className="flex justify-center py-10">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-gray-200 border-t-brand-500" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Patterns principaux */}
            {data.patterns.principal.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">{t("patternsTitle")}</h3>
                <div className="flex flex-wrap gap-2">
                  {data.patterns.principal.map((p) => (
                    <Badge key={p.code} variant="light" color="primary">{p.label}</Badge>
                  ))}
                </div>
              </div>
            )}

            {/* 15 dimensions */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-300">{t("dimensionsTitle")}</h3>
              <div className="space-y-3">
                {data.dimensions.map((d) => (
                  <div key={d.code}>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{d.name}</span>
                      <span className="text-xs text-gray-400">{d.level_label}</span>
                    </div>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <div key={lvl} className={`h-2 flex-1 rounded ${lvl <= d.level ? LEVEL_COLOR[d.level] : "bg-gray-100 dark:bg-gray-800"}`} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Alignment (si Job Profile configuré) */}
            {data.alignment.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">{t("alignmentTitle")}</h3>
                <div className="space-y-1.5">
                  {data.alignment.map((a) => (
                    <div key={a.dimension_code} className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-gray-700">
                      <span className="text-gray-700 dark:text-gray-300">{a.dimension_name}</span>
                      <span className="text-xs font-medium text-gray-500">{t(`alignmentLabels.${a.alignment}`)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Guide d'entretien */}
            {data.interview_topics.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">{t("interviewGuideTitle")}</h3>
                <ul className="list-disc space-y-1 ps-5 text-sm text-gray-700 dark:text-gray-300">
                  {data.interview_topics.map((topic, i) => <li key={i}>{topic}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
