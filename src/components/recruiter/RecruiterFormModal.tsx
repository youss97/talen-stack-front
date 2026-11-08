"use client";
import { Star, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm, Resolver, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import InfiniteSelect from "@/components/form/InfiniteSelect";
import CVInfiniteSelect from "@/components/form/CVInfiniteSelect";
import MultiSelect from "@/components/form/MultiSelect";
import CurrencySelector from "@/components/ui/currency-selector/CurrencySelector";
import DatePicker from "@/components/form/date-picker";
import RichTextEditor from "@/components/form/RichTextEditor";
import CallRecordingField from "./CallRecordingField";
import {
  createRecruiterSchema,
  updateRecruiterSchema,
  type CreateRecruiterFormData,
} from "@/validations/recruiterValidation";
import type { Recruiter, LanguageSkill } from "@/types/recruiter";
import type { ApplicationRequest } from "@/types/applicationRequest";
import type { CV } from "@/types/cv";
import { useGetCVsForSelectInfiniteQuery, useLazyGetCVByIdQuery } from "@/lib/services/cvApi";
import { Copy } from "lucide-react";
import { buildCandidateScorePrompt } from "@/utils/candidateScorePrompt";
import { useGetApplicationRequestsForSelectInfiniteQuery, useLazyGetApplicationRequestByIdQuery } from "@/lib/services/applicationRequestApi";
import { useGetContractTypesQuery } from "@/lib/services/contractTypeApi";
import { useGetApplicationStatusesQuery } from "@/lib/services/applicationStatusApi";

interface RecruiterFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateRecruiterFormData) => void;
  recruiter?: Recruiter | null;
  /** Pré-remplissage depuis une autre candidature ("Dupliquer") : le formulaire affiche les
   * données de `recruiter` mais reste en mode création (schéma de validation + soumission). */
  isDuplicate?: boolean;
  isLoading?: boolean;
  serverError?: string | null;
}

