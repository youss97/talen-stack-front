import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQueryWithReauth";
import type { ApplicationRequest, CreateApplicationRequestRequest } from "@/types/applicationRequest";
import type { Recruiter } from "@/types/recruiter";

interface ManagerRequestWithStats extends ApplicationRequest {
  candidates_count: number;
}

interface ManagerRequestsPaginatedResponse {
  data: ManagerRequestWithStats[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface CandidatesPaginatedResponse {
  data: Recruiter[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ManagerRequestSiblings {
  previousId: string | null;
  previousTitle: string | null;
  nextId: string | null;
  nextTitle: string | null;
}

interface ManagerRequestsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  contract_type?: string;
}

interface CandidatesParams {
  requestId: string;
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  step?: string;
  source?: string;
}

export const clientManagerApi = createApi({
  reducerPath: "clientManagerApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["ManagerRequest", "ManagerCandidate"],
  endpoints: (builder) => ({
    // GET /applications/manager/my-requests - Get manager's requests with stats
    getManagerRequests: builder.query<
      ManagerRequestsPaginatedResponse,
      ManagerRequestsParams
    >({
      query: (params) => ({
        url: "/applications/manager/my-requests",
        method: "GET",
        params: {
          page: params.page || 1,
          limit: params.limit || 10,
          ...(params.search && { search: params.search }),
          ...(params.status && { status: params.status }),
          ...(params.contract_type && { contract_type: params.contract_type }),
        },
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({
                type: "ManagerRequest" as const,
                id,
              })),
              { type: "ManagerRequest", id: "LIST" },
            ]
          : [{ type: "ManagerRequest", id: "LIST" }],
    }),

    // GET /applications/manager/my-requests/:id/siblings - Previous/next request for navigation
    getManagerRequestSiblings: builder.query<ManagerRequestSiblings, string>({
      query: (id) => ({
        url: `/applications/manager/my-requests/${id}/siblings`,
        method: "GET",
      }),
    }),

    // GET /applications/manager/request/:requestId/candidates - Get candidates for a request
    getCandidatesForRequest: builder.query<
      CandidatesPaginatedResponse,
      CandidatesParams
    >({
      query: ({ requestId, ...params }) => ({
        url: `/applications/manager/request/${requestId}/candidates`,
        method: "GET",
        params: {
          page: params.page || 1,
          limit: params.limit || 10,
          ...(params.search && { search: params.search }),
          ...(params.status && { status: params.status }),
          ...(params.step && { step: params.step }),
          ...(params.source && { source: params.source }),
        },
      }),
      providesTags: (result, error, { requestId }) =>
        result
          ? [
              ...result.data.map(({ id }) => ({
                type: "ManagerCandidate" as const,
                id,
              })),
              { type: "ManagerCandidate", id: `REQUEST-${requestId}` },
            ]
          : [{ type: "ManagerCandidate", id: `REQUEST-${requestId}` }],
    }),

    // GET /applications/manager/request/:id - Get a single offer detail (manager client)
    getManagerRequestById: builder.query<ApplicationRequest & { is_owner?: boolean }, string>({
      query: (id) => ({
        url: `/applications/manager/request/${id}`,
        method: "GET",
      }),
      providesTags: (result, error, id) => [{ type: "ManagerRequest", id }],
    }),

    // POST /applications/manager/requests - Create a recruitment request as a client manager
    createManagerRequest: builder.mutation<
      ApplicationRequest,
      Omit<CreateApplicationRequestRequest, 'client_id' | 'manager_id'>
    >({
      query: (dto) => ({
        url: "/applications/manager/requests",
        method: "POST",
        body: dto,
      }),
      invalidatesTags: [{ type: "ManagerRequest", id: "LIST" }],
    }),

    // PATCH /applications/manager/requests/:id - Update a manager's own request
    updateManagerOwnRequest: builder.mutation<
      ApplicationRequest,
      { id: string; data: Partial<Omit<CreateApplicationRequestRequest, 'client_id' | 'manager_id'>> & { status?: string } }
    >({
      query: ({ id, data }) => ({
        url: `/applications/manager/requests/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "ManagerRequest", id },
        { type: "ManagerRequest", id: "LIST" },
      ],
    }),

    // PATCH /applications/:id/manager-notes - Update manager notes
    updateManagerNotes: builder.mutation<
      Recruiter,
      { applicationId: string; manager_notes: string }
    >({
      query: ({ applicationId, manager_notes }) => ({
        url: `/applications/${applicationId}/manager-notes`,
        method: "PATCH",
        body: { manager_notes },
      }),
      invalidatesTags: (result, error, { applicationId }) => [
        { type: "ManagerCandidate", id: applicationId },
        { type: "ManagerCandidate", id: "LIST" },
      ],
    }),

    // POST /applications/manager/requests/:id/attachments - Ajouter une pièce jointe (PDF/image, 2 Mo max)
    uploadManagerRequestAttachment: builder.mutation<ApplicationRequest, { id: string; file: File }>({
      query: ({ id, file }) => {
        const formData = new FormData();
        formData.append("file", file);
        return { url: `/applications/manager/requests/${id}/attachments`, method: "POST", body: formData };
      },
      invalidatesTags: (_result, _error, { id }) => [{ type: "ManagerRequest", id }],
    }),

    // DELETE /applications/manager/requests/:id/attachments/:publicId
    deleteManagerRequestAttachment: builder.mutation<ApplicationRequest, { id: string; publicId: string }>({
      query: ({ id, publicId }) => ({
        url: `/applications/manager/requests/${id}/attachments/${encodeURIComponent(publicId)}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "ManagerRequest", id }],
    }),

    // GET /applications/manager/requests/:id/attachments/:publicId/download
    getManagerRequestAttachmentDownloadUrl: builder.query<{ url: string; filename: string }, { id: string; publicId: string }>({
      query: ({ id, publicId }) => ({
        url: `/applications/manager/requests/${id}/attachments/${encodeURIComponent(publicId)}/download`,
        method: "GET",
      }),
    }),
  }),
});

export const {
  useGetManagerRequestsQuery,
  useGetManagerRequestByIdQuery,
  useLazyGetManagerRequestByIdQuery,
  useGetManagerRequestSiblingsQuery,
  useGetCandidatesForRequestQuery,
  useCreateManagerRequestMutation,
  useUpdateManagerOwnRequestMutation,
  useUpdateManagerNotesMutation,
  useUploadManagerRequestAttachmentMutation,
  useDeleteManagerRequestAttachmentMutation,
  useLazyGetManagerRequestAttachmentDownloadUrlQuery,
} = clientManagerApi;
