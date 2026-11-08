import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQueryWithReauth";
import type { DashboardStats } from "./statsApi";

export interface PilotageParams {
  startDate?: string;
  endDate?: string;
  companyId?: string;
  clientId?: string;
}

export interface PilotageOverview extends DashboardStats {
  scope: "platform" | "company" | "client";
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface PilotageRecruitment {
  available: boolean;
  requestsCreated?: number;
  requestsFilled?: number;
  avgDaysToFill?: number | null;
  medianDaysToFill?: number | null;
  requestsAbandoned?: number;
  requestsWithoutApplications?: number;
  requestsByStatus?: StatusCount[];
  applicationsPerRequest?: { requestId: string; title: string; applicationsCount: number }[];
  stepTransitions?: { from: string | null; to: string | null; count: number }[];
}

export interface TeamMemberLoad {
  requestsAssigned: number;
  applicationsAssigned: number;
  requestsFilledByCurrentResponsible: number;
  interviewsCompleted: number;
}

export interface PilotageTeam {
  available: boolean;
  personal?: boolean;
  members?: (TeamMemberLoad & { userId: string; name: string })[];
  requestsAssigned?: number;
  applicationsAssigned?: number;
  requestsFilledByCurrentResponsible?: number;
  interviewsCompleted?: number;
}

export interface PilotageClients {
  available: boolean;
  clientsWithActivity?: number;
  byClient?: { clientId: string; name: string; requestsCount: number; activeCount: number; filledCount: number }[];
  top5ClientsConcentrationPercent?: number | null;
}

export interface PilotageCrm {
  available: boolean;
  totalOpenCount?: number;
  totalOpenValue?: number;
  wonCount?: number;
  lostCount?: number;
  conversionRate?: number;
  avgSalesCycleDays?: number;
  totalProspects?: number;
  newProspectsInPeriod?: number;
  activitiesThisMonthCount?: number;
  overdueTasksCount?: number;
  pendingTasksCount?: number;
  dealsWithoutNextAction?: number;
  prospectsWithoutFollowUp30d?: number;
  activityByType?: { type: string; count: number }[];
  topResponsibles?: { name: string; wonCount: number; wonValue: number }[];
}

export interface PilotageAlerts {
  available: boolean;
  requestsOverdue?: number;
  requestsWithoutResponsible?: number;
  requestsWithoutApplications?: number;
  applicationsWithoutRecentAction?: number;
  crmOverdueTasks?: number;
  crmDealsWithoutNextAction?: number;
}

export interface PilotageIntegrations {
  available: boolean;
  byStatus?: StatusCount[];
  trialPeriodsEndingSoon?: number;
  trialSuccessRate?: { validated: number; notValidated: number; denominator: number; ratePercent: number | null };
}

const toQuery = (params?: PilotageParams) => ({
  ...(params?.startDate ? { startDate: params.startDate } : {}),
  ...(params?.endDate ? { endDate: params.endDate } : {}),
  ...(params?.companyId ? { companyId: params.companyId } : {}),
  ...(params?.clientId ? { clientId: params.clientId } : {}),
});

export const pilotageApi = createApi({
  reducerPath: "pilotageApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Pilotage"],
  endpoints: (builder) => ({
    getPilotageOverview: builder.query<PilotageOverview, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/overview", params: toQuery(params ?? undefined) }),
    }),
    getPilotageRecruitment: builder.query<PilotageRecruitment, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/recruitment", params: toQuery(params ?? undefined) }),
    }),
    getPilotageTeam: builder.query<PilotageTeam, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/team", params: toQuery(params ?? undefined) }),
    }),
    getPilotageClients: builder.query<PilotageClients, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/clients", params: toQuery(params ?? undefined) }),
    }),
    getPilotageCrm: builder.query<PilotageCrm, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/crm", params: toQuery(params ?? undefined) }),
    }),
    getPilotageAlerts: builder.query<PilotageAlerts, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/alerts", params: toQuery(params ?? undefined) }),
    }),
    getPilotageIntegrations: builder.query<PilotageIntegrations, PilotageParams | void>({
      query: (params) => ({ url: "/pilotage/integrations", params: toQuery(params ?? undefined) }),
    }),
  }),
});

export const {
  useGetPilotageOverviewQuery,
  useGetPilotageRecruitmentQuery,
  useGetPilotageTeamQuery,
  useGetPilotageClientsQuery,
  useGetPilotageCrmQuery,
  useGetPilotageAlertsQuery,
  useGetPilotageIntegrationsQuery,
} = pilotageApi;
