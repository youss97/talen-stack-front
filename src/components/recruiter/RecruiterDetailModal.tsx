"use client";
import { useState } from "react";
import { Eye, ShieldCheck, CalendarClock, Mail } from "lucide-react";
import { toExternalUrl } from "@/utils/externalUrl";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/modal";
import { openCvInNewTab } from "@/utils/cvView";
import { getFeedbackCardColor } from "@/utils/feedbackColors";
import { sanitizeHtml } from "@/utils/sanitizeHtml";
import { resolveStatusLabel } from "@/utils/applicationStatusLabels";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";
import StatusChangeModal from "./StatusChangeModal";
import StatusHistoryModal from "./StatusHistoryModal";
import FeedbackListModal from "./FeedbackListModal";
import FeedbackModal from "./FeedbackModal";
import SendEmailModal from "./SendEmailModal";
import AnonymizedCvOptionsModal from "@/components/cv/AnonymizedCvOptionsModal";
import ScheduleInterviewModal from "./ScheduleInterviewModal";
import EditInterviewNotesModal from "../interviews/EditInterviewNotesModal";
import CancelInterviewModal from "../interviews/CancelInterviewModal";
import { ToastContainer } from "@/components/ui/toast/Toast";
import { useToast } from "@/hooks/useToast";
import type { Recruiter } from "@/types/recruiter";
import type { CreateInterviewRequest, UpdateInterviewRequest, Interview } from "@/types/interview";
import { useAppSelector } from "@/lib/hooks";
import { 
  useChangeApplicationStatusMutation,
  useLazyGetApplicationStatusHistoryQuery,
  useCreateFeedbackMutation,
  useChangeApplicationStepMutation,
  useSendApplicationEmailMutation,
  useGetRecruiterByIdQuery,
} from "@/lib/services/recruiterApi";
import WorkflowStepper from "./WorkflowStepper";
import CallRecordingField from "./CallRecordingField";
import { useGetApplicationStatusesQuery } from "@/lib/services/applicationStatusApi";
import { useCreateInterviewMutation, useGetApplicationInterviewsQuery, useUpdateInterviewNotesMutation, useCancelInterviewMutation } from "@/lib/services/interviewApi";
import { formatDateTime } from "@/utils/dateFormat";

interface RecruiterDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  recruiterId: string | null; // Changer pour passer l'ID au lieu de l'objet
  isLoading?: boolean;
  onStatusUpdate?: (recruiterId: string, newStatus: string) => Promise<void>;
  canAddFeedback?: boolean;
  asPage?: boolean; // 3.1 - rendu en page dédiée (sans overlay)
}