export default function RecruiterFormModal({
  isOpen,
  onClose,
  onSubmit,
  recruiter,
  isDuplicate = false,
  isLoading = false,
  serverError = null,
}: RecruiterFormModalProps) {
  const t = useTranslations("applications.form");
  const tc = useTranslations("common");
  const isEditing = !!recruiter && !isDuplicate;
  const [selectedCV, setSelectedCV] = useState<CV | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<ApplicationRequest | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const [languages, setLanguages] = useState<LanguageSkill[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState("");
  const [showSalaryNotes, setShowSalaryNotes] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const [getCVById] = useLazyGetCVByIdQuery();
  const [getRequestById] = useLazyGetApplicationRequestByIdQuery();

  // Fetch contract types and application statuses
  const { data: contractTypesData } = useGetContractTypesQuery({ 
    page: 1, 
    limit: 100, 
    is_active: true 
  });
  const { data: applicationStatusesData } = useGetApplicationStatusesQuery({ 
    page: 1, 
    limit: 100, 
    is_active: true 
  });

  const contractTypes = contractTypesData?.data || [];
  const applicationStatuses = applicationStatusesData?.data || [];

  const {
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    setError,
    register,
    control,
    formState: { errors },
  } = useForm<CreateRecruiterFormData>({
    resolver: yupResolver(isEditing ? updateRecruiterSchema : createRecruiterSchema) as unknown as Resolver<CreateRecruiterFormData>,
    defaultValues: {
      request_id: "",
      cv_id: "",
      workflow_status: "draft", // Toujours créer en brouillon
      currently_employed: undefined, // Aucun choix par défaut (2.1) - sélection obligatoire à la publication
      current_contract_type: "",
      current_salary: undefined,
      daily_rate: undefined,
      package_rate: undefined,
      salary_expectation: undefined,
      daily_rate_expectation: undefined,
      package_current: "",
      package_desired: "",
      currency: "MAD",
      offer_contract_types: [],
      availability_type: "one_month",
      availability_reason: "",
      availability_days: undefined,
      availability_custom_value: undefined,
      availability_custom_unit: "days",
      availability_negotiable: false,
      languages: [],
      skills: [],
      qualification_report: "",
      recruiter_notes: "",
      recruiter_interview_date: undefined,
      status: "proposed",
      is_anonymized: false,
      salary_confidential: false,
      adjusted_experience: undefined,
    },
  });

  const requestId = watch("request_id");
  const cvId = watch("cv_id");
  const currentlyEmployed = watch("currently_employed");
  const currentContractType = watch("current_contract_type");
  const availabilityType = watch("availability_type");
  const availabilityNegotiable = watch("availability_negotiable");
  // Prétentions : basées sur les types de contrat SOUHAITÉS pour l'offre (offer_contract_types),
  // pas sur le contrat actuel du candidat - CDI souhaité → salaire, Freelance souhaité → TJM,
  // les deux souhaités → les deux affichés (conditions indépendantes, pas d'exclusion mutuelle).
  // Même pattern que ApplicationRequestFormModal.tsx (isFreelance/hasSalary).
  const offerTypes = (watch("offer_contract_types") || []).filter(Boolean) as string[];
  const wantsTjmExpectation = offerTypes.some((v) => v?.toLowerCase() === "freelance");
  // Tant qu'aucun type de contrat n'a encore été choisi pour l'offre, on affiche le salaire
  // par défaut (comportement le plus courant), plutôt que de masquer les deux champs.
  const wantsSalaryExpectation = offerTypes.length === 0 || offerTypes.some((v) => ["CDI", "CDD", "Stage", "Intérim", "Alternance"].includes(v));
  const isAnonymized = watch("is_anonymized");
  const salaryConfidential = watch("salary_confidential");
  const desiredSalaryDeferred = watch("desired_salary_deferred");

  // Préparer les objets initiaux pour les selects
  const initialRequest = recruiter?.request ? [{
    id: recruiter.request.id,
    title: recruiter.request.title,
  }] as ApplicationRequest[] : [] as ApplicationRequest[];

  const initialCV = recruiter?.cv ? [{
    id: recruiter.cv.id,
    candidate_first_name: recruiter.cv.candidate_first_name,
    candidate_last_name: recruiter.cv.candidate_last_name,
    profile_title: recruiter.cv.profile_title,
  }] : [];

  // Load CV details when selected - NO LONGER NEEDED, CV is passed via onChange
  // useEffect(() => {
  //   if (cvId && !isEditing) {
  //     getCVById(cvId).unwrap().then((cv) => {
  //       setSelectedCV(cv);
  //     }).catch(console.error);
  //   }
  // }, [cvId, getCVById, isEditing]);

  // Load Request details when selected - se déclenche uniquement pour une sélection manuelle
  // en création vierge : ni en édition, ni en duplication (où `request_id` est déjà pré-rempli
  // et ne doit pas être écrasé par les valeurs par défaut de la demande).
  useEffect(() => {
    if (requestId && !recruiter) {
      getRequestById(requestId).unwrap().then((request) => {
        setSelectedRequest(request);
        // Auto-fill offer contract types
        if (request.contract_type) {
          setValue("offer_contract_types", [request.contract_type]);
        }
        // Hériter de la devise de la demande (2.3) - reste modifiable par l'utilisateur
        if (request.currency) {
          setValue("currency", request.currency as CreateRecruiterFormData["currency"]);
        }
        // Initialize languages from request - accepte string[] (ancien) ou {language, level}[] (1.3)
        if (request.languages && request.languages.length > 0) {
          const initialLanguages = (request.languages as Array<string | { language: string; level?: number }>).map((lang) =>
            typeof lang === "string"
              ? { language: lang, level: 3 }
              : { language: lang.language, level: lang.level ?? 3 },
          );
          setLanguages(initialLanguages);
          setValue("languages", initialLanguages);
        }
      }).catch(console.error);
    }
  }, [requestId, getRequestById, setValue, recruiter]);

  // Ne réinitialiser le formulaire qu'à l'ouverture de la modale ou au changement de
  // candidature éditée - jamais sur un simple re-render du parent qui repasserait une
  // référence `recruiter` différente pendant que l'utilisateur est en train de saisir
  // (ex: type de contrat "Freelance" silencieusement réinitialisé vers "salaire mensuel").
  const resetKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isOpen) {
      resetKeyRef.current = null;
      return;
    }
    const resetKey = recruiter?.id || "new";
    if (resetKeyRef.current === resetKey) return;
    resetKeyRef.current = resetKey;

    if (recruiter && isOpen) {
      // Ne PAS filtrer les langues ici : une langue existante en base ne doit jamais
      // disparaître silencieusement à l'ouverture du formulaire (elle serait alors perdue
      // définitivement à la sauvegarde suivante, même si l'utilisateur n'y touche pas).
      // Le nettoyage des lignes réellement vides se fait uniquement au submit (handleFormSubmit).
      const existingLanguages = recruiter.languages || [];

      // Mode édition : pré-remplir
      reset({
        request_id: recruiter.request_id || "",
        cv_id: recruiter.cv_id || "",
        workflow_status: recruiter.workflow_status || "draft",
        currently_employed: recruiter.currently_employed || false,
        current_contract_type: recruiter.current_contract_type || "",
        current_salary: recruiter.current_salary,
        daily_rate: recruiter.daily_rate,
        package_rate: recruiter.package_rate,
        salary_expectation: recruiter.salary_expectation,
        daily_rate_expectation: recruiter.daily_rate_expectation,
        expectation_currency: recruiter.expectation_currency || undefined,
        package_current: recruiter.package_current || "",
        package_desired: recruiter.package_desired || "",
        currency: recruiter.currency || "MAD",
        offer_contract_types: recruiter.offer_contract_types || [],
        availability_type: recruiter.availability_type || "one_month",
        availability_reason: recruiter.availability_reason || "",
        availability_days: recruiter.availability_days,
        availability_custom_value: recruiter.availability_custom_value,
        availability_custom_unit: recruiter.availability_custom_unit || "days",
        availability_negotiable: recruiter.availability_negotiable || false,
        languages: existingLanguages,
        skills: recruiter.skills || [],
        qualification_report: recruiter.qualification_report || "",
        qualification_score: recruiter.qualification_score,
        salary_expectation_notes: recruiter.salary_expectation_notes || "",
        recruiter_notes: recruiter.recruiter_notes || "",
        recruiter_interview_date: recruiter.recruiter_interview_date,
        status: recruiter.status || "proposed",
        is_anonymized: recruiter.is_anonymized || false,
        salary_confidential: recruiter.salary_confidential || false,
        desired_salary_deferred: recruiter.desired_salary_deferred || false,
        adjusted_experience: recruiter.adjusted_experience,
      });
      setLanguages(existingLanguages);
      setSkills(recruiter.skills || []);
      setShowSalaryNotes(!!recruiter.salary_expectation_notes);
      if (recruiter.cv) setSelectedCV(recruiter.cv as CV);
      if (recruiter.request) setSelectedRequest(recruiter.request as ApplicationRequest);
    } else if (isOpen) {
      // Mode création : réinitialiser
      reset({
        request_id: "",
        cv_id: "",
        workflow_status: "draft",
        currently_employed: undefined,
        current_contract_type: "",
        current_salary: undefined,
        daily_rate: undefined,
        package_rate: undefined,
        currency: "MAD",
        offer_contract_types: [],
        availability_type: "one_month",
        availability_reason: "",
        availability_days: undefined,
        availability_custom_value: undefined,
        availability_custom_unit: "days",
        availability_negotiable: false,
        languages: [],
        skills: [],
        qualification_report: "",
        qualification_score: undefined,
        salary_expectation_notes: "",
        recruiter_notes: "",
        recruiter_interview_date: undefined,
        status: "proposed",
        is_anonymized: false,
        salary_confidential: false,
        desired_salary_deferred: false,
        adjusted_experience: undefined,
      });
      setLanguages([]);
      setSkills([]);
      setShowSalaryNotes(false);
      setSelectedCV(null);
      setSelectedRequest(null);
    }
  }, [recruiter, isOpen, reset]);

  const handleLanguageChange = (index: number, field: 'language' | 'level', value: string | number) => {
    const newLanguages = [...languages];
    newLanguages[index] = {
      ...newLanguages[index],
      [field]: value
    };
    setLanguages(newLanguages);
    setValue("languages", newLanguages);
  };

  const addLanguage = () => {
    const newLanguages = [...languages, { language: "", level: 3 }];
    setLanguages(newLanguages);
    setValue("languages", newLanguages);
  };

  const removeLanguage = (index: number) => {
    const newLanguages = languages.filter((_, i) => i !== index);
    setLanguages(newLanguages);
    setValue("languages", newLanguages);
  };

  // Libellés des champs (pour le bandeau "champs manquants")
  const FIELD_LABELS: Record<string, string> = {
    request_id: t("fieldLabels.request_id"),
    cv_id: t("fieldLabels.cv_id"),
    currently_employed: t("fieldLabels.currently_employed"),
    current_contract_type: t("fieldLabels.current_contract_type"),
    current_salary: t("fieldLabels.current_salary"),
    daily_rate: t("fieldLabels.daily_rate"),
    package_rate: t("fieldLabels.package_rate"),
    salary_expectation: t("fieldLabels.salary_expectation"),
    daily_rate_expectation: t("fieldLabels.daily_rate_expectation"),
    currency: t("fieldLabels.currency"),
    offer_contract_types: t("fieldLabels.offer_contract_types"),
    availability_type: t("fieldLabels.availability_type"),
    availability_reason: t("fieldLabels.availability_reason"),
    availability_days: t("fieldLabels.availability_days"),
    availability_custom_value: t("fieldLabels.availability_custom_value"),
    availability_custom_unit: t("fieldLabels.availability_custom_unit"),
    adjusted_experience: t("fieldLabels.adjusted_experience"),
    qualification_report: t("fieldLabels.qualification_report"),
    qualification_score: t("fieldLabels.qualification_score"),
    recruiter_interview_date: t("fieldLabels.recruiter_interview_date"),
    status: t("fieldLabels.status"),
    languages: t("fieldLabels.languages"),
  };

  // Ordre d'apparition visuelle des champs dans le formulaire (correspond aux id="rf-field-*"
  // posés sur leur conteneur) - sert à retrouver le PREMIER champ en erreur, pas n'importe lequel.
  const FIELD_ORDER = [
    "request_id", "cv_id", "adjusted_experience", "currently_employed", "current_contract_type",
    "daily_rate", "package_rate", "current_salary", "offer_contract_types",
    "salary_expectation", "daily_rate_expectation", "availability_reason",
    "availability_custom_value", "availability_custom_unit", "recruiter_interview_date",
    "qualification_report", "qualification_score", "status",
  ];

  // Fait défiler le formulaire jusqu'au premier champ en erreur (parmi `fieldKeys`, dans l'ordre
  // d'apparition) et lui donne le focus - plus utile qu'un simple retour en haut du formulaire,
  // qui n'indique pas où se trouve réellement l'erreur.
  const scrollToFirstErrorField = (fieldKeys: string[]) => {
    const target = FIELD_ORDER.find((key) => fieldKeys.includes(key));
    const el = target ? document.getElementById(`rf-field-${target}`) : null;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.querySelector<HTMLElement>("input, select, textarea, button, [tabindex]")?.focus({ preventScroll: true });
    } else {
      // Repli : champ non localisable (ex: hors de FIELD_ORDER) - remonter en haut du formulaire.
      document.querySelector(".custom-scrollbar")?.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Champs requis uniquement à la publication (pas au brouillon) : situation actuelle/salaire,
  // salaire souhaité, type(s) de contrat souhaité(s) et statut. Vérifiés manuellement (plutôt
  // qu'en yup) car ils dépendent du contrat actuel/souhaité affiché, et ne doivent jamais
  // bloquer "Enregistrer brouillon". Retourne la liste des champs en erreur (vide = valide).
  const validatePublishRequiredFields = (): string[] => {
    const values = getValues();
    const failedFields: string[] = [];

    if (values.currently_employed == null) {
      setError("currently_employed", { message: t("fieldRequiredMessage", { field: t("fieldLabels.currently_employed") }) });
      failedFields.push("currently_employed");
    }

    if (!values.salary_confidential) {
      if (values.current_contract_type === "Freelance") {
        if (!values.daily_rate) {
          setError("daily_rate", { message: t("fieldRequiredMessage", { field: t("fieldLabels.daily_rate") }) });
          failedFields.push("daily_rate");
        }
      } else if (values.current_contract_type === "Forfait") {
        if (!values.package_rate) {
          setError("package_rate", { message: t("fieldRequiredMessage", { field: t("fieldLabels.package_rate") }) });
          failedFields.push("package_rate");
        }
      } else if (!values.current_salary) {
        setError("current_salary", { message: t("fieldRequiredMessage", { field: t("fieldLabels.current_salary") }) });
        failedFields.push("current_salary");
      }
    }

    if (!values.desired_salary_deferred) {
      if (wantsSalaryExpectation && !values.salary_expectation) {
        setError("salary_expectation", { message: t("fieldRequiredMessage", { field: t("fieldLabels.salary_expectation") }) });
        failedFields.push("salary_expectation");
      }
      if (wantsTjmExpectation && !values.daily_rate_expectation) {
        setError("daily_rate_expectation", { message: t("fieldRequiredMessage", { field: t("fieldLabels.daily_rate_expectation") }) });
        failedFields.push("daily_rate_expectation");
      }
    }

    if (!values.offer_contract_types || values.offer_contract_types.length === 0) {
      setError("offer_contract_types", { message: t("fieldRequiredMessage", { field: t("fieldLabels.offer_contract_types") }) });
      failedFields.push("offer_contract_types");
    }

    if (!values.status) {
      setError("status", { message: t("fieldRequiredMessage", { field: t("fieldLabels.status") }) });
      failedFields.push("status");
    }

    return failedFields;
  };

  // Bouton "Publier" en type="button" (pas "submit") : la validation des champs requis à la
  // publication est manuelle (voir validatePublishRequiredFields ci-dessus), donc on déclenche
  // nous-mêmes handleSubmit uniquement si elle passe - sinon rien ne se soumet.
  const handlePublishClick = () => {
    setValue("workflow_status", "active");
    const failedFields = validatePublishRequiredFields();
    if (failedFields.length === 0) {
      handleSubmit(handleFormSubmit)();
    } else {
      setMissingFields(failedFields.map((k) => FIELD_LABELS[k] || k));
      scrollToFirstErrorField(failedFields);
    }
  };

  const handleFormSubmit = (data: CreateRecruiterFormData) => {
    setMissingFields([]);
    // Nettoyer les lignes de langue réellement vides (ex: ligne "+" ajoutée puis non remplie)
    // uniquement au moment de l'envoi - ne jamais faire ce filtrage à l'affichage (voir useEffect
    // de pré-remplissage ci-dessus, corrigé pour ne plus perdre de langues existantes en base).
    const cleanedData = {
      ...data,
      languages: (data.languages || []).filter(
        (lang) => lang && lang.language && lang.language.trim() !== ""
      ),
      skills: skills.map((s) => s.trim()).filter(Boolean),
    };
    // Auto-clean: appeler onSubmit puis reset le formulaire
    onSubmit(cleanedData);
    if (!isEditing) {
      // Reset form after successful creation
      reset();
      setSelectedCV(null);
      setSelectedRequest(null);
      setLanguages([]);
    }
  };

  const getAvailabilityLabel = () => {
    if (!selectedCV) return "";
    const type = availabilityType;
    return t.has(`availabilityOptions.${type}`) ? t(`availabilityOptions.${type}`) : "";
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-4xl">
      <div className="p-6 sm:p-8 pb-0">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white">
          {isEditing ? t("editTitle") : t("createTitle")}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {isEditing
            ? t("editSubtitle")
            : t("createSubtitle")}
        </p>
      </div>

      {/* Availability Banner - SUPPRIMÉ selon les règles */}

      {isEditing && !recruiter ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-gray-200 border-t-brand-500 rounded-full animate-spin" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(handleFormSubmit, (formErrors) => {
          // Lister les champs en erreur pour informer l'utilisateur (sinon le bouton "paraît" bloqué)
          const failedFields = Object.keys(formErrors);
          setMissingFields(failedFields.map((k) => FIELD_LABELS[k] || k));
          // Défiler jusqu'au premier champ en erreur (plus utile qu'un simple retour en haut)
          scrollToFirstErrorField(failedFields);
        })}>
          <div className="max-h-[60vh] overflow-y-auto px-6 sm:px-8 py-6 custom-scrollbar">
            <div className="grid grid-cols-1 gap-6">

            {/* Checkbox Anonymiser - en tête du formulaire pour un choix fait dès le départ */}
            <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
              <input
                type="checkbox"
                id="is_anonymized"
                {...register("is_anonymized")}
                className="mt-0.5 w-4 h-4 text-brand-600 border-gray-300 rounded focus:ring-brand-500"
              />
              <div className="flex-1">
                <label htmlFor="is_anonymized" className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                  {t("anonymizeCheckbox")}
                </label>
                <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                  {t("anonymizeHelp")}
                </p>
              </div>
            </div>

            {/* Section 1: Sélection de Base */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t("sections.selection")}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div id="rf-field-request_id">
                  <InfiniteSelect<ApplicationRequest>
                    label={t("offer")}
                    value={requestId}
                    onChange={(value) => setValue("request_id", value)}
                    useInfiniteQuery={useGetApplicationRequestsForSelectInfiniteQuery}
                    itemLabelKey="title"
                    itemValueKey="id"
                    placeholder={t("offerPlaceholder")}
                    emptyMessage={t("noOfferFound")}
                    error={!!errors.request_id}
                    initialSelectedItems={initialRequest}
                  />
                  {errors.request_id && (
                    <p className="mt-1 text-sm text-error-500">
                      {errors.request_id.message}
                    </p>
                  )}
                </div>

                <div id="rf-field-cv_id">
                  <CVInfiniteSelect
                    label={t("cvLabel")}
                    value={cvId}
                    onChange={(value, selectedItem) => {
                      setValue("cv_id", Array.isArray(value) ? value[0] : value);
                      const cv = Array.isArray(selectedItem) ? selectedItem[0] || null : selectedItem || null;
                      setSelectedCV(cv);
                      // Un CV déjà marqué anonyme dans le vivier doit rester anonyme une fois
                      // proposé en candidature - sinon le nom réel finit par fuiter dans les
                      // notifications alors que le recruteur pensait le candidat protégé.
                      // Pré-coché seulement (le recruteur garde la main pour décocher).
                      if (cv && String(cv.is_anonymous) === "true" && !isEditing) {
                        setValue("is_anonymized", true);
                      }
                    }}
                    useInfiniteQuery={useGetCVsForSelectInfiniteQuery}
                    placeholder={t("cvPlaceholder")}
                    emptyMessage={t("noCvFound")}
                    error={!!errors.cv_id}
                    initialSelectedItems={initialCV}
                  />
                  {errors.cv_id && (
                    <p className="mt-1 text-sm text-error-500">
                      {errors.cv_id.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Display CV Experience + Adjusted Experience */}
              {selectedCV && selectedCV.total_experience !== undefined && (
                <div className="space-y-3">
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {t("totalExperience", { years: selectedCV.total_experience })}
                    </p>
                  </div>

                  {/* Champ pour ajuster l'expérience */}
                  <div id="rf-field-adjusted_experience">
                    <Label>{t("adjustedExperienceLabel")}</Label>
                    <input
                      type="number"
                      {...register("adjusted_experience")}
                      placeholder={`${selectedCV.total_experience}`}
                      min="0"
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {t("adjustedExperienceHelp")}
                    </p>
                    {errors.adjusted_experience && (
                      <p className="mt-1 text-sm text-error-500">
                        {errors.adjusted_experience.message}
                      </p>
                    )}
                  </div>
                </div>
              )}
              
              {/* Debug: Show CV state */}
              {selectedCV && !selectedCV.total_experience && (
                <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                  <p className="text-xs text-yellow-700 dark:text-yellow-300">
                    {t("cvSelectedDebug", { name: `${selectedCV.candidate_first_name} ${selectedCV.candidate_last_name}`, email: selectedCV.candidate_email || "" })}
                    <br />
                    <span className="text-yellow-600 dark:text-yellow-400">{t("cvNoExperienceNote")}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Section 2: Situation Actuelle */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t("sections.currentSituation")}
              </h3>

              <div id="rf-field-currently_employed">
                <Label>{t("currentSituationLabel")} <span className="text-error-500">*</span></Label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setValue("currently_employed", true)}
                    className={`flex-1 h-11 rounded-lg text-sm font-medium border-2 transition-all ${
                      currentlyEmployed === true
                        ? "border-brand-400 bg-brand-50 text-brand-700 dark:border-brand-600 dark:bg-brand-900/20 dark:text-brand-300"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800/40 dark:text-gray-400"
                    }`}
                  >
                    {t("currentlyEmployedCheckbox")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setValue("currently_employed", false)}
                    className={`flex-1 h-11 rounded-lg text-sm font-medium border-2 transition-all ${
                      currentlyEmployed === false
                        ? "border-brand-400 bg-brand-50 text-brand-700 dark:border-brand-600 dark:bg-brand-900/20 dark:text-brand-300"
                        : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800/40 dark:text-gray-400"
                    }`}
                  >
                    {t("currentlyWithoutPosition")}
                  </button>
                </div>
              </div>

              <div id="rf-field-current_contract_type">
                <Label>
                  {t("currentContractTypeLabel")} <span className="text-error-500">*</span>
                </Label>
                <select
                  {...register("current_contract_type")}
                  className={`h-11 w-full appearance-none rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90 ${
                    errors.current_contract_type
                      ? "border-error-500 focus:border-error-500 focus:ring-error-500/10"
                      : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700 dark:focus:border-brand-800"
                  }`}
                >
                  <option value="">{t("selectPlaceholder")}</option>
                  {contractTypes.map((type) => (
                    <option key={type.id} value={type.name}>
                      {type.name}
                    </option>
                  ))}
                </select>
                {errors.current_contract_type && (
                  <p className="mt-1 text-sm text-error-500">
                    {errors.current_contract_type.message}
                  </p>
                )}
              </div>
            </div>

            {/* Section 3: Rémunération (Dynamique) */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {currentlyEmployed ? t("sections.remunerationCurrent") : t("sections.remunerationLast")}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentContractType === "Freelance" ? (
                  <div id="rf-field-daily_rate">
                    <Label>{t("dailyRateLabel")} {!salaryConfidential && <span className="text-error-500">*</span>}</Label>
                    <input
                      type="number"
                      {...register("daily_rate")}
                      disabled={salaryConfidential}
                      placeholder={salaryConfidential ? t("confidentialPlaceholder") : "500"}
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:disabled:bg-gray-800"
                    />
                    {errors.daily_rate && <p className="mt-1 text-sm text-error-500">{errors.daily_rate.message}</p>}
                  </div>
                ) : currentContractType === "Forfait" ? (
                  <div id="rf-field-package_rate">
                    <Label>{t("packageLabel")} {!salaryConfidential && <span className="text-error-500">*</span>}</Label>
                    <input
                      type="number"
                      {...register("package_rate")}
                      disabled={salaryConfidential}
                      placeholder={salaryConfidential ? t("confidentialPlaceholder") : "50000"}
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:disabled:bg-gray-800"
                    />
                    {errors.package_rate && <p className="mt-1 text-sm text-error-500">{errors.package_rate.message}</p>}
                  </div>
                ) : (
                  <div id="rf-field-current_salary">
                    <Label>{t("monthlySalaryLabel")} {!salaryConfidential && <span className="text-error-500">*</span>}</Label>
                    <input
                      type="number"
                      {...register("current_salary")}
                      disabled={salaryConfidential}
                      placeholder={salaryConfidential ? t("confidentialPlaceholder") : "45000"}
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:disabled:bg-gray-800"
                    />
                    {errors.current_salary && <p className="mt-1 text-sm text-error-500">{errors.current_salary.message}</p>}
                  </div>
                )}

                <div>
                  <Label>{t("currencyLabel")}</Label>
                  <CurrencySelector
                    value={watch("currency") || "MAD"}
                    onChange={(currencyCode) => setValue("currency", currencyCode)}
                    placeholder={t("currencyPlaceholder")}
                    className="h-11"
                    showPopular={true}
                    showRegions={true}
                  />
                </div>
              </div>

              {/* Salaire confidentiel */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={!!salaryConfidential}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setValue("salary_confidential", v);
                    if (v) {
                      // Effacer les montants : le candidat ne souhaite pas les communiquer
                      setValue("current_salary", undefined);
                      setValue("daily_rate", undefined);
                      setValue("package_rate", undefined);
                    }
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {t("salaryConfidentialCheckbox")}
                </span>
              </label>

              {/* Package actuel (texte libre) */}
              <div>
                <Label>{t("currentPackageLabel")}</Label>
                <input
                  type="text"
                  {...register("package_current")}
                  placeholder={t("currentPackagePlaceholder")}
                  className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                />
              </div>
            </div>

            {/* Section 4: Type de Contrat de l'Offre */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t("sections.desiredContractTypes")} <span className="text-error-500">*</span>
              </h3>

              <div id="rf-field-offer_contract_types">
                <MultiSelect
                  label=""
                  onChange={(value) => setValue("offer_contract_types", value)}
                  options={contractTypes.map((type) => ({
                    value: type.name,
                    text: type.name,
                    selected: (watch("offer_contract_types") || []).includes(type.name),
                  }))}
                  defaultSelected={(watch("offer_contract_types") || []).filter((v): v is string => v !== undefined)}
                />
                {contractTypes.length === 0 && (
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {t("loadingContractTypes")}
                  </p>
                )}
                {errors.offer_contract_types && <p className="mt-1 text-sm text-error-500">{errors.offer_contract_types.message as string}</p>}
              </div>
            </div>

            {/* Section 4bis: Prétentions salariales / souhaitées */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t("sections.desiredExpectations")}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {wantsSalaryExpectation && (
                  <div id="rf-field-salary_expectation">
                    <Label>{t("desiredMonthlySalaryLabel")} {!desiredSalaryDeferred && <span className="text-error-500">*</span>}</Label>
                    <input
                      type="number"
                      {...register("salary_expectation")}
                      disabled={desiredSalaryDeferred}
                      placeholder={desiredSalaryDeferred ? t("deferredPlaceholder") : "50000"}
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:disabled:bg-gray-800"
                    />
                    {errors.salary_expectation && <p className="mt-1 text-sm text-error-500">{errors.salary_expectation.message}</p>}
                  </div>
                )}
                {wantsTjmExpectation && (
                  <div id="rf-field-daily_rate_expectation">
                    <Label>{t("desiredDailyRateLabel")} {!desiredSalaryDeferred && <span className="text-error-500">*</span>}</Label>
                    <input
                      type="number"
                      {...register("daily_rate_expectation")}
                      disabled={desiredSalaryDeferred}
                      placeholder={desiredSalaryDeferred ? t("deferredPlaceholder") : "600"}
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:disabled:bg-gray-800"
                    />
                    {errors.daily_rate_expectation && <p className="mt-1 text-sm text-error-500">{errors.daily_rate_expectation.message}</p>}
                  </div>
                )}
              </div>

              {(wantsSalaryExpectation || wantsTjmExpectation) && !desiredSalaryDeferred && (
                <div className="max-w-xs">
                  <Label>{t("expectationCurrencyLabel")}</Label>
                  <CurrencySelector
                    value={watch("expectation_currency") || watch("currency") || "MAD"}
                    onChange={(currencyCode) => setValue("expectation_currency", currencyCode)}
                    placeholder={t("currencyPlaceholder")}
                    className="h-11"
                    showPopular={true}
                    showRegions={true}
                  />
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t("expectationCurrencyHint")}</p>
                </div>
              )}

              {/* Discuter de la rémunération ultérieurement */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={!!desiredSalaryDeferred}
                  onChange={(e) => {
                    const v = e.target.checked;
                    setValue("desired_salary_deferred", v);
                    if (v) {
                      setValue("salary_expectation", undefined);
                      setValue("daily_rate_expectation", undefined);
                    }
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {t("desiredSalaryDeferredCheckbox")}
                </span>
              </label>

              {/* Package souhaité (texte libre) */}
              <div>
                <Label>{t("desiredPackageLabel")}</Label>
                <input
                  type="text"
                  {...register("package_desired")}
                  placeholder={t("desiredPackagePlaceholder")}
                  className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                />
              </div>

              {/* Précisions sur les prétentions salariales (texte libre, ex: "négociable à 12000 si full remote") */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSalaryNotes}
                  onChange={(e) => {
                    setShowSalaryNotes(e.target.checked);
                    if (!e.target.checked) setValue("salary_expectation_notes", "");
                  }}
                  className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  {t("salaryExpectationNotesCheckbox")}
                </span>
              </label>
              {showSalaryNotes && (
                <div>
                  <input
                    type="text"
                    {...register("salary_expectation_notes")}
                    placeholder={t("salaryExpectationNotesPlaceholder")}
                    className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                  />
                </div>
              )}
            </div>

            {/* Section 5: Disponibilité */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t("sections.availability")}
              </h3>

              <div>
                <Label>
                  {t("availabilityTypeLabel")} <span className="text-error-500">*</span>
                </Label>
                <select
                  {...register("availability_type")}
                  className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                >
                  <option value="immediate">{t("availabilityOptions.immediate")}</option>
                  <option value="one_month">{t("availabilityOptions.one_month")}</option>
                  <option value="two_months">{t("availabilityOptions.two_months")}</option>
                  <option value="three_months">{t("availabilityOptions.three_months")}</option>
                  <option value="other">{t("availabilityOptions.other")}</option>
                </select>
              </div>

              {availabilityType === "immediate" && (
                <div id="rf-field-availability_reason">
                  <Label>
                    {t("immediateReasonLabel")} <span className="text-error-500">*</span>
                  </Label>
                  <input
                    type="text"
                    {...register("availability_reason")}
                    placeholder={t("immediateReasonPlaceholder")}
                    className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                  />
                  {errors.availability_reason && (
                    <p className="mt-1 text-sm text-error-500">
                      {errors.availability_reason.message}
                    </p>
                  )}
                </div>
              )}

              {availabilityType === "other" && (
                <div className="grid grid-cols-2 gap-4">
                  <div id="rf-field-availability_custom_value">
                    <Label>
                      {t("valueLabel")} <span className="text-error-500">*</span>
                    </Label>
                    <input
                      type="number"
                      {...register("availability_custom_value")}
                      placeholder={t("valuePlaceholder")}
                      min="1"
                      className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                    />
                    {errors.availability_custom_value && (
                      <p className="mt-1 text-sm text-error-500">
                        {errors.availability_custom_value.message}
                      </p>
                    )}
                  </div>
                  <div id="rf-field-availability_custom_unit">
                    <Label>
                      {t("unitLabel")} <span className="text-error-500">*</span>
                    </Label>
                    <select
                      {...register("availability_custom_unit")}
                      className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                    >
                      <option value="days">{t("unitDays")}</option>
                      <option value="months">{t("unitMonths")}</option>
                    </select>
                    {errors.availability_custom_unit && (
                      <p className="mt-1 text-sm text-error-500">
                        {errors.availability_custom_unit.message}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Masquer "Disponibilité négociable" si immédiate */}
              {availabilityType !== "immediate" && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="availability_negotiable"
                    {...register("availability_negotiable")}
                    className="w-4 h-4 text-brand-600 border-gray-300 rounded focus:ring-brand-500"
                  />
                  <label htmlFor="availability_negotiable" className="text-sm text-gray-700 dark:text-gray-300">
                    {t("negotiableCheckbox")}
                  </label>
                </div>
              )}

              {availabilityNegotiable && availabilityType !== "immediate" && (
                <div>
                  <Label>{t("optionalReasonLabel")}</Label>
                  <input
                    type="text"
                    {...register("availability_reason")}
                    placeholder={t("optionalReasonPlaceholder")}
                    className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                  />
                </div>
              )}
            </div>

            {/* Section 7: Compte Rendu de Qualification */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                {t("sections.qualification")}
              </h3>

              {/* Date entretien recruteur */}
              <div id="rf-field-recruiter_interview_date">
                <DatePicker
                  id="recruiter_interview_date"
                  label={t("interviewDateLabel")}
                  placeholder={t("interviewDatePlaceholder")}
                  onChange={(dates: Date[], currentDateString: string) => {
                    setValue("recruiter_interview_date", currentDateString);
                  }}
                  defaultDate={watch("recruiter_interview_date") || undefined}
                />
                {errors.recruiter_interview_date && (
                  <p className="mt-1 text-sm text-error-500">
                    {errors.recruiter_interview_date.message}
                  </p>
                )}
              </div>
              
              <div id="rf-field-qualification_report">
                <Label>
                  {t("qualificationReportLabel")} <span className="text-error-500">*</span>
                </Label>
                <Controller
                  name="qualification_report"
                  control={control}
                  render={({ field }) => (
                    <RichTextEditor
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={t("qualificationReportPlaceholder")}
                      error={!!errors.qualification_report}
                    />
                  )}
                />
                {errors.qualification_report && (
                  <p className="mt-1 text-sm text-error-500">
                    {errors.qualification_report.message}
                  </p>
                )}
              </div>

              {/* Enregistrement de l'échange téléphonique - uniquement sur une candidature déjà
                  créée (pas en mode création, il n'y a pas encore d'id à attacher). */}
              {isEditing && recruiter?.id && (
                <CallRecordingField
                  applicationId={recruiter.id}
                  recordingUrl={recruiter.call_recording_url}
                  recordingCreatedAt={recruiter.call_recording_created_at}
                />
              )}

              {/* Compétences évaluées après entretien (facultatif) */}
              <div>
                <Label>{t("skillsLabel")}</Label>
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">{t("skillsHint")}</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={skillDraft}
                    onChange={(e) => setSkillDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const v = skillDraft.trim();
                        if (v && !skills.includes(v)) {
                          const next = [...skills, v];
                          setSkills(next);
                          setValue("skills", next);
                        }
                        setSkillDraft("");
                      }
                    }}
                    placeholder={t("skillsPlaceholder")}
                    className="h-11 flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                  />
                </div>
                {skills.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => {
                            const next = skills.filter((s) => s !== skill);
                            setSkills(next);
                            setValue("skills", next);
                          }}
                          className="text-brand-500 hover:text-brand-700"
                          aria-label={t("removeSkill")}
                        >
                          <X size={12} strokeWidth={2} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Langues (facultatif) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>{t("sections.languages")}</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addLanguage}>
                    {t("addLanguage")}
                  </Button>
                </div>

                {languages.map((lang, index) => (
                  <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                    <div className="flex-1">
                      <input
                        type="text"
                        value={lang.language ?? ""}
                        onChange={(e) => handleLanguageChange(index, 'language', e.target.value)}
                        placeholder={t("languageNamePlaceholder")}
                        className="h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleLanguageChange(index, 'level', star)}
                          className="focus:outline-none"
                        >
                          <Star
                            size={24}
                            strokeWidth={1.8}
                            fill={star <= lang.level ? "currentColor" : "none"}
                            className={`icon-glow ${
                              star <= lang.level
                                ? "text-yellow-400"
                                : "text-gray-300 dark:text-gray-600"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLanguage(index)}
                      className="text-error-500 hover:text-error-600 p-1"
                    >
                      <X size={20} strokeWidth={1.8} className="icon-glow" />
                    </button>
                  </div>
                ))}

                {languages.length === 0 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                    {t("noLanguages")}
                  </p>
                )}
              </div>

              <div id="rf-field-qualification_score">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <Label>{t("qualificationScoreLabel")}</Label>
                  <button
                    type="button"
                    disabled={!selectedCV}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          buildCandidateScorePrompt({
                            cv: selectedCV,
                            request: selectedRequest,
                            adjusted_experience: watch("adjusted_experience"),
                          }),
                        );
                        setPromptCopied(true);
                        setTimeout(() => setPromptCopied(false), 2000);
                      } catch {
                        setPromptCopied(false);
                      }
                    }}
                    title={t("scorePromptButtonTitle")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                  >
                    <Copy size={13} strokeWidth={1.8} className="icon-glow" />
                    {promptCopied ? t("scorePromptCopied") : t("scorePromptButton")}
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={100}
                  {...register("qualification_score")}
                  placeholder="80"
                  className="h-11 w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t("qualificationScoreHint")}</p>
                {errors.qualification_score && (
                  <p className="mt-1 text-sm text-error-500">
                    {errors.qualification_score.message}
                  </p>
                )}
              </div>

              <div id="rf-field-status">
                <Label>{t("applicationStatusLabel")} <span className="text-error-500">*</span></Label>
                <select
                  {...register("status")}
                  className={`w-full h-11 rounded-lg border px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 dark:bg-gray-900 dark:text-white/90 ${
                    errors.status
                      ? "border-error-500 focus:border-error-500 focus:ring-error-500/10"
                      : "border-gray-300 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700"
                  }`}
                >
                  <option value="">{t("selectStatusPlaceholder")}</option>
                  {applicationStatuses.map((status) => (
                    <option key={status.id} value={status.name}>
                      {status.name}
                    </option>
                  ))}
                </select>
                {errors.status && (
                  <p className="mt-1 text-sm text-error-500">
                    {errors.status.message}
                  </p>
                )}
              </div>

              <div>
                <Label>{t("internalNotesLabel")}</Label>
                <textarea
                  {...register("recruiter_notes")}
                  rows={3}
                  placeholder={t("internalNotesPlaceholder")}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 resize-none"
                  style={{ minHeight: '80px' }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = target.scrollHeight + 'px';
                  }}
                />
              </div>
            </div>
          </div>
          </div>

          {serverError && (
            <div className="mx-6 sm:mx-8 mb-3 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
              <AlertTriangle size={14} strokeWidth={1.8} className="me-1 inline-block align-text-bottom" />{serverError}
            </div>
          )}
          {missingFields.length > 0 && (
            <div className="mx-6 sm:mx-8 mb-3 rounded-lg border border-error-200 bg-error-50 px-4 py-3 dark:border-error-500/30 dark:bg-error-500/10">
              <p className="text-sm font-medium text-error-600 dark:text-error-400">
                {t("missingFieldsMessage")}
              </p>
              <ul className="mt-1 list-disc ps-5 text-sm text-error-600 dark:text-error-400">
                {missingFields.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-3 p-6 sm:p-8 pt-0 border-t border-gray-100 dark:border-gray-800">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              {tc("actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              onClick={() => {
                // En mode création, définir le workflow_status à "draft"
                // En mode édition, garder le workflow_status actuel
                if (!isEditing) {
                  setValue("workflow_status", "draft");
                }
              }}
            >
              {isLoading
                ? t("saving")
                : isEditing
                ? tc("actions.edit")
                : t("saveDraft")}
            </Button>
            {!isEditing && (
              <Button
                type="button"
                disabled={isLoading}
                onClick={handlePublishClick}
                className="bg-green-600 hover:bg-green-700"
              >
                {isLoading ? t("publishing") : t("publish")}
              </Button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
