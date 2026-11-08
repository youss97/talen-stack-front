// CV Types for TALOPSIA

export interface CvExperience {
  company: string;
  title: string;
  start_date?: string;
  end_date?: string;
  location?: string;
  description?: string;
}

export interface CvFormation {
  institution: string;
  degree: string;
  field?: string;
  start_date?: string;
  end_date?: string;
}

export interface CvCertification {
  name: string;
  organization?: string;
  url?: string;
  // Mois/année : "MM/YYYY"
  issue_date?: string;
  expiration_date?: string;
}

// Rétrocompatibilité : les CV créés avant cette évolution stockent une simple liste de noms.
export type CvCertificationEntry = CvCertification | string;

export enum ContractType {
  CDI = 'CDI',
  CDD = 'CDD',
  FREELANCE = 'FREELANCE',
}

export interface CVDetails {
  experiences?: Array<{
    title?: string;
    company?: string;
    location?: string;
    start_date?: string;
    end_date?: string;
    duration?: string;
    description?: string;
  }>;
  formations?: Array<{
    degree?: string;
    field?: string;
    institution?: string;
    start_date?: string;
    end_date?: string;
  }>;
  technical_skills?: string[];
  soft_skills?: string[];
  languages_detailed?: Array<{
    language: string;
    level: string;
  }>;
  certifications?: string[];
  summary?: string;
  notes?: string;
  stats?: {
    total_experiences?: number;
    total_formations?: number;
    total_skills?: number;
    total_languages?: number;
    total_certifications?: number;
    completeness_score?: number;
  };
}

export interface CV {
  [key: string]: unknown;
  id: string;
  company_id?: string;
  candidate_email?: string;
  candidate_phone?: string;
  linkedin_url?: string;
  portfolio_url?: string;
  candidate_first_name?: string;
  candidate_last_name?: string;
  is_anonymous?: boolean;
  /** Code stable attribué quand le CV est anonymisé (ex. "CV-00008"), affiché pour le RH à titre de repère. */
  anonymous_code?: string;
  /** Libellé affiché au format « Candidat DDMMYY-NN » (rang journalier), calculé à la volée. */
  daily_code?: string | null;
  /** Préréglage enregistré pour le CV anonymisé (sections + modifications) - séparé des champs réels ci-dessous. */
  anonymized_cv_overrides?: { sections?: string[]; overrides?: Record<string, unknown> } | null;
  profile_title?: string;
  skills?: string[];
  additional_skills?: string[];
  languages?: string[];
  total_experience?: number;
  last_education?: string;
  last_position?: string;
  industry_experience?: string;
  specialty?: string;
  location?: string;
  soft_skills?: string[];
  certifications?: CvCertificationEntry[];
  geographic_mobility?: string[];
  contract_type_preferences?: string[];
  remote_preferred?: boolean;
  experiences?: CvExperience[];
  formations?: CvFormation[];
  cv_document?: unknown;
  file_name?: string;
  file_path?: string;
  cloudinary_url?: string;
  file_size?: number;
  mime_type?: string;
  full_information?: {
    name?: string;
    email?: string;
    notes?: string;
    phone?: string | null;
    skills?: string[];
    summary?: string;
    industry?: string;
    education?: string;
    languages?: string[];
    locations?: string[];
    current_position?: string;
    experience_years?: number;
    experiences?: CvExperience[];
    formations?: CvFormation[];
    contract_type_preferences?: string[];
    user_provided_data?: Record<string, unknown>;
  };
  details?: CVDetails;
  status?: "new" | "reviewed" | "shortlisted" | "interviewed" | "hired" | "rejected" | "archived";
  source?: string;
  internal_note?: string;
  created_at?: string;
  updated_at?: string;
  created_by_name?: string;
  responsible_id?: string | null;
  responsible?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  } | null;
}

export interface CreateCVRequest {
  file: File;
  candidate_email?: string;
  candidate_phone?: string;
  linkedin_url?: string;
  portfolio_url?: string;
  candidate_first_name?: string;
  candidate_last_name?: string;
  additional_skills?: string[];
  languages?: string[];
  total_experience?: number;
  last_education?: string;
  last_position?: string;
  industry_experience?: string;
  specialty?: string;
  location?: string;
  soft_skills?: string[];
  certifications?: CvCertification[];
  geographic_mobility?: string[];
  contract_type_preferences?: string[];
  remote_preferred?: boolean;
  status?: string;
  source?: string;
  internal_note?: string;
  experiences?: CvExperience[];
  formations?: CvFormation[];
}

export interface UpdateCVRequest {
  profile_title?: string;
  summary?: string;
  candidate_email?: string;
  candidate_phone?: string;
  linkedin_url?: string;
  portfolio_url?: string;
  candidate_first_name?: string;
  candidate_last_name?: string;
  additional_skills?: string[];
  languages?: string[];
  total_experience?: number;
  last_education?: string;
  last_position?: string;
  industry_experience?: string;
  specialty?: string;
  location?: string;
  soft_skills?: string[];
  certifications?: CvCertification[];
  geographic_mobility?: string[];
  contract_type_preferences?: string[];
  remote_preferred?: boolean;
  status?: string;
  source?: string;
  internal_note?: string;
  experiences?: CvExperience[];
  formations?: CvFormation[];
}

export interface CVPaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  skills?: string;
  min_experience?: number;
  max_experience?: number;
  industry?: string;
  email?: string;
  contract_type?: string;
  specialty?: string;
  responsible_id?: string;
  unassigned?: boolean;
  is_anonymous?: string; // "true" | "false"
  source?: string;
}
