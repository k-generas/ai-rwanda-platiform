# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e.spec.ts >> AI Education Rwanda — E2E Functional & Security Flows >> Public platform navigation, EN/RW bilingual toggle, and zero uncaught runtime errors
- Location: tests/e2e.spec.ts:4:3

# Error details

```
Error: Unexpected page errors: WebSocket closed without opened.

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 3

- Array []
+ Array [
+   "WebSocket closed without opened.",
+ ]
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - button "AI Education Rwanda" [ref=e6]
      - generic [ref=e11]:
        - searchbox "Search platform" [ref=e14]
        - button "Notifications" [ref=e16]
        - button "Sign in" [ref=e21]
  - generic [ref=e23]:
    - generic [ref=e24]:
      - navigation "Primary navigation" [ref=e25]:
        - button "Home" [ref=e26]
        - button "Events" [ref=e31]
        - button "Courses" [ref=e35]
        - button "Projects" [ref=e40]
        - button "About" [active] [ref=e44]
      - generic [ref=e49]:
        - button "28-Day Challenge" [ref=e50]
        - button "My Certificates" [ref=e55]
        - button "Education" [ref=e60]
        - button "Small Business" [ref=e64]
        - button "Nonprofits & NGOs" [ref=e70]
        - button "Organizations" [ref=e74]
      - generic [ref=e78]: Kigali · EN & Kinyarwanda
    - generic [ref=e85]:
      - generic [ref=e88]:
        - group "Course language selector" [ref=e89]:
          - button "English" [ref=e90]
          - button "Kinyarwanda" [ref=e91]
        - button "Verify certificate" [ref=e92]
      - main [ref=e93]:
        - generic [ref=e94]:
          - generic [ref=e95]:
            - generic [ref=e96]:
              - paragraph [ref=e97]: About AI Education Rwanda
              - heading "Moving learners from basic AI chat to practical systems." [level=1] [ref=e98]
              - paragraph [ref=e99]: Our mission is to make practical AI education accessible in both English and Kinyarwanda—starting in Rwanda and expanding across East Africa—so individuals and small organizations can solve real problems responsibly.
            - generic [ref=e100]:
              - heading "Geographic Expansion Roadmap" [level=2] [ref=e101]
              - generic [ref=e102]:
                - generic [ref=e103]:
                  - generic [ref=e104]: Stage 1
                  - generic [ref=e105]: Rwanda (Pilot & Core Cohorts)
                - generic [ref=e106]:
                  - generic [ref=e107]: Stage 2
                  - generic [ref=e108]: East Africa Regional Expansion
                - generic [ref=e109]:
                  - generic [ref=e110]: Stage 3
                  - generic [ref=e111]: Pan-African Bilingual Tracks
                - generic [ref=e112]:
                  - generic [ref=e113]: Stage 4
                  - generic [ref=e114]: Global Practical AI Community
          - generic [ref=e115]:
            - heading "Core Operating Principles" [level=2] [ref=e116]
            - generic [ref=e117]:
              - generic [ref=e118]:
                - generic [ref=e119]: "01"
                - paragraph [ref=e120]: Education before technology.
              - generic [ref=e121]:
                - generic [ref=e122]: "02"
                - paragraph [ref=e123]: Practical skills before certificates.
              - generic [ref=e124]:
                - generic [ref=e125]: "03"
                - paragraph [ref=e126]: Understanding before memorizing prompts.
              - generic [ref=e127]:
                - generic [ref=e128]: "04"
                - paragraph [ref=e129]: Workflow thinking before automation tools.
              - generic [ref=e130]:
                - generic [ref=e131]: "05"
                - paragraph [ref=e132]: Basic automation before AI agents.
              - generic [ref=e133]:
                - generic [ref=e134]: "06"
                - paragraph [ref=e135]: Human oversight for important decisions.
              - generic [ref=e136]:
                - generic [ref=e137]: "07"
                - paragraph [ref=e138]: Verify AI-generated information.
              - generic [ref=e139]:
                - generic [ref=e140]: "08"
                - paragraph [ref=e141]: Provide free-tool alternatives where possible.
              - generic [ref=e142]:
                - generic [ref=e143]: "09"
                - paragraph [ref=e144]: Make lessons mobile-friendly & low-bandwidth.
              - generic [ref=e145]:
                - generic [ref=e146]: "10"
                - paragraph [ref=e147]: Create genuine English & Kinyarwanda content.
              - generic [ref=e148]:
                - generic [ref=e149]: "11"
                - paragraph [ref=e150]: Respect learner privacy (Law No. 058/2021).
              - generic [ref=e151]:
                - generic [ref=e152]: "12"
                - paragraph [ref=e153]: Do not claim unobtained accreditation.
          - generic [ref=e154]:
            - generic [ref=e155]:
              - heading "Frequently Asked Questions" [level=2] [ref=e156]
              - generic [ref=e157]:
                - heading "Do I need coding experience or paid AI subscriptions?" [level=3] [ref=e158]
                - paragraph [ref=e159]: No. All Week 1–4 exercises use free tiers of ChatGPT, Google Gemini, NotebookLM, Google Workspace, and Make.
              - generic [ref=e160]:
                - heading "Can I complete the 28-Day Challenge on a smartphone?" [level=3] [ref=e161]
                - paragraph [ref=e162]: You can read all lessons and run prompt exercises on a phone. Week 3–4 automation builds require access to a laptop.
              - generic [ref=e163]:
                - heading "How is learner data protected?" [level=3] [ref=e164]
                - paragraph [ref=e165]: Learner profiles and records follow strict access rules aligned with Rwanda Law No. 058/2021 on personal data protection and privacy. Mobile Money PINs are never requested or stored.
            - generic [ref=e166]:
              - heading "Contact & Institutional Inquiries" [level=2] [ref=e167]
              - paragraph [ref=e168]: Questions about student cohorts, school partnerships, or corporate workshops? Send a message.
              - generic [ref=e169]:
                - generic [ref=e170]:
                  - generic [ref=e171]: Full name
                  - textbox "Full name" [ref=e172]
                - generic [ref=e173]:
                  - generic [ref=e174]: Email address
                  - textbox "Email address" [ref=e175]
                - generic [ref=e176]:
                  - generic [ref=e177]: Topic
                  - combobox "Topic" [ref=e178]:
                    - option "Student / Enrollment Question" [selected]
                    - option "TVET / University Partnership"
                    - option "Corporate / NGO Workshop"
                    - option "Certificate Verification Support"
                - generic [ref=e179]:
                  - generic [ref=e180]: Message
                  - textbox "Message" [ref=e181]
                - button "Send message" [ref=e182]
      - contentinfo [ref=e183]:
        - generic [ref=e184]:
          - generic [ref=e185]:
            - generic [ref=e186]:
              - paragraph [ref=e187]: AI Education Rwanda
              - paragraph [ref=e188]: Learn AI. Apply AI. Build with AI. Practical bilingual AI education for students, professionals, and businesses.
              - generic [ref=e189]:
                - generic [ref=e190]: "Language:"
                - button "English" [ref=e191]
                - generic [aria-hidden] [ref=e192]: /
                - button "Kinyarwanda" [ref=e193]
            - generic [ref=e194]:
              - paragraph [ref=e195]: Platform
              - button "Courses & 28-Day Challenge" [ref=e196]
              - button "Live Workshops & Events" [ref=e197]
              - button "Projects & Free Tools" [ref=e198]
            - generic [ref=e199]:
              - paragraph [ref=e200]: Trust & Verification
              - button "Verify a Certificate" [ref=e201]
              - button "About, FAQ & Contact" [ref=e202]
              - generic [ref=e203]:
                - button "Terms & Conditions" [ref=e204]
                - button "Privacy Policy" [ref=e205]
          - generic [ref=e206]:
            - paragraph [ref=e207]: © 2026 AI Education Rwanda. Kigali, Rwanda.
            - paragraph [ref=e208]: Aligned with Rwanda Law No. 058/2021 on personal data protection.
```

