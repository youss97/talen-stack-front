"use client";
import { useState, type ComponentType } from "react";
import AnonymizedCvOptionsModal from "./AnonymizedCvOptionsModal";
import { useTranslations } from "next-intl";
import {
  Mail,
  Phone,
  Target,
  GraduationCap,
  Home,
  Info,
  BarChart3,
  NotebookText,
  Briefcase,
  Wrench,
  Lightbulb,
  Globe,
  Award,
  MapPin,
  FileText,
  Pin,
  Check,
  Eye,
  ExternalLink,
  Lock,
  ShieldCheck,
  History,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/badge/Badge";
import type { CV, CvCertificationEntry } from "@/types/cv";
import { openCvInNewTab } from "@/utils/cvView";
import { sanitizeHtml } from "@/utils/sanitizeHtml";
import { useGetRecruitersQuery } from "@/lib/services/recruiterApi";
import { useGetCvHistoryQuery } from "@/lib/services/cvApi";
import { useGetApplicationStatusesQuery } from "@/lib/services/applicationStatusApi";
import { resolveStatusLabel } from "@/utils/applicationStatusLabels";
import { formatDate } from "@/utils/dateFormat";
import { toExternalUrl } from "@/utils/externalUrl";
import Pagination from "@/components/tables/Pagination";
import { useLimitPreference } from "@/hooks/useLimitPreference";
import DataTable from "@/components/tables/DataTable";

interface CVDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  cv: CV | null;
  isLoading?: boolean;
}

// Valeurs vides ou "Non spécifié" (renvoyées par l'extraction IA) : traitées comme absentes.
const PLACEHOLDER_VALUES = ["non spécifié", "non spécifiée", "non specifie", "not specified", "n/a", "-"];
function cleanValue(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return PLACEHOLDER_VALUES.includes(trimmed.toLowerCase()) ? "" : trimmed;
}

// Début + fin : "début - fin" ; fin seule : "fin" (sans tiret) ; début sans fin : "début - En cours".
function formatPeriod(start: unknown, end: unknown, ongoingLabel: string): string {
  const s = cleanValue(start);
  const e = cleanValue(end);
  if (s && e) return `${s} - ${e}`;
  if (e) return e;
  if (s) return `${s} - ${ongoingLabel}`;
  return "";
}

