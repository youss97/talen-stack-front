import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQueryWithReauth";
import type {
  TalopsiaAssessment,
  TalopsiaDimensionRef,
  TalopsiaFacetRef,
  TalopsiaProfileResponse,
  TalopsiaRecruiterReport,
  TalopsiaCandidateReport,
  TalopsiaClientReport,
  TalopsiaJobProfile,
  TalopsiaJobImportance,
} from "@/types/talopsia";

export const talopsiaApi = createApi({
  reducerPath: "talopsiaApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["TalopsiaAssessment", "TalopsiaJobProfile"],
  endpoints: (builder) => ({
    getTalopsiaDimensions: builder.query<TalopsiaDimensionRef[], void>({
      query: () => ({ url: "/talopsia/reference/dimensions", method: "GET" }),
    }),
    getTalopsiaFacets: builder.query<TalopsiaFacetRef[], void>({
      query: () => ({ url: "/talopsia/reference/facets", method: "GET" }),
    }),

    getTalopsiaAssessments: builder.query<TalopsiaAssessment[], void>({
      query: () => ({ url: "/talopsia/assessments", method: "GET" }),
      providesTags: [{ type: "TalopsiaAssessment", id: "LIST" }],
    }),
    getTalopsiaAssessmentById: builder.query<TalopsiaAssessment, string>({
      query: (id) => ({ url: `/talopsia/assessments/${id}`, method: "GET" }),
      providesTags: (_r, _e, id) => [{ type: "TalopsiaAssessment", id }],
    }),
    createTalopsiaAssessment: builder.mutation<
      TalopsiaAssessment,
      { cv_id: string; application_id?: string; recruitment_request_id?: string }
    >({
      query: (body) => ({ url: "/talopsia/assessments", method: "POST", body }),
      invalidatesTags: [{ type: "TalopsiaAssessment", id: "LIST" }],
    }),
    deleteTalopsiaAssessment: builder.mutation<void, string>({
      query: (id) => ({ url: `/talopsia/assessments/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "TalopsiaAssessment", id: "LIST" }],
    }),

    getTalopsiaProfile: builder.query<TalopsiaProfileResponse, string>({
      query: (id) => ({ url: `/talopsia/assessments/${id}/profile`, method: "GET" }),
    }),
    getTalopsiaRecruiterReport: builder.query<TalopsiaRecruiterReport, string>({
      query: (id) => ({ url: `/talopsia/assessments/${id}/report/recruiter`, method: "GET" }),
    }),
    getTalopsiaCandidateReport: builder.query<TalopsiaCandidateReport, string>({
      query: (id) => ({ url: `/talopsia/assessments/${id}/report/candidate`, method: "GET" }),
    }),
    getTalopsiaClientReport: builder.query<TalopsiaClientReport, string>({
      query: (id) => ({ url: `/talopsia/assessments/${id}/report/client`, method: "GET" }),
    }),
    // Portail client : rapport client d'une candidature proposée (manager de la demande) -
    // résolution de l'évaluation TALOPSIA côté backend, jamais exposée côté client en dehors
    // de sa propre candidature (spec §16/§22).
    getTalopsiaClientReportForApplication: builder.query<TalopsiaClientReport, string>({
      query: (applicationId) => ({
        url: `/talopsia/assessments/manager/application/${applicationId}/client-report`,
        method: "GET",
      }),
    }),

    getTalopsiaJobProfile: builder.query<TalopsiaJobProfile, string>({
      query: (requestId) => ({ url: `/recruitment-requests/${requestId}/talopsia-profile`, method: "GET" }),
      providesTags: (_r, _e, id) => [{ type: "TalopsiaJobProfile", id }],
    }),
    setTalopsiaJobProfile: builder.mutation<
      TalopsiaJobProfile,
      { requestId: string; entries: Array<{ dimension_code: string; importance: TalopsiaJobImportance }> }
    >({
      query: ({ requestId, entries }) => ({
        url: `/recruitment-requests/${requestId}/talopsia-profile`,
        method: "POST",
        body: { entries },
      }),
      invalidatesTags: (_r, _e, { requestId }) => [{ type: "TalopsiaJobProfile", id: requestId }],
    }),
  }),
});

export const {
  useGetTalopsiaDimensionsQuery,
  useGetTalopsiaFacetsQuery,
  useGetTalopsiaAssessmentsQuery,
  useGetTalopsiaAssessmentByIdQuery,
  useCreateTalopsiaAssessmentMutation,
  useDeleteTalopsiaAssessmentMutation,
  useGetTalopsiaProfileQuery,
  useGetTalopsiaRecruiterReportQuery,
  useGetTalopsiaCandidateReportQuery,
  useGetTalopsiaClientReportQuery,
  useGetTalopsiaClientReportForApplicationQuery,
  useGetTalopsiaJobProfileQuery,
  useSetTalopsiaJobProfileMutation,
} = talopsiaApi;
