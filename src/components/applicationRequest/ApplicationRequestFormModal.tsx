"use client";
import { useEffect, useState, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import RichTextEditor from "@/components/form/RichTextEditor";
import Label from "@/components/form/Label";
import InfiniteSelect from "@/components/form/InfiniteSelect";
import MultiSelect from "@/components/form/MultiSelect";
import DatePicker from "@/components/form/date-picker";
import {
  createApplicationRequestSchema,
  type CreateApplicationRequestFormData,
} from "@/validations/applicationRequestValidation";
import type { ApplicationRequest } from "@/types/applicationRequest";
import type { Client, Manager } from "@/types/client";
import {
  useGetClientsForSelectInfiniteQuery,
  useGetClientManagersForSelectInfiniteQuery,
} from "@/lib/services/clientApi";
import { useGetContractTypesQuery } from "@/lib/services/contractTypeApi";
import {
  useUploadRequestAttachmentMutation,
  useDeleteRequestAttachmentMutation,
  useLazyGetRequestAttachmentDownloadUrlQuery,
} from "@/lib/services/applicationRequestApi";
import { getCurrencyByCode, DEFAULT_CURRENCY } from "@/lib/currencies";
import StarRating from "@/components/form/StarRating";
import WorkflowStepsEditor, { type WorkflowStep } from "@/components/applicationRequest/WorkflowStepsEditor";
import RequestAttachmentsPanel from "@/components/applicationRequest/RequestAttachmentsPanel";
import type { SkillWithLevel, SkillItem, RecruitmentRequestQuestion } from "@/types/applicationRequest";
import { Plus, Trash2, Lock } from "lucide-react";
import { getSkillName } from "@/types/applicationRequest";

interface ApplicationRequestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateApplicationRequestFormData) => void;
  applicationRequest?: ApplicationRequest | null;
  /** Pré-remplissage depuis une autre demande ("Dupliquer") : le formulaire affiche les
   * données de `applicationRequest` mais reste en mode création (titre/boutons, soumission). */
  isDuplicate?: boolean;
  isLoading?: boolean;
  serverError?: string | null;
}

const COUNTRIES = [
  "Maroc", "France", "Algérie", "Tunisie", "Sénégal", "Côte d'Ivoire",
  "Cameroun", "Belgique", "Suisse", "Canada", "Espagne", "Italie",
  "Allemagne", "Portugal", "Pays-Bas", "Émirats arabes unis", "Qatar", "Arabie Saoudite",
];

const CITIES_BY_COUNTRY: Record<string, string[]> = {
  Maroc: ["Casablanca", "Rabat", "Marrakech", "Fès", "Tanger", "Agadir", "Meknès", "Oujda", "Kénitra", "Tétouan", "Safi", "Mohammedia", "El Jadida", "Beni Mellal", "Nador"],
  France: ["Paris", "Lyon", "Marseille", "Toulouse", "Nice", "Nantes", "Bordeaux", "Lille", "Strasbourg", "Rennes", "Reims", "Grenoble", "Montpellier", "Dijon", "Angers"],
  Algérie: ["Alger", "Oran", "Constantine", "Annaba", "Blida", "Batna", "Djelfa", "Sétif"],
  Tunisie: ["Tunis", "Sfax", "Sousse", "Monastir", "Bizerte", "Gabès", "Ariana", "Gafsa"],
  Belgique: ["Bruxelles", "Anvers", "Gand", "Liège", "Bruges", "Namur"],
  Suisse: ["Genève", "Zurich", "Bâle", "Lausanne", "Berne"],
  Canada: ["Montréal", "Toronto", "Vancouver", "Calgary", "Ottawa", "Québec"],
  Espagne: ["Madrid", "Barcelone", "Valence", "Séville", "Bilbao", "Malaga"],
  Italie: ["Rome", "Milan", "Naples", "Turin", "Florence", "Bologne"],
  Allemagne: ["Berlin", "Munich", "Hambourg", "Francfort", "Cologne", "Stuttgart"],
  Portugal: ["Lisbonne", "Porto", "Braga", "Coimbra", "Faro"],
};

const LANGUAGE_VALUES = ["FR", "EN", "AR", "ES", "DE", "IT", "Autres"] as const;

