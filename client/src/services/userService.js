import { api } from './api';

export const userService = {
  /**
   * Fetch aggregate user progress, metrics, and activity from MongoDB.
   * @returns {Promise<object>} Progress overview, topic breakdown, activity, and recent submissions
   */
  async getUserProgress() {
    const response = await api.get('/users/me/progress');
    return response.data;
  },

  /**
   * Fetch current user profile.
   * @returns {Promise<object>}
   */
  async getUserProfile() {
    const response = await api.get('/users/me/profile');
    return response.data;
  },

  /**
   * Fetch shareable public user profile and sanitized analytics by username.
   * @param {string} username
   * @returns {Promise<object>}
   */
  async getPublicProfile(username) {
    const response = await api.get(`/users/public/${encodeURIComponent(username)}`);
    return response.data;
  },

  /**
   * Fetch paginated public submissions for a username.
   * @param {string} username
   * @param {object} [params]
   * @param {'accepted' | 'all'} [params.type]
   * @param {string} [params.language]
   * @param {number} [params.page]
   * @param {number} [params.limit]
   * @returns {Promise<{ submissions: Array, meta: object }>}
   */
  async getPublicSubmissions(username, params = {}) {
    const query = new URLSearchParams();
    if (params.type) query.set('type', params.type);
    if (params.language) query.set('language', params.language);
    if (params.page) query.set('page', params.page);
    if (params.limit) query.set('limit', params.limit);

    const base = `/users/public/${encodeURIComponent(username)}/submissions`;
    const endpoint = query.toString() ? `${base}?${query.toString()}` : base;
    const response = await api.get(endpoint);
    return {
      submissions: response.data || [],
      meta: response.meta || { page: 1, limit: 10, totalItems: 0, totalPages: 1 }
    };
  },

  /**
   * Update editable profile fields (name, bio, targetRole, avatarUrl).
   * @param {object} payload
   * @param {string} [payload.name]
   * @param {string} [payload.bio]
   * @param {string} [payload.targetRole]
   * @param {string} [payload.avatarUrl]
   * @returns {Promise<object>}
   */
  async updateUserProfile(payload) {
    const response = await api.put('/users/me/profile', payload);
    return response.data;
  },

  /**
   * Fetch paginated list of user's bookmarked problems with optional filters.
   * @param {object} [params]
   * @param {number} [params.page]
   * @param {number} [params.limit]
   * @param {string} [params.search]
   * @param {string} [params.difficulty]
   * @param {string} [params.topic]
   * @param {string} [params.status]
   * @returns {Promise<{ bookmarks: Array, meta: object }>}
   */
  async getBookmarks(params = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', params.page);
    if (params.limit) query.set('limit', params.limit);
    if (params.search) query.set('search', params.search);
    if (params.difficulty && params.difficulty !== 'All') {
      query.set('difficulty', params.difficulty);
    }
    if (params.topic && params.topic !== 'All') {
      query.set('topic', params.topic);
    }
    if (params.status && params.status !== 'All') {
      query.set('status', params.status);
    }

    const endpoint = query.toString() ? `/users/me/bookmarks?${query.toString()}` : '/users/me/bookmarks';
    const response = await api.get(endpoint);
    return {
      bookmarks: response.data || [],
      meta: response.meta || { page: 1, limit: 20, totalItems: 0, totalPages: 1 }
    };
  },

  /**
   * Bookmark a problem.
   * @param {string} problemId
   * @returns {Promise<object>}
   */
  async addBookmark(problemId) {
    const response = await api.post(`/users/me/bookmarks/${problemId}`);
    return response.data;
  },

  /**
   * Remove a bookmark.
   * @param {string} problemId
   * @returns {Promise<object>}
   */
  async removeBookmark(problemId) {
    const response = await api.delete(`/users/me/bookmarks/${problemId}`);
    return response.data;
  },

  /**
   * Toggle problem bookmark state.
   * @param {string} problemId
   * @returns {Promise<{ bookmarked: boolean, problemId: string }>}
   */
  async toggleBookmark(problemId) {
    const response = await api.post(`/users/me/bookmarks/${problemId}/toggle`);
    return response.data;
  }
};
