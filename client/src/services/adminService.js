import { api } from './api';

export const adminService = {
  /**
   * Fetch platform-wide overview counts, verdict breakdown, and daily timeline.
   * @param {object} [params]
   * @param {7 | 30 | 90} [params.days=30]
   * @returns {Promise<object>}
   */
  async getOverview(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.days) searchParams.set('days', params.days);
    const query = searchParams.toString();
    const endpoint = query ? `/admin/overview?${query}` : '/admin/overview';
    const response = await api.get(endpoint);
    return response.data;
  },

  /**
   * Fetch paginated, searchable users for admin governance.
   * @param {object} [params]
   * @returns {Promise<{ users: Array, meta: object }>}
   */
  async getUsers(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.search && params.search.trim()) searchParams.set('search', params.search.trim());
    if (params.role && params.role !== 'all') searchParams.set('role', params.role);
    if (params.page) searchParams.set('page', params.page);
    if (params.limit) searchParams.set('limit', params.limit);

    const query = searchParams.toString();
    const endpoint = query ? `/admin/users?${query}` : '/admin/users';
    const response = await api.get(endpoint);
    return {
      users: response.data || [],
      meta: response.meta || { page: 1, limit: 15, totalItems: 0, totalPages: 1 }
    };
  },

  /**
   * Update a user's authorization role (user <-> admin).
   * @param {string} userId
   * @param {'user' | 'admin'} role
   * @returns {Promise<object>}
   */
  async updateUserRole(userId, role) {
    const response = await api.patch(`/admin/users/${userId}/role`, { role });
    return response.data;
  },

  /**
   * Fetch paginated, filterable submission monitoring feed across users.
   * @param {object} [params]
   * @returns {Promise<{ submissions: Array, meta: object }>}
   */
  async getSubmissions(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.search && params.search.trim()) searchParams.set('search', params.search.trim());
    if (params.status && params.status !== 'all') searchParams.set('status', params.status);
    if (params.language && params.language !== 'all') searchParams.set('language', params.language);
    if (params.page) searchParams.set('page', params.page);
    if (params.limit) searchParams.set('limit', params.limit);

    const query = searchParams.toString();
    const endpoint = query ? `/admin/submissions?${query}` : '/admin/submissions';
    const response = await api.get(endpoint);
    return {
      submissions: response.data || [],
      meta: response.meta || { page: 1, limit: 15, totalItems: 0, totalPages: 1 }
    };
  }
};