export default function ApplicationRequestFormModal({
  isOpen,
  onClose,
  onSubmit,
  applicationRequest,
  isDuplicate = false,
  isLoading = false,
  serverError = null,
}: ApplicationRequestFormModalProps) {
  const t = useTranslations("recruitmentRequests");
  const LANGUAGES = useMemo(
    () => LANGUAGE_VALUES.map((v) => ({ value: v, label: t(`form.languageOptions.${v}`) })),
    [t]
  );
  const isEditing = !!applicationRequest && !isDuplicate;
  const [uploadRequestAttachment] = useUploadRequestAttachmentMutation();
  const [deleteRequestAttachment] = useDeleteRequestAttachmentMutation();
  const [getAttachmentDownloadUrl] = useLazyGetRequestAttachmentDownloadUrlQuery();
  const [skillInput, setSkillInput] = useState("");
  const [softSkillInput, setSoftSkillInput] = useState("");
  // Use useState for skills - more reliable than watch()+setValue() for form submission
  const [skillsState, setSkillsState] = useState<SkillWithLevel[]>([]);
  const [softSkillsState, setSoftSkillsState] = useState<string[]>([]);
  // 1.3 - Niveau (étoiles) par langue
  const [languageLevels, setLanguageLevels] = useState<Record<string, number>>({});
  // 1.2 - Étapes du workflow
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStep[]>([]);
  // Questions personnalisées du formulaire de candidature publique (style LinkedIn)
  const [questionsState, setQuestionsState] = useState<RecruitmentRequestQuestion[]>([]);
  const [selectedCountry, setSelectedCountry] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<CreateApplicationRequestFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: yupResolver(createApplicationRequestSchema) as any,
    defaultValues: {
      client_id: "",
      manager_id: "",
      title: "",
      description: "",
      required_skills: [],
      min_experience: undefined,
      max_experience: undefined,
      contract_types: [],
      mission_duration_months: undefined,
      mission_renewable: false,
      min_salary: undefined,
      max_salary: undefined,
      daily_rate_min: undefined,
      daily_rate_max: undefined,
      location: "",
      country: "",
      sector: "",
      work_type: "on_site",
      remote_days_per_week: undefined,
      remote_possible: false,
      languages: [],
      soft_skills: [],
      benefits: "",
      bonuses: "",
      variables: "",
      priority: "normal",
      internal_priority: "medium",
      status: "in_progress",
      desired_start_date: undefined,
      number_of_profiles: 1,
    },
  });

  const requiredSkills = skillsState; // kept for backward-compat JSX references
  const softSkills = softSkillsState;
  const clientId = watch("client_id");
  const managerId = watch("manager_id");
  const contractTypes = watch("contract_types") || [];
  const workType = watch("work_type");
  const selectedLanguages = watch("languages") || [];

  const managerQueryArg = useMemo(() => ({ clientId: clientId || "" }), [clientId]);
  const isFreelance = contractTypes.some(v => v?.toLowerCase() === "freelance");
  const hasSalary = contractTypes.some(v => ["CDI", "CDD", "Stage", "Intérim", "Alternance"].includes(v));

  // Devise dynamique - MAD par défaut
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const currencySymbol = getCurrencyByCode(currency)?.symbol || currency;

  // Fetch contract types
  const { data: contractTypesData } = useGetContractTypesQuery({
    page: 1,
    limit: 100,
    is_active: true
  });
  const availableContractTypes = contractTypesData?.data || [];
  const isHybrid = workType === "hybrid";

  // Préparer les objets initiaux pour les selects
  const initialClient = useMemo(() => {
    if (applicationRequest?.client) {
      return [{
        id: applicationRequest.client.id,
        name: applicationRequest.client.name,
      }] as Client[];
    }
    return [] as Client[];
  }, [applicationRequest]);

  const initialManager = useMemo(() => {
    if (applicationRequest?.manager) {
      return [{
        id: applicationRequest.manager.id,
        firstName: applicationRequest.manager.first_name,
        lastName: applicationRequest.manager.last_name,
        displayName: `${applicationRequest.manager.first_name} ${applicationRequest.manager.last_name}`,
        position: applicationRequest.manager.position,
      }] as Manager[];
    }
    return [] as Manager[];
  }, [applicationRequest]);

  useEffect(() => {
    if (applicationRequest) {
      const parsedSkills = (applicationRequest.required_skills || [])
        .filter((s: any) => s && !Array.isArray(s))
        .map((s: SkillItem) => typeof s === "string" ? { name: s, level: 1 } : s) as SkillWithLevel[];
      setSkillsState(parsedSkills);
      setSoftSkillsState((applicationRequest.soft_skills as string[] | undefined) || []);
      setQuestionsState((applicationRequest.questions as RecruitmentRequestQuestion[] | undefined) || []);
      setSelectedCountry(applicationRequest.country || "France");
      // 1.3 - niveaux des langues (gère string[] ou {language, level}[])
      const langLevels: Record<string, number> = {};
      ((applicationRequest.languages || []) as Array<string | { language: string; level?: number }>).forEach((l) => {
        if (typeof l === "string") langLevels[l] = 3;
        else if (l && l.language) langLevels[l.language] = l.level ?? 3;
      });
      setLanguageLevels(langLevels);
      {
        const rawSteps = ((applicationRequest as any).workflow_steps as WorkflowStep[]) || [];
        // Ne garder que les étapes valides (ignore l'ancien format cassé [[],[]...] sans nom)
        const validSteps = rawSteps
          .filter((s) => s && typeof s.name === "string" && s.name.trim())
          .map((s, i) => ({ name: s.name.trim(), order: i }));
        setWorkflowSteps(
          validSteps.length > 0
            ? validSteps
            : [
                { name: t("form.defaultWorkflowSteps.proposed"), order: 0 },
                { name: t("form.defaultWorkflowSteps.hrInterview"), order: 1 },
                { name: t("form.defaultWorkflowSteps.clientInterview"), order: 2 },
                { name: t("form.defaultWorkflowSteps.offer"), order: 3 },
              ],
        );
      }
      reset({
        client_id: applicationRequest.client_id,
        manager_id: applicationRequest.manager_id,
        title: applicationRequest.title,
        description: applicationRequest.description,
        required_skills: parsedSkills,
        min_experience: applicationRequest.min_experience,
        max_experience: applicationRequest.max_experience,
        contract_types: applicationRequest.contract_types || (applicationRequest.contract_type ? [applicationRequest.contract_type] : []),
        mission_duration_months: applicationRequest.mission_duration_months,
        mission_renewable: applicationRequest.mission_renewable || false,
        min_salary: applicationRequest.min_salary,
        max_salary: applicationRequest.max_salary,
        daily_rate_min: applicationRequest.daily_rate_min,
        daily_rate_max: applicationRequest.daily_rate_max,
        location: applicationRequest.location || "",
        country: applicationRequest.country || "France",
        sector: applicationRequest.sector || "",
        work_type: applicationRequest.work_type || "on_site",
        remote_days_per_week: applicationRequest.remote_days_per_week,
        remote_possible: applicationRequest.remote_possible || false,
        languages: Array.from(new Set(
          ((applicationRequest.languages || []) as Array<string | { language?: string }>)
            .map((l) => (typeof l === "string" ? l : l?.language))
            .filter((x): x is string => typeof x === "string" && x.trim() !== ""),
        )),
        soft_skills: (applicationRequest.soft_skills as string[] | undefined) || [],
        benefits: applicationRequest.benefits || "",
        bonuses: applicationRequest.bonuses || "",
        variables: applicationRequest.variables || "",
        priority: applicationRequest.priority || "normal",
        internal_priority: applicationRequest.internal_priority || "medium",
        status: (applicationRequest.status as any) || "in_progress",
        desired_start_date: applicationRequest.desired_start_date?.split("T")[0],
        number_of_profiles: applicationRequest.number_of_profiles || 1,
      });
    } else if (isOpen) {
      setSkillsState([]);
      setSoftSkillsState([]);
      setQuestionsState([]);
      setLanguageLevels({});
      // Étapes par défaut : une nouvelle demande a toujours un workflow concret (personnalisable)
      setWorkflowSteps([
        { name: t("form.defaultWorkflowSteps.proposed"), order: 0 },
        { name: t("form.defaultWorkflowSteps.hrInterview"), order: 1 },
        { name: t("form.defaultWorkflowSteps.clientInterview"), order: 2 },
        { name: t("form.defaultWorkflowSteps.offer"), order: 3 },
      ]);
      setSelectedCountry("France");
      // Réinitialiser le formulaire en mode création
      reset({
        client_id: "",
        manager_id: "",
        title: "",
        description: "",
        required_skills: [],
        min_experience: undefined,
        max_experience: undefined,
        contract_types: [],
        mission_duration_months: undefined,
        mission_renewable: false,
        min_salary: undefined,
        max_salary: undefined,
        daily_rate_min: undefined,
        daily_rate_max: undefined,
        location: "",
        country: "",
        sector: "",
        work_type: "on_site",
        remote_days_per_week: undefined,
        remote_possible: false,
        languages: [],
        soft_skills: [],
        benefits: "",
        bonuses: "",
        variables: "",
        priority: "normal",
        internal_priority: "medium",
        status: "in_progress",
        desired_start_date: undefined,
        number_of_profiles: 1,
      });
      setSelectedCountry("");
    }
  }, [applicationRequest, isOpen, reset]);

  const handleClientChange = (value: string, selectedItem?: Client) => {
    setValue("client_id", value);
    setValue("manager_id", "");
    // Pré-remplir le pays avec celui du client - uniquement en création, pour ne jamais
    // écraser le pays déjà enregistré d'une demande existante en cours d'édition.
    if (!isEditing && selectedItem?.company_country) {
      setValue("country", selectedItem.company_country);
      setSelectedCountry(selectedItem.company_country);
      setValue("location", "");
    }
  };

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    const already = skillsState.some((s) => s.name === trimmed);
    if (!already) {
      const updated = [...skillsState, { name: trimmed, level: 1 }];
      setSkillsState(updated);
      setValue("required_skills", updated as any);
      setSkillInput("");
    }
  };

  const handleRemoveSkill = (nameToRemove: string) => {
    const updated = skillsState.filter((s) => s.name !== nameToRemove);
    setSkillsState(updated);
    setValue("required_skills", updated as any);
  };

  const handleUpdateSkillLevel = (nameToUpdate: string, level: number) => {
    const updated = skillsState.map((s) => s.name === nameToUpdate ? { ...s, level } : s);
    setSkillsState(updated);
    setValue("required_skills", updated as any);
  };

  const handleAddSoftSkill = () => {
    const trimmed = softSkillInput.trim();
    if (!trimmed || softSkillsState.includes(trimmed)) return;
    const updated = [...softSkillsState, trimmed];
    setSoftSkillsState(updated);
    setValue("soft_skills", updated as any);
    setSoftSkillInput("");
  };

  const handleRemoveSoftSkill = (name: string) => {
    const updated = softSkillsState.filter((s) => s !== name);
    setSoftSkillsState(updated);
    setValue("soft_skills", updated as any);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddSkill();
    }
  };

  const handleSoftSkillKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddSoftSkill();
    }
  };

  const toggleLanguage = (lang: string) => {
    if (selectedLanguages.includes(lang)) {
      setValue("languages", selectedLanguages.filter(l => l !== lang));
    } else {
      setValue("languages", [...selectedLanguages, lang]);
      setLanguageLevels((prev) => (prev[lang] ? prev : { ...prev, [lang]: 3 }));
    }
  };

  const getManagerLabel = (manager: Manager) => {
    const fullName = `${manager.firstName} ${manager.lastName}`;
    const position = manager.position ? ` - ${manager.position}` : "";
    return `${fullName}${position}`;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-5xl mx-4 my-4 max-h-[95vh] flex flex-col modal-responsive">
      <div className="flex-shrink-0 p-4 sm:p-6 pb-0 border-b border-gray-100 dark:border-gray-800">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white">
          {isEditing ? t("form.titleEdit") : t("form.titleCreate")}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {isEditing
            ? t("form.subtitleEdit")
            : t("form.subtitleCreate")}
        </p>
      </div>

      <form onSubmit={handleSubmit(
        (data) => onSubmit({
          ...data,
          currency,
          required_skills: skillsState,
          soft_skills: softSkillsState,
          // 1.3 - langues avec niveau (étoiles)
          languages: ((data.languages as string[]) || []).map((l) => ({ language: l, level: languageLevels[l] ?? 3 })),
          // 1.2 - étapes du workflow
          workflow_steps: workflowSteps.filter((s) => s.name.trim()).map((s, i) => ({ name: s.name.trim(), order: i })),
          questions: questionsState.filter((q) => q.question_text.trim()),
        } as any),
        () => {
          // Scroll to first error when validation fails
          setTimeout(() => {
            const firstError = document.querySelector('[class*="text-error-500"]');
            if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 50);
        }
      )} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 custom-scrollbar">
          {serverError && (
            <div className="mb-4 p-3 rounded-lg bg-error-50 border border-error-200 dark:bg-error-500/10 dark:border-error-500/30 text-error-600 dark:text-error-400 text-sm">
              <span className="me-1">⚠️</span>{serverError}
            </div>
          )}
          {Object.keys(errors).length > 0 && (
            <div className="mb-4 p-3 rounded-lg bg-error-50 border border-error-200 dark:bg-error-500/10 dark:border-error-500/30 text-error-700 dark:text-error-400 text-sm">
              {t("form.validationErrors", { count: Object.keys(errors).length })}
            </div>
          )}
          <div className="space-y-8">
            
            {/* Section 1: Informations Générales */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.general")}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <InfiniteSelect<Client>
                    label={<>{t("form.fields.client")} <span className="text-error-500">*</span></>}
                    value={clientId}
                    onChange={handleClientChange}
                    useInfiniteQuery={useGetClientsForSelectInfiniteQuery}
                    itemLabelKey="name"
                    itemValueKey="id"
                    placeholder={t("form.fields.clientPlaceholder")}
                    emptyMessage={t("form.fields.clientEmpty")}
                    error={!!errors.client_id}
                    initialSelectedItems={initialClient}
                  />
                  {errors.client_id && (
                    <p className="mt-1 text-sm text-error-500">{errors.client_id.message}</p>
                  )}
                </div>

                <div>
                  <InfiniteSelect<Manager>
                    label={<>{t("form.fields.manager")} <span className="text-error-500">*</span></>}
                    value={managerId}
                    onChange={(value) => setValue("manager_id", value)}
                    useInfiniteQuery={useGetClientManagersForSelectInfiniteQuery}
                    queryArg={managerQueryArg}
                    itemLabelKey="displayName"
                    itemValueKey="id"
                    placeholder={clientId ? t("form.fields.managerPlaceholder") : t("form.fields.managerPlaceholderNoClient")}
                    emptyMessage={t("form.fields.managerEmpty")}
                    error={!!errors.manager_id}
                    disabled={!clientId}
                    initialSelectedItems={initialManager}
                  />
                  {errors.manager_id && (
                    <p className="mt-1 text-sm text-error-500">{errors.manager_id.message}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <Label>{t("form.fields.title")} <span className="text-error-500">*</span></Label>
                  <Input
                    placeholder={t("form.fields.titlePlaceholder")}
                    {...register("title")}
                    error={!!errors.title}
                  />
                  {errors.title && (
                    <p className="mt-1 text-sm text-error-500">{errors.title.message}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <Label>{t("form.fields.description")} <span className="text-error-500">*</span></Label>
                  <Controller
                    name="description"
                    control={control}
                    render={({ field }) => (
                      <RichTextEditor
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={t("form.fields.descriptionPlaceholder")}
                        error={!!errors.description}
                      />
                    )}
                  />
                  {errors.description && (
                    <p className="mt-1 text-sm text-error-500">{errors.description.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Compétences */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.skills")}
              </h3>
              <div>
                <Label>{t("form.fields.skills")} <span className="text-error-500">*</span></Label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      placeholder={t("form.fields.skillsPlaceholder")}
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      error={!!errors.required_skills}
                    />
                  </div>
                  <Button type="button" onClick={handleAddSkill}>
                    {t("form.fields.addButton")}
                  </Button>
                </div>
                {errors.required_skills && (
                  <p className="mt-1 text-sm text-error-500">{errors.required_skills.message}</p>
                )}
                {requiredSkills.length > 0 && (
                  <div className="mt-3 flex flex-col gap-2">
                    {(requiredSkills as SkillItem[]).map((skill, index) => {
                      const name = getSkillName(skill);
                      const level = typeof skill === "string" ? 1 : skill.level;
                      return (
                        <div
                          key={index}
                          className="inline-flex items-center justify-between gap-3 px-3 py-2 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400 rounded-lg text-sm font-medium"
                        >
                          <span className="truncate">{name}</span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <StarRating
                              value={level}
                              onChange={(v) => handleUpdateSkillLevel(name, v)}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveSkill(name)}
                              className="text-brand-500 hover:text-brand-900 dark:hover:text-brand-300 text-base leading-none"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Section Softskills */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.softSkills")}
              </h3>
              <div>
                <Label>{t("form.fields.softSkillsLabel")}</Label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      placeholder={t("form.fields.softSkillsPlaceholder")}
                      value={softSkillInput}
                      onChange={(e) => setSoftSkillInput(e.target.value)}
                      onKeyDown={handleSoftSkillKeyDown}
                    />
                  </div>
                  <Button type="button" onClick={handleAddSoftSkill}>
                    {t("form.fields.addButton")}
                  </Button>
                </div>
                {softSkills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {softSkills.map((skill, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400 rounded-full text-sm font-medium border border-purple-200 dark:border-purple-500/30"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => handleRemoveSoftSkill(skill)}
                          className="text-purple-500 hover:text-purple-900 dark:hover:text-purple-300 text-base leading-none"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Section 4: Expérience */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.experience")}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Label>{t("form.fields.minExperience")}</Label>
                  <Input
                    type="number"
                    placeholder="3"
                    {...register("min_experience", { valueAsNumber: true })}
                    error={!!errors.min_experience}
                  />
                  {errors.min_experience && (
                    <p className="mt-1 text-sm text-error-500">{errors.min_experience.message}</p>
                  )}
                </div>

                <div>
                  <Label>{t("form.fields.maxExperience")}</Label>
                  <Input
                    type="number"
                    placeholder="7"
                    {...register("max_experience", { valueAsNumber: true })}
                    error={!!errors.max_experience}
                  />
                  {errors.max_experience && (
                    <p className="mt-1 text-sm text-error-500">{errors.max_experience.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 5: Type de Contrat */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.contractType")}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <MultiSelect
                    label={t("form.fields.contractTypes")}
                    options={availableContractTypes.map((type) => ({
                      value: type.name,
                      text: type.name,
                      selected: contractTypes.includes(type.name),
                    }))}
                    defaultSelected={contractTypes}
                    onChange={(selected) => setValue("contract_types", selected, { shouldValidate: true })}
                    placeholder={t("form.fields.contractTypesPlaceholder")}
                  />
                  {errors.contract_types && (
                    <p className="mt-1 text-sm text-error-500">{errors.contract_types.message}</p>
                  )}
                </div>

                {isFreelance && (
                  <>
                    <div>
                      <Label>{t("form.fields.missionDuration")}</Label>
                      <Input
                        type="number"
                        placeholder="6"
                        {...register("mission_duration_months", { valueAsNumber: true })}
                        error={!!errors.mission_duration_months}
                      />
                      {errors.mission_duration_months && (
                        <p className="mt-1 text-sm text-error-500">{errors.mission_duration_months.message}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-8">
                      <input
                        type="checkbox"
                        id="mission_renewable"
                        {...register("mission_renewable")}
                        className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                      />
                      <Label htmlFor="mission_renewable" className="mb-0">
                        {t("form.fields.missionRenewable")}
                      </Label>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Section 6: Avantages et primes */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.benefits")}
              </h3>
              <div className="grid grid-cols-1 gap-5">
                <div>
                  <Label>{t("form.fields.benefitsLabel")}</Label>
                  <TextArea
                    placeholder={t("form.fields.benefitsPlaceholder")}
                    {...register("benefits")}
                    error={!!errors.benefits}
                    rows={2}
                  />
                </div>

                <div>
                  <Label>{t("form.fields.bonusesLabel")}</Label>
                  <TextArea
                    placeholder={t("form.fields.bonusesPlaceholder")}
                    {...register("bonuses")}
                    error={!!errors.bonuses}
                    rows={2}
                  />
                </div>

                <div>
                  <Label>{t("form.fields.variablesLabel")}</Label>
                  <TextArea
                    placeholder={t("form.fields.variablesPlaceholder")}
                    {...register("variables")}
                    error={!!errors.variables}
                    rows={2}
                  />
                </div>
              </div>
            </div>

            {/* Section 7: Budget */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.budget")}
              </h3>

              {/* Sélecteur de devise */}
              <div className="mb-4">
                <Label>{t("form.fields.currency")}</Label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800"
                >
                  <option value="MAD">{t("form.currencyOptions.MAD")}</option>
                  <option value="EUR">{t("form.currencyOptions.EUR")}</option>
                  <option value="USD">{t("form.currencyOptions.USD")}</option>
                  <option value="GBP">{t("form.currencyOptions.GBP")}</option>
                  <option value="TND">{t("form.currencyOptions.TND")}</option>
                  <option value="DZD">{t("form.currencyOptions.DZD")}</option>
                  <option value="AED">{t("form.currencyOptions.AED")}</option>
                  <option value="SAR">{t("form.currencyOptions.SAR")}</option>
                </select>
              </div>

              {hasSalary && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 mb-4">
                  {isFreelance && <div className="sm:col-span-2 text-xs font-semibold text-green-700 dark:text-green-400 uppercase tracking-wide border-b border-green-200 dark:border-green-800 pb-1">{t("form.fields.salaryCdiHeader")}</div>}
                  <div>
                    <Label>{t("form.fields.minSalary", { symbol: currencySymbol })}</Label>
                    <Input
                      type="number"
                      placeholder="45000"
                      {...register("min_salary", { valueAsNumber: true })}
                      error={!!errors.min_salary}
                    />
                    {errors.min_salary && (
                      <p className="mt-1 text-sm text-error-500">{errors.min_salary.message}</p>
                    )}
                  </div>

                  <div>
                    <Label>{t("form.fields.maxSalary", { symbol: currencySymbol })}</Label>
                    <Input
                      type="number"
                      placeholder="55000"
                      {...register("max_salary", { valueAsNumber: true })}
                      error={!!errors.max_salary}
                    />
                    {errors.max_salary && (
                      <p className="mt-1 text-sm text-error-500">{errors.max_salary.message}</p>
                    )}
                  </div>
                </div>
              )}

              {isFreelance && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {hasSalary && <div className="sm:col-span-2 text-xs font-semibold text-purple-700 dark:text-purple-400 uppercase tracking-wide border-b border-purple-200 dark:border-purple-800 pb-1">{t("form.fields.freelanceHeader")}</div>}
                  <div>
                    <Label>{t("form.fields.minDailyRate", { symbol: currencySymbol })}</Label>
                    <Input
                      type="number"
                      placeholder="400"
                      {...register("daily_rate_min", { valueAsNumber: true })}
                      error={!!errors.daily_rate_min}
                    />
                    {errors.daily_rate_min && (
                      <p className="mt-1 text-sm text-error-500">{errors.daily_rate_min.message}</p>
                    )}
                  </div>

                  <div>
                    <Label>{t("form.fields.maxDailyRate", { symbol: currencySymbol })}</Label>
                    <Input
                      type="number"
                      placeholder="600"
                      {...register("daily_rate_max", { valueAsNumber: true })}
                      error={!!errors.daily_rate_max}
                    />
                    {errors.daily_rate_max && (
                      <p className="mt-1 text-sm text-error-500">{errors.daily_rate_max.message}</p>
                    )}
                  </div>
                </div>
              )}

              {!hasSalary && !isFreelance && (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <Label>{t("form.fields.minSalary", { symbol: currencySymbol })}</Label>
                    <Input
                      type="number"
                      placeholder="45000"
                      {...register("min_salary", { valueAsNumber: true })}
                      error={!!errors.min_salary}
                    />
                    {errors.min_salary && (
                      <p className="mt-1 text-sm text-error-500">{errors.min_salary.message}</p>
                    )}
                  </div>

                  <div>
                    <Label>{t("form.fields.maxSalary", { symbol: currencySymbol })}</Label>
                    <Input
                      type="number"
                      placeholder="55000"
                      {...register("max_salary", { valueAsNumber: true })}
                      error={!!errors.max_salary}
                    />
                    {errors.max_salary && (
                      <p className="mt-1 text-sm text-error-500">{errors.max_salary.message}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Section 6: Localisation */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.location")}
              </h3>
              <div className="grid grid-cols-1 gap-5">
                <div>
                  <Label>{t("form.fields.country")} <span className="text-error-500">*</span></Label>
                  <input
                    list="countries-datalist"
                    placeholder={t("form.fields.countryPlaceholder")}
                    autoComplete="off"
                    {...register("country", {
                      onChange: (e) => {
                        setSelectedCountry(e.target.value);
                        setValue("location", "");
                      },
                    })}
                    className={`h-11 w-full rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-none focus:ring-3 bg-white dark:bg-gray-900 dark:text-white/90 ${errors.country ? "border-error-500 focus:ring-error-500/10" : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700"}`}
                  />
                  <datalist id="countries-datalist">
                    {COUNTRIES.map(c => <option key={c} value={c} />)}
                  </datalist>
                  {errors.country && <p className="mt-1 text-sm text-error-500">{errors.country.message}</p>}
                </div>

                <div>
                  <Label>{t("form.fields.city")} <span className="text-error-500">*</span></Label>
                  <input
                    list="cities-datalist"
                    placeholder={t("form.fields.cityPlaceholder")}
                    autoComplete="off"
                    {...register("location")}
                    className={`h-11 w-full rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-none focus:ring-3 bg-white dark:bg-gray-900 dark:text-white/90 ${errors.location ? "border-error-500 focus:ring-error-500/10" : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700"}`}
                  />
                  <datalist id="cities-datalist">
                    {(CITIES_BY_COUNTRY[selectedCountry] || []).map(c => <option key={c} value={c} />)}
                  </datalist>
                  {errors.location && <p className="mt-1 text-sm text-error-500">{errors.location.message}</p>}
                </div>

                <div>
                  <Label>{t("form.fields.sector")}</Label>
                  <input
                    list="sector-datalist"
                    placeholder={t("form.fields.sectorPlaceholder")}
                    autoComplete="off"
                    {...register("sector")}
                    className={`h-11 w-full rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-none focus:ring-3 bg-white dark:bg-gray-900 dark:text-white/90 ${errors.sector ? "border-error-500 focus:ring-error-500/10" : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700"}`}
                  />
                  <datalist id="sector-datalist">
                    <option value="Technologie / IT" />
                    <option value="Industrie" />
                    <option value="Banque / Assurance" />
                    <option value="Commerce / Distribution" />
                    <option value="Santé" />
                    <option value="BTP / Construction" />
                    <option value="Tourisme / Hôtellerie" />
                    <option value="Agroalimentaire" />
                    <option value="Éducation" />
                  </datalist>
                  {errors.sector && <p className="mt-1 text-sm text-error-500">{errors.sector.message}</p>}
                </div>
              </div>
            </div>

            {/* Section 7: Type de Travail */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.workType")}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Label>{t("form.fields.workMode")} <span className="text-error-500">*</span></Label>
                  <select
                    {...register("work_type")}
                    className={`h-11 w-full appearance-none rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90 ${
                      errors.work_type
                        ? "border-error-500 focus:border-error-500 focus:ring-error-500/10"
                        : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700"
                    }`}
                  >
                    <option value="on_site">{t("form.fields.workModeOnSite")}</option>
                    <option value="remote">{t("form.fields.workModeRemote")}</option>
                    <option value="hybrid">{t("form.fields.workModeHybrid")}</option>
                  </select>
                  {errors.work_type && (
                    <p className="mt-1 text-sm text-error-500">{errors.work_type.message}</p>
                  )}
                </div>

                {isHybrid && (
                  <div>
                    <Label>{t("form.fields.remoteDays")} <span className="text-error-500">*</span></Label>
                    <Input
                      type="number"
                      placeholder="2"
                      min="1"
                      max="5"
                      {...register("remote_days_per_week", { valueAsNumber: true })}
                      error={!!errors.remote_days_per_week}
                    />
                    {errors.remote_days_per_week && (
                      <p className="mt-1 text-sm text-error-500">{errors.remote_days_per_week.message}</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Section 8: Langues */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.languages")}
              </h3>
              <div>
                <Label>{t("form.fields.languagesLabel")} <span className="text-error-500">*</span></Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.value}
                      type="button"
                      onClick={() => toggleLanguage(lang.value)}
                      className={`px-4 py-2.5 rounded-lg border text-sm font-medium transition ${
                        selectedLanguages.includes(lang.value)
                          ? "bg-brand-500 text-white border-brand-500"
                          : "bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-brand-300"
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
                {/* 1.3 - Niveau requis par langue (étoiles) */}
                {selectedLanguages.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {selectedLanguages.map((langValue) => {
                      const label = LANGUAGES.find((l) => l.value === langValue)?.label || langValue;
                      return (
                        <div key={langValue} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2">
                          <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
                          <StarRating
                            value={languageLevels[langValue] ?? 3}
                            onChange={(v) => setLanguageLevels((prev) => ({ ...prev, [langValue]: v }))}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
                {errors.languages && (
                  <p className="mt-1 text-sm text-error-500">{errors.languages.message}</p>
                )}
              </div>
            </div>

            {/* Section 8b: Workflow / étapes (1.2) */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.workflow")}
              </h3>
              <WorkflowStepsEditor value={workflowSteps} onChange={setWorkflowSteps} />
            </div>

            {/* Section 8c: Questions personnalisées du formulaire de candidature publique */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
                {t("form.sections.questions")}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                {t("form.questions.hint")}
              </p>
              <div className="space-y-3">
                {questionsState.map((q, index) => (
                  <div key={index} className="flex flex-col sm:flex-row gap-2 items-start sm:items-center p-3 rounded-lg border border-gray-200 dark:border-gray-700">
                    <input
                      type="text"
                      value={q.question_text}
                      onChange={(e) => {
                        const updated = [...questionsState];
                        updated[index] = { ...updated[index], question_text: e.target.value };
                        setQuestionsState(updated);
                      }}
                      placeholder={t("form.questions.textPlaceholder")}
                      className="flex-1 w-full h-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 text-sm text-gray-800 dark:text-white focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10"
                    />
                    <select
                      value={q.answer_type}
                      onChange={(e) => {
                        const updated = [...questionsState];
                        updated[index] = { ...updated[index], answer_type: e.target.value as "number" | "yesno" };
                        setQuestionsState(updated);
                      }}
                      className="h-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 text-sm text-gray-800 dark:text-white focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10"
                    >
                      <option value="number">{t("form.questions.answerTypeNumber")}</option>
                      <option value="yesno">{t("form.questions.answerTypeYesNo")}</option>
                    </select>
                    <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap px-1">
                      <input
                        type="checkbox"
                        checked={q.is_required}
                        onChange={(e) => {
                          const updated = [...questionsState];
                          updated[index] = { ...updated[index], is_required: e.target.checked };
                          setQuestionsState(updated);
                        }}
                        className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                      />
                      {t("form.questions.required")}
                    </label>
                    <button
                      type="button"
                      onClick={() => setQuestionsState(questionsState.filter((_, i) => i !== index))}
                      className="p-2 rounded-lg text-gray-400 hover:text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10 transition-colors flex-shrink-0"
                      title={t("form.questions.remove")}
                    >
                      <Trash2 size={16} strokeWidth={1.8} className="icon-glow" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setQuestionsState([...questionsState, { question_text: "", answer_type: "number", is_required: true }])}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  <Plus size={16} strokeWidth={1.8} className="icon-glow" />
                  {t("form.questions.add")}
                </button>
              </div>
            </div>

            {/* Section 10: Priorité et Statut */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.priorityStatus")}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div>
                  <Label>{t("form.fields.priority")} <span className="text-error-500">*</span></Label>
                  <select
                    {...register("priority")}
                    className={`h-11 w-full appearance-none rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90 ${
                      errors.priority
                        ? "border-error-500 focus:border-error-500 focus:ring-error-500/10"
                        : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700"
                    }`}
                  >
                    <option value="low">{t("form.priorityOptions.low")}</option>
                    <option value="normal">{t("form.priorityOptions.normal")}</option>
                    <option value="high">{t("form.priorityOptions.high")}</option>
                    <option value="urgent">{t("form.priorityOptions.urgent")}</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-400">{t("form.fields.priorityHelp")}</p>
                  {errors.priority && (
                    <p className="mt-1 text-sm text-error-500">{errors.priority.message}</p>
                  )}
                </div>

                <div>
                  <Label>
                    <span className="inline-flex items-center gap-1.5">
                      <Lock size={14} strokeWidth={1.8} />
                      {t("form.fields.internalPriority")}
                    </span>
                  </Label>
                  <select
                    {...register("internal_priority")}
                    className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                  >
                    <option value="critical">{t("form.internalPriorityOptions.critical")}</option>
                    <option value="high">{t("form.internalPriorityOptions.high")}</option>
                    <option value="medium">{t("form.internalPriorityOptions.medium")}</option>
                    <option value="low">{t("form.internalPriorityOptions.low")}</option>
                  </select>
                  <p className="mt-1 text-xs text-gray-400">{t("form.fields.internalPriorityHelp")}</p>
                </div>

                <div>
                  <Label>{t("form.fields.status")}</Label>
                  <select
                    {...register("status")}
                    className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                  >
                    <option value="in_progress">{t("form.statusOptions.in_progress")}</option>
                    <option value="standby">{t("form.statusOptions.standby")}</option>
                    <option value="abandoned">{t("form.statusOptions.abandoned")}</option>
                    <option value="filled">{t("form.statusOptions.filled")}</option>
                    <option value="archived">{t("form.statusOptions.archived")}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 11: Dates et Profils */}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.datesProfiles")}
              </h3>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <Controller
                    name="desired_start_date"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        id="desired_start_date"
                        label={t("form.fields.startDate")}
                        placeholder={t("form.fields.startDatePlaceholder")}
                        defaultDate={field.value || undefined}
                        onChange={(selectedDates) => {
                          if (selectedDates && selectedDates.length > 0) {
                            const date = selectedDates[0];
                            const isoString = date.toISOString().split("T")[0];
                            setValue("desired_start_date", isoString);
                          } else {
                            setValue("desired_start_date", undefined);
                          }
                        }}
                      />
                    )}
                  />
                </div>

                <div>
                  <Label>{t("form.fields.numberOfProfiles")} <span className="text-error-500">*</span></Label>
                  <Input
                    type="number"
                    placeholder="1"
                    min="1"
                    {...register("number_of_profiles", { valueAsNumber: true })}
                    error={!!errors.number_of_profiles}
                  />
                  {errors.number_of_profiles && (
                    <p className="mt-1 text-sm text-error-500">{errors.number_of_profiles.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="p-4 sm:p-6 bg-gray-50 dark:bg-gray-800/30 rounded-xl mt-2">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                {t("form.sections.notes")}
              </h3>
              <div className="space-y-4">
                <div>
                  <Label>{t("form.fields.noteClient")}</Label>
                  <Controller
                    name={"note_client" as any}
                    control={control}
                    render={({ field }) => (
                      <RichTextEditor
                        value={field.value as string}
                        onChange={field.onChange}
                        placeholder={t("form.fields.noteClientPlaceholder")}
                      />
                    )}
                  />
                  <p className="mt-1 text-xs text-gray-400">{t("form.fields.noteClientHelp")}</p>
                </div>
                <div>
                  <Label>{t("form.fields.noteInterne")}</Label>
                  <Controller
                    name={"note_interne" as any}
                    control={control}
                    render={({ field }) => (
                      <RichTextEditor
                        value={field.value as string}
                        onChange={field.onChange}
                        placeholder={t("form.fields.noteInternePlaceholder")}
                      />
                    )}
                  />
                  <p className="mt-1 text-xs text-gray-400">{t("form.fields.noteInterneHelp")}</p>
                </div>
              </div>
            </div>

            {/* Pièces jointes - uniquement en édition (il faut déjà un id pour uploader) */}
            {isEditing && applicationRequest && (
              <div className="p-4 sm:p-6 bg-gray-50 dark:bg-gray-800/30 rounded-xl mt-2">
                <RequestAttachmentsPanel
                  attachments={applicationRequest.attachments || []}
                  onUpload={(file) => uploadRequestAttachment({ id: applicationRequest.id, file }).unwrap()}
                  onDelete={(publicId) => deleteRequestAttachment({ id: applicationRequest.id, publicId }).unwrap()}
                  onDownload={(publicId) => getAttachmentDownloadUrl({ id: applicationRequest.id, publicId }).unwrap()}
                />
              </div>
            )}

          </div>
        </div>

        <div className="flex-shrink-0 flex justify-end gap-3 p-4 sm:p-6 pt-4 border-t border-gray-100 dark:border-gray-800">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            {t("form.buttons.cancel")}
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? t("form.buttons.saving") : isEditing ? t("form.buttons.update") : t("form.buttons.create")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
