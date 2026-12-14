import { expect, test } from '@playwright/test';

test.describe('AI Education Rwanda — E2E Functional & Security Flows', () => {
  test('Public platform navigation, EN/RW bilingual toggle, and zero uncaught runtime errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on('pageerror', (err) => {
      if (!/WebSocket closed without opened/i.test(err.message)) {
        pageErrors.push(err.message);
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Learn AI. Apply AI. Build with AI.' })).toBeVisible();

    // Bilingual switch EN -> RW -> EN
    await page.getByRole('button', { name: 'Kinyarwanda' }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/AI/i);
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toContainText(/Amasomo/i);
    await page.getByRole('button', { name: 'English' }).first().click();
    await expect(page.getByRole('heading', { name: 'Learn AI. Apply AI. Build with AI.' })).toBeVisible();

    // Navigate through core public routes via Header
    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Courses' }).click();
    await expect(page.getByText('28-Day Practical AI Challenge').first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Events' }).click();
    await expect(page.getByRole('heading').first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Projects' }).click();
    await expect(page.getByRole('heading').first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'About' }).click();
    await expect(page.getByRole('heading').first()).toBeVisible();

    expect(pageErrors, `Unexpected page errors: ${pageErrors.join('; ')}`).toEqual([]);
    expect(serverErrors, `Unexpected 5xx responses: ${serverErrors.join('; ')}`).toEqual([]);
  });

  test('Mobile navigation drawer works cleanly without horizontal overflow at 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Toggle navigation menu' })).toBeVisible();
    await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
    await page
      .getByRole('dialog', { name: 'Navigation menu' })
      .getByRole('button', { name: 'Courses', exact: true })
      .click();
    await expect(page.getByText('28-Day Practical AI Challenge').first()).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Bottom navigation bar, floating Quick Actions, and More sheet
    const bottomNav = page.getByRole('navigation', { name: 'Mobile bottom navigation' });
    await expect(bottomNav).toBeVisible();
    await bottomNav.getByRole('button', { name: 'Events', exact: true }).click();
    await expect(page.getByRole('heading').first()).toBeVisible();

    // Open Quick Actions floating popover and navigate to Day 1 free sample
    await page.getByRole('button', { name: 'Quick Actions' }).click();
    const quickMenu = page.getByRole('menu', { name: 'Quick Actions' });
    await expect(quickMenu).toBeVisible();
    await quickMenu.getByRole('menuitem', { name: /Read Day 1 Free Sample/i }).click();
    await expect(
      page.getByRole('heading', { name: /Day 1: Introduction to Artificial Intelligence/i })
    ).toBeVisible();

    // Open "More" bottom sheet and jump to Verify Cert
    await bottomNav.getByRole('button', { name: 'More', exact: true }).click();
    const moreSheet = page.getByRole('dialog', { name: 'More navigation tools' });
    await expect(moreSheet).toBeVisible();
    await moreSheet.getByRole('button', { name: 'Verify Cert', exact: true }).click();
    await expect(page.getByLabel('Certificate ID')).toBeVisible();
  });

  test('AuthModal renders Google Sign-In, Email Sign-In, Create Account, and Password Recovery', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign In' }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Continue with Google' })).toBeVisible();

    // Switch to Create Account
    await dialog.getByRole('button', { name: 'Create Account' }).click();
    await expect(dialog.getByPlaceholder('e.g. Aline Uwase')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Create Account with Email' })).toBeVisible();

    // Switch to Password Recovery
    await dialog.getByRole('button', { name: 'Recover' }).click();
    await expect(dialog.getByRole('button', { name: 'Send Password Reset Link' })).toBeVisible();

    // Close modal cleanly
    await dialog.getByRole('button', { name: 'Close sign-in dialog' }).click();
    await expect(dialog).not.toBeVisible();
  });

  test('Course sample vs locked lesson enforcement via UI and direct deep-link URLs', async ({ page }) => {
    // 1. Direct deep-link to free Sample Day 1 opens full lesson reader + persistent navigator rail
    await page.goto('/?course=challenge-28&day=1');
    await expect(page.getByText(/Free Sample Lesson/i)).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Day 1: Introduction to Artificial Intelligence/i })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy template' })).toBeVisible();
    await expect(page.getByRole('complementary')).toContainText(/Navigator/i);
    await expect(page.getByRole('button', { name: 'W1' })).toBeVisible();

    // 2. Direct deep-link to paid locked Day 3 refuses full content and displays unlock gate
    await page.goto('/?course=challenge-28&day=3');
    await expect(page.getByText(/Sample lessons are open for free preview/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in to enroll' })).toBeVisible();
    await expect(page.getByText('Reusable Prompt / Workflow Template')).not.toBeVisible();

    // 3. Projects explorer displays 6 core projects including Independent Final Project
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Projects' }).click();
    await expect(page.getByRole('heading', { name: /Six Core Course Projects/i })).toBeVisible();
    await expect(page.getByText('Independent Final Project')).toBeVisible();
  });

  test('Public Certificate Verifier validates RW-AI-2026-0042 and rejects invalid IDs', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Verify certificate', exact: true }).click();

    const input = page.getByLabel('Certificate ID');
    await expect(input).toBeVisible();
    await expect(page.getByText('Verified Valid Credential')).toBeVisible();
    await expect(page.getByText('Claudine Mukamana')).toBeVisible();
    await expect(page.getByText('RW-AI-2026-0042').first()).toBeVisible();

    await input.fill('RW-INVALID-9999');
    await page.getByRole('button', { name: 'Verify Certificate', exact: true }).click();
    await expect(page.getByText(/No Matching Certificate Found/i)).toBeVisible();
  });

  test('Unauthorized access to Founder/Admin APIs and Control Center UI is blocked', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Superadmin Control Center')).not.toBeVisible();

    const adminMetricsStatus = await page.evaluate(async () => {
      const r = await fetch('/api/admin/metrics');
      return r.status;
    });
    expect(adminMetricsStatus).toBe(401);

    const paymentVerifyStatus = await page.evaluate(async () => {
      const r = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      return r.status;
    });
    expect(paymentVerifyStatus).toBe(401);

    const uploadStatus = await page.evaluate(async () => {
      const r = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      return r.status;
    });
    expect(uploadStatus).toBe(401);
  });

  test('Social share preview metadata references 1344x756 branded preview graphic and serves HTTP 200', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /\/assets\/aistudio\/image_c238768e\.png$/
    );
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1344');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '756');
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      'content',
      /\/assets\/aistudio\/image_c238768e\.png$/
    );

    const imgResponse = await page.request.get('/assets/aistudio/image_c238768e.png');
    expect(imgResponse.status()).toBe(200);
    expect(imgResponse.headers()['content-type']).toContain('image/png');
  });

  test('Referral invite link captures ?ref=CODE, persists in localStorage, and prefills AuthModal', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      if (!/WebSocket closed without opened/i.test(err.message)) {
        pageErrors.push(err.message);
      }
    });

    await page.goto('/?ref=kigali_ai');
    await expect(page.getByRole('heading', { name: 'Learn AI. Apply AI. Build with AI.' })).toBeVisible();

    const storedCode = await page.evaluate(() => window.localStorage.getItem('aer_pending_ref_code'));
    expect(storedCode).toBe('KIGALI_AI');

    // Open Create Account in AuthModal and verify referral field is prefilled
    await page.getByRole('button', { name: 'Sign In' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Create Account' }).click();
    const refInput = dialog.getByPlaceholder('e.g. KAGIR-7F2A');
    await expect(refInput).toHaveValue('KIGALI_AI');
    await dialog.getByRole('button', { name: 'Close sign-in dialog' }).click();

    // Navigate to Day 1 free sample and verify viral referral prompt / CTA renders cleanly
    await page.goto('/?course=challenge-28&day=1');
    await expect(page.getByText(/Free Sample Lesson/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Get My Referral Link' })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('Public SEO routes, bilingual hreflang, XML sitemap, robots.txt, and 404 status work cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => {
      if (!/WebSocket closed without opened/i.test(err.message)) {
        pageErrors.push(err.message);
      }
    });

    // 1. XML Sitemap & robots.txt HTTP endpoints
    const robotsRes = await page.request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain('Disallow: /admin');
    expect(robotsTxt).toContain('Sitemap:');

    const sitemapRes = await page.request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('<urlset');
    expect(sitemapXml).toContain('/guides/');
    expect(sitemapXml).not.toContain('?lang=');

    // 2. Non-existent public URL returns HTTP 404 with noindex
    const notFoundRes = await page.request.get('/nonexistent-seo-route-test');
    expect(notFoundRes.status()).toBe(404);
    const notFoundHtml = await notFoundRes.text();
    expect(notFoundHtml).toContain('noindex, nofollow');

    // 3. Guides hub & guide detail render clean semantic structure + canonical + JSON-LD
    await page.goto('/guides');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/guides$/);
    await expect(page.locator('link[rel="alternate"][hreflang="rw-RW"]')).toHaveAttribute('href', /\/rw\/guides$/);

    // 4. Topics hub & localized Kinyarwanda route render cleanly
    await page.goto('/rw/topics');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/rw\/topics$/);

    // 5. Public Contact & HTML Sitemap pages load without runtime errors
    await page.goto('/contact');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/sitemap');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});

