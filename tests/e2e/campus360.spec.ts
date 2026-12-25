import { test, expect, type Page } from '@playwright/test';

const DEMO_PASS = 'Campus360@Demo2026';
const SUPER_ADMIN_PASS = 'Campus360@TestSuperAdmin2026!';

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel(/Institutional Email/i).fill(email);
  await page.getByLabel(/Password/i).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/app/);
}

test.describe('CAMPUS360 Full-Stack End-to-End Verification', () => {
  test('10. Public website enforces creator branding and bans repository/demo links', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByText('PRADEEPTO DIXIT', { exact: true })).toBeVisible();
    const landingHtml = (await page.content()).toLowerCase();
    expect(landingHtml).not.toContain('github.com');
    expect(landingHtml).not.toContain('live demo');
    expect(landingHtml).not.toContain('source code');
    expect(landingHtml).not.toContain('project links');

    await page.goto('/about');
    await expect(page.getByText(/Copyright © 2026 Pradeepto Dixit/i).first()).toBeVisible();
    expect((await page.content()).toLowerCase()).not.toContain('github.com');
    expect(errors).toEqual([]);
  });

  test('1. Student registration creates STUDENT account and persists session', async ({ page }) => {
    const uniqueEmail = `e2e.student.${Date.now()}@campus360.edu`;
    await page.goto('/register');
    await page.getByLabel(/Full Name/i).fill('E2E Test Student');
    await page.getByLabel(/^Email$/i).fill(uniqueEmail);
    await page.getByLabel(/Password/i).fill('StrongPass@2026');
    await page.getByRole('button', { name: /Register & Enter Campus/i }).click();
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByText(/STUDENT Command Centre/i)).toBeVisible();
  });

  test('2. Student dashboard and academic workflows load live MongoDB data', async ({ page }) => {
    await signIn(page, 'student@campus360.edu', DEMO_PASS);
    await expect(page.getByText(/Enrolled Courses/i)).toBeVisible();
    await page.getByRole('link', { name: 'Academics' }).click();
    await expect(page.getByText('CS301', { exact: true }).first()).toBeVisible();
    await page.getByRole('tab', { name: /Assignments/i }).click();
    await expect(page.getByText(/Build Authenticated REST API/i)).toBeVisible();
  });

  test('3. Faculty can publish an assignment and open submissions grading view', async ({ page }) => {
    await signIn(page, 'faculty@campus360.edu', DEMO_PASS);
    await expect(page.getByText(/FACULTY Command Centre/i)).toBeVisible();
    await page.getByRole('link', { name: 'Academics' }).click();
    await page.getByRole('button', { name: /New Assignment/i }).click();
    const title = `E2E Security Lab ${Date.now()}`;
    await page.getByLabel(/Title/i).fill(title);
    await page.getByLabel(/Description/i).fill('End-to-end verified assignment creation flow.');
    await page.getByLabel(/Due Date/i).fill('2027-01-20');
    await page.getByRole('button', { name: /Publish & Notify Students/i }).click();
    await page.getByRole('tab', { name: /Assignments/i }).click();
    await expect(page.getByText(title)).toBeVisible();
  });

  test('4. Department Administrator accesses moderation/admin console without Super Admin audit tab', async ({ page }) => {
    await signIn(page, 'hod.cse@campus360.edu', DEMO_PASS);
    await page.getByRole('link', { name: 'Administration' }).click();
    await expect(page.getByText('Administration Console')).toBeVisible();
    await expect(page.getByRole('tab', { name: /Audit Logs/i })).toHaveCount(0);
  });

  test('5. Campus Admin sees DEMO_RECORD badge on emergency demo notice and inspects helpdesk', async ({ page }) => {
    await signIn(page, 'campusadmin@campus360.edu', DEMO_PASS);
    await page.getByRole('link', { name: 'Emergency Info' }).click();
    await expect(page.getByText(/DEMO RECORD \(NOT REAL\)/i)).toBeVisible();
    await expect(page.getByText(/Fictional placeholder/i)).toBeVisible();
    await page.getByRole('link', { name: 'Smart Helpdesk' }).click();
    await expect(page.getByText('HLP-2026-1001')).toBeVisible();
  });

  test('6. Super Admin logs in with configured bootstrap password and views audit logs', async ({ page }) => {
    await signIn(page, 'admin@campus360.edu', SUPER_ADMIN_PASS);
    await page.getByRole('link', { name: 'Administration' }).click();
    await page.getByRole('tab', { name: /Audit Logs/i }).click();
    await expect(page.getByText('INSTITUTION_BOOTSTRAPPED')).toBeVisible();
  });

  test('7. Event discovery and public certificate verification work end-to-end', async ({ page }) => {
    await page.goto('/verify');
    await page.getByLabel(/Verification Code/i).fill('C360-2026-AITS-8841');
    await page.getByRole('button', { name: 'Verify' }).click();
    await expect(page.getByText(/Verified Authentic Credential/i)).toBeVisible();
    await expect(page.getByText(/Aarav Kulkarni/i)).toBeVisible();

    await signIn(page, 'student@campus360.edu', DEMO_PASS);
    await page.getByRole('link', { name: /Events & Certs/i }).click();
    await expect(page.getByText(/National Full-Stack Innovation Hackathon 2026/i)).toBeVisible();
  });

  test('8. Project Studio workspace displays active collaborative tasks', async ({ page }) => {
    await signIn(page, 'student@campus360.edu', DEMO_PASS);
    await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('link', { name: 'Project Studio' }).click();
    await expect(page.getByText(/Smart Energy Telemetry for Campus Labs/i)).toBeVisible();
    const projectCard = page.locator('div').filter({ hasText: /Smart Energy Telemetry for Campus Labs/i }).filter({ has: page.getByRole('button', { name: /Open Workspace/i }) }).last();
    await projectCard.getByRole('button', { name: /Open Workspace/i }).click();
    await expect(page.getByText(/Finalize Mongoose time-series indexes/i)).toBeVisible();
  });

  test('9. Permission-denied: Student is redirected from /app/admin and sees no admin nav link', async ({ page }) => {
    await signIn(page, 'student@campus360.edu', DEMO_PASS);
    await expect(page.getByRole('link', { name: 'Administration' })).toHaveCount(0);
    await page.goto('/app/admin');
    await expect(page).toHaveURL(/\/app$/);
  });

  test('11. Client transparently refreshes expired access token using HttpOnly refresh cookie', async ({ page }) => {
    await signIn(page, 'student@campus360.edu', DEMO_PASS);
    await expect(page.getByText(/Enrolled Courses/i)).toBeVisible();

    // Corrupt ONLY the short-lived access token in localStorage while leaving the HttpOnly refresh cookie intact
    await page.evaluate(() => {
      localStorage.setItem('campus360_access_token', 'corrupted-expired-access-token');
      // Verify refresh token is NOT stored in localStorage
      const keys = Object.keys(localStorage);
      if (keys.some((k) => k.toLowerCase().includes('refresh'))) {
        throw new Error('Refresh token leaked into localStorage');
      }
    });

    await page.goto('/app/academics');
    await expect(page.getByText('CS301', { exact: true }).first()).toBeVisible();

    // Confirm localStorage received a new rotated access token (different from corrupted one)
    await expect
      .poll(async () => page.evaluate(() => localStorage.getItem('campus360_access_token')))
      .not.toBe('corrupted-expired-access-token');
    const rotated = await page.evaluate(() => localStorage.getItem('campus360_access_token'));
    expect(rotated).toBeTruthy();
  });

  test('12. Expired session with no valid refresh cookie clears state and redirects to /login', async ({ page }) => {
    await signIn(page, 'student@campus360.edu', DEMO_PASS);
    await page.context().clearCookies();
    await page.evaluate(() => {
      localStorage.setItem('campus360_access_token', 'invalid-stale-token');
    });

    await page.goto('/app/academics');
    await expect(page).toHaveURL(/\/login/);
    const tokenAfter = await page.evaluate(() => localStorage.getItem('campus360_access_token'));
    expect(tokenAfter).toBeNull();
  });
});
