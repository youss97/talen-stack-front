"use client";
import React, { useState, useCallback, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRouter, usePathname } from "@/i18n/navigation";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";
import { ToastContainer, ToastItem } from "@/components/ui/toast/Toast";
import ConfirmModal from "@/components/ui/modal/ConfirmModal";
import { Modal } from "@/components/ui/modal";
import DataTableWithSelection from "@/components/tables/DataTableWithSelection";
import InfiniteSelect from "@/components/form/InfiniteSelect";
import Pagination from "@/components/tables/Pagination";
import ApplicationRequestFormModal from "@/components/applicationRequest/ApplicationRequestFormModal";
import ApplicationRequestDetailModal from "@/components/applicationRequest/ApplicationRequestDetailModal";
import PublicOfferToggleSimple from "@/components/recruitment/PublicOfferToggleSimple";
import PublicStatusCell from "@/components/recruitment/PublicStatusCell";
import AssignModal from "@/components/assign/AssignModal";
import {
  useGetApplicationRequestsQuery,
  useGetApplicationRequestsForSelectInfiniteQuery,
  useLazyGetApplicationRequestByIdQuery,
  useCreateApplicationRequestMutation,
  useUpdateApplicationRequestMutation,
  useUpdateRequestQuestionsMutation,
  useDeleteApplicationRequestMutation,
  useAssignApplicationRequestMutation,
  useLazyGetRequestAttachmentDownloadUrlQuery,
} from "@/lib/services/applicationRequestApi";
import { useGetContractTypesQuery } from "@/lib/services/contractTypeApi";
import { publicJobOfferApi } from "@/lib/services/publicJobOfferApi";
import { useAppDispatch } from "@/lib/hooks";
import { useActions } from "@/hooks/useActions";
import { exportApplicationRequestsToExcel } from "@/utils/excelExport";
import { formatDate } from "@/utils/dateFormat";
import type { ApplicationRequest, UpdateApplicationRequestRequest } from "@/types/applicationRequest";
import type { CreateApplicationRequestFormData } from "@/validations/applicationRequestValidation";
import { getApiErrorMessage } from "@/utils/errorMessages";
import { useTableSort } from "@/hooks/useTableSort";
import { useLimitPreference } from "@/hooks/useLimitPreference";
import { Plus, LayoutDashboard, UserPlus, Copy, Download } from "lucide-react";

