"use client";
import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import RichTextEditor from "@/components/form/RichTextEditor";
import Label from "@/components/form/Label";
import StarRating from "@/components/form/StarRating";
import WorkflowStepsEditor, { type WorkflowStep } from "@/components/applicationRequest/WorkflowStepsEditor";
import { useGetContractTypesQuery } from "@/lib/services/contractTypeApi";
import {
  useUploadManagerRequestAttachmentMutation,
  useDeleteManagerRequestAttachmentMutation,
  useLazyGetManagerRequestAttachmentDownloadUrlQuery,
} from "@/lib/services/clientManagerApi";
import RequestAttachmentsPanel from "@/components/applicationRequest/RequestAttachmentsPanel";

interface SkillWithLevel { name: string; level: number; }

interface ManagerRequestFormData {
  title: string;
  description: string;
  status?: "in_progress" | "standby" | "filled" | "abandoned";
  contract_type: string;
  location: string;
  country: string;
  work_type: "on_site" | "remote" | "hybrid";
  priority: "low" | "normal" | "high" | "urgent";
  min_experience?: number;
  max_experience?: number;
  number_of_profiles: number;
  required_skills: string[];
  soft_skills: string[];
  languages: string[];
  min_salary?: number;
  max_salary?: number;
  daily_rate_min?: number;
  daily_rate_max?: number;
  bonuses?: string;
  benefits?: string;
  variables?: string;
  desired_start_date?: string;
  note_client?: string;
}

interface ManagerRequestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ManagerRequestFormData) => Promise<void>;
  initialData?: {
    id?: string;
    attachments?: import("@/types/applicationRequest").RequestAttachment[];
    title?: string;
    description?: string;
    status?: string;
    contract_type?: string;
    contract_types?: string[];
    location?: string;
    country?: string;
    work_type?: string;
    priority?: string;
    min_experience?: number;
    max_experience?: number;
    number_of_profiles?: number;
    required_skills?: (string | { name: string; level?: number })[];
    languages?: Array<string | { language: string; level?: number }>;
    min_salary?: number;
    max_salary?: number;
    daily_rate_min?: number;
    daily_rate_max?: number;
    bonuses?: string;
    benefits?: string;
    variables?: string;
    desired_start_date?: string;
    note_client?: string;
  } | null;
  isLoading?: boolean;
}

const WORK_TYPE_VALUES = ["on_site", "remote", "hybrid"] as const;

const PRIORITY_VALUES = ["low", "normal", "high", "urgent"] as const;

const LANGUAGES = ["Français", "Anglais", "Arabe", "Espagnol", "Allemand", "Portugais"];

const COUNTRIES = [
  "Maroc",
  "France",
  "Algérie",
  "Tunisie",
  "Sénégal",
  "Côte d'Ivoire",
  "Cameroun",
  "Belgique",
  "Suisse",
  "Canada",
  "Espagne",
  "Italie",
  "Allemagne",
  "Portugal",
  "Pays-Bas",
  "Émirats arabes unis",
  "Qatar",
  "Arabie Saoudite",
];

const CITIES_BY_COUNTRY: Record<string, string[]> = {
  Maroc: [
    "Casablanca",
    "Rabat",
    "Marrakech",
    "Fès",
    "Tanger",
    "Agadir",
    "Meknès",
    "Oujda",
    "Kénitra",
    "Tétouan",
    "Safi",
    "Mohammedia",
    "El Jadida",
    "Beni Mellal",
    "Nador",
    "Settat",
    "Laâyoune",
    "Khouribga",
    "Berkane",
    "Taourirt",
    "Dakhla",
    "Errachidia",
    "Guelmim",
    "Khémisset",
    "Sidi Kacem",
    "Tiznit",
    "Taza",
    "Berrechid",
    "Ouarzazate",
    "Ifrane",
  ],
  France: [
    "Paris",
    "Lyon",
    "Marseille",
    "Toulouse",
    "Nice",
    "Nantes",
    "Bordeaux",
    "Lille",
    "Strasbourg",
    "Rennes",
    "Reims",
    "Grenoble",
    "Montpellier",
    "Dijon",
    "Angers",
  ],
  Algérie: [
    "Alger",
    "Oran",
    "Constantine",
    "Annaba",
    "Blida",
    "Batna",
    "Djelfa",
    "Sétif",
    "Sidi Bel Abbès",
    "Biskra",
  ],
  Tunisie: ["Tunis", "Sfax", "Sousse", "Monastir", "Bizerte", "Gabès", "Ariana", "Gafsa", "Kairouan"],
  Belgique: ["Bruxelles", "Anvers", "Gand", "Liège", "Bruges", "Namur"],
  Suisse: ["Genève", "Zurich", "Bâle", "Lausanne", "Berne"],
  Canada: ["Montréal", "Toronto", "Vancouver", "Calgary", "Ottawa", "Québec"],
  Espagne: ["Madrid", "Barcelone", "Valence", "Séville", "Bilbao", "Malaga"],
  Italie: ["Rome", "Milan", "Naples", "Turin", "Florence", "Bologne"],
  Allemagne: ["Berlin", "Munich", "Hambourg", "Francfort", "Cologne", "Stuttgart"],
  Portugal: ["Lisbonne", "Porto", "Braga", "Coimbra", "Faro"],
};

