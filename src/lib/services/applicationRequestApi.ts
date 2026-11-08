import { createApi } from "@reduxjs/toolkit/query/react";
import type {
  ApplicationRequest,
  CreateApplicationRequestRequest,
  UpdateApplicationRequestRequest,
  ApplicationRequestPaginationParams,
} from "@/types/applicationRequest";
import { baseQueryWithReauth } from "./baseQueryWithReauth";

interface ApplicationRequestPaginatedResponse {
  data: ApplicationRequest[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const applicationRequestApi = createApi({
  reducerPath: "applicationRequestApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["ApplicationRequest"],
  endpoints: (builder) => ({
    // GET /applications/requests/paginated - Get all application requests with pagination
    getApplicationRequests: builder.query<ApplicationRequestPaginatedResponse, ApplicationRequestPaginationParams>({
      query: (params) => ({
        url: "/applications/requests/paginated",
        method: "GET",
        params: {
          page: params.page || 1,
          limit: params.limit || 10,
          ...(params.search && { search: params.search }),
          ...(params.status && { status: params.status }),
          ...(params.required_skills && { required_skills: params.required_skills }),
          ...(params.priority && { priority: params.priority }),
          ...(params.contract_type && { contract_type: params.contract_type }),
          ...(params.location && { location: params.location }),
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
                type: "ApplicationRequest" as const,
                id,
              })),
              { type: "ApplicationRequest", id: "LIST" },
            ]
          : [{ type: "ApplicationRequest", id: "LIST" }],
    }),

    // Infinite query for application requests (for select dropdowns)
    getApplicationRequestsForSelect: builder.infiniteQuery<
      ApplicationRequestPaginatedResponse,
      { search?: string },
      { page: number; limit: number }
    >({
      infiniteQueryOptions: {
        initialPageParam: {
          page: 1,
          limit: 5,
        },
        getNextPageParam: (lastPage, _allPages, lastPageParam) => {
          const currentPage = lastPage.pagination.page;
          const totalPages = lastPage.pagination.totalPages;
          if (currentPage >= totalPages) {
            return undefined;
          }
          return {
            ...lastPageParam,
            page: lastPageParam.page + 1,
          };
        },
        getPreviousPageParam: (_firstPage, _allPages, firstPageParam) => {
          if (firstPageParam.page > 1) {
            return {
              ...firstPageParam,
              page: firstPageParam.page - 1,
            };
          }
          return undefined;
        },
      },
      query: ({ pageParam, queryArg }) => ({
        url: "/applications/requests/paginated",
        method: "GET",
        params: {
          page: pageParam.page,
          limit: pageParam.limit,
          ...(queryArg?.search && { search: queryArg.search }),
        },
      }),
      providesTags: [{ type: "ApplicationRequest", id: "INFINITE_LIST" }],
    }),

    // GET /applications/requests/:id - Get application request by ID
    getApplicationRequestById: builder.query<ApplicationRequest, string>({
      query: (id) => ({
        url: `/applications/requests/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "ApplicationRequest", id }],
    }),

    // POST /applications/requests - Create a new application request
    createApplicationRequest: builder.mutation<ApplicationRequest, CreateApplicationRequestRequest>({
      query: (body) => ({
        url: "/applications/requests",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "ApplicationRequest", id: "LIST" },
        { type: "ApplicationRequest", id: "INFINITE_LIST" },
      ],
    }),

    // PATCH /applications/requests/:id - Update an application request
    updateApplicationRequest: builder.mutation<ApplicationRequest, { id: string; data: UpdateApplicationRequestRequest }>({
      query: ({ id, data }) => ({
        url: `/applications/requests/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "ApplicationRequest", id },
        { type: "ApplicationRequest", id: "LIST" },
      ],
    }),

    // DELETE /applications/requests/:id - Delete an application request
    deleteApplicationRequest: builder.mutation<void, string>({
      query: (id) => ({
        url: `/applications/requests/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "ApplicationRequest", id: "LIST" },
        { type: "ApplicationRequest", id: "INFINITE_LIST" },
      ],
    }),

    // PATCH /applications/requests/:id/assign - Assign responsibles to request
    assignApplicationRequest: builder.mutation<ApplicationRequest, { id: string; responsible_ids: string[] }>({
      query: ({ id, responsible_ids }) => ({
        url: `/applications/requests/${id}/assign`,
        method: "PATCH",
        body: { responsible_ids },
      }),
      invalidatesTags: [
        { type: "ApplicationRequest", id: "LIST" },
        { type: "ApplicationRequest", id: "INFINITE_LIST" },
      ],
    }),

    // PUT /applications/requests/:id/questions - Remplace les questions personnalisées de l'offre publique
    updateRequestQuestions: builder.mutation<void, { id: string; questions: Array<{ question_text: string; answer_type: "number" | "yesno"; is_required?: boolean }> }>({
      query: ({ id, questions }) => ({
        url: `/applications/requests/${id}/questions`,
        method: "PUT",
        body: { questions },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "ApplicationRequest", id }],
    }),

    // POST /applications/requests/:id/attachments - Ajouter une pièce jointe (PDF/image, 2 Mo max)
    uploadRequestAttachment: builder.mutation<ApplicationRequest, { id: string; file: File }>({
      query: ({ id, file }) => {
        const formData = new FormData();
        formData.append("file", file);
        return { url: `/applications/requests/${id}/attachments`, method: "POST", body: formData };
      },
      invalidatesTags: (_result, _error, { id }) => [{ type: "ApplicationRequest", id }],
    }),

    // DELETE /applications/requests/:id/attachments/:publicId
    deleteRequestAttachment: builder.mutation<ApplicationRequest, { id: string; publicId: string }>({
      query: ({ id, publicId }) => ({
        url: `/applications/requests/${id}/attachments/${encodeURIComponent(publicId)}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "ApplicationRequest", id }],
    }),

    // GET /applications/requests/:id/attachments/:publicId/download - URL signée (PDF) ou directe (image)
    getRequestAttachmentDownloadUrl: builder.query<{ url: string; filename: string }, { id: string; publicId: string }>({
      query: ({ id, publicId }) => ({
        url: `/applications/requests/${id}/attachments/${encodeURIComponent(publicId)}/download`,
        method: "GET",
      }),
    }),
  }),
});

export const {
  useGetApplicationRequestsQuery,
  useGetApplicationRequestsForSelectInfiniteQuery,
  useGetApplicationRequestByIdQuery,
  useLazyGetApplicationRequestByIdQuery,
  useCreateApplicationRequestMutation,
  useUpdateApplicationRequestMutation,
  useDeleteApplicationRequestMutation,
  useAssignApplicationRequestMutation,
  useUpdateRequestQuestionsMutation,
  useUploadRequestAttachmentMutation,
  useDeleteRequestAttachmentMutation,
  useLazyGetRequestAttachmentDownloadUrlQuery,
} = applicationRequestApi;
