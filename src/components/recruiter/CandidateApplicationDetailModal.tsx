"use client";

import { useTranslations } from "next-intl";
import { Info, Lock, Mail } from "lucide-react";
import { toExternalUrl } from "@/utils/externalUrl";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import { formatDate, formatDateTime } from "@/utils/dateFormat";
import { getFeedbackCardColor } from "@/utils/feedbackColors";
import { sanitizeHtml } from "@/utils/sanitizeHtml";
import type { Recruiter } from "@/types/recruiter";
import WorkflowStepper from "./WorkflowStepper";
import { useChangeApplicationStepMutation, useCreateFeedbackMutation } from "@/lib/services/recruiterApi";
import { useGetTalopsiaClientReportForApplicationQuery } from "@/lib/services/talopsiaApi";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  candidate: Recruiter | null;
  /** Permet au client de piloter l'étape (§4.1) */
  canEditStep?: boolean;
  onUpdated?: () => void;
}

const Row = ({ label, value }: { label: string; value?: React.ReactNode }) =>
  value ? (
    <div className="flex flex-col sm:flex-row sm:gap-4">
      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 sm:w-40 shrink-0">{label}</span>
      <span className="text-sm text-gray-900 dark:text-white">{value}</span>
    </div>
  ) : null;

export default function CandidateApplicationDetailModal({ isOpen, onClose, candidate, canEditStep = false, onUpdated }: Props) {
  const t = useTranslations("recruiterModals");
  const tc = useTranslations("common");
  const tEval = useTranslations("evaluations");
  const [changeStep, { isLoading: isChangingStep }] = useChangeApplicationStepMutation();
  const [createFeedback, { isLoading: isAddingFeedback }] = useCreateFeedbackMutation();
  // Rapport TALOPSIA « client » uniquement (synthèse, alignement qualitatif, sujets d'entretien) -
  // jamais les facettes, réponses brutes ni pondérations internes : filtrées côté serveur.
  const { data: talopsiaClientReport } = useGetTalopsiaClientReportForApplicationQuery(candidate?.id ?? "", {
    skip: !isOpen || !candidate?.id,
  });

  if (!candidate) return null;

  const handleAddStepFeedback = async (step: string, description: string, audio?: Blob | null) => {
    try {
      await createFeedback({ id: candidate.id, title: t("candidateDetail.feedbackTitleForStep", { step }), description, step, audio }).unwrap();
      onUpdated?.();
    } catch {
      // erreur affichée globalement via le middleware
    }
  };

  const handleChangeStep = async (step: string, feedbackDescription?: string, audio?: Blob | null) => {
    const terminal = ["Accepté", "KO", "Désistement"].includes(step);
    try {
      await changeStep({
        id: candidate.id,
        step,
        feedback_description: feedbackDescription,
        audio,
        ...(terminal ? { status: step } : {}),
      }).unwrap();
      onUpdated?.();
      onClose();
    } catch {
      // erreur affichée globalement via le middleware
    }
  };

  const cv = candidate.cv;
  const fullName = (candidate.is_anonymized && candidate.anonymous_label)
    ? candidate.anonymous_label
    : `${cv?.candidate_first_name || ""} ${cv?.candidate_last_name || ""}`.trim() || t("candidateDetail.defaultName");

  // Prétentions affichées selon les types de contrat SOUHAITÉS pour l'offre - même règle
  // que RecruiterFormModal.tsx : CDI souhaité → salaire, Freelance souhaité → TJM,
  // les deux souhaités → les deux affichés.
  const offerTypes = (candidate.offer_contract_types || []).filter(Boolean) as string[];
  const wantsTjmExpectation = offerTypes.some((v) => v?.toLowerCase() === "freelance");
  const wantsSalaryExpectation = offerTypes.length === 0 || offerTypes.some((v) => ["CDI", "CDD", "Stage", "Intérim", "Alternance"].includes(v));

  // Un seul fil de commentaires, tous auteurs confondus (RH et client) - la distinction
  // "Évaluation RH" / "Mes feedbacks" n'avait pas de sens pour le client : ici, comme côté
  // compte entreprise, c'est une liste chronologique unique.
  const allFeedbacks = candidate.feedbacks || [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-2xl mx-4 my-4 max-h-[95vh] flex flex-col">
      <div className="flex-shrink-0 p-5 pb-0 border-b border-gray-100 dark:border-gray-800">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white">{fullName}</h2>
        {cv?.profile_title && (
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{cv.profile_title}</p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">

        {/* Informations générales */}
        <section>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
            {t("candidateDetail.informationSection")}
          </h3>
          <div className="space-y-2">
            <Row label={t("candidateDetail.position")} value={candidate.request?.title} />
            <Row label={t("candidateDetail.email")} value={cv?.candidate_email} />
            <Row label={t("candidateDetail.phone")} value={cv?.candidate_phone} />
            {/* Jamais pour un candidat anonymisé : ces liens révèlent presque toujours l'identité réelle */}
            {!candidate.is_anonymized && (
              <>
                <Row label="LinkedIn" value={cv?.linkedin_url ? (
                  <a href={toExternalUrl(cv.linkedin_url) ?? undefined} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline dark:text-brand-400 break-all">
                    {cv.linkedin_url}
                  </a>
                ) : undefined} />
                <Row label={t("candidateDetail.portfolio")} value={cv?.portfolio_url ? (
                  <a href={toExternalUrl(cv.portfolio_url) ?? undefined} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline dark:text-brand-400 break-all">
                    {cv.portfolio_url}
                  </a>
                ) : undefined} />
              </>
            )}
            <Row label={t("candidateDetail.experience")} value={
              candidate.adjusted_experience != null
                ? t("candidateDetail.yearsValue", { years: candidate.adjusted_experience })
                : cv?.total_experience != null
                ? t("candidateDetail.yearsValue", { years: cv.total_experience })
                : undefined
            } />
            {/* Statut interne, état de publication brut, date de soumission et date d'entretien
                RH sont des informations internes au cabinet - non affichées au client (celui-ci
                ne suit que les étapes du workflow, voir la section Étapes ci-dessous). */}
            {/* "Anonymisée : Non" n'apporte aucune information utile au client - on ne l'affiche que si c'est "Oui" */}
            <Row label={t("candidateDetail.anonymized")} value={candidate.is_anonymized ? tc("labels.yes") : undefined} />
            {/* Repli sur la date de création de la candidature pour les anciennes candidatures
                où `activated_at` n'a pas été renseigné (champ introduit après coup, jamais
                rétro-rempli) - sinon la ligne disparaissait silencieusement. */}
            <Row label={t("candidateDetail.proposedOn")} value={
              (candidate.activated_at ?? candidate.proposed_at) ? formatDate((candidate.activated_at ?? candidate.proposed_at)!) : undefined
            } />
          </div>
        </section>

        {/* Compétences évaluées par le recruteur pour cette candidature - jamais celles du
            vivier de talents, et masqué si le recruteur n'a rien saisi. */}
        {candidate.skills && candidate.skills.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
              {t("candidateDetail.skillsSection")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {candidate.skills.map((skill, i) => (
                <span
                  key={i}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Rémunération */}
        {((candidate as { salary_confidential?: boolean }).salary_confidential
          || (candidate as { desired_salary_deferred?: boolean }).desired_salary_deferred
          || (candidate as { salary_expectation_notes?: string }).salary_expectation_notes
          || candidate.current_salary != null || candidate.daily_rate != null || candidate.package_rate != null
          || candidate.salary_expectation != null || candidate.daily_rate_expectation != null
          || candidate.package_current || candidate.package_desired) && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
              {t("candidateDetail.remunerationSection")}
            </h3>
            <div className="space-y-2">
              {(candidate as { salary_confidential?: boolean }).salary_confidential ? (
                <Row label={t("candidateDetail.salary")} value={
                  <span className="inline-flex items-center gap-1">
                    <Lock size={13} strokeWidth={1.8} className="icon-glow" /> {t("candidateDetail.confidential")}
                  </span>
                } />
              ) : (
                <>
                  {candidate.current_salary != null && (
                    <Row label={t("candidateDetail.currentSalary")} value={
                      `${candidate.current_salary.toLocaleString("fr-FR")} ${candidate.currency || "MAD"}`
                    } />
                  )}
                  {candidate.daily_rate != null && (
                    <Row label={t("candidateDetail.dailyRate")} value={
                      `${candidate.daily_rate.toLocaleString("fr-FR")} ${candidate.currency || "MAD"}${t("candidateDetail.perDay")}`
                    } />
                  )}
                  {candidate.package_rate != null && (
                    <Row label={t("candidateDetail.annualPackage")} value={
                      `${candidate.package_rate.toLocaleString("fr-FR")} ${candidate.currency || "MAD"}`
                    } />
                  )}
                  <Row label={t("candidateDetail.currentPackage")} value={candidate.package_current} />
                </>
              )}
              {(candidate as { desired_salary_deferred?: boolean }).desired_salary_deferred ? (
                <Row label={t("candidateDetail.desiredSalary")} value={
                  <span className="inline-flex items-center gap-1">
                    <Lock size={13} strokeWidth={1.8} className="icon-glow" /> {t("candidateDetail.deferredDiscussion")}
                  </span>
                } />
              ) : (
                <>
                  {candidate.salary_expectation != null && wantsSalaryExpectation && (
                    <Row label={t("candidateDetail.desiredSalary")} value={
                      `${candidate.salary_expectation.toLocaleString("fr-FR")} ${candidate.expectation_currency || candidate.currency || "MAD"}`
                    } />
                  )}
                  {candidate.daily_rate_expectation != null && wantsTjmExpectation && (
                    <Row label={t("candidateDetail.desiredDailyRate")} value={
                      `${candidate.daily_rate_expectation.toLocaleString("fr-FR")} ${candidate.expectation_currency || candidate.currency || "MAD"}${t("candidateDetail.perDay")}`
                    } />
                  )}
                </>
              )}
              {(candidate as { salary_expectation_notes?: string }).salary_expectation_notes && (
                <Row label={t("candidateDetail.salaryExpectationNotes")} value={(candidate as { salary_expectation_notes?: string }).salary_expectation_notes} />
              )}
              <Row label={t("candidateDetail.desiredPackage")} value={candidate.package_desired} />
            </div>
          </section>
        )}

        {/* Contrat & disponibilité */}
        <section>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
            {t("candidateDetail.contractSection")}
          </h3>
          <div className="space-y-2">
            <Row label={t("candidateDetail.desiredContractType")} value={
              candidate.offer_contract_types?.length
                ? candidate.offer_contract_types.join(", ")
                : undefined
            } />
            <Row label={t("candidateDetail.currentContract")} value={candidate.current_contract_type} />
            <Row label={t("candidateDetail.currentlyEmployed")} value={
              candidate.currently_employed != null
                ? candidate.currently_employed ? tc("labels.yes") : tc("labels.no")
                : undefined
            } />
            {/* Disponibilité - une seule ligne combinée ("1 mois (négociable à 3 semaines)") plutôt
                que des champs "délai personnalisé"/"négociable"/"raison" séparés qui, affichés
                côte à côte, n'avaient pas de sens pris isolément. */}
            <Row label={t("candidateDetail.availability")} value={(() => {
              if (!candidate.availability_type) return undefined;
              let precision = "";
              if (candidate.availability_type === "immediate" && candidate.availability_reason) {
                precision = ` - ${candidate.availability_reason}`;
              } else if (candidate.availability_negotiable && candidate.availability_reason) {
                precision = ` (${t("candidateDetail.negotiableTo")} ${candidate.availability_reason})`;
              } else if (candidate.availability_negotiable) {
                precision = ` (${t("candidateDetail.negotiableShort")})`;
              }
              // Disponibilité "personnalisée" avec valeur saisie : on affiche directement la
              // valeur ("21 jours"), jamais le libellé générique du type en plus - "Personnalisée
              // (21 jours)" n'apporte rien par rapport à "21 jours" seul - mais la précision
              // (raison/négociable) doit tout de même s'afficher si elle a été saisie.
              if (candidate.availability_type === "other" && candidate.availability_custom_value != null) {
                const unit = candidate.availability_custom_unit === "months" ? t("candidateDetail.months") : t("candidateDetail.days");
                return `${candidate.availability_custom_value} ${unit}${precision}`;
              }
              const base = t.has(`candidateDetail.availabilityLabels.${candidate.availability_type}`)
                ? t(`candidateDetail.availabilityLabels.${candidate.availability_type}`)
                : candidate.availability_type;
              let detail = "";
              if (candidate.availability_type === "less_than_one_month" && candidate.availability_days != null) {
                detail = ` (${candidate.availability_days} ${t("candidateDetail.days")})`;
              }
              return `${base}${detail}${precision}`;
            })()} />
          </div>
        </section>

        {/* Langues évaluées par le recruteur pour cette candidature - jamais celles du vivier de
            talents, et masqué si le recruteur n'a rien saisi. */}
        {(() => {
          const appLanguages = (candidate.languages || []).filter((l) => l && l.language);
          if (appLanguages.length === 0) return null;
          return (
            <section>
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
                {t("candidateDetail.languagesSection")}
              </h3>
              <div className="flex flex-wrap gap-2">
                {appLanguages.map((l, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                  >
                    {l.language} - {l.level}/5
                  </span>
                ))}
              </div>
            </section>
          );
        })()}

        {/* Compte-rendu RH */}
        {(candidate.qualification_report || candidate.qualification_score != null) && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {t("candidateDetail.qualificationSection")}
              </h3>
              {candidate.qualification_score != null && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 dark:bg-brand-900/30 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:text-brand-300"
                  title={t("candidateDetail.qualificationScoreHint")}
                >
                  {t("candidateDetail.qualificationScoreBadge", { score: candidate.qualification_score })}
                  <Info size={13} strokeWidth={2} className="opacity-70" />
                </span>
              )}
            </div>
            {candidate.qualification_report && (
              <div
                className="rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 p-4 text-sm text-gray-700 dark:text-gray-300 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5 [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(candidate.qualification_report) }}
              />
            )}
          </section>
        )}

        {/* Profil TALOPSIA - rapport client (affiché seulement si une évaluation complétée existe) */}
        {talopsiaClientReport?.available && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
              {tEval("report.title")}
            </h3>
            <div className="space-y-4">
              {talopsiaClientReport.highlights.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {talopsiaClientReport.highlights.map((highlight, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
                    >
                      {highlight}
                    </span>
                  ))}
                </div>
              )}
              {talopsiaClientReport.alignment.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{tEval("report.alignmentTitle")}</p>
                  {talopsiaClientReport.alignment.map((a, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-gray-700 dark:text-gray-300">{a.dimension_name}</span>
                      <span className="text-gray-500 dark:text-gray-400">
                        {tEval.has(`report.alignmentLabels.${a.alignment}`) ? tEval(`report.alignmentLabels.${a.alignment}`) : a.alignment}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {talopsiaClientReport.interview_topics.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{tEval("report.interviewGuideTitle")}</p>
                  <ul className="list-disc ps-5 text-sm text-gray-700 dark:text-gray-300 space-y-0.5">
                    {talopsiaClientReport.interview_topics.map((topic, i) => (
                      <li key={i}>{topic}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Notes du recruteur : internes - JAMAIS affichées côté client (3.7) */}

        {/* Notes manager */}
        {candidate.manager_notes && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
              {t("candidateDetail.managerNotesSection")}
            </h3>
            <div className="rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 p-4 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words">
              {candidate.manager_notes}
            </div>
          </section>
        )}

        {/* Feedback client */}
        {candidate.client_feedback && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
              {t("candidateDetail.clientFeedbackSection")}
            </h3>
            <div className="rounded-lg bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 p-4 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words">
              {candidate.client_feedback}
            </div>
            {candidate.feedback_date && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {formatDateTime(candidate.feedback_date)}
              </p>
            )}
          </section>
        )}

        {/* Commentaires - fil chronologique unique, tous auteurs confondus (comme côté compte entreprise) */}
        {allFeedbacks.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
              {t("candidateDetail.commentsSection", { count: allFeedbacks.length })}
            </h3>
            <div className="space-y-3">
              {allFeedbacks.map(fb => (
                <div
                  key={fb.id}
                  className={`rounded-lg p-4 border-s-4 ${getFeedbackCardColor(fb)}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="text-base font-medium text-gray-900 dark:text-white">
                      {fb.title}
                    </h3>
                    <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap ms-4">
                      {formatDateTime(fb.created_at)}
                    </span>
                  </div>

                  {fb.description && (
                    <div
                      className="text-sm text-gray-700 dark:text-gray-300 break-words mb-3 [&_p]:m-0 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(fb.description) }}
                    />
                  )}
                  {fb.audio_url && <audio controls preload="none" src={fb.audio_url} className="mb-3 h-9 w-full" />}

                  {fb.created_by && (
                    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="font-medium">
                        {fb.created_by.first_name} {fb.created_by.last_name}
                      </span>
                      {fb.created_by.role && (
                        <>
                          <span>•</span>
                          <span>{fb.created_by.role.name}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Workflow / étapes (3.2 + 4.1) */}
        <section>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">
            {t("candidateDetail.stepsSection")}
          </h3>
          <div className="rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 p-4">
            <WorkflowStepper
              steps={candidate.request?.workflow_steps || []}
              currentStep={candidate.current_step}
              canEdit={canEditStep}
              isSaving={isChangingStep}
              onChangeStep={handleChangeStep}
              onAddFeedback={handleAddStepFeedback}
              isAddingFeedback={isAddingFeedback}
            />
          </div>
        </section>
      </div>

      <div className="flex-shrink-0 flex justify-end p-5 border-t border-gray-100 dark:border-gray-800">
        <Button variant="outline" onClick={onClose}>{tc("actions.close")}</Button>
      </div>
    </Modal>
  );
}