export default function ManagerRequestFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isLoading = false,
}: ManagerRequestFormModalProps) {
  const t = useTranslations("myRequests.form");
  const isEditing = !!initialData;
  const [uploadManagerRequestAttachment] = useUploadManagerRequestAttachmentMutation();
  const [deleteManagerRequestAttachment] = useDeleteManagerRequestAttachmentMutation();
  const [getAttachmentDownloadUrl] = useLazyGetManagerRequestAttachmentDownloadUrlQuery();
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<SkillWithLevel[]>([]);
  const [softSkillInput, setSoftSkillInput] = useState("");
  const [softSkills, setSoftSkills] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(["Français"]);
  // 1.3 - Niveau (étoiles) par langue sélectionnée
  const [languageLevels, setLanguageLevels] = useState<Record<string, number>>({ "Français": 3 });
  // 1.2 - Étapes du workflow
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStep[]>([]);
  const [selectedCountry, setSelectedCountry] = useState("Maroc");
  const [selectedContractTypes, setSelectedContractTypes] = useState<string[]>(["CDI"]);
  // Liste complète des types de contrat (paramétrés par la société, actifs uniquement) - plutôt
  // qu'une liste figée côté front, qui omettait notamment "Intérim".
  const { data: contractTypesData } = useGetContractTypesQuery({ is_active: true, limit: 100 });
  const CONTRACT_TYPES = contractTypesData?.data?.map((ct) => ct.name) || [];
  const [currency, setCurrency] = useState("MAD");
  const CURRENCY_SYMBOLS: Record<string, string> = { MAD: "MAD", EUR: "€", USD: "$", GBP: "£", TND: "DT", DZD: "DA", AED: "AED", SAR: "SAR" };
  const currencySymbol = CURRENCY_SYMBOLS[currency] || currency;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<ManagerRequestFormData>({
    defaultValues: {
      contract_type: "CDI",
      work_type: "on_site",
      priority: "normal",
      number_of_profiles: 1,
      country: "Maroc",
      location: "",
      bonuses: "",
      benefits: "",
      variables: "",
      desired_start_date: "",
      note_client: "",
    },
  });

  // Initialize from initialData when in edit mode
  useEffect(() => {
    if (isOpen && initialData) {
      const initContractTypes = initialData.contract_types?.length
        ? initialData.contract_types
        : initialData.contract_type
        ? [initialData.contract_type]
        : ["CDI"];
      reset({
        title: initialData.title || "",
        description: initialData.description || "",
        status: (initialData.status as ManagerRequestFormData["status"]) || "in_progress",
        contract_type: initContractTypes[0] || "CDI",
        location: initialData.location || "",
        country: initialData.country || "Maroc",
        work_type: (initialData.work_type as any) || "on_site",
        priority: (initialData.priority as any) || "normal",
        min_experience: initialData.min_experience,
        max_experience: initialData.max_experience,
        number_of_profiles: initialData.number_of_profiles || 1,
        min_salary: initialData.min_salary,
        max_salary: initialData.max_salary,
        daily_rate_min: initialData.daily_rate_min,
        daily_rate_max: initialData.daily_rate_max,
        bonuses: initialData.bonuses || "",
        benefits: initialData.benefits || "",
        variables: initialData.variables || "",
        desired_start_date: initialData.desired_start_date?.split("T")[0] || "",
        note_client: initialData.note_client || "",
      });
      const rawSkills = (initialData.required_skills || []).map(s =>
        typeof s === "string" ? { name: s, level: 1 } : { name: s.name, level: s.level || 1 }
      );
      setSkills(rawSkills);
      setSoftSkills([]);
      // Langues : accepte string[] (ancien format) ou {language, level}[] (1.3)
      const rawLangs = (initialData.languages as Array<string | { language: string; level?: number }> | undefined) || [];
      if (rawLangs.length) {
        const names: string[] = [];
        const levels: Record<string, number> = {};
        rawLangs.forEach((l) => {
          if (typeof l === "string") { names.push(l); levels[l] = 3; }
          else if (l && l.language) { names.push(l.language); levels[l.language] = l.level ?? 3; }
        });
        setSelectedLanguages(names.length ? names : ["Français"]);
        setLanguageLevels(Object.keys(levels).length ? levels : { "Français": 3 });
      } else {
        setSelectedLanguages(["Français"]);
        setLanguageLevels({ "Français": 3 });
      }
      setSelectedCountry(initialData.country || "Maroc");
      setSelectedContractTypes(initContractTypes);
      setCurrency((initialData as any).currency || "MAD");
      setWorkflowSteps(((initialData as any).workflow_steps as WorkflowStep[]) || []);
    } else if (isOpen && !initialData) {
      reset({
        contract_type: "CDI",
        work_type: "on_site",
        priority: "normal",
        number_of_profiles: 1,
        country: "Maroc",
        location: "",
      });
      setSkills([]);
      setSkillInput("");
      setSoftSkills([]);
      setSoftSkillInput("");
      setSelectedLanguages(["Français"]);
      setSelectedCountry("Maroc");
      setSelectedContractTypes(["CDI"]);
      setCurrency("MAD");
      // Étapes par défaut : une nouvelle demande a toujours un workflow concret (personnalisable)
      setWorkflowSteps([
        { name: t("defaultWorkflowSteps.proposed"), order: 0 },
        { name: t("defaultWorkflowSteps.hrInterview"), order: 1 },
        { name: t("defaultWorkflowSteps.clientInterview"), order: 2 },
        { name: t("defaultWorkflowSteps.offer"), order: 3 },
      ]);
    }
  }, [isOpen, initialData]);

  const handleClose = () => {
    reset();
    setSkills([]);
    setSkillInput("");
    setSoftSkills([]);
    setSoftSkillInput("");
    setSelectedLanguages(["Français"]);
    setSelectedCountry("Maroc");
    setSelectedContractTypes(["CDI"]);
    onClose();
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.some((s) => s.name === trimmed)) {
      setSkills((prev) => [...prev, { name: trimmed, level: 1 }]);
      setSkillInput("");
    }
  };

  const removeSkill = (name: string) => setSkills((prev) => prev.filter((s) => s.name !== name));
  const updateSkillLevel = (name: string, level: number) =>
    setSkills((prev) => prev.map((s) => (s.name === name ? { ...s, level } : s)));

  const addSoftSkill = () => {
    const trimmed = softSkillInput.trim();
    if (trimmed && !softSkills.includes(trimmed)) {
      setSoftSkills((prev) => [...prev, trimmed]);
      setSoftSkillInput("");
    }
  };

  const removeSoftSkill = (name: string) => setSoftSkills((prev) => prev.filter((s) => s !== name));

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
    // Initialiser le niveau par défaut à l'ajout
    setLanguageLevels((prev) => (prev[lang] ? prev : { ...prev, [lang]: 3 }));
  };

  const toggleContractType = (type: string) => {
    setSelectedContractTypes((prev) =>
      prev.includes(type)
        ? prev.length > 1 ? prev.filter((t) => t !== type) : prev
        : [...prev, type]
    );
  };

  const showSalary = selectedContractTypes.some((t) => ["CDI", "CDD", "Stage", "Alternance"].includes(t));
  const showTJM = selectedContractTypes.includes("Freelance");

  const handleFormSubmit = async (data: ManagerRequestFormData) => {
    if (skills.length === 0) return;
    await onSubmit({
      ...data,
      contract_type: selectedContractTypes[0] || "CDI",
      contract_types: selectedContractTypes,
      required_skills: skills as any,
      soft_skills: softSkills,
      // 1.3 - langues avec niveau (étoiles)
      languages: (selectedLanguages.length > 0 ? selectedLanguages : ["Français"]).map(
        (l) => ({ language: l, level: languageLevels[l] ?? 3 }),
      ),
      // 1.2 - étapes du workflow (sans les étapes vides)
      workflow_steps: workflowSteps.filter((s) => s.name.trim()).map((s, i) => ({ name: s.name.trim(), order: i })),
      currency,
    } as any);
    handleClose();
  };

  const selectClass = `h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700 dark:focus:border-brand-800`;

  const citiesForCountry = CITIES_BY_COUNTRY[selectedCountry] || [];

  return (
    <Modal isOpen={isOpen} onClose={handleClose} className="max-w-2xl mx-4 my-4 max-h-[95vh] flex flex-col">
      <div className="flex-shrink-0 p-4 sm:p-6 pb-0 border-b border-gray-100 dark:border-gray-800">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white">
          {isEditing ? t("editTitle") : t("createTitle")}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {isEditing ? t("editSubtitle") : t("createSubtitle")}
        </p>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5 custom-scrollbar">

          {/* Statut (uniquement en modification - une nouvelle demande démarre "En cours") */}
          {isEditing && (
            <div>
              <Label>{t("statusLabel")}</Label>
              <select {...register("status")} className={selectClass}>
                <option value="in_progress">{t("statusValues.in_progress")}</option>
                <option value="standby">{t("statusValues.standby")}</option>
                <option value="filled">{t("statusValues.filled")}</option>
                <option value="abandoned">{t("statusValues.abandoned")}</option>
              </select>
              <p className="mt-1 text-xs text-gray-400">{t("statusHint")}</p>
            </div>
          )}

          {/* Titre */}
          <div>
            <Label>{t("titleLabel")} <span className="text-error-500">*</span></Label>
            <Input
              placeholder={t("titlePlaceholder")}
              {...register("title", { required: t("titleRequired") })}
              error={!!errors.title}
            />
            {errors.title && <p className="mt-1 text-sm text-error-500">{errors.title.message}</p>}
          </div>

          {/* Description */}
          <div>
            <Label>{t("descriptionLabel")} <span className="text-error-500">*</span></Label>
            <Controller
              name="description"
              control={control}
              rules={{ required: t("descriptionRequired") }}
              render={({ field }) => (
                <RichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t("descriptionPlaceholder")}
                  error={!!errors.description}
                />
              )}
            />
            {errors.description && <p className="mt-1 text-sm text-error-500">{errors.description.message}</p>}
          </div>

          {/* Compétences requises */}
          <div>
            <Label>{t("skillsLabel")} <span className="text-error-500">*</span></Label>
            <div className="flex gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
                placeholder={t("skillsPlaceholder")}
                className="h-11 flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
              />
              <Button type="button" variant="outline" onClick={addSkill}>{t("add")}</Button>
            </div>
            {skills.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {skills.map((skill) => (
                  <div key={skill.name} className="inline-flex items-center justify-between gap-3 px-3 py-2 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400 rounded-lg text-sm font-medium">
                    <span className="truncate">{skill.name}</span>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StarRating value={skill.level} onChange={(v) => updateSkillLevel(skill.name, v)} />
                      <button type="button" onClick={() => removeSkill(skill.name)} className="text-brand-500 hover:text-brand-900 dark:hover:text-brand-300 text-base leading-none">×</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {skills.length === 0 && (
              <p className="mt-1 text-xs text-gray-400">{t("skillsHint")}</p>
            )}
          </div>

          {/* Softskills */}
          <div>
            <Label>{t("softSkillsLabel")}</Label>
            <div className="flex gap-2">
              <input
                type="text"
                value={softSkillInput}
                onChange={(e) => setSoftSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSoftSkill(); } }}
                placeholder={t("softSkillsPlaceholder")}
                className="h-11 flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
              />
              <Button type="button" variant="outline" onClick={addSoftSkill}>{t("add")}</Button>
            </div>
            {softSkills.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {softSkills.map((skill) => (
                  <span key={skill} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30">
                    {skill}
                    <button type="button" onClick={() => removeSoftSkill(skill)} className="ms-1 text-purple-500 hover:text-purple-700 text-base leading-none">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Types de contrat */}
          <div>
            <Label>{t("contractTypesLabel")} <span className="text-error-500">*</span></Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {CONTRACT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleContractType(type)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    selectedContractTypes.includes(type)
                      ? "bg-brand-500 text-white"
                      : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Budget - même structure que le formulaire entreprise : devise + plage salariale
              et/ou TJM selon le(s) type(s) de contrat sélectionné(s) */}
          {(showSalary || showTJM) && (
            <div>
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t("budgetSection")}</h3>
              <div className="mb-4">
                <Label>{t("currencyLabel")}</Label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={selectClass}>
                  <option value="MAD">{t("currencies.MAD")}</option>
                  <option value="EUR">{t("currencies.EUR")}</option>
                  <option value="USD">{t("currencies.USD")}</option>
                  <option value="GBP">{t("currencies.GBP")}</option>
                  <option value="TND">{t("currencies.TND")}</option>
                  <option value="DZD">{t("currencies.DZD")}</option>
                  <option value="AED">{t("currencies.AED")}</option>
                  <option value="SAR">{t("currencies.SAR")}</option>
                </select>
              </div>
              {showSalary && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-4">
                  <div>
                    <Label>{t("salaryMin", { symbol: currencySymbol })}</Label>
                    <Input type="number" placeholder="0" {...register("min_salary", { valueAsNumber: true, min: 0 })} />
                  </div>
                  <div>
                    <Label>{t("salaryMax", { symbol: currencySymbol })}</Label>
                    <Input type="number" placeholder="0" {...register("max_salary", { valueAsNumber: true, min: 0 })} />
                  </div>
                </div>
              )}
              {showTJM && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label>{t("tjmMin", { symbol: currencySymbol })}</Label>
                    <Input type="number" placeholder="0" {...register("daily_rate_min", { valueAsNumber: true, min: 0 })} />
                  </div>
                  <div>
                    <Label>{t("tjmMax", { symbol: currencySymbol })}</Label>
                    <Input type="number" placeholder="0" {...register("daily_rate_max", { valueAsNumber: true, min: 0 })} />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Mode de travail */}
            <div>
              <Label>{t("workType")} <span className="text-error-500">*</span></Label>
              <select {...register("work_type")} className={selectClass}>
                {WORK_TYPE_VALUES.map((v) => <option key={v} value={v}>{t(`workTypes.${v}`)}</option>)}
              </select>
            </div>

            {/* Pays */}
            <div>
              <Label>{t("country")} <span className="text-error-500">*</span></Label>
              <select
                {...register("country", { required: t("countryRequired") })}
                className={selectClass}
                onChange={(e) => {
                  setValue("country", e.target.value);
                  setSelectedCountry(e.target.value);
                  setValue("location", "");
                }}
              >
                {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              {errors.country && <p className="mt-1 text-sm text-error-500">{errors.country.message}</p>}
            </div>

            {/* Ville */}
            <div>
              <Label>{t("city")} <span className="text-error-500">*</span></Label>
              {citiesForCountry.length > 0 ? (
                <select
                  {...register("location", { required: t("cityRequired") })}
                  className={selectClass}
                >
                  <option value="">{t("citySelectPlaceholder")}</option>
                  {citiesForCountry.map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              ) : (
                <Input
                  placeholder={t("cityPlaceholder")}
                  {...register("location", { required: t("cityRequired") })}
                  error={!!errors.location}
                />
              )}
              {errors.location && <p className="mt-1 text-sm text-error-500">{errors.location.message}</p>}
            </div>

            {/* Expérience min */}
            <div>
              <Label>{t("minExperience")}</Label>
              <Input
                type="number"
                placeholder="0"
                {...register("min_experience", { valueAsNumber: true, min: 0 })}
              />
            </div>

            {/* Expérience max */}
            <div>
              <Label>{t("maxExperience")}</Label>
              <Input
                type="number"
                placeholder="10"
                {...register("max_experience", { valueAsNumber: true, min: 0 })}
              />
            </div>

            {/* Nombre de profils */}
            <div>
              <Label>{t("numberOfProfiles")} <span className="text-error-500">*</span></Label>
              <Input
                type="number"
                placeholder="1"
                {...register("number_of_profiles", { required: true, valueAsNumber: true, min: 1 })}
                error={!!errors.number_of_profiles}
              />
            </div>

            {/* Urgence - visible côté client uniquement (la priorité interne RH reste séparée) */}
            <div>
              <Label>{t("priority")}</Label>
              <select
                className="h-11 w-full appearance-none rounded-lg border border-gray-300 px-4 py-2.5 text-sm shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:bg-gray-900 dark:text-white/90 dark:border-gray-700"
                {...register("priority")}
              >
                <option value="low">{t("priorities.low")}</option>
                <option value="normal">{t("priorities.normal")}</option>
                <option value="high">{t("priorities.high")}</option>
                <option value="urgent">{t("priorities.urgent")}</option>
              </select>
              <p className="mt-1 text-xs text-gray-400">{t("priorityHint")}</p>
            </div>
          </div>

          {/* Langues */}
          <div>
            <Label>{t("languagesLabel")}</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => toggleLanguage(lang)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    selectedLanguages.includes(lang)
                      ? "bg-brand-500 text-white"
                      : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
            {/* 1.3 - Niveau requis par langue (étoiles) */}
            {selectedLanguages.length > 0 && (
              <div className="mt-3 space-y-2">
                {selectedLanguages.map((lang) => (
                  <div key={lang} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2">
                    <span className="text-sm text-gray-700 dark:text-gray-300">{lang}</span>
                    <StarRating
                      value={languageLevels[lang] ?? 3}
                      onChange={(v) => setLanguageLevels((prev) => ({ ...prev, [lang]: v }))}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Workflow / étapes (1.2) */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <WorkflowStepsEditor value={workflowSteps} onChange={setWorkflowSteps} />
          </div>

          {/* Date de début souhaitée */}
          <div>
            <Label>{t("desiredStartDate")}</Label>
            <Input
              type="date"
              {...register("desired_start_date")}
            />
          </div>

          {/* Avantages & Primes */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t("benefitsSection")}</h3>
            <div className="grid grid-cols-1 gap-4">
              <div>
                <Label>{t("benefits")}</Label>
                <TextArea
                  placeholder={t("benefitsPlaceholder")}
                  {...register("benefits")}
                  rows={2}
                />
              </div>
              <div>
                <Label>{t("bonuses")}</Label>
                <TextArea
                  placeholder={t("bonusesPlaceholder")}
                  {...register("bonuses")}
                  rows={2}
                />
              </div>
              <div>
                <Label>{t("variables")}</Label>
                <TextArea
                  placeholder={t("variablesPlaceholder")}
                  {...register("variables")}
                  rows={2}
                />
              </div>
            </div>
          </div>

          {/* Note client */}
          <div>
            <Label>{t("note")}</Label>
            <TextArea
              placeholder={t("notePlaceholder")}
              {...register("note_client")}
              rows={3}
            />
            <p className="mt-1 text-xs text-gray-400">{t("noteHint")}</p>
          </div>

          {/* Pièces jointes - uniquement en édition (il faut déjà un id pour uploader) */}
          {isEditing && initialData?.id && (
            <div>
              <RequestAttachmentsPanel
                translationNamespace="myRequests.form.attachments"
                attachments={initialData.attachments || []}
                onUpload={(file) => uploadManagerRequestAttachment({ id: initialData.id!, file }).unwrap()}
                onDelete={(publicId) => deleteManagerRequestAttachment({ id: initialData.id!, publicId }).unwrap()}
                onDownload={(publicId) => getAttachmentDownloadUrl({ id: initialData.id!, publicId }).unwrap()}
              />
            </div>
          )}
        </div>

        <div className="flex-shrink-0 flex justify-end gap-3 p-4 sm:p-6 pt-4 border-t border-gray-100 dark:border-gray-800">
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={isLoading || skills.length === 0}>
            {isLoading ? t("saving") : isEditing ? t("editSubmit") : t("createSubmit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
