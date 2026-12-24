import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { LandingPage } from '../pages/public/LandingPage';
import { AboutPage } from '../pages/public/AboutPage';

const renderWithProviders = (ui: React.ReactElement) =>
  render(
    <AccessibilityProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </AccessibilityProvider>
  );

describe('CAMPUS360 Branding & Public Link Restrictions', () => {
  it('prominently displays Pradeepto Dixit creator attribution in the hero section', () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByText(/An Original Project by/i)).toBeInTheDocument();
    expect(screen.getByText('PRADEEPTO DIXIT')).toBeInTheDocument();
    expect(screen.getAllByText(/One Campus\. One Intelligence\. One Connected Future\./i).length).toBeGreaterThan(0);
  });

  it('strictly omits GitHub, Live Demo, and Repository links from the public landing page', () => {
    const { container } = renderWithProviders(<LandingPage />);
    const html = container.innerHTML.toLowerCase();
    expect(html).not.toContain('github.com');
    expect(html).not.toContain('live demo');
    expect(html).not.toContain('source code');
    expect(html).not.toContain('project links');
    expect(html).not.toContain('developer links');
  });

  it('renders dedicated About CAMPUS360 page with creator attribution and no repository links', () => {
    const { container } = renderWithProviders(<AboutPage />);
    expect(screen.getByText(/Creator & Original Developer/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Copyright © 2026 Pradeepto Dixit/i).length).toBeGreaterThan(0);
    expect(container.innerHTML.toLowerCase()).not.toContain('github.com');
  });
});
