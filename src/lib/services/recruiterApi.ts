import { createApi } from "@reduxjs/toolkit/query/react";
import type {
  Recruiter,
  CreateRecruiterRequest,
  UpdateRecruiterRequest,
  RecruiterPaginationParams,
  ApplicationStatusHistory,
  ApplicationFeedback,
} from "@/types/recruiter";
import { baseQueryWithReauth } from "./baseQueryWithReauth";

interface RecruiterPaginatedResponse {
  data: Recruiter[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const recruiterApi = createApi({
  reducerPath: "recruiterApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Recruiter"],
  endpoints: (builder) => ({
    // GET /applications - Get all applications with pagination
    getRecruiters: builder.query<RecruiterPaginatedResponse, RecruiterPaginationParams>({
      query: (params) => ({
        url: "/applications",
        method: "GET",
        params: {
          page: params.page || 1,
          limit: params.limit || 10,
          ...(params.search && { search: params.search }),
          ...(params.status && { status: params.status }),
          ...(params.workflow_status && { workflow_status: params.workflow_status }),
          ...(params.client_id && { client_id: params.client_id }),
          ...(params.cv_id && { cv_id: params.cv_id }),
          ...(params.request_id && { request_id: params.request_id }),
          ...(params.recruiter_id && { recruiter_id: params.recruiter_id }),
          ...(params.responsible_id && { responsible_id: params.responsible_id }),
          ...(params.unassigned && { unassigned: true }),
          ...(params.sortBy && { sortBy: params.sortBy }),
          ...(params.sortOrder && { sortOrder: params.sortOrder }),
        },
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({
                type: "Recruiter" as const,
                id,
              })),
              { type: "Recruiter", id: "LIST" },
            ]
          : [{ type: "Recruiter", id: "LIST" }],
    }),

    // GET /applications/:id - Get application by ID
    getRecruiterById: builder.query<Recruiter, string>({
      query: (id) => ({
        url: `/applications/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Recruiter", id }],
    }),

    // POST /applications - Create a new application
    createRecruiter: builder.mutation<Recruiter, CreateRecruiterRequest>({
      query: (body) => ({
        url: "/applications",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Recruiter", id: "LIST" }],
    }),

    // PATCH /applications/:id - Update an application
    updateRecruiter: builder.mutation<Recruiter, { id: string; data: UpdateRecruiterRequest }>({
      query: ({ id, data }) => ({
        url: `/applications/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Recruiter", id },
        { type: "Recruiter", id: "LIST" },
      ],
    }),

    // PATCH /applications/:id - Assigner à un recruteur
    assignApplication: builder.mutation<Recruiter, { id: string; recruiter_id: string }>({
      query: ({ id, recruiter_id }) => ({
        url: `/applications/${id}`,
        method: "PATCH",
        body: { recruiter_id },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Recruiter", id },
        { type: "Recruiter", id: "LIST" },
      ],
    }),

    // DELETE /applications/:id - Delete an application
    deleteRecruiter: builder.mutation<void, string>({
      query: (id) => ({
        url: `/applications/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Recruiter", id: "LIST" }],
    }),

    // POST /applications/:id/change-status - Change application status
    changeApplicationStatus: builder.mutation<
      Recruiter,
      { id: string; new_status: string; note?: string }
    >({
      query: ({ id, new_status, note }) => ({
        url: `/applications/${id}/change-status`,
        method: "POST",
        body: { new_status, note },
      }),
      // Mise à jour optimiste du cache
      async onQueryStarted({ id, new_status }, { dispatch, queryFulfilled }) {
        // Mise à jour optimiste du cache pour getRecruiterById
        const patchResult = dispatch(
          recruiterApi.util.updateQueryData('getRecruiterById', id, (draft) => {
            if (draft) {
              draft.status = new_status as Recruiter['status'];
            }
          })
        );

        try {
          await queryFulfilled;
        } catch {
          // En cas d'erreur, annuler les mises à jour optimistes
          patchResult.undo();
        }
      },
      invalidatesTags: (result, error, { id }) => [
        { type: "Recruiter", id },
        { type: "Recruiter", id: "LIST" },
      ],
    }),

    // GET /applications/:id/status-history - Get status change history
    getApplicationStatusHistory: builder.query<ApplicationStatusHistory[], string>({
      query: (id) => ({
        url: `/applications/${id}/status-history`,
        method: "GET",
      }),
    }),

    // POST /applications/:id/activate - Activate application
    activateApplication: builder.mutation<Recruiter, string>({
      query: (id) => ({
        url: `/applications/${id}/activate`,
        method: "POST",
      }),
      invalidatesTags: (result, error, id) => [
        { type: "Recruiter", id },
        { type: "Recruiter", id: "LIST" },
      ],
    }),

    // POST /applications/:id/feedbacks - Create feedback (avec step optionnel - 3.3)
    createFeedback: builder.mutation<
      ApplicationFeedback,
      { id: string; title: string; description: string; step?: string; audio?: Blob | null }
    >({
      query: ({ id, title, description, step, audio }) => {
        // Avec un message vocal : envoi multipart (le navigateur fixe lui-même le Content-Type)
        if (audio) {
          const form = new FormData();
          form.append("title", title);
          form.append("description", description);
          if (step) form.append("step", step);
          form.append("audio", audio, "message-vocal.webm");
          return { url: `/applications/${id}/feedbacks`, method: "POST", body: form };
        }
        return { url: `/applications/${id}/feedbacks`, method: "POST", body: { title, description, step } };
      },
      invalidatesTags: (result, error, { id }) => [
        { type: "Recruiter", id },
      ],
    }),

    // PATCH /applications/:id/step - Changer l'étape (workflow) + feedback optionnel (3.2/3.3, 4.3)
    changeApplicationStep: builder.mutation<
      Recruiter,
      { id: string; step: string; feedback_title?: string; feedback_description?: string; status?: string; audio?: Blob | null }
    >({
      query: ({ id, step, feedback_title, feedback_description, status, audio }) => {
        // Avec un message vocal : envoi multipart (le navigateur fixe lui-même le Content-Type)
        if (audio) {
          const form = new FormData();
          form.append("step", step);
          if (feedback_title) form.append("feedback_title", feedback_title);
          if (feedback_description) form.append("feedback_description", feedback_description);
          if (status) form.append("status", status);
          form.append("audio", audio, "message-vocal.webm");
          return { url: `/applications/${id}/step`, method: "PATCH", body: form };
        }
        return { url: `/applications/${id}/step`, method: "PATCH", body: { step, feedback_title, feedback_description, status } };
      },
      invalidatesTags: (result, error, { id }) => [
        { type: "Recruiter", id },
        { type: "Recruiter", id: "LIST" },
      ],
    }),

    // Enregistrement de l'échange téléphonique avec le candidat (RH uniquement) - remplace un
    // éventuel enregistrement précédent, supprimé automatiquement 7 jours après son envoi.
    saveCallRecording: builder.mutation<Recruiter, { id: string; audio: Blob }>({
      query: ({ id, audio }) => {
        const form = new FormData();
        form.append("audio", audio, "enregistrement-appel.webm");
        return { url: `/applications/${id}/call-recording`, method: "POST", body: form };
      },
      invalidatesTags: (result, error, { id }) => [{ type: "Recruiter", id }],
    }),

    deleteCallRecording: builder.mutation<Recruiter, { id: string }>({
      query: ({ id }) => ({ url: `/applications/${id}/call-recording`, method: "DELETE" }),
      invalidatesTags: (result, error, { id }) => [{ type: "Recruiter", id }],
    }),

    // GET /applications/:id/feedbacks - Get feedbacks
    getApplicationFeedbacks: builder.query<ApplicationFeedback[], string>({
      query: (id) => ({
        url: `/applications/${id}/feedbacks`,
        method: "GET",
      }),
    }),

    // POST /applications/:id/send-email - Send email to candidate, client, or both
    sendApplicationEmail: builder.mutation<
      { success: boolean; message: string },
      { id: string; recipients: ('candidate' | 'client')[]; subject: string; message: string; cc?: string[]; bcc?: string[] }
    >({
      query: ({ id, recipients, subject, message, cc, bcc }) => ({
        url: `/applications/${id}/send-email`,
        method: "POST",
        body: { recipients, subject, message, cc, bcc },
      }),
    }),

    // PATCH /applications/:id/assign - Assign responsibles to an application
    assignApplicationResponsible: builder.mutation<Recruiter, { id: string; responsible_ids: string[] }>({
      query: ({ id, responsible_ids }) => ({
        url: `/applications/${id}/assign`,
        method: "PATCH",
        body: { responsible_ids },
      }),
      invalidatesTags: [{ type: "Recruiter", id: "LIST" }],
    }),
  }),
});

export const {
  useGetRecruitersQuery,
  useGetRecruiterByIdQuery,
  useLazyGetRecruiterByIdQuery,
  useCreateRecruiterMutation,
  useUpdateRecruiterMutation,
  useDeleteRecruiterMutation,
  useChangeApplicationStatusMutation,
  useGetApplicationStatusHistoryQuery,
  useLazyGetApplicationStatusHistoryQuery,
  useActivateApplicationMutation,
  useAssignApplicationMutation,
  useAssignApplicationResponsibleMutation,
  useCreateFeedbackMutation,
  useChangeApplicationStepMutation,
  useSaveCallRecordingMutation,
  useDeleteCallRecordingMutation,
  useGetApplicationFeedbacksQuery,
  useLazyGetApplicationFeedbacksQuery,
  useSendApplicationEmailMutation,
} = recruiterApi;
