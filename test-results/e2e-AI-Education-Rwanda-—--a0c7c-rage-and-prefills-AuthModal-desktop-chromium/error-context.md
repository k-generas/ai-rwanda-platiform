# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e.spec.ts >> AI Education Rwanda — E2E Functional & Security Flows >> Referral invite link captures ?ref=CODE, persists in localStorage, and prefills AuthModal
- Location: tests/e2e.spec.ts:191:3

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 4

- Array []
+ Array [
+   "WebSocket closed without opened.",
+   "WebSocket closed without opened.",
+ ]
```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - banner [ref=f1e4]:
    - generic [ref=f1e5]:
      - button "AI Education Rwanda" [ref=f1e6]
      - generic [ref=f1e11]:
        - searchbox "Search platform" [ref=f1e14]
        - button "Notifications" [ref=f1e16]
        - button "Sign in" [ref=f1e21]
  - generic [ref=f1e23]:
    - generic [ref=f1e24]:
      - navigation "Primary navigation" [ref=f1e25]:
        - button "Home" [ref=f1e26]
        - button "Events" [ref=f1e31]
        - button "Courses" [ref=f1e35]
        - button "Projects" [ref=f1e40]
        - button "About" [ref=f1e44]
      - generic [ref=f1e49]:
        - button "28-Day Challenge" [ref=f1e50]
        - button "My Certificates" [ref=f1e55]
        - button "Education" [ref=f1e60]
        - button "Small Business" [ref=f1e64]
        - button "Nonprofits & NGOs" [ref=f1e70]
        - button "Organizations" [ref=f1e74]
      - generic [ref=f1e78]: Kigali · EN & Kinyarwanda
    - generic [ref=f1e85]:
      - generic [ref=f1e88]:
        - group "Course language selector" [ref=f1e89]:
          - button "English" [ref=f1e90]
          - button "Kinyarwanda" [ref=f1e91]
        - button "Verify certificate" [ref=f1e92]
      - main [ref=f1e93]:
        - generic [ref=f1e94]:
          - generic [ref=f1e95]:
            - button "Syllabus" [ref=f1e97]
            - generic [ref=f1e101]:
              - generic [ref=f1e102]: Day 1 / 28
              - generic [aria-hidden] [ref=f1e103]: ·
              - generic [ref=f1e104]: 8 min
              - generic [aria-hidden] [ref=f1e105]: ·
              - generic [ref=f1e106]: Level 1
              - generic [aria-hidden] [ref=f1e107]: ·
              - generic [ref=f1e108]: AER-P01
          - generic [ref=f1e109]:
            - complementary [ref=f1e110]:
              - generic [ref=f1e111]:
                - generic [ref=f1e112]:
                  - generic [ref=f1e113]:
                    - paragraph [ref=f1e114]: AER-P01 · Navigator
                    - paragraph [ref=f1e115]: 28 days
                  - button "Syllabus" [ref=f1e116]
                - searchbox "Find day or topic..." [ref=f1e121]
                - generic [ref=f1e122]:
                  - button "All" [ref=f1e123]
                  - button "W1" [ref=f1e124]
                  - button "W2" [ref=f1e125]
                  - button "W3" [ref=f1e126]
                  - button "W4" [ref=f1e127]
                - generic [ref=f1e128]:
                  - button "D1 · Sample Introduction to Artificial Intelligence" [ref=f1e129]:
                    - generic [ref=f1e130]:
                      - generic [ref=f1e131]:
                        - generic [ref=f1e132]: D1
                        - generic [ref=f1e133]: · Sample
                      - paragraph [ref=f1e134]: Introduction to Artificial Intelligence
                  - button "D2 · Sample AI vs Machine Learning vs Deep Learning" [ref=f1e135]:
                    - generic [ref=f1e136]:
                      - generic [ref=f1e137]:
                        - generic [ref=f1e138]: D2
                        - generic [ref=f1e139]: · Sample
                      - paragraph [ref=f1e140]: AI vs Machine Learning vs Deep Learning
                  - button "D3 Generative AI and Large Language Models" [ref=f1e141]:
                    - generic [ref=f1e142]:
                      - generic [ref=f1e143]: D3
                      - paragraph [ref=f1e145]: Generative AI and Large Language Models
                  - button "D4 How AI Generates Responses" [ref=f1e150]:
                    - generic [ref=f1e151]:
                      - generic [ref=f1e152]: D4
                      - paragraph [ref=f1e154]: How AI Generates Responses
                  - button "D5 Hallucinations, Bias and Fact-Checking" [ref=f1e159]:
                    - generic [ref=f1e160]:
                      - generic [ref=f1e161]: D5
                      - paragraph [ref=f1e163]: Hallucinations, Bias and Fact-Checking
                  - button "D6 Responsible AI, Privacy and Ethics" [ref=f1e168]:
                    - generic [ref=f1e169]:
                      - generic [ref=f1e170]: D6
                      - paragraph [ref=f1e172]: Responsible AI, Privacy and Ethics
                  - button "D7 Weekly Assessment 01" [ref=f1e177]:
                    - generic [ref=f1e178]:
                      - generic [ref=f1e179]: D7
                      - paragraph [ref=f1e181]: Weekly Assessment 01
                  - button "D8 · Sample Introduction to Prompt Engineering" [ref=f1e186]:
                    - generic [ref=f1e187]:
                      - generic [ref=f1e188]:
                        - generic [ref=f1e189]: D8
                        - generic [ref=f1e190]: · Sample
                      - paragraph [ref=f1e191]: Introduction to Prompt Engineering
                  - button "D9 Anatomy of a Good Prompt" [ref=f1e192]:
                    - generic [ref=f1e193]:
                      - generic [ref=f1e194]: D9
                      - paragraph [ref=f1e196]: Anatomy of a Good Prompt
                  - button "D10 Advanced Prompting Techniques" [ref=f1e201]:
                    - generic [ref=f1e202]:
                      - generic [ref=f1e203]: D10
                      - paragraph [ref=f1e205]: Advanced Prompting Techniques
                  - button "D11 AI Research and Document Analysis" [ref=f1e210]:
                    - generic [ref=f1e211]:
                      - generic [ref=f1e212]: D11
                      - paragraph [ref=f1e214]: AI Research and Document Analysis
                  - button "D12 AI for Writing, Communication and Productivity" [ref=f1e219]:
                    - generic [ref=f1e220]:
                      - generic [ref=f1e221]: D12
                      - paragraph [ref=f1e223]: AI for Writing, Communication and Productivity
                  - button "D13 Prompt Chaining and Reusable Prompt Systems" [ref=f1e228]:
                    - generic [ref=f1e229]:
                      - generic [ref=f1e230]: D13
                      - paragraph [ref=f1e232]: Prompt Chaining and Reusable Prompt Systems
                  - button "D14 Weekly Assessment 02" [ref=f1e237]:
                    - generic [ref=f1e238]:
                      - generic [ref=f1e239]: D14
                      - paragraph [ref=f1e241]: Weekly Assessment 02
                  - button "D15 · Sample Introduction to Automation" [ref=f1e246]:
                    - generic [ref=f1e247]:
                      - generic [ref=f1e248]:
                        - generic [ref=f1e249]: D15
                        - generic [ref=f1e250]: · Sample
                      - paragraph [ref=f1e251]: Introduction to Automation
                  - button "D16 Workflow Mapping and Process Design" [ref=f1e252]:
                    - generic [ref=f1e253]:
                      - generic [ref=f1e254]: D16
                      - paragraph [ref=f1e256]: Workflow Mapping and Process Design
                  - button "D17 Introduction to Automation Platforms" [ref=f1e261]:
                    - generic [ref=f1e262]:
                      - generic [ref=f1e263]: D17
                      - paragraph [ref=f1e265]: Introduction to Automation Platforms
                  - button "D18 Connecting Applications and Mapping Data" [ref=f1e270]:
                    - generic [ref=f1e271]:
                      - generic [ref=f1e272]: D18
                      - paragraph [ref=f1e274]: Connecting Applications and Mapping Data
                  - button "D19 Build a Form-to-Spreadsheet-to-Email Workflow" [ref=f1e279]:
                    - generic [ref=f1e280]:
                      - generic [ref=f1e281]: D19
                      - paragraph [ref=f1e283]: Build a Form-to-Spreadsheet-to-Email Workflow
                  - button "D20 Conditions, Filters, Scheduling and Error Handling" [ref=f1e288]:
                    - generic [ref=f1e289]:
                      - generic [ref=f1e290]: D20
                      - paragraph [ref=f1e292]: Conditions, Filters, Scheduling and Error Handling
                  - button "D21 Weekly Assessment 03" [ref=f1e297]:
                    - generic [ref=f1e298]:
                      - generic [ref=f1e299]: D21
                      - paragraph [ref=f1e301]: Weekly Assessment 03
                  - button "D22 · Sample Introduction to AI-Powered Automation" [ref=f1e306]:
                    - generic [ref=f1e307]:
                      - generic [ref=f1e308]:
                        - generic [ref=f1e309]: D22
                        - generic [ref=f1e310]: · Sample
                      - paragraph [ref=f1e311]: Introduction to AI-Powered Automation
                  - button "D23 AI Classification, Extraction and Summarization" [ref=f1e312]:
                    - generic [ref=f1e313]:
                      - generic [ref=f1e314]: D23
                      - paragraph [ref=f1e316]: AI Classification, Extraction and Summarization
                  - button "D24 Build an AI-Powered Information Processing Workflow" [ref=f1e321]:
                    - generic [ref=f1e322]:
                      - generic [ref=f1e323]: D24
                      - paragraph [ref=f1e325]: Build an AI-Powered Information Processing Workflow
                  - button "D25 Introduction to AI Agents" [ref=f1e330]:
                    - generic [ref=f1e331]:
                      - generic [ref=f1e332]: D25
                      - paragraph [ref=f1e334]: Introduction to AI Agents
                  - button "D26 Human Approval, Security and Reliability" [ref=f1e339]:
                    - generic [ref=f1e340]:
                      - generic [ref=f1e341]: D26
                      - paragraph [ref=f1e343]: Human Approval, Security and Reliability
                  - button "D27 Final Project Development" [ref=f1e348]:
                    - generic [ref=f1e349]:
                      - generic [ref=f1e350]: D27
                      - paragraph [ref=f1e352]: Final Project Development
                  - button "D28 Final Assessment and Project Demonstration" [ref=f1e357]:
                    - generic [ref=f1e358]:
                      - generic [ref=f1e359]: D28
                      - paragraph [ref=f1e361]: Final Assessment and Project Demonstration
                - paragraph [ref=f1e366]: "Tip: Alt + ← / → switches day"
            - article [ref=f1e368]:
              - generic [ref=f1e370]:
                - paragraph [ref=f1e371]: 28-Day Practical AI Challenge · Free Sample Lesson
                - 'heading "Day 1: Introduction to Artificial Intelligence" [level=1] [ref=f1e372]'
                - paragraph [ref=f1e373]: Many people think AI is magic or only for programmers. In reality, AI is software trained on patterns in data so it can recognize, summarize, classify, and generate useful outputs.
              - generic [ref=f1e374]:
                - generic [ref=f1e375]:
                  - generic [ref=f1e376]:
                    - paragraph [ref=f1e377]:
                      - strong [ref=f1e378]: "Expected Deliverable:"
                      - text: Personal AI application worksheet
                    - paragraph [ref=f1e379]: "Worksheet: Day 1 Personal AI Worksheet"
                  - button "Open Toolkit & Templates" [ref=f1e380]
                - generic [ref=f1e381]:
                  - generic [ref=f1e382]: "Jump:"
                  - link "01 Objectives" [ref=f1e383] [cursor=pointer]:
                    - /url: "#sec-objectives"
                  - link "02–03 Explanations" [ref=f1e384] [cursor=pointer]:
                    - /url: "#sec-explanations"
                  - link "04–05 Examples" [ref=f1e385] [cursor=pointer]:
                    - /url: "#sec-examples"
                  - link "06 Exercise & Template" [ref=f1e386] [cursor=pointer]:
                    - /url: "#sec-exercise"
                  - link "09 Knowledge Check" [ref=f1e387] [cursor=pointer]:
                    - /url: "#sec-check"
              - generic [ref=f1e388]:
                - heading "01. Learning Objectives" [level=2] [ref=f1e389]
                - list [ref=f1e390]:
                  - listitem [ref=f1e391]:
                    - generic [ref=f1e395]: Define artificial intelligence in plain, practical terms.
                  - listitem [ref=f1e396]:
                    - generic [ref=f1e400]: Distinguish traditional rule-based software from pattern-learning AI systems.
                  - listitem [ref=f1e401]:
                    - generic [ref=f1e405]: Identify three realistic AI use cases in Rwandan education and business.
              - generic [ref=f1e406]:
                - generic [ref=f1e407]:
                  - heading "02. Simple Explanation" [level=2] [ref=f1e408]
                  - paragraph [ref=f1e409]: Traditional software follows fixed rules written by a human ("If button A is clicked, open page B"). AI learns patterns from thousands of examples so it can handle messy human input like a question written in mixed English and Kinyarwanda.
                - generic [ref=f1e410]:
                  - heading "03. Technical Explanation" [level=2] [ref=f1e411]
                  - paragraph [ref=f1e412]: Modern AI combines statistical pattern recognition, optimization algorithms, and neural network weights tuned across large datasets. Rather than executing hard-coded if/else branches for every sentence, it computes probabilities over learned representations.
              - generic [ref=f1e413]:
                - generic [ref=f1e414]:
                  - heading "04. Global Real-World Example" [level=2] [ref=f1e415]
                  - paragraph [ref=f1e416]: A customer support team sorts 400 incoming emails per morning into Billing, Technical Support, and Partnerships automatically.
                - generic [ref=f1e417]:
                  - heading "05. Rwanda-Relevant Example" [level=2] [ref=f1e418]
                  - paragraph [ref=f1e419]: A TVET student in Kigali or Huye uses AI to translate technical carpentry or solar-installation manuals into clear step-by-step study notes before practical exams.
              - generic [ref=f1e420]:
                - generic [ref=f1e421]:
                  - heading "06. Practical Demonstration & Step-by-Step Exercise" [level=2] [ref=f1e422]
                  - generic [ref=f1e423]: ChatGPT · Google Gemini
                - paragraph [ref=f1e424]: "Ask Gemini or ChatGPT to explain a concept you are studying today at two levels: first for a secondary school student, then for a small business owner."
                - list [ref=f1e425]:
                  - listitem [ref=f1e426]:
                    - generic [ref=f1e427]: "01."
                    - generic [ref=f1e428]: Open ChatGPT or Google Gemini (free tier).
                  - listitem [ref=f1e429]:
                    - generic [ref=f1e430]: "02."
                    - generic [ref=f1e431]: Pick one real task from your school, work, or shop.
                  - listitem [ref=f1e432]:
                    - generic [ref=f1e433]: "03."
                    - generic [ref=f1e434]: Run the Day 1 starter prompt below and inspect where the AI helped vs where it missed local context.
                  - listitem [ref=f1e435]:
                    - generic [ref=f1e436]: "04."
                    - generic [ref=f1e437]: Write down one way you would verify the result before trusting it.
                - generic [ref=f1e438]:
                  - generic [ref=f1e439]:
                    - generic [ref=f1e440]: Reusable Prompt / Workflow Template
                    - button "Copy template" [ref=f1e441]
                  - generic [ref=f1e446]: Explain [TOPIC] in simple everyday language for someone in Rwanda. Give 1 practical example and list 2 things I must double-check myself.
              - generic [ref=f1e447]:
                - generic [ref=f1e448]:
                  - heading "07. Common Mistakes" [level=2] [ref=f1e449]
                  - list [ref=f1e450]:
                    - listitem [ref=f1e451]: — Treating AI as an all-knowing authority instead of a fallible assistant.
                    - listitem [ref=f1e452]: — Pasting private ID numbers, phone numbers, or customer passwords into public AI chats.
                - generic [ref=f1e453]:
                  - heading "08. Limitations & Privacy Risks" [level=2] [ref=f1e454]
                  - paragraph [ref=f1e455]: AI does not genuinely understand truth or local legal obligations. Never skip human judgment for financial, medical, or legal decisions.
              - generic [ref=f1e456]:
                - heading "09. Knowledge Check" [level=2] [ref=f1e457]
                - paragraph [ref=f1e458]: What makes AI different from traditional rule-based software?
                - generic [ref=f1e459]:
                  - button "AI learns patterns from examples rather than relying solely on fixed human-written rules" [ref=f1e460]
                  - button "AI never makes factual errors" [ref=f1e461]
                  - button "AI always requires paid subscriptions" [ref=f1e462]
              - generic [ref=f1e463]:
                - generic [ref=f1e469]:
                  - paragraph [ref=f1e470]: Enjoyed Day 1? Invite a friend (10% off + 250 RWF reward)
                  - paragraph [ref=f1e471]: Activate your personal referral link in Refer & Earn to invite classmates and earn MoMo rewards or course credits.
                - button "Get My Referral Link" [ref=f1e473]
              - generic [ref=f1e479]:
                - generic [ref=f1e480]:
                  - paragraph [ref=f1e481]: Reflection Question
                  - paragraph [ref=f1e482]: Which repetitive reading or writing task in your week could save 30 minutes if assisted—and verified—by AI?
                - button "Day 2" [ref=f1e484]
      - contentinfo [ref=f1e488]:
        - generic [ref=f1e489]:
          - generic [ref=f1e490]:
            - generic [ref=f1e491]:
              - paragraph [ref=f1e492]: AI Education Rwanda
              - paragraph [ref=f1e493]: Learn AI. Apply AI. Build with AI. Practical bilingual AI education for students, professionals, and businesses.
              - generic [ref=f1e494]:
                - generic [ref=f1e495]: "Language:"
                - button "English" [ref=f1e496]
                - generic [aria-hidden] [ref=f1e497]: /
                - button "Kinyarwanda" [ref=f1e498]
            - generic [ref=f1e499]:
              - paragraph [ref=f1e500]: Platform
              - button "Courses & 28-Day Challenge" [ref=f1e501]
              - button "Live Workshops & Events" [ref=f1e502]
              - button "Projects & Free Tools" [ref=f1e503]
            - generic [ref=f1e504]:
              - paragraph [ref=f1e505]: Trust & Verification
              - button "Verify a Certificate" [ref=f1e506]
              - button "About, FAQ & Contact" [ref=f1e507]
              - generic [ref=f1e508]:
                - button "Terms & Conditions" [ref=f1e509]
                - button "Privacy Policy" [ref=f1e510]
          - generic [ref=f1e511]:
            - paragraph [ref=f1e512]: © 2026 AI Education Rwanda. Kigali, Rwanda.
            - paragraph [ref=f1e513]: Aligned with Rwanda Law No. 058/2021 on personal data protection.
```

