import { expect, test, type Page } from '@playwright/test';

const appOrigin = process.env.E2E_BASE_URL ?? 'http://localhost:3100';
const authenticated = process.env.E2E_RUN_AUTH === '1';
const writes = process.env.E2E_ALLOW_WRITES === '1';
const headers = { origin: new URL(appOrigin).origin };

async function signIn(page: Page, role: 'Student' | 'Teacher') {
  await page.goto('/login');
  await page.getByRole('button', { name: role + ' Demo' }).click();
  await expect(page).toHaveURL(role === 'Student' ? /\/dashboard$/ : /\/teacher\/dashboard$/);
}

test('root and protected pages reach login and private endpoints require authentication', async ({ page, request }) => {
  for (const path of ['/', '/dashboard', '/teacher/dashboard', '/revisions']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: 'Student Demo' })).toBeVisible();
  }
  expect((await request.get('/api/recommendations')).status()).toBe(401);
  for (const path of ['/api/assessment/evaluate', '/api/assessment/submit', '/api/mastery/update', '/api/tutor/chat']) {
    expect((await request.post(path, { headers, data: {} })).status()).toBe(401);
  }
});

test('login rejects missing credentials and cross-origin POSTs', async ({ request }) => {
  expect((await request.post('/api/auth/login', { headers, data: {} })).status()).toBe(400);
  expect((await request.post('/api/auth/login', { headers: { origin: 'https://elsewhere.test' }, data: {} })).status()).toBe(403);
});

test('both demo buttons are available on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Student Demo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Teacher Demo' })).toBeVisible();
});

test.describe('live Neon Auth and staged application', () => {
  test.skip(!authenticated, 'Set E2E_RUN_AUTH=1 after provisioning the isolated Neon branch');

  test('student demo, curriculum, constellation, revisions, and logout', async ({ page }) => {
    await signIn(page, 'Student');
    await expect(page.getByRole('heading', { name: 'Learning Command Center' })).toBeVisible();
    await page.goto('/login');
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.locator('aside').getByRole('link', { name: /Learning Atlas/ }).click();
    await expect(page).toHaveURL(/\/curriculum\/module-1$/);
    await page.getByRole('link', { name: 'Study Lesson' }).first().click();
    await expect(page.getByText('Core Takeaways')).toBeVisible();
    await page.goto('/roadmap');
    await expect(page.getByRole('heading', { name: /Concept Constellation/ })).toBeVisible();
    await page.goto('/revisions');
    await expect(page.getByRole('heading', { name: 'Cognitive Revision Queue' })).toBeVisible();
    await page.goto('/teacher/students');
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: 'Sign Out' }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await page.request.get('/api/recommendations')).status()).toBe(401);
  });

  test('teacher demo opens analytics, directory, and audit while student operations are denied', async ({ page }) => {
    await signIn(page, 'Teacher');
    await page.goto('/login');
    await expect(page).toHaveURL(/\/teacher\/dashboard$/);
    await page.goto('/teacher/students');
    await expect(page.getByRole('heading', { name: 'Student Intelligence Roster' })).toBeVisible();
    await page.getByRole('link', { name: 'Audit' }).first().click();
    await expect(page.getByText('5 Pillars', { exact: true })).toBeVisible();
    await page.goto('/assessment/diagnostic');
    await expect(page).toHaveURL(/\/teacher\/dashboard$/);
    expect((await page.request.post('/api/assessment/submit', { headers, data: {} })).status()).toBe(403);
  });

  test('mobile navigation and session tampering', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, 'Student');
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('link', { name: /Learning Atlas/ }).filter({ visible: true }).click();
    await expect(page).toHaveURL(/\/curriculum\/module-1$/);
    const session = (await context.cookies()).find(cookie => cookie.name === '__Secure-neon-auth.session_token');
    expect(session?.httpOnly).toBe(true);
    expect(session?.secure).toBe(true);
    if (!session) throw new Error('No session cookie');
    await context.addCookies([{ ...session, value: 'tampered-test-session' }]);
    expect((await page.request.get('/api/recommendations')).status()).toBe(401);
  });

  test('reasoning stores evidence and mastery and the tutor responds', async ({ page }) => {
    test.skip(!writes, 'Set E2E_ALLOW_WRITES=1 only for an isolated branch');
    await signIn(page, 'Student');
    await page.goto('/assessment/diagnostic');
    await page.getByRole('button', { name: /goal-directed reasoning loops/ }).click();
    await page.getByRole('button', { name: 'Confirm & Proceed' }).click();
    await page.getByRole('button', { name: /Simulate Voice Input/ }).click();
    const pending = page.waitForResponse(response => response.url().endsWith('/api/assessment/submit'));
    await page.getByRole('button', { name: 'Submit for Cognitive Evaluation' }).click();
    const response = await pending;
    expect(response.ok()).toBe(true);
    const submission = await response.json();
    expect(submission.success).toBe(true);
    expect(submission.mastery.masteryUpdated).toBe(true);
    const mastery = await page.request.post('/api/mastery/update', { headers, data: { assessmentId: submission.assessmentId } });
    expect((await mastery.json()).finalScore).toBe(submission.mastery.finalScore);
    await page.goto('/dashboard');
    await page.reload();
    await expect(page.getByText(/Latest assessment · LLM vs AI Agent/)).toBeVisible();
    await page.goto('/tutor');
    const tutor = page.waitForResponse(result => result.url().endsWith('/api/tutor/chat'));
    await page.locator('main input').fill('How does an agent react to tool feedback?');
    await page.locator('main input').press('Enter');
    const tutorResponse = await tutor;
    expect(tutorResponse.ok()).toBe(true);
    const { message } = await tutorResponse.json();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  });
});
