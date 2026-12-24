import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
  it('displays creator attribution and demo role quick-fill controls on Login screen', () => {
    wrap(<LoginPage />);
    expect(screen.getAllByText(/Pradeepto Dixit/i).length).toBeGreaterThanOrEqual(2);
    const studentBtn = screen.getByRole('button', { name: 'Student' });
    fireEvent.click(studentBtn);
    const emailInput = screen.getByLabelText(/Institutional Email/i) as HTMLInputElement;
    expect(emailInput.value).toBe('student@campus360.edu');
  });

  it('renders public Certificate Verification page without external repository links', () => {
    const { container } = wrap(<VerifyCertificatePage />);
    expect(screen.getByText(/Verify Digital Certificate/i)).toBeInTheDocument();
    expect(container.innerHTML.toLowerCase()).not.toContain('github.com');
  });
});
