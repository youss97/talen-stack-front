// Recruiter Types for TALOPSIA (Applications/Candidatures)

export type Currency = string; // Accepte tous les codes de devises de la bibliothèque
export type AvailabilityType = 'immediate' | 'less_than_one_month' | 'one_month' | 'two_months' | 'three_months' | 'other';
export type AvailabilityUnit = 'days' | 'months';
export type WorkflowStatus = 'draft' | 'active';

export interface LanguageSkill {
  language: string;
  level: number; // 1-5
}

export interface Recruiter {
  [key: string]: unknown;
  id: string;
  request_id?: string;
  cv_id?: string;
  recruiter_id?: string;
  status: "proposed" | "pending" | "interview" | "qualified" | "accepted" | "rejected" | "withdrawn";
  proposed_at?: string;
  
  // Workflow
  workflow_status?: WorkflowStatus;
  activated_at?: string;
  
  // Situation actuelle
  currently_employed?: boolean;
  current_contract_type?: string;
  
  // Rémunération
  current_salary?: number;
  daily_rate?: number;
  package_rate?: number;
  salary_expectation?: number;
  daily_rate_expectation?: number;
  expectation_currency?: string | null;
  package_current?: string;
  package_desired?: string;
  salary_expectation_notes?: string;
  currency?: Currency;

  // Type de contrat de l'offre
  offer_contract_types?: string[];
  
  // Disponibilité
  availability_type?: AvailabilityType;
  availability_reason?: string;
  availability_days?: number;
  availability_custom_value?: number;
  availability_custom_unit?: AvailabilityUnit;
  availability_negotiable?: boolean;
  
  // Langues
  languages?: LanguageSkill[];
  
  // Qualification
  qualification_report?: string;
  qualification_score?: number;
  // Enregistrement vocal de l'échange téléphonique (RH uniquement, jamais exposé au client) -
  // supprimé automatiquement 7 jours après l'enregistrement.
  call_recording_url?: string | null;
  call_recording_created_at?: string | null;
  recruiter_notes?: string;
  manager_notes?: string;
  client_feedback?: string;
  feedback_date?: string;
  recruiter_interview_date?: string;

  // Anonymisation et ajustements
  is_anonymized?: boolean;
  anonymous_label?: string; // « Candidat DDMMYY-NN » - fourni par le backend pour les candidatures anonymisées
  skills?: string[]; // Compétences évaluées par le recruteur après entretien
  adjusted_experience?: number;
  
  // Visibilité
  hide_current_salary_for_recruiters?: boolean;
  salary_confidential?: boolean;
  desired_salary_deferred?: boolean;
  
  // Workflow (3.2)
  current_step?: string | null;

  // Feedbacks
  feedbacks?: ApplicationFeedback[];

  cv?: {
    id: string;
    anonymous_code?: string;
    candidate_first_name?: string;
    candidate_last_name?: string;
    candidate_email?: string;
    candidate_phone?: string;
    linkedin_url?: string | null;
    portfolio_url?: string | null;
    last_position?: string;
    profile_title?: string;
    total_experience?: number;
    min_experience?: number;
    max_experience?: number;
    last_education?: string;
    specialty?: string;
    industry_experience?: string;
    geographic_mobility?: string[];
    contract_type_preferences?: string[];
    contract_type_other?: string;
    remote_preferred?: boolean;
    experiences?: Array<{ company: string; title: string; start_date?: string; end_date?: string; location?: string; description?: string }>;
    formations?: Array<{ institution: string; degree: string; field?: string; start_date?: string; end_date?: string }>;
    source?: string;
    status?: string;
    skills?: string[];
    languages?: string[];
    file_path?: string;
  };
  request?: {
    id: string;
    title: string;
    reference?: string;
    status?: string;
    contract_type?: string;
    languages?: string[];
    workflow_steps?: Array<{ name: string; order: number }>;
    client?: {
      id: string;
      name: string;
      email?: string;
    };
  };
  recruiter?: {
    id: string;
    email: string;
    first_name?: string;
    last_name?: string;
    position?: string;
    role?: {
      id: string;
      name: string;
      code: string;
    };
    company?: {
      id: string;
      name: string;
    };
  };
  created_at?: string;
  updated_at?: string;
}

export interface CreateRecruiterRequest {
  request_id: string;
  cv_id: string;
  
  // Workflow (default: draft)
  workflow_status?: WorkflowStatus | null;
  
  // Situation actuelle
  currently_employed?: boolean;
  current_contract_type?: string;
  
  // Rémunération
  current_salary?: number | null;
  daily_rate?: number | null;
  package_rate?: number | null;
  currency?: Currency;
  
  // Type de contrat de l'offre
  offer_contract_types?: (string | undefined)[];
  
  // Disponibilité
  availability_type?: AvailabilityType;
  availability_reason?: string | null;
  availability_days?: number | null;
  availability_custom_value?: number | null;
  availability_custom_unit?: AvailabilityUnit | null;
  availability_negotiable?: boolean;
  
  // Langues
  languages?: LanguageSkill[];
  
  // Qualification
  qualification_report?: string;
  qualification_score?: number | null;
  recruiter_notes?: string | null;
  recruiter_interview_date?: string | null;

  // Anonymisation et ajustements
  is_anonymized?: boolean;
  anonymous_label?: string; // « Candidat DDMMYY-NN » - fourni par le backend pour les candidatures anonymisées
  skills?: string[]; // Compétences évaluées par le recruteur après entretien
  adjusted_experience?: number | null;
}

export interface UpdateRecruiterRequest {
  request_id?: string;
  cv_id?: string;
  status?: "proposed" | "pending" | "interview" | "qualified" | "accepted" | "rejected" | "withdrawn";
  
  // Workflow
  workflow_status?: WorkflowStatus | null;
  
  // Situation actuelle
  currently_employed?: boolean;
  current_contract_type?: string;
  
  // Rémunération
  current_salary?: number | null;
  daily_rate?: number | null;
  package_rate?: number | null;
  currency?: Currency;
  
  // Type de contrat de l'offre
  offer_contract_types?: (string | undefined)[];
  
  // Disponibilité
  availability_type?: AvailabilityType;
  availability_reason?: string | null;
  availability_days?: number | null;
  availability_custom_value?: number | null;
  availability_custom_unit?: AvailabilityUnit | null;
  availability_negotiable?: boolean;
  
  // Langues
  languages?: LanguageSkill[];
  
  // Qualification
  qualification_report?: string;
  qualification_score?: number | null;
  recruiter_notes?: string | null;
  recruiter_interview_date?: string | null;

  // Anonymisation et ajustements
  is_anonymized?: boolean;
  anonymous_label?: string; // « Candidat DDMMYY-NN » - fourni par le backend pour les candidatures anonymisées
  skills?: string[]; // Compétences évaluées par le recruteur après entretien
  adjusted_experience?: number | null;
}

export interface RecruiterPaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  request_id?: string;
  recruiter_id?: string;
  client_id?: string;
  cv_id?: string;
  workflow_status?: WorkflowStatus;
  responsible_id?: string;
  unassigned?: boolean;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

export interface ApplicationStatusHistory {
  id: string;
  application_id: string;
  old_status: string | null;
  new_status: string;
  note: string | null;
  changed_at: string;
  changed_by: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role?: {
      id: string;
      name: string;
      code: string;
    };
  };
}

export interface ApplicationFeedback {
  id: string;
  application_id: string;
  title: string;
  description: string;
  step?: string | null;
  audio_url?: string | null;
  created_at: string;
  created_by: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role?: {
      id: string;
      name: string;
      code: string;
    };
  };
}