# Test source

```ts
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
  138 |     await expect(page.getByText(/No Matching Certificate Found/i)).toBeVisible();
  139 |   });
  140 | 
  141 |   test('Unauthorized access to Founder/Admin APIs and Control Center UI is blocked', async ({ page }) => {
  142 |     await page.goto('/');
  143 |     await expect(page.getByText('Superadmin Control Center')).not.toBeVisible();
  144 | 
  145 |     const adminMetricsStatus = await page.evaluate(async () => {
  146 |       const r = await fetch('/api/admin/metrics');
  147 |       return r.status;
  148 |     });
  149 |     expect(adminMetricsStatus).toBe(401);
  150 | 
  151 |     const paymentVerifyStatus = await page.evaluate(async () => {
  152 |       const r = await fetch('/api/payments/verify', {
  153 |         method: 'POST',
  154 |         headers: { 'Content-Type': 'application/json' },
  155 |         body: JSON.stringify({})
  156 |       });
  157 |       return r.status;
  158 |     });
  159 |     expect(paymentVerifyStatus).toBe(401);
  160 | 
  161 |     const uploadStatus = await page.evaluate(async () => {
  162 |       const r = await fetch('/api/uploads', {
  163 |         method: 'POST',
  164 |         headers: { 'Content-Type': 'application/json' },
  165 |         body: JSON.stringify({})
  166 |       });
  167 |       return r.status;
  168 |     });
  169 |     expect(uploadStatus).toBe(401);
  170 |   });
  171 | 
  172 |   test('Social share preview metadata references 1344x756 branded preview graphic and serves HTTP 200', async ({ page }) => {
  173 |     await page.goto('/');
  174 |     await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
  175 |       'content',
  176 |       /\/assets\/aistudio\/image_c238768e\.png$/
  177 |     );
  178 |     await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1344');
  179 |     await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '756');
  180 |     await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  181 |     await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
  182 |       'content',
  183 |       /\/assets\/aistudio\/image_c238768e\.png$/
  184 |     );
  185 | 
  186 |     const imgResponse = await page.request.get('/assets/aistudio/image_c238768e.png');
  187 |     expect(imgResponse.status()).toBe(200);
  188 |     expect(imgResponse.headers()['content-type']).toContain('image/png');
  189 |   });
  190 | 
  191 |   test('Referral invite link captures ?ref=CODE, persists in localStorage, and prefills AuthModal', async ({ page }) => {
  192 |     const pageErrors: string[] = [];
  193 |     page.on('pageerror', (err) => pageErrors.push(err.message));
  194 | 
  195 |     await page.goto('/?ref=kigali_ai');
  196 |     await expect(page.getByRole('heading', { name: 'Learn AI. Apply AI. Build with AI.' })).toBeVisible();
  197 | 
  198 |     const storedCode = await page.evaluate(() => window.localStorage.getItem('aer_pending_ref_code'));
  199 |     expect(storedCode).toBe('KIGALI_AI');
  200 | 
  201 |     // Open Create Account in AuthModal and verify referral field is prefilled
  202 |     await page.getByRole('button', { name: 'Sign In' }).first().click();
  203 |     const dialog = page.getByRole('dialog');
  204 |     await dialog.getByRole('button', { name: 'Create Account' }).click();
  205 |     const refInput = dialog.getByPlaceholder('e.g. KAGIR-7F2A');
  206 |     await expect(refInput).toHaveValue('KIGALI_AI');
  207 |     await dialog.getByRole('button', { name: 'Close sign-in dialog' }).click();
  208 | 
  209 |     // Navigate to Day 1 free sample and verify viral referral prompt / CTA renders cleanly
  210 |     await page.goto('/?course=challenge-28&day=1');
  211 |     await expect(page.getByText(/Free Sample Lesson/i)).toBeVisible();
  212 |     await expect(page.getByRole('button', { name: 'Get My Referral Link' })).toBeVisible();
  213 | 
> 214 |     expect(pageErrors).toEqual([]);
      |                        ^ Error: expect(received).toEqual(expected) // deep equality
  215 |   });
  216 | });
  217 | 
```