export default function RecruiterDetailModal({
  isOpen,
  onClose,
  recruiterId,
  isLoading: externalLoading = false,
  onStatusUpdate,
  canAddFeedback = true,
  asPage = false,
}: RecruiterDetailModalProps) {
  const t = useTranslations("applications.detail");
  const tc = useTranslations("common");
  const tReq = useTranslations("recruitmentRequests");
  // Utiliser la query pour récupérer les données en temps réel
  const { data: recruiter, isLoading: isLoadingRecruiter } = useGetRecruiterByIdQuery(
    recruiterId || '', 
    { skip: !recruiterId || !isOpen }
  );
  
  const isLoading = externalLoading || isLoadingRecruiter;

  // Prétentions affichées selon les types de contrat SOUHAITÉS pour l'offre - même règle
  // que RecruiterFormModal.tsx : CDI souhaité → salaire, Freelance souhaité → TJM,
  // les deux souhaités → les deux affichés.
  const offerTypes = (recruiter?.offer_contract_types || []).filter(Boolean) as string[];
  const wantsTjmExpectation = offerTypes.some((v) => v?.toLowerCase() === "freelance");
  const wantsSalaryExpectation = offerTypes.length === 0 || offerTypes.some((v) => ["CDI", "CDD", "Stage", "Intérim", "Alternance"].includes(v));

  // Récupérer les statuts de candidature
  const { data: applicationStatusesData } = useGetApplicationStatusesQuery({
    page: 1,
    limit: 100,
    is_active: true
  });

  const applicationStatuses = applicationStatusesData?.data || [];

  // Convertir les statuts en format attendu par StatusChangeModal
  const STATUS_OPTIONS = applicationStatuses.map(status => ({
    value: status.name,
    label: status.name,
    color: status.color?.toLowerCase() || "gray"
  }));

  const getStatusLabel = (status: string) => {
    return resolveStatusLabel(status, applicationStatuses);
  };

  const getStatusColor = (status: string) => {
    const statusObj = STATUS_OPTIONS.find(s => s.value === status);
    if (!statusObj) return "light";
    
    // Mapper les couleurs selon le type de statut
    switch (statusObj.color?.toLowerCase()) {
      case "blue":
      case "info":
        return "info";
      case "yellow":
      case "warning":
        return "warning";
      case "green":
      case "success":
        return "success";
      case "red":
      case "error":
      case "danger":
        return "error";
      default:
        return "light";
    }
  };
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isAddFeedbackModalOpen, setIsAddFeedbackModalOpen] = useState(false);
  const [isSendEmailModalOpen, setIsSendEmailModalOpen] = useState(false);
  const [isAnonymizedCvOpen, setIsAnonymizedCvOpen] = useState(false);
  const [isScheduleInterviewModalOpen, setIsScheduleInterviewModalOpen] = useState(false);
  const [isEditInterviewNotesModalOpen, setIsEditInterviewNotesModalOpen] = useState(false);
  const [isCancelInterviewModalOpen, setIsCancelInterviewModalOpen] = useState(false);
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null);
  
  const { toasts, removeToast, success, error: showError } = useToast();
  const currentUser = useAppSelector((state) => state.auth.user);
  
  const [changeStatus, { isLoading: isChangingStatus }] = useChangeApplicationStatusMutation();
  const [getHistory, { data: statusHistory, isLoading: isLoadingHistory }] = 
    useLazyGetApplicationStatusHistoryQuery();
  const [createFeedback, { isLoading: isCreatingFeedback }] = useCreateFeedbackMutation();
  const [changeStep, { isLoading: isChangingStep }] = useChangeApplicationStepMutation();

  const handleChangeStep = async (step: string, feedbackDescription?: string, audio?: Blob | null) => {
    if (!recruiter) return;
    const terminal = ["Accepté", "KO", "Désistement"].includes(step);
    try {
      await changeStep({
        id: recruiter.id,
        step,
        feedback_description: feedbackDescription,
        audio,
        ...(terminal ? { status: step } : {}),
      }).unwrap();
      success(t("toast.stepUpdatedTitle"), t("toast.stepUpdatedMessage", { step }));
    } catch {
      showError(t("toast.stepUpdateErrorTitle"), t("toast.stepUpdateErrorMessage"));
    }
  };

  // Ajouter un feedback à une étape SANS changer l'étape courante
  const handleAddStepFeedback = async (step: string, description: string, audio?: Blob | null) => {
    if (!recruiter) return;
    try {
      await createFeedback({ id: recruiter.id, title: t("feedbackTitleForStep", { step }), description, step, audio }).unwrap();
      success(t("toast.feedbackAddedTitle"), t("toast.feedbackAddedForStepMessage", { step }));
    } catch {
      showError(t("toast.stepUpdateErrorTitle"), t("toast.feedbackAddErrorMessage"));
    }
  };
  const [sendEmail, { isLoading: isSendingEmail }] = useSendApplicationEmailMutation();
  const [createInterview, { isLoading: isCreatingInterview }] = useCreateInterviewMutation();
  const [updateInterviewNotes, { isLoading: isUpdatingNotes }] = useUpdateInterviewNotesMutation();
  const [cancelInterview, { isLoading: isCancellingInterview }] = useCancelInterviewMutation();
  
  // Récupérer les entretiens de cette candidature
  const { data: interviews = [], isLoading: isLoadingInterviews } = useGetApplicationInterviewsQuery(
    recruiter?.id || '',
    { skip: !recruiter?.id }
  );

  const [activeTab, setActiveTab] = useState<"profile" | "interviews" | "evaluation" | "status">("profile");

  if (!recruiter && !isLoading) return null;

  const handleStatusChange = async (newStatus: string, note: string) => {
    if (!recruiter) return;
    
    try {
      console.log('🔄 Changement de statut:', { 
        applicationId: recruiter.id, 
        oldStatus: recruiter.status, 
        newStatus, 
        note 
      });

      // Effectuer la mutation qui invalide automatiquement les tags
      const result = await changeStatus({
        id: recruiter.id,
        new_status: newStatus,
        note,
      }).unwrap();
      
      console.log('✅ Statut changé avec succès:', result);
      
      success(
        t("toast.statusChangedTitle"),
        t("toast.statusChangedMessage", { oldStatus: getStatusLabel(recruiter.status), newStatus: getStatusLabel(newStatus) })
      );

      setIsStatusModalOpen(false);

      // Le cache RTK Query sera automatiquement mis à jour grâce aux tags invalidés
      // Pas besoin de callback onStatusUpdate car les données se mettent à jour automatiquement

    } catch (error: any) {
      console.error("❌ Erreur lors du changement de statut:", error);
      console.error("Détails de l'erreur:", {
        status: error?.status,
        data: error?.data,
        message: error?.data?.message || error?.message
      });

      const errorMessage = error?.data?.message || error?.message || t("toast.statusChangeErrorMessage");
      showError(t("toast.stepUpdateErrorTitle"), errorMessage);
    }
  };

  const handleOpenHistory = () => {
    if (recruiter) {
      getHistory(recruiter.id);
      setIsHistoryModalOpen(true);
    }
  };

  const handleOpenFeedbacks = () => {
    if (recruiter) {
      setIsFeedbackModalOpen(true);
    }
  };

  const handleCreateFeedback = async (title: string, description: string, audio?: Blob | null) => {
    if (!recruiter) return;

    try {
      const result = await createFeedback({
        id: recruiter.id,
        title,
        description,
        audio,
      }).unwrap();
      
      console.log('✅ Feedback créé avec succès:', result);
      
      setIsAddFeedbackModalOpen(false);
      setIsFeedbackModalOpen(false);

      success(t("toast.feedbackAddedTitle"), t("toast.feedbackAddedMessage"));

      // RTK Query invalide automatiquement les tags, pas besoin de refetch manuel
    } catch (err: any) {
      console.error("❌ Error creating feedback:", err);
      console.error("Error details:", {
        status: err?.status,
        data: err?.data,
        message: err?.data?.message || err?.message
      });
      showError(t("toast.stepUpdateErrorTitle"), err?.data?.message || err?.message || t("toast.feedbackAddErrorFallback"));
      throw err;
    }
  };

  const handleSendEmail = async (recipients: ('candidate' | 'client')[], subject: string, message: string, cc: string[], bcc: string[]) => {
    if (!recruiter) return;

    try {
      const result = await sendEmail({
        id: recruiter.id,
        recipients,
        subject,
        message,
        ...(cc.length > 0 && { cc }),
        ...(bcc.length > 0 && { bcc }),
      }).unwrap();

      console.log('✅ Email envoyé:', result);
      success(t("toast.emailSentTitle"), result.message);
      setIsSendEmailModalOpen(false);
    } catch (err: any) {
      console.error("❌ Error sending email:", err);
      const errorMessage = err?.data?.message || err?.message || t("toast.emailSendErrorFallback");
      showError(t("toast.stepUpdateErrorTitle"), errorMessage);
      throw err;
    }
  };

  const handleScheduleInterview = async (data: CreateInterviewRequest) => {
    if (!recruiter) return;

    try {
      const result = await createInterview({
        applicationId: recruiter.id,
        data,
      }).unwrap();

      console.log('✅ Entretien créé:', result);
      success(
        t("toast.interviewCreatedTitle"),
        data.send_email_automatically
          ? t("toast.interviewCreatedEmailMessage")
          : t("toast.interviewCreatedMessage")
      );
      setIsScheduleInterviewModalOpen(false);
    } catch (err: any) {
      console.error("❌ Error creating interview:", err);
      const errorMessage = err?.data?.message || err?.message || t("toast.interviewCreateErrorFallback");
      showError(t("toast.stepUpdateErrorTitle"), errorMessage);
      throw err;
    }
  };

  const handleEditInterview = (interview: Interview) => {
    setSelectedInterview(interview);
    setIsEditInterviewNotesModalOpen(true);
  };

  const handleUpdateInterviewNotes = async (data: { notes?: string; title?: string; internal_notes?: string }) => {
    if (!selectedInterview) return;
    
    try {
      const result = await updateInterviewNotes({
        id: selectedInterview.id,
        ...data,
      }).unwrap();
      
      console.log('✅ Entretien modifié:', result);
      success(t("toast.interviewUpdatedTitle"), t("toast.interviewUpdatedMessage"));
      setIsEditInterviewNotesModalOpen(false);
      setSelectedInterview(null);
    } catch (err: any) {
      console.error("❌ Error updating interview:", err);
      const errorMessage = err?.data?.message || err?.message || t("toast.interviewUpdateErrorFallback");
      showError(t("toast.stepUpdateErrorTitle"), errorMessage);
      throw err;
    }
  };

  const handleCancelInterview = (interview: Interview) => {
    setSelectedInterview(interview);
    setIsCancelInterviewModalOpen(true);
  };

  const handleConfirmCancelInterview = async (reason: string) => {
    if (!selectedInterview) return;
    
    try {
      const result = await cancelInterview({
        id: selectedInterview.id,
        reason,
      }).unwrap();
      
      console.log('✅ Entretien annulé:', result);
      success(t("toast.interviewCancelledTitle"), result.message);
      setIsCancelInterviewModalOpen(false);
      setSelectedInterview(null);
    } catch (err: any) {
      console.error("❌ Error cancelling interview:", err);
      const errorMessage = err?.data?.message || err?.message || t("toast.interviewCancelErrorFallback");
      showError(t("toast.stepUpdateErrorTitle"), errorMessage);
      throw err;
    }
  };

  return (
    <>
    <ToastContainer toasts={toasts} onRemove={removeToast} />
    
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      inline={asPage}
      bare={asPage}
      showCloseButton={!asPage}
      className={asPage ? "w-full flex flex-col" : "max-w-3xl mx-4 my-4 max-h-[95vh] flex flex-col modal-responsive"}
    >
      <div className={asPage ? "mb-6" : "flex-shrink-0 p-4 sm:p-6 pb-0 border-b border-[color:var(--border)]"}>
        <h2 className={asPage ? "text-2xl font-bold text-gray-900 dark:text-white" : "text-xl font-semibold text-gray-800 dark:text-white"}>
          {t("title")}
        </h2>
        {asPage && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {t("subtitle")}
          </p>
        )}
      </div>

      <div className={asPage ? "" : "flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 custom-scrollbar"}>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-gray-200 border-t-brand-500 rounded-full animate-spin" />
          </div>
        ) : recruiter ? (
          <div className="space-y-5">
            {/* Résumé candidat + actions principales - toujours visible, quel que soit l'onglet */}
            <div className="gw-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {recruiter.is_anonymized && recruiter.anonymous_label
                      ? recruiter.anonymous_label
                      : `${recruiter.cv?.candidate_first_name || ""} ${recruiter.cv?.candidate_last_name || ""}`.trim() || "-"}
                  </h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {recruiter.request?.title}
                    {recruiter.request?.client?.name && ` · ${recruiter.request.client.name}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge
                    color={getStatusColor(recruiter.status) as "success" | "error" | "warning" | "info" | "light"}
                    variant="light"
                  >
                    {getStatusLabel(recruiter.status)}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={() => setIsStatusModalOpen(true)}>
                    {t("changeStatus")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleOpenHistory}>
                    {t("viewHistory")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsSendEmailModalOpen(true)}
                    startIcon={<Mail size={14} strokeWidth={1.8} className="icon-glow" />}
                  >
                    {t("sendEmailButton")}
                  </Button>
                </div>
              </div>
            </div>

            {/* Onglets */}
            <div className="inline-flex flex-wrap gap-1 rounded-xl bg-gray-50 p-1 dark:bg-gray-800/40">
              {(["profile", "interviews", "evaluation", "status"] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                    activeTab === tabKey
                      ? "bg-white text-brand-600 shadow-sm dark:bg-gray-900 dark:text-brand-400"
                      : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
                  }`}
                >
                  {t(`tabs.${tabKey}`)}
                </button>
              ))}
            </div>

            {/* Onglet : Profil */}
            {activeTab === "profile" && (
            <div className="space-y-6">
            {/* Informations du CV */}
            {recruiter.cv && (
              <div>
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t("candidateSection")}
                </h3>
                <div className="gw-panel p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem
                      label={t("name")}
                      value={`${recruiter.cv.candidate_first_name || ""} ${recruiter.cv.candidate_last_name || ""}`.trim() || "-"}
                    />
                    <DetailItem label={t("email")} value={recruiter.cv.candidate_email || "-"} />
                  </div>
                  {/* Repère interne RH : cette candidature est anonymisée pour le client, voici
                      le code sous lequel le CV apparaît côté client. */}
                  {recruiter.is_anonymized && recruiter.anonymous_label && (
                    <DetailItem label={t("anonymousCode")} value={recruiter.anonymous_label} />
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem label={t("phone")} value={recruiter.cv.candidate_phone || "-"} />
                    {recruiter.cv.portfolio_url && (
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">{t("portfolio")}</p>
                        <a
                          href={toExternalUrl(recruiter.cv.portfolio_url) ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400 break-all"
                        >
                          {recruiter.cv.portfolio_url}
                        </a>
                      </div>
                    )}
                    {recruiter.cv.linkedin_url && (
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">LinkedIn</p>
                        <a
                          href={toExternalUrl(recruiter.cv.linkedin_url) ?? undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400 break-all"
                        >
                          {recruiter.cv.linkedin_url}
                        </a>
                      </div>
                    )}
                  </div>
                  {recruiter.cv.skills && recruiter.cv.skills.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{t("skills")}</p>
                      <div className="flex flex-wrap gap-2">
                        {recruiter.cv.skills.map((skill, index) => (
                          <span
                            key={index}
                            className="px-2 py-1 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400 rounded text-xs"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {recruiter.cv.file_path && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      {recruiter.cv.id && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openCvInNewTab(recruiter.cv!.id!).then((ok) => {
                            if (!ok) showError(t("toast.stepUpdateErrorTitle"), t("openCvError"));
                          })}
                          className="inline-flex items-center gap-1.5"
                        >
                          <Eye size={16} strokeWidth={1.8} className="icon-glow" />
                          {t("viewCv")}
                        </Button>
                      )}
                      {recruiter.cv.id && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIsAnonymizedCvOpen(true)}
                          className="inline-flex items-center gap-1.5"
                        >
                          <ShieldCheck size={16} strokeWidth={1.8} className="icon-glow" />
                          {t("anonymizedCv")}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Informations de la demande */}
            {recruiter.request && (
              <div className="border-t border-[color:var(--border)] pt-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t("requestSection")}
                </h3>
                <div className="gw-panel p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem label={t("requestTitle")} value={recruiter.request.title || "-"} />
                    <DetailItem label={t("reference")} value={recruiter.request.reference || "-"} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem
                      label={t("status")}
                      value={
                        recruiter.request.status
                          ? (tReq.has(`list.statusOptions.${recruiter.request.status}`)
                              ? tReq(`list.statusOptions.${recruiter.request.status}`)
                              : recruiter.request.status)
                          : "-"
                      }
                    />
                    {recruiter.request.client && (
                      <DetailItem label={t("client")} value={recruiter.request.client.name || "-"} />
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Contrat & disponibilité */}
            <div className="border-t border-[color:var(--border)] pt-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t("contractSection")}
              </h3>
              <div className="gw-panel p-4 grid grid-cols-2 gap-4">
                {recruiter.offer_contract_types && recruiter.offer_contract_types.length > 0 && (
                  <DetailItem label={t("desiredContractType")} value={recruiter.offer_contract_types.join(", ")} />
                )}
                {recruiter.current_contract_type && <DetailItem label={t("currentContract")} value={recruiter.current_contract_type} />}
                {recruiter.currently_employed != null && (
                  <DetailItem label={t("currentlyEmployed")} value={recruiter.currently_employed ? tc("labels.yes") : tc("labels.no")} />
                )}
                {recruiter.availability_type && (
                  <DetailItem
                    label={t("availability")}
                    value={
                      recruiter.availability_type === 'other' && recruiter.availability_custom_value != null
                        ? `${recruiter.availability_custom_value} ${recruiter.availability_custom_unit === 'months' ? t("months") : t("days")}`
                        : t.has(`availabilityLabels.${recruiter.availability_type}`) ? t(`availabilityLabels.${recruiter.availability_type}`) : recruiter.availability_type
                    }
                  />
                )}
                {recruiter.availability_reason && <DetailItem label={t("reason")} value={recruiter.availability_reason} />}
                {recruiter.adjusted_experience != null && (
                  <DetailItem label={t("adjustedExperience")} value={t("yearsValue", { years: recruiter.adjusted_experience })} />
                )}
              </div>
            </div>

            {/* Rémunération */}
            {(recruiter.salary_confidential || recruiter.current_salary != null || recruiter.daily_rate != null || recruiter.package_rate != null
              || recruiter.salary_expectation != null || recruiter.daily_rate_expectation != null
              || recruiter.package_current || recruiter.package_desired || recruiter.salary_expectation_notes) && (
              <div className="border-t border-[color:var(--border)] pt-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t("remunerationSection")}
                </h3>
                <div className="gw-panel p-4 grid grid-cols-2 gap-4">
                  {recruiter.salary_confidential ? (
                    <DetailItem label={t("salary")} value={t("confidential")} />
                  ) : (
                    <>
                      {recruiter.current_salary != null && (
                        <DetailItem label={t("currentSalary")} value={`${recruiter.current_salary.toLocaleString("fr-FR")} ${recruiter.currency || "MAD"}`} />
                      )}
                      {recruiter.daily_rate != null && (
                        <DetailItem label={t("dailyRate")} value={`${recruiter.daily_rate.toLocaleString("fr-FR")} ${recruiter.currency || "MAD"}${t("perDay")}`} />
                      )}
                      {recruiter.package_rate != null && (
                        <DetailItem label={t("annualPackage")} value={`${recruiter.package_rate.toLocaleString("fr-FR")} ${recruiter.currency || "MAD"}`} />
                      )}
                      {recruiter.package_current && <DetailItem label={t("currentPackage")} value={recruiter.package_current} />}
                    </>
                  )}
                  {recruiter.salary_expectation != null && wantsSalaryExpectation && (
                    <DetailItem label={t("desiredSalary")} value={`${recruiter.salary_expectation.toLocaleString("fr-FR")} ${recruiter.expectation_currency || recruiter.currency || "MAD"}`} />
                  )}
                  {recruiter.daily_rate_expectation != null && wantsTjmExpectation && (
                    <DetailItem label={t("desiredDailyRate")} value={`${recruiter.daily_rate_expectation.toLocaleString("fr-FR")} ${recruiter.currency || "MAD"}${t("perDay")}`} />
                  )}
                  {recruiter.package_desired && <DetailItem label={t("desiredPackage")} value={recruiter.package_desired} />}
                  {recruiter.salary_expectation_notes && (
                    <DetailItem label={t("salaryExpectationNotes")} value={recruiter.salary_expectation_notes} />
                  )}
                </div>
              </div>
            )}
            </div>
            )}

            {/* Onglet : Entretiens */}
            {activeTab === "interviews" && (
            <div className="space-y-6">
            {/* Section Entretiens - toujours visible */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("interviewsSection", { count: interviews.length })}
                </h3>
                <Button
                  onClick={() => setIsScheduleInterviewModalOpen(true)}
                  variant="outline"
                  className="text-xs px-3 py-1 inline-flex items-center gap-1.5"
                >
                  <CalendarClock size={14} strokeWidth={1.8} className="icon-glow" />
                  {t("scheduleButton")}
                </Button>
              </div>

              {isLoadingInterviews ? (
                <div className="flex items-center justify-center py-4">
                  <div className="w-6 h-6 border-2 border-gray-200 border-t-brand-500 rounded-full animate-spin" />
                </div>
              ) : interviews.length > 0 ? (
                <div className="space-y-3">
                  {interviews.map((interview) => (
                    <div
                      key={interview.id}
                      className="gw-panel p-4 border border-gray-200 dark:border-gray-700"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              {new Date(interview.scheduled_date).toLocaleDateString('fr-FR', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </span>
                            <span className="text-sm text-gray-600 dark:text-gray-400">
                              {t("interviewAt", { time: new Date(interview.scheduled_date).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit'
                              }) })}
                            </span>
                            <Badge
                              color={interview.status === 'scheduled' ? 'info' :
                                     interview.status === 'completed' ? 'success' :
                                     interview.status === 'cancelled' ? 'error' : 'warning'}
                            >
                              {interview.status === 'scheduled' ? t("interviewStatus.scheduled") :
                               interview.status === 'completed' ? t("interviewStatus.completed") :
                               interview.status === 'cancelled' ? t("interviewStatus.cancelled") :
                               interview.status === 'rescheduled' ? t("interviewStatus.rescheduled") : interview.status}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-gray-500 dark:text-gray-400">{t("type")}</span>
                              <span className="ms-2 text-gray-900 dark:text-white">
                                {interview.type === 'online' ? t("interviewType.online") : t("interviewType.onsite")}
                              </span>
                            </div>
                            <div>
                              <span className="text-gray-500 dark:text-gray-400">{t("duration")}</span>
                              <span className="ms-2 text-gray-900 dark:text-white">
                                {t("durationMinutes", { minutes: interview.duration_minutes })}
                              </span>
                            </div>
                          </div>

                          {interview.location && (
                            <div className="mt-2 text-sm">
                              <span className="text-gray-500 dark:text-gray-400">{t("location")}</span>
                              <span className="ms-2 text-gray-900 dark:text-white">
                                {interview.location}
                              </span>
                            </div>
                          )}

                          {interview.meeting_link && (
                            <div className="mt-2 text-sm">
                              <span className="text-gray-500 dark:text-gray-400">{t("link")}</span>
                              <a
                                href={interview.meeting_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ms-2 text-brand-600 dark:text-brand-400 hover:underline"
                              >
                                {t("joinMeeting")}
                              </a>
                            </div>
                          )}

                          {interview.notes && (
                            <div className="mt-2 text-sm">
                              <span className="text-gray-500 dark:text-gray-400">{t("notes")}</span>
                              <p className="mt-1 text-gray-900 dark:text-white">
                                {interview.notes}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2 ms-4">
                          <Button
                            onClick={() => handleEditInterview(interview)}
                            variant="outline"
                            className="text-xs px-2 py-1"
                          >
                            {t("editNotes")}
                          </Button>
                          <Button
                            onClick={() => handleCancelInterview(interview)}
                            variant="outline"
                            className="text-xs px-2 py-1 text-red-600 hover:text-red-700 hover:border-red-300"
                          >
                            {t("cancelInterview")}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-gray-500 dark:text-gray-400">
                  <p className="text-sm">{t("noInterviews")}</p>
                  <Button
                    onClick={() => setIsScheduleInterviewModalOpen(true)}
                    variant="outline"
                    className="mt-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <CalendarClock size={14} strokeWidth={1.8} className="icon-glow" />
                    {t("scheduleFirstInterview")}
                  </Button>
                </div>
              )}
            </div>
            </div>
            )}

            {/* Informations du recruteur - fin de l'onglet Profil */}
            {activeTab === "profile" && recruiter.recruiter && (
              <div className="border-t border-[color:var(--border)] pt-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t("recruiterSection")}
                </h3>
                <div className="gw-panel p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem
                      label={t("name")}
                      value={`${recruiter.recruiter.first_name || ""} ${recruiter.recruiter.last_name || ""}`.trim() || "-"}
                    />
                    <DetailItem label={t("email")} value={recruiter.recruiter.email || "-"} />
                  </div>
                  {recruiter.recruiter.role && (
                    <div className="grid grid-cols-2 gap-4">
                      <DetailItem label={t("role")} value={recruiter.recruiter.role.name || "-"} />
                      {recruiter.recruiter.company && (
                        <DetailItem label={t("company")} value={recruiter.recruiter.company.name || "-"} />
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Onglet : Suivi & évaluation */}
            {activeTab === "evaluation" && (
            <div className="space-y-6">
            {/* Workflow / étapes (3.2/3.3) - toujours affiché (fallback si la demande n'a pas d'étapes) */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t("workflowSection")}
              </h3>
              <div className="rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 p-4">
                <WorkflowStepper
                  steps={recruiter.request?.workflow_steps || []}
                  currentStep={recruiter.current_step}
                  canEdit={canAddFeedback}
                  isSaving={isChangingStep}
                  onChangeStep={handleChangeStep}
                  onAddFeedback={handleAddStepFeedback}
                  isAddingFeedback={isCreatingFeedback}
                />
              </div>
            </div>
            </div>
            )}

            {/* Onglet : Statut (infos candidature + date de proposition) */}
            {activeTab === "status" && (
            <div className="space-y-6">
            {/* Informations candidature */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                {t("applicationInfoSection")}
              </h3>
              <div className="gw-panel p-4 grid grid-cols-2 gap-4">
                {recruiter.workflow_status && (
                  <DetailItem
                    label={t("state")}
                    value={
                      recruiter.workflow_status === 'active' ? t("statePublished")
                        : t("stateDraft")
                    }
                  />
                )}
                {recruiter.activated_at && (
                  <DetailItem label={t("publishedAt")} value={formatDateTime(recruiter.activated_at)} />
                )}
                {recruiter.is_anonymized != null && (
                  <DetailItem label={t("anonymized")} value={recruiter.is_anonymized ? tc("labels.yes") : tc("labels.no")} />
                )}
              </div>
            </div>

            {/* Date de proposition */}
            {recruiter.proposed_at && (
              <div className="border-t border-[color:var(--border)] pt-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t("proposedDateSection")}
                </h3>
                <p className="text-sm text-gray-800 dark:text-gray-200">
                  {new Date(recruiter.proposed_at).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            )}
            </div>
            )}

            {/* Reprise de l'onglet Suivi & évaluation : compte-rendu, enregistrement, langues, notes, feedbacks */}
            {activeTab === "evaluation" && (
            <div className="space-y-6">
            {/* Compte-rendu de qualification */}
            {recruiter.qualification_report && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t("qualificationSection")}
                  </h3>
                  {recruiter.qualification_score != null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 dark:bg-brand-900/30 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:text-brand-300">
                      {t("qualificationScoreBadge", { score: recruiter.qualification_score })}
                    </span>
                  )}
                </div>
                <div
                  className="rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 p-4 text-sm text-gray-800 dark:text-gray-200 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5 [&_a]:underline"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(recruiter.qualification_report) }}
                />
              </div>
            )}

            {/* Enregistrement de l'échange téléphonique - juste sous le compte rendu, toujours
                visible (pas conditionné à la présence d'un compte rendu texte : c'est ce bloc qui
                permet justement de démarrer un premier enregistrement). */}
            <div className={recruiter.qualification_report ? "border-t border-[color:var(--border)] pt-4" : ""}>
              <CallRecordingField
                applicationId={recruiter.id}
                recordingUrl={recruiter.call_recording_url}
                recordingCreatedAt={recruiter.call_recording_created_at}
              />
            </div>

            {/* Langues - priorité aux langues évaluées sur la candidature, repli sur les langues du CV */}
            {(() => {
              const appLanguages = (recruiter.languages || []).filter((l) => l && l.language);
              const cvLanguages = recruiter.cv?.languages || [];
              if (appLanguages.length === 0 && cvLanguages.length === 0) return null;
              return (
                <div className="border-t border-[color:var(--border)] pt-4">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                    {t("languagesSection")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {appLanguages.length > 0
                      ? appLanguages.map((l, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                          >
                            {t("languageLevel", { language: l.language, level: l.level })}
                          </span>
                        ))
                      : cvLanguages.map((lang, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                          >
                            {lang}
                          </span>
                        ))}
                  </div>
                </div>
              );
            })()}

            {/* Notes du recruteur */}
            {recruiter.recruiter_notes && (
              <div className="border-t border-[color:var(--border)] pt-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  {t("recruiterNotesSection")}
                </h3>
                <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-words">
                  {recruiter.recruiter_notes}
                </p>
              </div>
            )}

            {/* Feedbacks */}
            <div className="border-t border-[color:var(--border)] pt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("feedbacksSection")}
                </h3>
                <div className="flex items-center gap-2">
                  {recruiter.feedbacks && recruiter.feedbacks.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleOpenFeedbacks}
                    >
                      {t("viewAllFeedbacks", { count: recruiter.feedbacks.length })}
                    </Button>
                  )}
                  {canAddFeedback && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setIsAddFeedbackModalOpen(true)}
                    >
                      {t("addFeedback")}
                    </Button>
                  )}
                </div>
              </div>

              {recruiter.feedbacks && recruiter.feedbacks.length > 0 ? (
                <div className="space-y-3">
                  {recruiter.feedbacks.slice(0, 3).map((feedback) => (
                    <div
                      key={feedback.id}
                      className={`rounded-lg p-4 border-s-4 ${getFeedbackCardColor(feedback)}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                          {feedback.title}
                        </h4>
                      </div>
                      {feedback.description && (
                        <div
                          className="text-sm text-gray-700 dark:text-gray-300 break-words line-clamp-3 mb-3 [&_p]:m-0 [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5"
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml(feedback.description) }}
                        />
                      )}
                      {feedback.audio_url && <audio controls preload="none" src={feedback.audio_url} className="mb-3 h-9 w-full" />}
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-gray-600 dark:text-gray-400 font-medium">
                            {feedback.created_by.first_name} {feedback.created_by.last_name}
                          </span>
                          {feedback.created_by.role && (
                            <>
                              <span className="text-gray-400">•</span>
                              <span className="text-gray-500 dark:text-gray-500">
                                {feedback.created_by.role.name}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="text-gray-500 dark:text-gray-500">
                          {formatDateTime(feedback.created_at)}
                        </span>
                      </div>
                    </div>
                  ))}
                  {recruiter.feedbacks.length > 3 && (
                    <button
                      type="button"
                      onClick={handleOpenFeedbacks}
                      className="block w-full text-center text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 pt-2 border-t border-gray-200 dark:border-gray-700"
                    >
                      {recruiter.feedbacks.length - 3 > 1
                        ? t("moreFeedbacksPlural", { count: recruiter.feedbacks.length - 3 })
                        : t("moreFeedbacks", { count: recruiter.feedbacks.length - 3 })}
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                  {t("noFeedbacks")}
                </p>
              )}
            </div>

            </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="flex-shrink-0 flex justify-end gap-3 p-4 sm:p-6 pt-4 border-t border-[color:var(--border)]">
        <Button variant="outline" onClick={onClose}>
          {t("close")}
        </Button>
      </div>
    </Modal>

    {/* Status Change Modal */}
    <StatusChangeModal
      isOpen={isStatusModalOpen}
      onClose={() => setIsStatusModalOpen(false)}
      onSubmit={handleStatusChange}
      currentStatus={recruiter?.status || "proposed"}
      isLoading={isChangingStatus}
      availableStatuses={STATUS_OPTIONS}
    />

    {/* Status History Modal */}
    <StatusHistoryModal
      isOpen={isHistoryModalOpen}
      onClose={() => setIsHistoryModalOpen(false)}
      history={statusHistory || []}
      isLoading={isLoadingHistory}
      getStatusLabel={getStatusLabel}
      getStatusColor={getStatusColor}
    />

    {/* Feedback List Modal */}
    <FeedbackListModal
      isOpen={isFeedbackModalOpen}
      onClose={() => setIsFeedbackModalOpen(false)}
      feedbacks={recruiter?.feedbacks || []}
      isLoading={false}
      onCreateFeedback={handleCreateFeedback}
      isCreating={isCreatingFeedback}
      canAddFeedback={canAddFeedback}
    />

    {/* Add Feedback Modal (direct) */}
    <FeedbackModal
      isOpen={isAddFeedbackModalOpen}
      onClose={() => setIsAddFeedbackModalOpen(false)}
      onSubmit={handleCreateFeedback}
      isLoading={isCreatingFeedback}
    />

    {/* CV anonymisé : aperçu, modification et téléchargement */}
    {recruiter?.cv?.id && (
      <AnonymizedCvOptionsModal isOpen={isAnonymizedCvOpen} onClose={() => setIsAnonymizedCvOpen(false)} cvId={recruiter.cv.id} />
    )}

    {/* Send Email Modal */}
    <SendEmailModal
      isOpen={isSendEmailModalOpen}
      onClose={() => setIsSendEmailModalOpen(false)}
      onSubmit={handleSendEmail}
      isLoading={isSendingEmail}
      candidateEmail={recruiter?.cv?.candidate_email}
      clientEmail={recruiter?.request?.client?.email}
      candidateName={`${recruiter?.cv?.candidate_first_name || ''} ${recruiter?.cv?.candidate_last_name || ''}`.trim()}
      clientName={recruiter?.request?.client?.name}
    />

    {/* Schedule Interview Modal */}
    <ScheduleInterviewModal
      isOpen={isScheduleInterviewModalOpen}
      onClose={() => setIsScheduleInterviewModalOpen(false)}
      onSubmit={(data) => handleScheduleInterview(data as CreateInterviewRequest)}
      isLoading={isCreatingInterview}
      candidateEmail={recruiter?.cv?.candidate_email || ''}
      candidateName={`${recruiter?.cv?.candidate_first_name || ''} ${recruiter?.cv?.candidate_last_name || ''}`.trim()}
    />

    {/* Edit Interview Notes Modal */}
    <EditInterviewNotesModal
      isOpen={isEditInterviewNotesModalOpen}
      onClose={() => {
        setIsEditInterviewNotesModalOpen(false);
        setSelectedInterview(null);
      }}
      onSubmit={handleUpdateInterviewNotes}
      isLoading={isUpdatingNotes}
      interview={selectedInterview}
    />

    {/* Cancel Interview Modal */}
    <CancelInterviewModal
      isOpen={isCancelInterviewModalOpen}
      onClose={() => {
        setIsCancelInterviewModalOpen(false);
        setSelectedInterview(null);
      }}
      onConfirm={handleConfirmCancelInterview}
      isLoading={isCancellingInterview}
      interview={selectedInterview}
    />
    </>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-sm text-gray-800 dark:text-gray-200">{value}</p>
    </div>
  );
}