export default function CVDetailModal({
  isOpen,
  onClose,
  cv,
  isLoading = false,
}: CVDetailModalProps) {
  const t = useTranslations("cvs");
  const [isAnonymizedOptionsOpen, setIsAnonymizedOptionsOpen] = useState(false);
  const { data: history = [] } = useGetCvHistoryQuery(cv?.id ?? "", { skip: !isOpen || !cv?.id });
  if (!cv && !isLoading) return null;

  const getStatusLabel = (status?: string) => {
    switch (status) {
      case "new":
      case "reviewed":
      case "shortlisted":
      case "interviewed":
      case "hired":
      case "rejected":
      case "archived":
        return t(`status.${status}`);
      default:
        return status || "-";
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "new":
        return "info";
      case "reviewed":
        return "warning";
      case "shortlisted":
        return "info";
      case "interviewed":
        return "warning";
      case "hired":
        return "success";
      case "rejected":
        return "error";
      case "archived":
        return "light";
      default:
        return "light";
    }
  };

  const fullName = cv ? [cv.candidate_first_name, cv.candidate_last_name]
    .filter(Boolean)
    .join(" ") || t("detailModal.defaultCandidateName") : t("detailModal.defaultTitle");

  // cv.experiences / cv.formations sont les champs live, directement modifiables par le
  // recruteur (formulaire d'édition du CV) - ils doivent toujours prévaloir. cv.details.* est un
  // instantané figé de l'extraction IA initiale (construit uniquement par findAll, absent de
  // findOne) : un ancien snapshot qui, pris en priorité, masquait silencieusement toute date ou
  // info corrigée manuellement après coup. On ne s'y replie donc que si le champ live est vide.
  const fullInfoExtraction = (cv?.full_information as any)?.extraction || {};
  const fullInfoUserData = (cv?.full_information as any)?.user_provided_data || {};
  const effectiveExperiences: any[] = (cv?.experiences as any[])?.length
    ? (cv?.experiences as any[])
    : (cv?.details?.experiences || []);
  const effectiveFormations: any[] = (cv?.formations as any[])?.length
    ? (cv?.formations as any[])
    : (cv?.details?.formations || []);
  // Le résumé saisi manuellement vit dans full_information.summary (à plat) ; celui extrait par
  // l'IA dans full_information.extraction.summary - le champ live doit prévaloir sur le
  // snapshot IA, comme pour experiences/formations ci-dessus.
  const effectiveSummary = (cv?.full_information as any)?.summary || fullInfoExtraction.summary || cv?.details?.summary || null;
  const effectiveTechnicalSkills: string[] = cv?.details?.technical_skills?.length
    ? cv.details.technical_skills
    : (cv?.skills as string[]) || [];
  const effectiveSoftSkills: string[] = cv?.details?.soft_skills || [];
  const effectiveCertifications: CvCertificationEntry[] = cv?.details?.certifications?.length
    ? cv.details.certifications
    : fullInfoExtraction.certifications || [];
  const effectiveNotes = cv?.details?.notes || fullInfoUserData.notes || null;
  const effectiveLanguages: Array<{ language: string; level: string }> =
    cv?.details?.languages_detailed?.length
      ? cv.details.languages_detailed
      : (cv?.languages as string[] || []).map((lang: string) => {
          const match = lang.match(/^(.+?)\s*\((.+?)\)$/);
          if (match) return { language: match[1].trim(), level: match[2].trim() };
          return { language: lang, level: t("detailModal.fallbacks.levelNotSpecified") };
        });

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-4xl mx-4 my-4 max-h-[95vh] flex flex-col modal-responsive">
      {/* ── En-tête ── */}
      <div className="flex-shrink-0 p-5 sm:p-6 border-b" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-start gap-4">
          {/* Avatar initiales */}
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-bold shadow-sm"
            style={{ background: "var(--brand-soft)", color: "var(--brand-deep)" }}
          >
            {fullName.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase() || "?"}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-semibold leading-tight" style={{ color: "var(--text)" }}>{fullName}</h2>
              {cv && (
                <Badge color={getStatusColor(cv.status) as "success" | "error" | "warning" | "info" | "light"} variant="light" size="sm">
                  {getStatusLabel(cv.status)}
                </Badge>
              )}
              {/* Repère interne RH : le code sous lequel ce CV apparaît une fois anonymisé
                  (ex. côté client), pour pouvoir le retrouver même après anonymisation. */}
              {cv?.is_anonymous && cv.daily_code && (
                <Badge color="info" variant="light" size="sm">
                  {cv.daily_code}
                </Badge>
              )}
            </div>
            {(cv?.profile_title || cv?.last_position) && (
              <p className="mt-1 text-sm font-medium" style={{ color: "var(--brand-deep)" }}>
                {cv?.profile_title || cv?.last_position}
              </p>
            )}

            {/* Coordonnées / infos clés - aérées */}
            {cv && (
              <div className="mt-3.5 flex flex-wrap gap-2">
                {cv.candidate_email && <InfoChip icon={Mail} text={cv.candidate_email} />}
                {cv.candidate_phone && <InfoChip icon={Phone} text={cv.candidate_phone} />}
                {toExternalUrl(cv.linkedin_url) && (
                  <a href={toExternalUrl(cv.linkedin_url)!} target="_blank" rel="noopener noreferrer">
                    <InfoChip icon={ExternalLink} text="LinkedIn" />
                  </a>
                )}
                {toExternalUrl(cv.portfolio_url) && (
                  <a href={toExternalUrl(cv.portfolio_url)!} target="_blank" rel="noopener noreferrer">
                    <InfoChip icon={ExternalLink} text={t("detailModal.portfolio")} />
                  </a>
                )}
                {cv.total_experience ? <InfoChip icon={Target} text={t("detailModal.yearsExperience", { years: cv.total_experience })} /> : null}
                {cv.last_education && <InfoChip icon={GraduationCap} text={cv.last_education} />}
                {cv.remote_preferred && <InfoChip icon={Home} text={t("detailModal.remoteWork")} />}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Corps ── */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 sm:py-6 custom-scrollbar" style={{ background: "var(--surface-2)" }}>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-4 border-gray-200 border-t-brand-500 rounded-full animate-spin" />
          </div>
        ) : cv ? (
          <div className="space-y-4">
            {/* Candidatures du talent (aperçu) */}
            {cv.id && <ApplicationsPreviewSection cvId={cv.id} />}

            {/* Infos complémentaires */}
            {(cv.specialty || cv.industry_experience || cv.remote_preferred != null || cv.source) && (
              <Section title={t("detailModal.sections.information")} icon={Info}>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
                  {cv.specialty && <DetailItem label={t("detailModal.fields.specialty")} value={cv.specialty} />}
                  {cv.location && <DetailItem label={t("detailModal.fields.location")} value={cv.location} />}
                  <DetailItem label={t("detailModal.fields.sector")} value={cv.industry_experience || "-"} />
                  <DetailItem label={t("detailModal.fields.remote")} value={cv.remote_preferred ? t("detailModal.fields.remoteOnly") : t("detailModal.fields.no")} />
                  <DetailItem label={t("detailModal.fields.source")} value={cv.source || "-"} />
                  {cv.created_at && <DetailItem label={t("detailModal.fields.createdAt")} value={formatDate(cv.created_at)} />}
                  {cv.updated_at && <DetailItem label={t("detailModal.fields.updatedAt")} value={formatDate(cv.updated_at)} />}
                </div>
              </Section>
            )}

            {/* Historique des écrasements (ré-upload/reconversion sur le même email) */}
            {history.length > 0 && (
              <Section title={t("detailModal.sections.history", { count: history.length })} icon={History}>
                <div className="space-y-3">
                  {history.map((entry) => {
                    const previousCreatorName = entry.previous_creator
                      ? `${entry.previous_creator.first_name ?? ""} ${entry.previous_creator.last_name ?? ""}`.trim() || entry.previous_creator.email || t("detailModal.history.unknownUser")
                      : t("detailModal.history.unknownUser");
                    const changedByName = entry.changed_by
                      ? `${entry.changed_by.first_name ?? ""} ${entry.changed_by.last_name ?? ""}`.trim() || entry.changed_by.email || t("detailModal.history.unknownUser")
                      : t("detailModal.history.automaticUpdate");
                    return (
                      <div key={entry.id} className="rounded-lg border border-gray-200 dark:border-gray-700 p-3 text-sm">
                        <p className="text-xs font-medium" style={{ color: "var(--text-3)" }}>{formatDate(entry.changed_at)}</p>
                        <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1">
                          <DetailItem label={t("detailModal.history.previousSource")} value={entry.previous_source || "-"} />
                          <DetailItem label={t("detailModal.history.previousCreator")} value={previousCreatorName} />
                          <DetailItem label={t("detailModal.history.changedBy")} value={changedByName} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Section>
            )}

            {/* Score de complétude */}
            {cv.details?.stats?.completeness_score && (
              <Section title={t("detailModal.sections.completeness")} icon={BarChart3}>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-brand-500 to-green-500 flex items-center justify-center text-xs font-semibold text-white transition-all duration-300"
                    style={{ width: `${cv.details.stats.completeness_score}%` }}
                  >
                    {cv.details.stats.completeness_score}%
                  </div>
                </div>
              </Section>
            )}

            {/* Résumé professionnel */}
            {effectiveSummary && (
              <Section title={t("detailModal.sections.summary")} icon={NotebookText}>
                <div
                  className="text-sm leading-relaxed [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5"
                  style={{ color: "var(--text)" }}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(effectiveSummary) }}
                />
              </Section>
            )}

            {/* Expériences professionnelles */}
            {effectiveExperiences.length > 0 && (
              <Section
                title={t("detailModal.sections.experiences", { count: cv.details?.stats?.total_experiences || effectiveExperiences.length })}
                icon={Briefcase}
              >
                <div className="space-y-3">
                  {effectiveExperiences.map((exp: any, index: number) => (
                    <div
                      key={index}
                      className="rounded-xl p-4 border-s-4"
                      style={{ background: "var(--surface)", borderInlineStartColor: "var(--brand)", boxShadow: "var(--ds-shadow-card)" }}
                    >
                      <div className="flex justify-between items-start gap-3 mb-1.5">
                        {exp.title && (
                          <h4 className="font-semibold" style={{ color: "var(--text)" }}>
                            {exp.title}
                          </h4>
                        )}
                        {(cleanValue(exp.duration) || formatPeriod(exp.start_date, exp.end_date, t("detailModal.fallbacks.ongoing"))) && (
                          <span className="shrink-0 text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--brand-soft)", color: "var(--brand-deep)" }}>
                            {cleanValue(exp.duration) || formatPeriod(exp.start_date, exp.end_date, t("detailModal.fallbacks.ongoing"))}
                          </span>
                        )}
                      </div>
                      {exp.company && (
                        <p className="text-sm" style={{ color: "var(--text-2)" }}>
                          <strong style={{ color: "var(--text)" }}>{exp.company}</strong>
                          {exp.location && ` · ${exp.location}`}
                        </p>
                      )}
                      {exp.description && (
                        <div
                          className="text-sm mt-2 leading-relaxed [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5"
                          style={{ color: "var(--text-2)" }}
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml(exp.description) }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Formations */}
            {effectiveFormations.length > 0 && (
              <Section
                title={t("detailModal.sections.formations", { count: cv.details?.stats?.total_formations || effectiveFormations.length })}
                icon={GraduationCap}
              >
                <div className="space-y-3">
                  {effectiveFormations.map((form: any, index: number) => (
                    <div
                      key={index}
                      className="rounded-xl p-4 border-s-4"
                      style={{ background: "var(--surface)", borderInlineStartColor: "var(--brand-strong)", boxShadow: "var(--ds-shadow-card)" }}
                    >
                      {cleanValue(form.degree) && (
                        <h4 className="font-semibold mb-0.5" style={{ color: "var(--text)" }}>
                          {cleanValue(form.degree)}
                        </h4>
                      )}
                      {cleanValue(form.field) && (
                        <p className="text-sm" style={{ color: "var(--text-2)" }}>{cleanValue(form.field)}</p>
                      )}
                      {cleanValue(form.institution) && (
                        <p className="text-sm" style={{ color: "var(--text-2)" }}>
                          {cleanValue(form.institution)}
                        </p>
                      )}
                      {formatPeriod(form.start_date, form.end_date, t("detailModal.fallbacks.ongoing")) && (
                        <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
                          {formatPeriod(form.start_date, form.end_date, t("detailModal.fallbacks.ongoing"))}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Compétences techniques */}
            {effectiveTechnicalSkills.length > 0 && (
              <Section title={t("detailModal.sections.technicalSkills", { count: effectiveTechnicalSkills.length })} icon={Wrench}>
                <div className="flex flex-wrap gap-2">
                  {effectiveTechnicalSkills.map((skill: string, index: number) => (
                    <Badge key={index} color="info" variant="light" size="sm">{skill}</Badge>
                  ))}
                </div>
              </Section>
            )}

            {/* Compétences transversales */}
            {effectiveSoftSkills.length > 0 && (
              <Section title={t("detailModal.sections.softSkills", { count: effectiveSoftSkills.length })} icon={Lightbulb}>
                <div className="flex flex-wrap gap-2">
                  {effectiveSoftSkills.map((skill: string, index: number) => (
                    <Badge key={index} color="success" variant="light" size="sm">{skill}</Badge>
                  ))}
                </div>
              </Section>
            )}

            {/* Toutes les compétences (fallback si pas de détails) */}
            {effectiveTechnicalSkills.length === 0 && effectiveSoftSkills.length === 0 && cv.additional_skills && cv.additional_skills.length > 0 && (
              <Section title={t("detailModal.sections.skills", { count: cv.additional_skills.length })} icon={Wrench}>
                <div className="flex flex-wrap gap-2">
                  {cv.additional_skills.map((skill, index) => (
                    <Badge key={index} color="light" variant="solid" size="sm">{skill}</Badge>
                  ))}
                </div>
              </Section>
            )}

            {/* Langues */}
            {effectiveLanguages.length > 0 && (
              <Section title={t("detailModal.sections.languages", { count: cv.details?.stats?.total_languages || effectiveLanguages.length })} icon={Globe}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {effectiveLanguages.map((lang: any, index: number) => (
                    <div
                      key={index}
                      className="flex justify-between items-center rounded-xl px-4 py-2.5"
                      style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
                    >
                      <span className="text-sm font-medium" style={{ color: "var(--text)" }}>{lang.language}</span>
                      <span className="text-xs px-2.5 py-1 rounded-full" style={{ background: "var(--brand-soft)", color: "var(--brand-deep)" }}>
                        {lang.level}
                      </span>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Certifications */}
            {effectiveCertifications.length > 0 && (
              <Section title={t("detailModal.sections.certifications", { count: cv.details?.stats?.total_certifications || effectiveCertifications.length })} icon={Award}>
                <ul className="space-y-2.5">
                  {/* Rétrocompatibilité : les CV créés avant cette évolution stockent une simple chaîne */}
                  {effectiveCertifications.map((cert: CvCertificationEntry, index: number) => {
                    const isStructured = typeof cert !== "string";
                    const name = isStructured ? cert.name : cert;
                    const meta = isStructured
                      ? [cert.organization, [cert.issue_date, cert.expiration_date].filter(Boolean).join(" – ") || null]
                          .filter(Boolean)
                          .join(" • ")
                      : null;
                    return (
                      <li key={index} className="flex items-start gap-2.5 text-sm" style={{ color: "var(--text)" }}>
                        <Check size={15} strokeWidth={2} className="icon-glow mt-0.5 shrink-0" style={{ color: "var(--text-2)" }} />
                        <span>
                          {isStructured && cert.url ? (
                            <a href={cert.url} target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: "var(--brand)" }}>
                              {name}
                            </a>
                          ) : name}
                          {meta && <span className="block text-xs" style={{ color: "var(--text-2)" }}>{meta}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            {/* Mobilité géographique */}
            {cv.geographic_mobility && cv.geographic_mobility.length > 0 && (
              <Section title={t("detailModal.sections.geographicMobility")} icon={MapPin}>
                <div className="flex flex-wrap gap-2">
                  {cv.geographic_mobility.map((loc, i) => (
                    <span key={i} className="text-sm px-3 py-1 rounded-full" style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {loc}
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {/* Types de contrat */}
            {cv.contract_type_preferences && cv.contract_type_preferences.length > 0 && (
              <Section title={t("detailModal.sections.contractTypes")} icon={FileText}>
                <div className="flex flex-wrap gap-2">
                  {cv.contract_type_preferences.map((ct, i) => (
                    <span key={i} className="text-sm px-3 py-1 rounded-full" style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {ct}
                    </span>
                  ))}
                </div>
              </Section>
            )}

            {/* Notes */}
            {effectiveNotes && (
              <Section title={t("detailModal.sections.notes")} icon={Pin}>
                <p
                  className="text-sm leading-relaxed rounded-lg p-3.5"
                  style={{ background: "var(--amber-soft, #FDF6EC)", borderInlineStart: "4px solid var(--amber)", color: "var(--text)" }}
                >
                  {effectiveNotes}
                </p>
              </Section>
            )}

            {/* Note interne (jamais visible par le client) */}
            {cv.internal_note && (
              <Section title={t("detailModal.sections.internalNote")} icon={Lock}>
                <div
                  className="text-sm leading-relaxed rounded-lg p-3.5 break-words [&_ul]:list-disc [&_ul]:ps-5 [&_ol]:list-decimal [&_ol]:ps-5 [&_a]:underline"
                  style={{ background: "var(--surface)", borderInlineStart: "4px solid var(--brand-500, #465fff)", color: "var(--text)" }}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(cv.internal_note) }}
                />
              </Section>
            )}

            {/* Document CV */}
            {cv.file_path && (
              <Section title={t("detailModal.sections.document")} icon={FileText}>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex-1 min-w-[120px] text-sm truncate" style={{ color: "var(--text)" }}>
                    {cv.file_name || t("detailModal.fallbacks.fileName")}
                  </div>
                  <Button variant="outline" size="sm" className="inline-flex items-center gap-1.5" onClick={() => cv.id && openCvInNewTab(cv.id).then((ok) => {
                    if (!ok) alert(t("detailModal.errors.openFailed"));
                  })}>
                    <Eye size={16} strokeWidth={1.8} className="icon-glow" />
                    {t("detailModal.actions.view")}
                  </Button>
                  <Button variant="outline" size="sm" className="inline-flex items-center gap-1.5" onClick={() => setIsAnonymizedOptionsOpen(true)}>
                    <ShieldCheck size={16} strokeWidth={1.8} className="icon-glow" />
                    {t("detailModal.actions.viewAnonymized")}
                  </Button>
                </div>
              </Section>
            )}
          </div>
        ) : null}

        {cv?.id && (
          <AnonymizedCvOptionsModal
            isOpen={isAnonymizedOptionsOpen}
            onClose={() => setIsAnonymizedOptionsOpen(false)}
            cvId={cv.id}
            initialTitle={(cv.profile_title as string) || (cv.last_position as string) || ""}
            initialSummary={String(effectiveSummary || "").replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n").replace(/<li[^>]*>/gi, "- ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim()}
            initialSkills={((cv as any).skills?.length ? (cv as any).skills : effectiveTechnicalSkills) as string[]}
            initialExperiences={effectiveExperiences}
            initialFormations={effectiveFormations}
          />
        )}
      </div>

      <div className="flex-shrink-0 flex justify-end gap-3 p-4 sm:p-5 border-t" style={{ borderColor: "var(--border)" }}>
        <Button variant="outline" onClick={onClose}>
          {t("detailModal.actions.close")}
        </Button>
      </div>
    </Modal>
  );
}

/** Aperçu des candidatures de ce talent (date, poste, client, étape, statut) - § vivier. */
function ApplicationsPreviewSection({ cvId }: { cvId: string }) {
  const t = useTranslations("cvs");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useLimitPreference("cv-detail-applications", 5);
  const { data, isLoading, isFetching } = useGetRecruitersQuery({ cv_id: cvId, page, limit, sortBy: "proposed_at", sortOrder: "DESC" });
  const { data: applicationStatusesData } = useGetApplicationStatusesQuery({ page: 1, limit: 100, is_active: true });
  const applications = data?.data || [];
  const total = data?.pagination?.total ?? applications.length;

  if (isLoading) {
    return (
      <Section title={t("detailModal.sections.applications", { count: 0 })} icon={Briefcase}>
        <div className="flex items-center justify-center py-4">
          <div className="w-5 h-5 border-2 border-gray-200 border-t-brand-500 rounded-full animate-spin" />
        </div>
      </Section>
    );
  }

  if (total === 0) return null;

  return (
    <Section title={t("detailModal.sections.applications", { count: total })} icon={Briefcase}>
      <DataTable
        columns={[
          { key: "proposed_at", header: t("detailModal.applications.date"), sortable: true, render: (v) => (v ? formatDate(String(v)) : "-") },
          { key: "request.title", header: t("detailModal.applications.position"), sortable: true },
          { key: "request.client.name", header: t("detailModal.applications.client"), sortable: true },
          { key: "current_step", header: t("detailModal.applications.step"), sortable: true },
          {
            key: "status",
            header: t("detailModal.applications.status"),
            sortable: true,
            render: (v, row) => (
              <Badge color="light" variant="light" size="sm">
                {resolveStatusLabel(String(v ?? row.status ?? ""), applicationStatusesData?.data || [])}
              </Badge>
            ),
          },
        ]}
        data={applications}
        enableViewToggle={false}
        useActionsMenu={false}
      />
      {data?.pagination && (
        <div className="mt-3">
          <Pagination
            currentPage={page}
            totalPages={data.pagination.totalPages}
            totalItems={total}
            itemsPerPage={limit}
            onPageChange={setPage}
            onItemsPerPageChange={(n) => { setLimit(n); setPage(1); }}
            pageSizeOptions={[5, 10, 20]}
          />
        </div>
      )}
      {isFetching && !isLoading && <p className="mt-2 text-xs" style={{ color: "var(--text-3)" }}>…</p>}
    </Section>
  );
}

/** Carte de section : titre avec pastille icône (monochrome) + contenu aéré. */
function Section({ title, icon: Icon, children }: { title: React.ReactNode; icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string; style?: React.CSSProperties }>; accent?: string; children: React.ReactNode }) {
  return (
    <section
      className="rounded-2xl p-5"
      style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--ds-shadow-card)" }}
    >
      <h3 className="flex items-center gap-2.5 mb-4 text-sm font-semibold" style={{ color: "var(--text)" }}>
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
          style={{ background: "var(--surface-2)" }}
        >
          <Icon size={16} strokeWidth={1.8} className="icon-glow" style={{ color: "var(--text-2)" }} />
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs mb-0.5" style={{ color: "var(--text-3)" }}>{label}</p>
      <p className="text-sm font-medium" style={{ color: "var(--text)" }}>{value}</p>
    </div>
  );
}

function InfoChip({ icon: Icon, text }: { icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>; text: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
      style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-2)" }}
    >
      <Icon size={13} strokeWidth={1.8} className="icon-glow" />
      <span style={{ color: "var(--text)" }}>{text}</span>
    </span>
  );
}
