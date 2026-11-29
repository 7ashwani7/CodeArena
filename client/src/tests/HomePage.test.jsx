import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { HomePage } from '../pages/HomePage/HomePage';
import { ProblemsPage } from '../pages/ProblemsPage/ProblemsPage';
import { Navbar } from '../components/common/Navbar/Navbar';
import { Footer } from '../components/common/Footer/Footer';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { ThemeProvider } from '../context/ThemeContext';
import { problemService } from '../services/problemService';

vi.mock('../services/problemService', () => ({
  problemService: {
    getProblems: vi.fn()
  }
}));

describe('CodeArena Landing Page & Navigation (Phase 03)', () => {
  const mockHealthState = {
    health: {
      status: 'healthy',
      service: 'CodeArena API',
      version: '1.0.0',
      uptimeSeconds: 120,
      environment: 'development',
      database: {
        status: 'connected',
        readyState: 1
      }
    },
    loading: false,
    error: null,
    latencyMs: 12,
    lastChecked: new Date('2026-10-16T12:00:00Z'),
    refetch: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    problemService.getProblems.mockResolvedValue({
      problems: [
        { id: '1', number: 1, title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topics: ['Arrays'], acceptanceRate: 52, status: 'Solved' },
        { id: '2', number: 20, title: 'Valid Parentheses', slug: 'valid-parentheses', difficulty: 'Easy', topics: ['Stack'], acceptanceRate: 40, status: 'Solved' }
      ],
      meta: { page: 1, totalPages: 1, totalItems: 2, hasNextPage: false, hasPrevPage: false }
    });
  });

  it('renders Navbar with logo, Home, Problems, Login, Sign up, and Theme toggle for guests', () => {
    render(
      <ThemeProvider>
        <AuthProvider initialUser={null} autoRestore={false}>
          <BrowserRouter>
            <Navbar />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    );

    expect(screen.getByLabelText(/CodeArena Home/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Home$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Problems$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Log in/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign up/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Switch to/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Contests/i })).not.toBeInTheDocument();
  });

  it('renders HomePage with required Hero copy, all landing sections, and live problems', async () => {
    render(
      <BrowserRouter>
        <HomePage healthState={mockHealthState} />
      </BrowserRouter>
    );

    // 1. Hero headline, description, and buttons
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Master Problem Solving. Build Your Coding Skills.'
    );
    expect(
      screen.getByText(
        /Practice programming problems, write code in your favorite language, and improve your problem-solving skills with instant evaluation\./i
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start Solving/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Explore Problems/i }).length).toBeGreaterThanOrEqual(1);

    // 2. Platform features
    expect(screen.getByText(/Built for Focused Engineering Practice/i)).toBeInTheDocument();
    expect(screen.getByText(/Monaco Code Editor/i)).toBeInTheDocument();

    // 3. How CodeArena works
    expect(screen.getByText(/How CodeArena Works/i)).toBeInTheDocument();
    expect(screen.getByText(/Select a Challenge/i)).toBeInTheDocument();

    // 4. Supported programming languages & interactive tab switch
    expect(screen.getByText(/Write Code in Your Preferred Language/i)).toBeInTheDocument();
    const pythonTab = screen.getByRole('tab', { name: /Python 3/i });
    fireEvent.click(pythonTab);
    expect(screen.getByText('solution.py')).toBeInTheDocument();

    // 5. Problem-solving preview & live fetched problems
    expect(screen.getByText(/Distraction-Free Problem Solving Experience/i)).toBeInTheDocument();
    expect(await screen.findByText(/Valid Parentheses/i)).toBeInTheDocument();

    // 6. Call-to-action section
    expect(screen.getByRole('button', { name: /Create Free Account/i })).toBeInTheDocument();
  });

  it('shows loading skeletons and handles API fetch error with Retry button', async () => {
    problemService.getProblems.mockRejectedValueOnce(new Error('Network timeout'));

    render(
      <BrowserRouter>
        <HomePage healthState={mockHealthState} />
      </BrowserRouter>
    );

    // Loading skeletons appear initially
    expect(screen.getByLabelText(/Loading featured problems/i)).toBeInTheDocument();

    // Error state appears after rejection
    expect(await screen.findByText(/Unable to load featured problems/i)).toBeInTheDocument();
    expect(screen.getByText(/Network timeout/i)).toBeInTheDocument();

    // Retry button triggers new fetch and recovers
    const retryBtn = screen.getByRole('button', { name: /Retry/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText(/Valid Parentheses/i)).toBeInTheDocument();
    });
  });

  it('renders Footer with actual routes and operational API status', () => {
    render(
      <BrowserRouter>
        <Footer healthState={mockHealthState} />
      </BrowserRouter>
    );

    expect(screen.getByText(/Core Services Operational/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Problems$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /System Health/i })).toBeInTheDocument();
  });

  it('renders the ProblemsPage with filters and problem table', async () => {
    render(
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <ProblemsPage />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Problem Catalogue/i);
    expect(screen.getByPlaceholderText(/Search problems/i)).toBeInTheDocument();
    expect(await screen.findByText(/Two Sum/i)).toBeInTheDocument();
    expect(await screen.findByText(/Valid Parentheses/i)).toBeInTheDocument();
  });
});
