import {Goal, GoalInput} from '@pd/contracts';
import {ApiClient, apiRequest} from '../api-client';

const BASE = '/api/goals';

export const GOALS_READS = {
  list: () => apiRequest(BASE),
  photo: (photoId: string) => `${BASE}/photos/${photoId}`,
};

export function goalsApi(api: ApiClient) {
  return {
    list: () => api.read<Goal[]>(GOALS_READS.list()),
    create: (input: GoalInput) => api.post<Goal>(BASE, input),
    update: (id: string, input: GoalInput) =>
      api.put<Goal>(`${BASE}/${id}`, input),
    remove: (id: string) => api.delete(`${BASE}/${id}`),
    reorder: (ids: string[]) =>
      api.put<Goal[]>(`${BASE}/reorder`, {ids}),
    photo: (photoId: string) => api.blob(GOALS_READS.photo(photoId)),
    addPhoto: (id: string, file: Blob, name: string) => {
      const form = new FormData();
      form.append('file', file, name);
      return api.post<Goal>(`${BASE}/${id}/photos`, form);
    },
    removePhoto: (id: string, photoId: string) =>
      api.delete<Goal>(`${BASE}/${id}/photos/${photoId}`),
  };
}
