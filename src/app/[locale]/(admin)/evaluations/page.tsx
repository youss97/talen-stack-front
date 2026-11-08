"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Link as LinkIcon, FileText } from "lucide-react";
import DataTable, { type Column } from "@/components/tables/DataTable";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";
import { ToastContainer, ToastItem } from "@/components/ui/toast/Toast";
import ConfirmModal from "@/components/ui/modal/ConfirmModal";
import {
  useGetTalopsiaAssessmentsQuery,
  useCreateTalopsiaAssessmentMutation,
  useDeleteTalopsiaAssessmentMutation,
} from "@/lib/services/talopsiaApi";
import { useActions } from "@/hooks/useActions";
import { getApiErrorMessage } from "@/utils/errorMessages";
import { formatDateTime } from "@/utils/dateFormat";
import type { TalopsiaAssessment, TalopsiaAssessmentStatus } from "@/types/talopsia";
import NewAssessmentModal from "@/components/talopsia/NewAssessmentModal";
import AssessmentReportModal from "@/components/talopsia/AssessmentReportModal";

const STATUS_COLOR: Record<TalopsiaAssessmentStatus, "warning" | "info" | "success" | "error"> = {
  pending: "warning",
  in_progress: "info",
  completed: "success",
  expired: "error",
};

export default function EvaluationsPage() {
  const t = useTranslations("evaluations");
  const { canCreate, canDelete } = useActions("/evaluations");
  const { data, isLoading, refetch } = useGetTalopsiaAssessmentsQuery();
  const [createAssessment, { isLoading: isCreating }] = useCreateTalopsiaAssessmentMutation();
  const [deleteAssessment] = useDeleteTalopsiaAssessmentMutation();

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newLink, setNewLink] = useState<string | null>(null);
  const [reportAssessment, setReportAssessment] = useState<TalopsiaAssessment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TalopsiaAssessment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = (variant: ToastItem["variant"], title: string, message?: string) => {
    setToasts((prev) => [...prev, { id: Date.now().toString(), variant, title, message }]);
  };

  const publicLink = (token: string) => `${window.location.origin}/test/${token}`;

  const handleCreate = async (cvId: string) => {
    try {
      const assessment = await createAssessment({ cv_id: cvId }).unwrap();
      setNewLink(publicLink(assessment.token));
      refetch();
    } catch (err) {
      addToast("error", t("toasts.createErrorTitle"), getApiErrorMessage(err, t("toasts.createErrorMessage")));
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setIsDeleting(true);
    try {
      await deleteAssessment(confirmDelete.id).unwrap();
      addToast("success", t("toasts.deleteSuccessTitle"));
      setConfirmDelete(null);
    } catch (err) {
      addToast("error", t("toasts.deleteErrorTitle"), getApiErrorMessage(err, t("toasts.deleteErrorMessage")));
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column<TalopsiaAssessment>[] = [
    { key: "candidate_name", header: t("columns.candidate") },
    {
      key: "status",
      header: t("columns.status"),
      render: (value) => (
        <Badge variant="light" color={STATUS_COLOR[value as TalopsiaAssessmentStatus]}>
          {t(`status.${value as TalopsiaAssessmentStatus}`)}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: t("columns.createdAt"),
      render: (value) => formatDateTime(value as string),
    },
    {
      key: "token",
      header: t("columns.link"),
      render: (value, row) =>
        row.status === "completed" ? (
          <span className="text-xs text-gray-400">-</span>
        ) : (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(publicLink(value as string));
              addToast("success", t("toasts.linkCopied"));
            }}
            className="inline-flex items-center gap-1.5 text-xs text-brand-600 hover:underline dark:text-brand-400"
          >
            <LinkIcon size={13} strokeWidth={1.8} /> {t("columns.copyLink")}
          </button>
        ),
    },
  ];

  return (
    <div>
      <ToastContainer toasts={toasts} onRemove={(id) => setToasts((p) => p.filter((x) => x.id !== id))} />

      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">{t("title")}</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t("subtitle")}</p>
        </div>
        {canCreate && (
          <Button onClick={() => { setNewLink(null); setIsNewModalOpen(true); }} startIcon={<Plus size={16} strokeWidth={1.8} />}>
            {t("newButton")}
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={data || []}
        isLoading={isLoading}
        onView={(row) => row.status === "completed" && setReportAssessment(row)}
        customActions={[
          {
            label: t("actions.viewReport"),
            icon: <FileText size={15} strokeWidth={1.8} />,
            onClick: (row) => setReportAssessment(row),
            hidden: (row) => row.status !== "completed",
          },
        ]}
        onDelete={canDelete ? (row) => setConfirmDelete(row) : undefined}
        emptyMessage={t("empty")}
      />

      <NewAssessmentModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onCreate={handleCreate}
        isCreating={isCreating}
        createdLink={newLink}
      />

      <AssessmentReportModal
        isOpen={!!reportAssessment}
        onClose={() => setReportAssessment(null)}
        assessmentId={reportAssessment?.id || null}
      />

      <ConfirmModal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title={t("deleteConfirm.title")}
        message={t("deleteConfirm.message")}
      />
    </div>
  );
}
