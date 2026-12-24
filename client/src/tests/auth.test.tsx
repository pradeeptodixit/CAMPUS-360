import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from '../pages/auth/LoginPage';
import { VerifyCertificatePage } from '../pages/public/VerifyCertificatePage';

const wrap = (ui: React.ReactElement) =>
  render(
    <AccessibilityProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </AccessibilityProvider>
  );

describe('Auth & Public Certificate Verification UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            enabled: true,
            warning: 'Evaluation-only demo accounts.',
            accounts: [
              { label: 'Student', email: 'student@campus360.edu', password: 'demo-eval-password', role: 'STUDENT' },
              { label: 'Faculty', email: 'faculty@campus360.edu', password: 'demo-eval-password', role: 'FACULTY' },
            ],
          },
        }),
      })
    );
  });

  it('displays creator attribution and dynamically loads demo quick-fill only when enabled by server', async () => {
    const { container } = wrap(<LoginPage />);
    expect(screen.getAllByText(/Pradeepto Dixit/i).length).toBeGreaterThanOrEqual(2);
    expect(container.innerHTML).not.toContain('Campus360@Admin2026');

    const studentBtn = await screen.findByRole('button', { name: 'Student' });
    fireEvent.click(studentBtn);
    await waitFor(() => {
      const emailInput = screen.getByLabelText(/Institutional Email/i) as HTMLInputElement;
      expect(emailInput.value).toBe('student@campus360.edu');
    });
  });

  it('renders public Certificate Verification page without external repository links', () => {
    const { container } = wrap(<VerifyCertificatePage />);
    expect(screen.getByText(/Verify Digital Certificate/i)).toBeInTheDocument();
    expect(container.innerHTML.toLowerCase()).not.toContain('github.com');
  });
});
