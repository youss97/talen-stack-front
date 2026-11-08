// TALOPSIA Profile (module "Évaluations") - types partagés front.

export type TalopsiaAssessmentStatus = "pending" | "in_progress" | "completed" | "expired";

export interface TalopsiaAssessment {
  id: string;
  /** Présent uniquement dans la liste (`GET /talopsia/assessments`). */
  candidate_name?: string;
  company_id: string;
  cv_id: string;
  application_id: string | null;
  recruitment_request_id: string | null;
  template_id: string;
  scoring_version: string;
  status: TalopsiaAssessmentStatus;
  token: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
  expires_at: string | null;
}

export interface TalopsiaDimensionRef {
  id: string;
  code: string;
  name: string;
  category: "personality" | "professional_behavior";
  display_order: number;
}

export interface TalopsiaFacetRef {
  id: string;
  dimension_id: string;
  code: string;
  name: string;
  display_order: number;
}

export interface TalopsiaProfileFacet {
  code: string;
  name: string;
  raw_score: number;
  level: number;
  level_label?: string;
}

export interface TalopsiaProfileDimension {
  code: string;
  name: string;
  category: string;
  raw_score: number;
  level: number;
  level_label?: string;
  facets: TalopsiaProfileFacet[];
}

export interface TalopsiaProfileResponse {
  assessment: TalopsiaAssessment;
  dimensions: TalopsiaProfileDimension[];
}

export interface TalopsiaPatternResult {
  code: string;
  label: string;
  matched: boolean;
  dimension_count: number;
}

export interface TalopsiaAlignmentEntry {
  dimension_code: string;
  dimension_name: string;
  importance: number;
  candidate_level: number;
  alignment: "very_aligned" | "aligned" | "partially_aligned" | "to_review";
}

export interface TalopsiaRecruiterReport {
  status: TalopsiaAssessmentStatus;
  scoring_version: string;
  completed_at: string | null;
  dimensions: TalopsiaProfileDimension[];
  patterns: { all: TalopsiaPatternResult[]; principal: TalopsiaPatternResult[] };
  alignment: TalopsiaAlignmentEntry[];
  interview_topics: string[];
}

export interface TalopsiaCandidateReport {
  dimensions: Array<{ code: string; name: string; level: number; level_label: string }>;
  note: string;
}

export interface TalopsiaClientReport {
  available: boolean;
  highlights: string[];
  alignment: Array<{ dimension_name: string; alignment: string }>;
  interview_topics: string[];
}

export type TalopsiaJobImportance = 0 | 1 | 2 | 3 | 4;

export interface TalopsiaJobProfileEntry {
  dimension_code: string;
  name: string;
  category: string;
  display_order: number;
  importance: TalopsiaJobImportance;
}

export interface TalopsiaJobProfile {
  recruitment_request_id: string;
  configured: boolean;
  entries: TalopsiaJobProfileEntry[];
}

// ---- Parcours public candidat ----

export interface PublicLikertItem {
  id: string;
  code: string;
  text: string;
}

export interface PublicForcedChoiceBlock {
  id: string;
  code: string;
  text_a: string;
  text_b: string;
}

export interface PublicTalopsiaAssessment {
  status: TalopsiaAssessmentStatus;
  candidate_first_name: string;
  likert_items: PublicLikertItem[];
  forced_choice_blocks: PublicForcedChoiceBlock[];
  likert_progress: Array<{ question_id: string; value: number }>;
  forced_choice_progress: Array<{ block_id: string; choice: "A" | "B" }>;
}
