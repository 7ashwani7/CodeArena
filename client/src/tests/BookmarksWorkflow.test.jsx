import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BookmarksPage } from '../pages/BookmarksPage/BookmarksPage';
import { AuthProvider, DEMO_USER } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { userService } from '../services/userService';

vi.mock('../services/userService');

const MOCK_BOOKMARKS_PAGE_1 = {
  bookmarks: [
    {
      bookmarkId: 'bm-1',
      bookmarkedAt: '2026-03-01T10:00:00.000Z',
      problem: {
        _id: 'p1',
        title: 'Two Sum',
        slug: 'two-sum',
        difficulty: 'Easy',
        topics: ['Arrays & Hashing'],
        acceptanceRate: 52.4,
        submissionCount: 100,
        status: 'Solved',
        isBookmarked: true
      }
    },
    {
      bookmarkId: 'bm-2',
      bookmarkedAt: '2026-03-02T10:00:00.000Z',
      problem: {
        _id: 'p2',
        title: 'LRU Cache',
        slug: 'lru-cache',
        difficulty: 'Medium',
        topics: ['Design', 'Linked Lists'],
        acceptanceRate: 41.2,
        submissionCount: 80,
        status: 'Attempted',
        isBookmarked: true
      }
    }
  ],
  meta: {
    page: 1,
    limit: 10,
    totalItems: 12,
    totalPages: 2,
    facets: {
      topics: [
        { topic: 'Arrays & Hashing', count: 5 },
        { topic: 'Design', count: 3 }
      ],
      difficulties: { Easy: 5, Medium: 5, Hard: 2 },
      statuses: { Solved: 4, Attempted: 3, Unsolved: 5 },
      totalSaved: 12
    }
  }
};

function renderBookmarksPage() {
  return render(
    <AuthProvider initialUser={DEMO_USER} autoRestore={false}>
      <ToastProvider>
        <MemoryRouter>
          <BookmarksPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

describe('Phase 12: Saved Problems & Bookmark Management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays loading state initially and renders saved problems with solved status & counts', async () => {
    let resolveFetch;
    userService.getBookmarks.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );

    renderBookmarksPage();
    expect(screen.getByText('Saved Problems')).toBeInTheDocument();

    resolveFetch(MOCK_BOOKMARKS_PAGE_1);

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    expect(screen.getByText('LRU Cache')).toBeInTheDocument();
    expect(screen.getByText('12 saved')).toBeInTheDocument();
    expect(screen.getByText('4 solved')).toBeInTheDocument();
    expect(screen.getByLabelText('Solved')).toBeInTheDocument();
    expect(screen.getByLabelText('Attempted')).toBeInTheDocument();
  });

  it('filters bookmarks by search, difficulty, topic, and status and supports pagination', async () => {
    userService.getBookmarks.mockResolvedValue(MOCK_BOOKMARKS_PAGE_1);

    renderBookmarksPage();
    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    // Difficulty filter
    fireEvent.change(screen.getByLabelText('Filter bookmarks by difficulty'), {
      target: { value: 'Medium' }
    });
    await waitFor(() => {
      expect(userService.getBookmarks).toHaveBeenCalledWith(
        expect.objectContaining({ difficulty: 'Medium', page: 1 })
      );
    });

    // Status filter
    fireEvent.change(screen.getByLabelText('Filter bookmarks by solved status'), {
      target: { value: 'Solved' }
    });
    await waitFor(() => {
      expect(userService.getBookmarks).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'Solved', page: 1 })
      );
    });

    // Search input
    fireEvent.change(screen.getByLabelText('Search bookmarked problems'), {
      target: { value: 'Cache' }
    });
    await waitFor(() => {
      expect(userService.getBookmarks).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Cache', page: 1 })
      );
    });

    // Next page
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await waitFor(() => {
      expect(userService.getBookmarks).toHaveBeenCalledWith(expect.objectContaining({ page: 2 }));
    });
  });

  it('removes a bookmark optimistically and reloads saved list', async () => {
    userService.getBookmarks
      .mockResolvedValueOnce(MOCK_BOOKMARKS_PAGE_1)
      .mockResolvedValueOnce({
        bookmarks: [MOCK_BOOKMARKS_PAGE_1.bookmarks[1]],
        meta: {
          ...MOCK_BOOKMARKS_PAGE_1.meta,
          totalItems: 1,
          totalPages: 1
        }
      });
    userService.removeBookmark.mockResolvedValueOnce({ bookmarked: false, problemId: 'p1' });

    renderBookmarksPage();
    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove bookmark for Two Sum' }));

    await waitFor(() => {
      expect(userService.removeBookmark).toHaveBeenCalledWith('p1');
    });
  });

  it('renders dedicated empty states for empty list and empty filtered results', async () => {
    userService.getBookmarks
      .mockResolvedValueOnce({
        bookmarks: [],
        meta: {
          page: 1,
          limit: 10,
          totalItems: 0,
          totalPages: 1,
          facets: { topics: [], difficulties: {}, statuses: { Solved: 0 }, totalSaved: 0 }
        }
      })
      .mockResolvedValueOnce({
        bookmarks: [],
        meta: {
          page: 1,
          limit: 10,
          totalItems: 0,
          totalPages: 1,
          facets: { topics: [], difficulties: {}, statuses: { Solved: 0 }, totalSaved: 2 }
        }
      });

    renderBookmarksPage();
    expect(await screen.findByText('No Saved Problems Yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Browse Catalogue/i }).length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText('Filter bookmarks by difficulty'), {
      target: { value: 'Hard' }
    });
    expect(await screen.findByText('No Bookmarks Match Filters')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reset Filters/i })).toBeInTheDocument();
  });
});