# Test source

```ts
  1   | import { expect, test } from '@playwright/test';
  2   | 
  3   | test.describe('AI Education Rwanda — E2E Functional & Security Flows', () => {
  4   |   test('Public platform navigation, EN/RW bilingual toggle, and zero uncaught runtime errors', async ({ page }) => {
  5   |     const pageErrors: string[] = [];
  6   |     const serverErrors: string[] = [];
  7   |     page.on('pageerror', (err) => pageErrors.push(err.message));
  8   |     page.on('response', (res) => {
  9   |       if (res.status() >= 500) {
  10  |         serverErrors.push(`${res.status()} ${res.url()}`);
  11  |       }
  12  |     });
  13  | 
  14  |     await page.goto('/');
  15  |     await expect(page.getByRole('heading', { name: 'Learn AI. Apply AI. Build with AI.' })).toBeVisible();
  16  | 
  17  |     // Bilingual switch EN -> RW -> EN
  18  |     await page.getByRole('button', { name: 'Kinyarwanda' }).first().click();
  19  |     await expect(page.getByRole('heading', { level: 1 })).toContainText(/AI/i);
  20  |     await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toContainText(/Amasomo/i);
  21  |     await page.getByRole('button', { name: 'English' }).first().click();
  22  |     await expect(page.getByRole('heading', { name: 'Learn AI. Apply AI. Build with AI.' })).toBeVisible();
  23  | 
  24  |     // Navigate through core public routes via Header
  25  |     await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Courses' }).click();
  26  |     await expect(page.getByText('28-Day Practical AI Challenge').first()).toBeVisible();
  27  | 
  28  |     await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Events' }).click();
  29  |     await expect(page.getByRole('heading').first()).toBeVisible();
  30  | 
  31  |     await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Projects' }).click();
  32  |     await expect(page.getByRole('heading').first()).toBeVisible();
  33  | 
  34  |     await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'About' }).click();
  35  |     await expect(page.getByRole('heading').first()).toBeVisible();
  36  | 
> 37  |     expect(pageErrors, `Unexpected page errors: ${pageErrors.join('; ')}`).toEqual([]);
      |                                                                            ^ Error: Unexpected page errors: WebSocket closed without opened.
  38  |     expect(serverErrors, `Unexpected 5xx responses: ${serverErrors.join('; ')}`).toEqual([]);
  39  |   });
  40  | 
  41  |   test('Mobile navigation drawer works cleanly without horizontal overflow at 375px', async ({ page }) => {
  42  |     await page.setViewportSize({ width: 375, height: 812 });
  43  |     await page.goto('/');
  44  |     await expect(page.getByRole('button', { name: 'Toggle navigation menu' })).toBeVisible();
  45  |     await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  46  |     await page
  47  |       .getByRole('dialog', { name: 'Navigation menu' })
  48  |       .getByRole('button', { name: 'Courses', exact: true })
  49  |       .click();
  50  |     await expect(page.getByText('28-Day Practical AI Challenge').first()).toBeVisible();
  51  | 
  52  |     const hasHorizontalOverflow = await page.evaluate(
  53  |       () => document.documentElement.scrollWidth > window.innerWidth + 2
  54  |     );
  55  |     expect(hasHorizontalOverflow).toBe(false);
  56  | 
  57  |     // Bottom navigation bar, floating Quick Actions, and More sheet
  58  |     const bottomNav = page.getByRole('navigation', { name: 'Mobile bottom navigation' });
  59  |     await expect(bottomNav).toBeVisible();
  60  |     await bottomNav.getByRole('button', { name: 'Events', exact: true }).click();
  61  |     await expect(page.getByRole('heading').first()).toBeVisible();
  62  | 
  63  |     // Open Quick Actions floating popover and navigate to Day 1 free sample
  64  |     await page.getByRole('button', { name: 'Quick Actions' }).click();
  65  |     const quickMenu = page.getByRole('menu', { name: 'Quick Actions' });
  66  |     await expect(quickMenu).toBeVisible();
  67  |     await quickMenu.getByRole('menuitem', { name: /Read Day 1 Free Sample/i }).click();
  68  |     await expect(
  69  |       page.getByRole('heading', { name: /Day 1: Introduction to Artificial Intelligence/i })
  70  |     ).toBeVisible();
  71  | 
  72  |     // Open "More" bottom sheet and jump to Verify Cert
  73  |     await bottomNav.getByRole('button', { name: 'More', exact: true }).click();
  74  |     const moreSheet = page.getByRole('dialog', { name: 'More navigation tools' });
  75  |     await expect(moreSheet).toBeVisible();
  76  |     await moreSheet.getByRole('button', { name: 'Verify Cert', exact: true }).click();
  77  |     await expect(page.getByLabel('Certificate ID')).toBeVisible();
  78  |   });
  79  | 
  80  |   test('AuthModal renders Google Sign-In, Email Sign-In, Create Account, and Password Recovery', async ({ page }) => {
  81  |     await page.goto('/');
  82  |     await page.getByRole('button', { name: 'Sign In' }).first().click();
  83  | 
  84  |     const dialog = page.getByRole('dialog');
  85  |     await expect(dialog).toBeVisible();
  86  |     await expect(dialog.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  87  | 
  88  |     // Switch to Create Account
  89  |     await dialog.getByRole('button', { name: 'Create Account' }).click();
  90  |     await expect(dialog.getByPlaceholder('e.g. Aline Uwase')).toBeVisible();
  91  |     await expect(dialog.getByRole('button', { name: 'Create Account with Email' })).toBeVisible();
  92  | 
  93  |     // Switch to Password Recovery
  94  |     await dialog.getByRole('button', { name: 'Recover' }).click();
  95  |     await expect(dialog.getByRole('button', { name: 'Send Password Reset Link' })).toBeVisible();
  96  | 
  97  |     // Close modal cleanly
  98  |     await dialog.getByRole('button', { name: 'Close sign-in dialog' }).click();
  99  |     await expect(dialog).not.toBeVisible();
  100 |   });
  101 | 
  102 |   test('Course sample vs locked lesson enforcement via UI and direct deep-link URLs', async ({ page }) => {
  103 |     // 1. Direct deep-link to free Sample Day 1 opens full lesson reader + persistent navigator rail
  104 |     await page.goto('/?course=challenge-28&day=1');
  105 |     await expect(page.getByText(/Free Sample Lesson/i)).toBeVisible();
  106 |     await expect(
  107 |       page.getByRole('heading', { name: /Day 1: Introduction to Artificial Intelligence/i })
  108 |     ).toBeVisible();
  109 |     await expect(page.getByRole('button', { name: 'Copy template' })).toBeVisible();
  110 |     await expect(page.getByRole('complementary')).toContainText(/Navigator/i);
  111 |     await expect(page.getByRole('button', { name: 'W1' })).toBeVisible();
  112 | 
  113 |     // 2. Direct deep-link to paid locked Day 3 refuses full content and displays unlock gate
  114 |     await page.goto('/?course=challenge-28&day=3');
  115 |     await expect(page.getByText(/Sample lessons are open for free preview/i)).toBeVisible();
  116 |     await expect(page.getByRole('button', { name: 'Sign in to enroll' })).toBeVisible();
  117 |     await expect(page.getByText('Reusable Prompt / Workflow Template')).not.toBeVisible();
  118 | 
  119 |     // 3. Projects explorer displays 6 core projects including Independent Final Project
  120 |     await page.goto('/');
  121 |     await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Projects' }).click();
  122 |     await expect(page.getByRole('heading', { name: /Six Core Course Projects/i })).toBeVisible();
  123 |     await expect(page.getByText('Independent Final Project')).toBeVisible();
  124 |   });
  125 | 
  126 |   test('Public Certificate Verifier validates RW-AI-2026-0042 and rejects invalid IDs', async ({ page }) => {
  127 |     await page.goto('/');
  128 |     await page.getByRole('button', { name: 'Verify certificate', exact: true }).click();
  129 | 
  130 |     const input = page.getByLabel('Certificate ID');
  131 |     await expect(input).toBeVisible();
  132 |     await expect(page.getByText('Verified Valid Credential')).toBeVisible();
  133 |     await expect(page.getByText('Claudine Mukamana')).toBeVisible();
  134 |     await expect(page.getByText('RW-AI-2026-0042').first()).toBeVisible();
  135 | 
  136 |     await input.fill('RW-INVALID-9999');
  137 |     await page.getByRole('button', { name: 'Verify Certificate', exact: true }).click();
```