export default function RecruitmentPage() {
  const t = useTranslations("recruitmentRequests");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { canCreate, canUpdate, canDelete } = useActions("/recruitment-requests");
  const canAssign = canUpdate;
  const dispatch = useAppDispatch();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isKanbanPickerOpen, setIsKanbanPickerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [requiredSkillsFilter, setRequiredSkillsFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [contractTypeFilter, setContractTypeFilter] = useState<string>("");
  const [locationFilter, setLocationFilter] = useState<string>("");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ApplicationRequest | null>(null);
  const [editingRequest, setEditingRequest] = useState<ApplicationRequest | null>(null);
  const [isDuplicateMode, setIsDuplicateMode] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    request: ApplicationRequest | null;
  }>({ isOpen: false, request: null });
  const [assignModal, setAssignModal] = useState<{
    isOpen: boolean;
    request: ApplicationRequest | null;
  }>({ isOpen: false, request: null });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [optimisticPublicStates, setOptimisticPublicStates] = useState<Record<string, boolean>>({});
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  const addToast = useCallback(
    (
      variant: "success" | "error" | "warning" | "info",
      title: string,
      message?: string
    ) => {
      const id = Date.now().toString();
      setToasts((prev) => [...prev, { id, variant, title, message }]);
    },
    []
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const [limit, setLimit] = useLimitPreference("recruitment-requests", 20);
  const { sortBy, sortOrder, handleSort } = useTableSort();

  // Liste complète des types de contrat (paramétrés par la société, actifs uniquement)
  const { data: contractTypesData } = useGetContractTypesQuery({ is_active: true, limit: 100 });
  const contractTypes = contractTypesData?.data || [];

  const { data, isLoading, isFetching, refetch } = useGetApplicationRequestsQuery({
    page,
    limit,
    search: search || undefined,
    status: statusFilter || undefined,
    required_skills: requiredSkillsFilter || undefined,
    priority: priorityFilter || undefined,
    contract_type: contractTypeFilter || undefined,
    location: locationFilter || undefined,
    sortBy,
    sortOrder,
  });

  const [getRequestById, { isLoading: isLoadingRequest }] = useLazyGetApplicationRequestByIdQuery();
  const [createRequest, { isLoading: isCreating }] = useCreateApplicationRequestMutation();
  const [updateRequest, { isLoading: isUpdating }] = useUpdateApplicationRequestMutation();
  const [updateRequestQuestions] = useUpdateRequestQuestionsMutation();
  const [deleteRequest] = useDeleteApplicationRequestMutation();
  const [assignRequest] = useAssignApplicationRequestMutation();
  const [getAttachmentDownloadUrl] = useLazyGetRequestAttachmentDownloadUrlQuery();

  const getErrorMessage = (error: unknown, defaultMessage: string): string =>
    getApiErrorMessage(error, defaultMessage);

  // Ouvre directement le détail d'une demande quand on arrive via un lien de notification
  // (ex. ?requestId=...), au lieu de rester sur la liste générale.
  useEffect(() => {
    const requestId = searchParams.get("requestId");
    if (!requestId) return;
    router.replace(pathname, { scroll: false });
    setIsDetailModalOpen(true);
    setIsLoadingDetail(true);
    setSelectedRequest(null);
    getRequestById(requestId)
      .unwrap()
      .then((fullData) => setSelectedRequest(fullData))
      .catch(() => setIsDetailModalOpen(false))
      .finally(() => setIsLoadingDetail(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleAddClick = () => {
    setEditingRequest(null);
    setIsDuplicateMode(false);
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleExportExcel = () => {
    if (!data?.data || data.data.length === 0) {
      addToast("warning", t("toast.noDataTitle"), t("toast.noDataMessage"));
      return;
    }

    try {
      const result = exportApplicationRequestsToExcel(data.data, 'demandes-recrutement');
      addToast("success", t("toast.exportSuccessTitle"), t("toast.exportSuccessMessage", { count: result.count, filename: result.filename }));
    } catch (error) {
      console.error('Erreur lors de l\'export:', error);
      const errorMessage = error instanceof Error ? error.message : t("toast.exportErrorDefault");
      addToast("error", t("toast.exportErrorTitle"), errorMessage);
    }
  };

  const handleEditClick = async (request: ApplicationRequest) => {
    setFormError(null);
    setIsDuplicateMode(false);
    setIsFormModalOpen(true);
    setEditingRequest(null);

    try {
      const fullData = await getRequestById(request.id).unwrap();
      setEditingRequest(fullData);
    } catch (error) {
      console.error("Error loading request data:", error);
      addToast("error", t("toast.loadErrorTitle"), t("toast.loadErrorMessage"));
      setIsFormModalOpen(false);
    }
  };

  const handleDuplicateClick = async (request: ApplicationRequest) => {
    // Pré-remplir le formulaire d'ajout avec les infos de cette demande, sans jamais
    // la modifier : seul le statut est réinitialisé (une nouvelle demande ne doit pas
    // hériter d'un statut déjà avancé, ex. "clôturée", de la demande d'origine).
    setFormError(null);
    setIsFormModalOpen(true);
    setEditingRequest(null);

    try {
      const fullData = await getRequestById(request.id).unwrap();
      setEditingRequest({ ...fullData, status: undefined } as unknown as ApplicationRequest);
      setIsDuplicateMode(true);
    } catch (error) {
      console.error("Error loading request data:", error);
      addToast("error", t("toast.loadErrorTitle"), t("toast.loadErrorMessage"));
      setIsFormModalOpen(false);
      setIsDuplicateMode(false);
    }
  };

  const handleRowClick = async (request: ApplicationRequest) => {
    setIsDetailModalOpen(true);
    setIsLoadingDetail(true);
    setSelectedRequest(null);
    try {
      const fullData = await getRequestById(request.id).unwrap();
      setSelectedRequest(fullData);
    } catch {
      setSelectedRequest(request); // fallback to list data
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleDeleteClick = (request: ApplicationRequest) => {
    setConfirmModal({ isOpen: true, request });
  };

  const handleAssignClick = (request: ApplicationRequest) => {
    setAssignModal({ isOpen: true, request });
  };

  const handleAssignRequest = async (responsibleIds: string[]) => {
    if (!assignModal.request) return;
    setIsAssigning(true);
    try {
      await assignRequest({ id: assignModal.request.id, responsible_ids: responsibleIds }).unwrap();
      addToast("success", t("toast.assignSuccessTitle"), responsibleIds.length > 0 ? t("toast.assignSuccessAssigned") : t("toast.assignSuccessRemoved"));
    } catch (error) {
      addToast("error", t("toast.assignErrorTitle"), getErrorMessage(error, t("toast.assignErrorDefault")));
    } finally {
      setIsAssigning(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmModal.request) return;

    setIsDeleting(true);
    try {
      await deleteRequest(confirmModal.request.id).unwrap();
      addToast("success", t("toast.deleteSuccessTitle"), t("toast.deleteSuccess"));
      setConfirmModal({ isOpen: false, request: null });
    } catch (error) {
      addToast("error", t("toast.deleteErrorTitle"), getErrorMessage(error, t("toast.deleteErrorDefault")));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleStatusUpdate = async (requestId: string, newStatus: string) => {
    try {
      await updateRequest({
        id: requestId,
        data: { status: newStatus as any },
      }).unwrap();
      addToast("success", t("toast.statusUpdateSuccessTitle"), t("toast.statusUpdateSuccess"));

      // Update the detail modal with the new status
      if (selectedRequest && selectedRequest.id === requestId) {
        setSelectedRequest({ ...selectedRequest, status: newStatus as any });
      }
    } catch (error) {
      addToast("error", t("toast.statusUpdateErrorTitle"), getErrorMessage(error, t("toast.statusUpdateErrorDefault")));
      throw error;
    }
  };

  const handleFormSubmit = async (formData: CreateApplicationRequestFormData) => {
    try {
      if (editingRequest && !isDuplicateMode) {
        // Pour l'update, créer un objet avec seulement les champs définis
        const updateData: any = {};
        
        if (formData.title) updateData.title = formData.title;
        if (formData.description) updateData.description = formData.description;
        if (formData.required_skills) updateData.required_skills = formData.required_skills;
        if (formData.min_experience !== undefined) updateData.min_experience = formData.min_experience;
        if (formData.max_experience !== undefined) updateData.max_experience = formData.max_experience;
        if (formData.contract_types && formData.contract_types.length > 0) updateData.contract_types = formData.contract_types;
        if (formData.mission_duration_months !== undefined) updateData.mission_duration_months = formData.mission_duration_months;
        if (formData.mission_renewable !== undefined) updateData.mission_renewable = formData.mission_renewable;
        if (formData.min_salary !== undefined) updateData.min_salary = formData.min_salary;
        if (formData.max_salary !== undefined) updateData.max_salary = formData.max_salary;
        if (formData.daily_rate_min !== undefined) updateData.daily_rate_min = formData.daily_rate_min;
        if (formData.daily_rate_max !== undefined) updateData.daily_rate_max = formData.daily_rate_max;
        if (formData.location) updateData.location = formData.location;
        if (formData.country) updateData.country = formData.country;
        if ((formData as any).sector !== undefined) updateData.sector = (formData as any).sector;
        if (formData.work_type) updateData.work_type = formData.work_type;
        if (formData.remote_days_per_week !== undefined) updateData.remote_days_per_week = formData.remote_days_per_week;
        if (formData.remote_possible !== undefined) updateData.remote_possible = formData.remote_possible;
        if (formData.languages) updateData.languages = formData.languages;
        if ((formData as any).workflow_steps) updateData.workflow_steps = (formData as any).workflow_steps;
        if (formData.benefits) updateData.benefits = formData.benefits;
        if (formData.bonuses) updateData.bonuses = formData.bonuses;
        if (formData.variables) updateData.variables = formData.variables;
        if (formData.priority) updateData.priority = formData.priority;
        if (formData.status) updateData.status = formData.status;
        if (formData.desired_start_date) updateData.desired_start_date = formData.desired_start_date;
        if (formData.number_of_profiles !== undefined) updateData.number_of_profiles = formData.number_of_profiles;
        if ((formData as any).currency) updateData.currency = (formData as any).currency;
        if ((formData as any).soft_skills) updateData.soft_skills = (formData as any).soft_skills;
        if ((formData as any).note_client !== undefined) updateData.note_client = (formData as any).note_client;
        if ((formData as any).note_interne !== undefined) updateData.note_interne = (formData as any).note_interne;

        await updateRequest({
          id: editingRequest.id,
          data: updateData,
        }).unwrap();
        if ((formData as any).questions !== undefined) {
          await updateRequestQuestions({ id: editingRequest.id, questions: (formData as any).questions }).unwrap();
        }
        addToast("success", t("toast.updateSuccessTitle"), t("toast.updateSuccess"));
      } else {
        // Pour la création, envoyer seulement les champs définis
        const createData: any = {
          client_id: formData.client_id,
          manager_id: formData.manager_id,
          title: formData.title,
          description: formData.description,
          required_skills: formData.required_skills,
          contract_types: formData.contract_types || [],
          location: formData.location,
          country: formData.country,
          sector: (formData as any).sector || undefined,
          work_type: formData.work_type,
          languages: formData.languages,
          workflow_steps: (formData as any).workflow_steps,
          priority: formData.priority,
          number_of_profiles: formData.number_of_profiles,
        };
        
        // Ajouter les champs optionnels seulement s'ils sont définis
        if (formData.min_experience !== undefined && formData.min_experience !== null) {
          createData.min_experience = formData.min_experience;
        }
        if (formData.max_experience !== undefined && formData.max_experience !== null) {
          createData.max_experience = formData.max_experience;
        }
        if (formData.mission_duration_months !== undefined && formData.mission_duration_months !== null) {
          createData.mission_duration_months = formData.mission_duration_months;
        }
        if (formData.mission_renewable !== undefined) {
          createData.mission_renewable = formData.mission_renewable;
        }
        if (formData.min_salary !== undefined && formData.min_salary !== null) {
          createData.min_salary = formData.min_salary;
        }
        if (formData.max_salary !== undefined && formData.max_salary !== null) {
          createData.max_salary = formData.max_salary;
        }
        if (formData.daily_rate_min !== undefined && formData.daily_rate_min !== null) {
          createData.daily_rate_min = formData.daily_rate_min;
        }
        if (formData.daily_rate_max !== undefined && formData.daily_rate_max !== null) {
          createData.daily_rate_max = formData.daily_rate_max;
        }
        if (formData.remote_days_per_week !== undefined && formData.remote_days_per_week !== null) {
          createData.remote_days_per_week = formData.remote_days_per_week;
        }
        if (formData.remote_possible !== undefined) {
          createData.remote_possible = formData.remote_possible;
        }
        if (formData.benefits) {
          createData.benefits = formData.benefits;
        }
        if (formData.bonuses) {
          createData.bonuses = formData.bonuses;
        }
        if (formData.variables) {
          createData.variables = formData.variables;
        }
        if (formData.status) {
          createData.status = formData.status;
        }
        if (formData.desired_start_date) {
          createData.desired_start_date = formData.desired_start_date;
        }
        // Devise (MAD par défaut)
        createData.currency = (formData as any).currency || 'MAD';
        // Soft skills et notes
        if ((formData as any).soft_skills?.length) createData.soft_skills = (formData as any).soft_skills;
        if ((formData as any).note_client) createData.note_client = (formData as any).note_client;
        if ((formData as any).note_interne) createData.note_interne = (formData as any).note_interne;

        // Filtrer les skills invalides (tableaux vides, null, etc.)
        if (Array.isArray(createData.required_skills)) {
          createData.required_skills = createData.required_skills.filter(
            (s: any) => s && !Array.isArray(s) && (typeof s === 'string' ? s.trim() : s?.name?.trim())
          );
        }

        const createdRequest = await createRequest({ ...createData, client_id: formData.client_id }).unwrap();
        if ((formData as any).questions?.length) {
          await updateRequestQuestions({ id: createdRequest.id, questions: (formData as any).questions }).unwrap();
        }

        addToast("success", t("toast.createSuccessTitle"), t("toast.createSuccess"));
      }
      setIsFormModalOpen(false);
      setEditingRequest(null);
      setIsDuplicateMode(false);
    } catch (error) {
      console.error('Error creating/updating request:', error);
      const defaultMsg = editingRequest && !isDuplicateMode
        ? t("toast.updateErrorDefault")
        : t("toast.createErrorDefault");
      { const _m = getErrorMessage(error, defaultMsg); setFormError(_m); addToast("error", t("toast.updateErrorTitle"), _m); }
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case "urgent":
        return "error";
      case "high":
        return "warning";
      case "normal":
        return "info";
      default:
        return "success";
    }
  };

  const getUrgencyLabel = (urgency: string) => {
    switch (urgency) {
      case "urgent":
        return t("list.urgencyLabels.urgent");
      case "high":
        return t("list.urgencyLabels.high");
      case "normal":
        return t("list.urgencyLabels.normal");
      case "low":
        return t("list.urgencyLabels.low");
      default:
        return t("list.urgencyLabels.low");
    }
  };

  const getInternalPriorityColor = (priority: string) => {
    switch (priority) {
      case "critical":
        return "error";
      case "high":
        return "warning";
      case "medium":
        return "info";
      default:
        return "light";
    }
  };

  const getInternalPriorityLabel = (priority: string) => {
    switch (priority) {
      case "critical":
        return t("list.internalPriorityLabels.critical");
      case "high":
        return t("list.internalPriorityLabels.high");
      case "medium":
        return t("list.internalPriorityLabels.medium");
      case "low":
        return t("list.internalPriorityLabels.low");
      default:
        return t("list.internalPriorityLabels.medium");
    }
  };

  const handleTogglePublic = async (id: string, newState: boolean) => {
    // Mise à jour optimiste
    setOptimisticPublicStates(prev => ({
      ...prev,
      [id]: newState
    }));
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}/applications/requests/${id}/toggle-public`,
        {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );
      
      if (response.ok) {
        addToast('success', t("toast.publicOfferSuccessTitle"), newState ? t("toast.publicOfferEnabled") : t("toast.publicOfferDisabled"));
        
        // Invalider les tags PublicJobOffer pour rafraîchir la page "Mes offres publiques"
        dispatch(publicJobOfferApi.util.invalidateTags(['PublicJobOffer']));
        
        // Refetch après un court délai
        setTimeout(async () => {
          await refetch();
          // Nettoyer l'état optimiste
          setOptimisticPublicStates(prev => {
            const updated = { ...prev };
            delete updated[id];
            return updated;
          });
        }, 300);
      } else {
        // Annuler l'état optimiste
        setOptimisticPublicStates(prev => {
          const updated = { ...prev };
          delete updated[id];
          return updated;
        });
        addToast('error', t("toast.publicToggleErrorTitle"), t("toast.publicToggleError"));
      }
    } catch (error) {
      // Annuler l'état optimiste
      setOptimisticPublicStates(prev => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      console.error('Erreur:', error);
      addToast('error', t("toast.publicToggleErrorTitle"), t("toast.publicToggleError"));
      throw error;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "in_progress":
        return t("list.statusOptions.in_progress");
      case "standby":
        return t("list.statusOptions.standby");
      case "abandoned":
        return t("list.statusOptions.abandoned");
      case "filled":
        return t("list.statusOptions.filled");
      case "open":
        return t("list.statusOptions.open");
      case "archived":
        return t("list.statusOptions.archived");
      default:
        return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "in_progress":
        return "info";
      case "standby":
        return "warning";
      case "abandoned":
        return "error";
      case "filled":
        return "success";
      case "open":
        return "success";
      case "archived":
        return "light";
      default:
        return "light";
    }
  };

  const columns = [
    {
      key: "title" as keyof ApplicationRequest,
      header: t("list.columns.request"),
      className: "min-w-[200px]",
      sortable: true,
      sortKey: "title",
      render: (value: unknown, row?: ApplicationRequest) => {
        return (
          <div>
            <div className="font-medium text-gray-900 dark:text-white truncate max-w-[200px]">{value as string || "-"}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{t("list.columns.reference", { ref: row?.reference || "-" })}</div>
          </div>
        );
      },
    },
    {
      key: "id" as keyof ApplicationRequest,
      header: t("list.columns.client"),
      className: "min-w-[150px]",
      sortable: true,
      sortKey: "client",
      render: (_value: unknown, row?: ApplicationRequest) => {
        return <span className="truncate block max-w-[150px]">{row?.client?.name || "-"}</span>;
      },
    },
    {
      key: "contract_types" as keyof ApplicationRequest,
      header: t("list.columns.contract"),
      className: "min-w-[100px]",
      sortable: true,
      sortKey: "contract_type",
      render: (value: unknown, row: ApplicationRequest) => {
        const types = (value as string[]) || (row.contract_type ? [row.contract_type] : []);
        return <span className="text-sm">{types.length > 0 ? types.join(", ") : "-"}</span>;
      },
    },
    {
      key: "min_experience" as keyof ApplicationRequest,
      header: t("list.columns.experience"),
      className: "min-w-[80px]",
      render: (value: unknown) => (
        <span className="text-sm">
          {value ? t("detailModal.experienceMin", { count: value as number }) : "-"}
        </span>
      ),
    },
    {
      key: "responsible" as keyof ApplicationRequest,
      header: t("list.columns.responsible"),
      className: "min-w-[130px]",
      render: (value: unknown) => {
        const r = value as { first_name?: string; last_name?: string } | null;
        const name = r ? `${r.first_name || ''} ${r.last_name || ''}`.trim() || "-" : "-";
        return <span className="text-sm truncate block max-w-[130px]">{name}</span>;
      },
    },
    {
      key: "status" as keyof ApplicationRequest,
      header: t("list.columns.status"),
      className: "min-w-[110px]",
      sortable: true,
      sortKey: "status",
      render: (value: unknown) => (
        <Badge
          variant="light"
          color={getStatusColor(value as string) as "success" | "error" | "warning" | "info" | "light"}
          size="sm"
        >
          {getStatusLabel(value as string)}
        </Badge>
      ),
    },
    {
      key: "is_public" as keyof ApplicationRequest,
      header: t("list.columns.publication"),
      className: "min-w-[120px]",
      render: (_value: unknown, row?: ApplicationRequest) => {
        if (!row) return null;
        return (
          <PublicStatusCell
            row={row}
            optimisticState={optimisticPublicStates[row.id]}
            onToggle={handleTogglePublic}
          />
        );
      },
    },
    {
      key: "priority" as keyof ApplicationRequest,
      header: t("list.columns.urgency"),
      className: "min-w-[100px]",
      render: (value: unknown) => (
        <Badge
          variant="light"
          color={getUrgencyColor(value as string)}
          size="sm"
        >
          {getUrgencyLabel(value as string)}
        </Badge>
      ),
    },
    {
      key: "internal_priority" as keyof ApplicationRequest,
      header: t("list.columns.internalPriority"),
      className: "min-w-[100px]",
      render: (value: unknown) => (
        <Badge
          variant="light"
          color={getInternalPriorityColor((value as string) || "medium")}
          size="sm"
        >
          {getInternalPriorityLabel((value as string) || "medium")}
        </Badge>
      ),
    },
    {
      key: "desired_start_date" as keyof ApplicationRequest,
      header: t("list.columns.startDate"),
      className: "min-w-[100px]",
      render: (value: unknown) => {
        return <span className="text-gray-400 text-sm">{formatDate(value as string)}</span>;
      },
    },
    {
      id: "created_by_manager",
      key: "creator" as keyof ApplicationRequest,
      header: t("list.columns.createdBy"),
      className: "min-w-[130px]",
      render: (_value: unknown, row?: ApplicationRequest) => {
        // Le créateur réel (created_by/creator) - absent sur les demandes créées avant
        // l'ajout de ce champ, dans quel cas on retombe sur le contact client (manager)
        // pour ne pas laisser la colonne vide sur les anciennes lignes.
        const c = row?.creator || row?.manager;
        const name = c ? `${c.first_name || ""} ${c.last_name || ""}`.trim() : "";
        return (
          <span className="text-sm text-gray-700 dark:text-gray-300 truncate block max-w-[130px]">
            {name || "-"}
          </span>
        );
      },
    },
  ];

  const requests = data?.data || [];

  return (
    <div>
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      <div className="w-full">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {t("list.title")}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("list.subtitle")}
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={handleExportExcel}
              variant="outline"
              disabled={!data?.data || data.data.length === 0}
              startIcon={<Download size={16} strokeWidth={1.8} className="icon-glow" />}
            >
              {t("actions.exportExcel")}
            </Button>
            {canCreate && (
              <Button onClick={handleAddClick} startIcon={<PlusIcon />}>{t("actions.addRequest")}</Button>
            )}
          </div>
        </div>

        <div className="mb-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <input
                type="text"
                placeholder={t("list.filters.searchPlaceholder")}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
              />
            </div>
            <div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
              >
                <option value="">{t("list.filters.allStatuses")}</option>
                <option value="in_progress">{t("list.statusOptions.in_progress")}</option>
                <option value="standby">{t("list.statusOptions.standby")}</option>
                <option value="abandoned">{t("list.statusOptions.abandoned")}</option>
                <option value="filled">{t("list.statusOptions.filled")}</option>
                <option value="open">{t("list.statusOptions.open")}</option>
                <option value="archived">{t("list.statusOptions.archived")}</option>
              </select>
            </div>
            <div>
              <input
                type="text"
                placeholder={t("list.filters.skillsPlaceholder")}
                value={requiredSkillsFilter}
                onChange={(e) => {
                  setRequiredSkillsFilter(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
              />
            </div>
            <div>
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
              >
                <option value="">{t("list.filters.allPriorities")}</option>
                <option value="urgent">{t("list.urgencyLabels.urgent")}</option>
                <option value="high">{t("list.urgencyLabels.high")}</option>
                <option value="normal">{t("list.urgencyLabels.normal")}</option>
                <option value="low">{t("list.urgencyLabels.low")}</option>
              </select>
            </div>
            <div>
              <select
                value={contractTypeFilter}
                onChange={(e) => {
                  setContractTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
              >
                <option value="">{t("list.filters.allContractTypes")}</option>
                {contractTypes.map((ct) => (
                  <option key={ct.id} value={ct.name}>
                    {ct.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <input
                type="text"
                placeholder={t("list.filters.locationPlaceholder")}
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setPage(1);
                }}
                className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <DataTableWithSelection<ApplicationRequest>
            key={`datatable-${Object.keys(optimisticPublicStates).join('-')}`}
            columns={columns}
            data={requests}
            selectedItems={selectedItems}
            onSelectionChange={setSelectedItems}
            isLoading={isLoading || isFetching}
            onView={handleRowClick}
            onEdit={canUpdate ? handleEditClick : undefined}
            onDelete={canDelete ? handleDeleteClick : undefined}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(key) => { handleSort(key); setPage(1); }}
            extraViewTab={{ label: t("actions.kanban"), onClick: () => setIsKanbanPickerOpen((v) => !v) }}
            customActions={[
              { label: t("actions.kanban"), icon: <KanbanIcon />, onClick: (row: ApplicationRequest) => router.push(`/recruitment-requests/${row.id}/kanban`) },
              ...(canAssign ? [{ label: t("actions.assign"), icon: <AssignIcon />, onClick: handleAssignClick }] : []),
              ...(canUpdate ? [{ label: t("actions.duplicate"), icon: <DuplicateIcon />, onClick: handleDuplicateClick }] : []),
            ]}
            emptyMessage={t("list.emptyMessage")}
        />
        </div>

        {data && data.pagination && (
          <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-white/[0.03]">
            <Pagination
              currentPage={page}
              totalPages={data.pagination.totalPages}
              totalItems={data.pagination.total}
              itemsPerPage={data.pagination.limit}
              onPageChange={setPage}
              onItemsPerPageChange={(n) => { setLimit(n); setPage(1); }}
            />
          </div>
        )}
      </div>

      <ApplicationRequestFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingRequest(null);
          setIsDuplicateMode(false);
          setFormError(null);
        }}
        onSubmit={handleFormSubmit}
        applicationRequest={editingRequest}
        isDuplicate={isDuplicateMode}
        isLoading={isCreating || isUpdating || isLoadingRequest}
        serverError={formError}
      />

      <ApplicationRequestDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedRequest(null);
        }}
        applicationRequest={selectedRequest}
        isLoading={isLoadingDetail}
        onStatusUpdate={canUpdate ? handleStatusUpdate : undefined}
        showTalopsiaJobProfile
        canEditTalopsiaJobProfile={canUpdate}
        onDownloadAttachment={(publicId) =>
          getAttachmentDownloadUrl({ id: selectedRequest!.id, publicId }).unwrap()
        }
      />

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ isOpen: false, request: null })}
        onConfirm={handleConfirmDelete}
        title={t("confirmModal.title")}
        message={t("confirmModal.message", { title: confirmModal.request?.title || "" })}
        confirmText={tc("actions.delete")}
        cancelText={tc("actions.cancel")}
        variant="danger"
        isLoading={isDeleting}
      />

      <AssignModal
        isOpen={assignModal.isOpen}
        onClose={() => setAssignModal({ isOpen: false, request: null })}
        onAssign={handleAssignRequest}
        currentResponsibles={assignModal.request?.responsibles ?? (assignModal.request?.responsible ? [assignModal.request.responsible] : [])}
        entityLabel={t("confirmModal.entityLabel")}
        isLoading={isAssigning}
      />

      {/* Choix de la demande pour le Kanban - modale opaque (évite le souci de panneau transparent
          qui laissait voir le tableau en dessous) */}
      <Modal isOpen={isKanbanPickerOpen} onClose={() => setIsKanbanPickerOpen(false)} className="max-w-md">
        <div className="p-6">
          <h3 className="mb-1 text-base font-semibold text-gray-800 dark:text-white">
            {t("actions.kanbanPickerTitle")}
          </h3>
          <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
            {t("actions.kanbanPickerSubtitle")}
          </p>
          <InfiniteSelect<ApplicationRequest>
            label=""
            value=""
            onChange={(_value, selectedItem) => {
              setIsKanbanPickerOpen(false);
              if (selectedItem) router.push(`/recruitment-requests/${selectedItem.id}/kanban`);
            }}
            useInfiniteQuery={useGetApplicationRequestsForSelectInfiniteQuery}
            itemLabelKey="title"
            itemValueKey="id"
            placeholder={t("actions.kanbanSearchPlaceholder")}
            emptyMessage={tc("status.noResults")}
            defaultOpen
          />
        </div>
      </Modal>
    </div>
  );
}
function PlusIcon() {
  return <Plus className="icon-glow" size={20} strokeWidth={1.8} />;
}

function KanbanIcon() {
  return <LayoutDashboard className="icon-glow" size={16} strokeWidth={1.8} />;
}

function AssignIcon() {
  return <UserPlus className="icon-glow" size={16} strokeWidth={1.8} />;
}

function DuplicateIcon() {
  return <Copy className="icon-glow" size={16} strokeWidth={1.8} />;
}