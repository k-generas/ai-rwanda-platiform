import type { Language, SeoArticle, SeoArticleCategory } from '../types.ts';

export interface SeoTopicDefinition {
  id: SeoArticleCategory;
  slug: string;
  title: { en: string; rw: string };
  shortLabel: { en: string; rw: string };
  metaTitle: { en: string; rw: string };
  metaDescription: { en: string; rw: string };
  intro: { en: string; rw: string };
  realProblemsAddressed: { en: string[]; rw: string[] };
  recommendedCourseIds: string[];
  keywords: string;
}

export const SEO_TOPICS: SeoTopicDefinition[] = [
  {
    id: 'education',
    slug: 'ai-for-education-rwanda',
    title: {
      en: 'AI for Education & Students in Rwanda',
      rw: 'AI mu Burezi no ku Banyeshuri mu Rwanda'
    },
    shortLabel: { en: 'Education & Schools', rw: 'Uburezi n’Amashuri' },
    metaTitle: {
      en: 'AI for Students & Teachers in Rwanda | AI Education Rwanda',
      rw: 'AI ku Banyeshuri n’Abarimu mu Rwanda | AI Education Rwanda'
    },
    metaDescription: {
      en: 'Learn practical ways Rwandan university students, TVET learners, and teachers use AI tools ethically for lesson planning, study guides, and research.',
      rw: 'Menya uko abanyeshuri ba kaminuza, abiga mu mashuri y’imyuga n’abarimu mu Rwanda bakoresha AI mu gutegura amasomo, kwiga no gukora ubushakashatsi.'
    },
    intro: {
      en: 'Structured AI study workflows built for secondary schools, TVET institutes, universities, and educators across Rwanda—focused on critical verification, not copy-paste shortcuts.',
      rw: 'Uburyo busobanutse bwo kwiga no kwigisha ukoresheje AI mu mashuri yisumbuye, TVET na kaminuza mu Rwanda, bushingiye ku igenzura ry’ukuri aho gukopera.'
    },
    realProblemsAddressed: {
      en: [
        'Turning dense lecture notes into bilingual revision questions and flashcards.',
        'Drafting structured CBC/competence-based lesson plans and marking rubrics.',
        'Summarizing academic papers while checking sources and avoiding hallucinated citations.'
      ],
      rw: [
        'Guhindura inyandiko ndende z’amasomo mo ibibazo byo kwisuzuma n’incamake zifasha gusubiramo.',
        'Gutegura gahunda z’amasomo n’ibipimo byo gukosora mu buryo bugezweho.',
        'Kuvunjira inyandiko z’ubushakashatsi mu ncamake zisobanutse no kugenzura inkomoko zazo.'
      ]
    },
    recommendedCourseIds: ['challenge-28'],
    keywords: 'AI for education Rwanda, AI for teachers Rwanda, AI study assistant, Kinyarwanda study guide'
  },
  {
    id: 'small_business',
    slug: 'ai-for-small-business-rwanda',
    title: {
      en: 'AI for Small Businesses & Entrepreneurs in Rwanda',
      rw: 'AI ku Bacuruzi Bato na Ba Rwiyemezamirimo mu Rwanda'
    },
    shortLabel: { en: 'Small Business & SMEs', rw: 'Ubucuruzi Buto (SMEs)' },
    metaTitle: {
      en: 'AI for Small Businesses & SMEs in Rwanda | AI Education Rwanda',
      rw: 'AI ku Bacuruzi Bato n’Ibigo byo mu Rwanda | AI Education Rwanda'
    },
    metaDescription: {
      en: 'Discover practical AI workflows for Kigali shops, hospitality teams, agribusinesses, and service SMEs—customer support, bookkeeping summaries, and marketing.',
      rw: 'Menya uko ubucuruzi buto mu Rwanda bukoresha AI mu kwakira abakiriya, gutegura amakuru y’ubucuruzi, kwamamaza no gutanga serivisi zihuse.'
    },
    intro: {
      en: 'Practical low-cost AI habits designed for Rwandan shop owners, service providers, startups, and cooperatives working mostly from smartphones and WhatsApp Business.',
      rw: 'Uburyo bworoshye kandi budahenze bwo gukoresha AI ku bacuruzi bo mu Rwanda, ibigo bito na koperative bakoresha telefoni na WhatsApp Business.'
    },
    realProblemsAddressed: {
      en: [
        'Drafting polite bilingual WhatsApp replies, invoices summaries, and quotation templates.',
        'Planning weekly social media calendars and product descriptions for local customers.',
        'Structuring weekly sales notes, stock reorder reminders, and supplier comparison tables.'
      ],
      rw: [
        'Kwandika ibisubizo byiza kuri WhatsApp mu Kinyarwanda n’Icyongereza ku bakiriya.',
        'Gutegura gahunda y’icyumweru yo kumenyekanisha ibicuruzwa no gusobanura serivisi.',
        'Gushyira ku murongo raporo z’ibyacurujwe n’ibikenewe kurangurwa buri cyumweru.'
      ]
    },
    recommendedCourseIds: ['challenge-28'],
    keywords: 'AI for small business Rwanda, Kigali SME automation, WhatsApp business AI Rwanda'
  },
  {
    id: 'employment',
    slug: 'ai-for-jobs-and-career-rwanda',
    title: {
      en: 'AI for Job Seekers & Working Professionals',
      rw: 'AI ku Bashaka Akazi n’Abakozi mu Mirimo'
    },
    shortLabel: { en: 'Jobs & Careers', rw: 'Akazi n’Umwuga' },
    metaTitle: {
      en: 'AI Skills for Jobs & Professionals in Rwanda | AI Education Rwanda',
      rw: 'Ubumenyi bwa AI ku Bashaka Akazi n’Abakozi | AI Education Rwanda'
    },
    metaDescription: {
      en: 'Build workplace AI skills used across Rwandan offices: clear email writing, spreadsheet formulas, meeting notes, CV tailoring, and workflow automation.',
      rw: 'Iga gukoresha AI mu kazi ka buri munsi mu Rwanda: kwandika imeli zinoze, imbonerahamwe, inyandiko z’inama no gutegura dosiye zisaba akazi.'
    },
    intro: {
      en: 'Job-ready prompting, spreadsheet problem solving, and no-code automation practices tailored for graduates, administrators, project coordinators, and operations teams.',
      rw: 'Ubumenyi ngiro bwo gukoresha AI mu biro, gusesengura imibare no koroshya imirimo ikenerwa ku isoko ry’umurimo mu Rwanda.'
    },
    realProblemsAddressed: {
      en: [
        'Tailoring genuine CVs and cover letters around your real skills without inventing experience.',
        'Writing clear Excel / Google Sheets formulas and cleaning survey or operations tables.',
        'Turning messy meeting notes into dated action logs with clear owners.'
      ],
      rw: [
        'Gutegura CV n’amabaruwa asaba akazi ashingiye ku bumenyi bwawe nyakuri.',
        'Gukora amafomire ya Excel / Google Sheets no gusesengura imibare y’akazi.',
        'Guhindura ibyavugiwe mu nama mo gahunda y’ibikorwa igaragaza ushinzwe buri gikorwa.'
      ]
    },
    recommendedCourseIds: ['challenge-28'],
    keywords: 'AI jobs Rwanda, workplace AI training Kigali, CV writing AI Rwanda, Excel AI prompts'
  },
  {
    id: 'ngos',
    slug: 'ai-for-ngos-and-nonprofits-rwanda',
    title: {
      en: 'AI for NGOs, Nonprofits & Community Teams',
      rw: 'AI ku Miryango Itari iya Leta (NGOs) n’Imishinga Rusange'
    },
    shortLabel: { en: 'NGOs & Nonprofits', rw: 'Imiryango (NGOs)' },
    metaTitle: {
      en: 'AI for NGOs & Nonprofits in Rwanda | AI Education Rwanda',
      rw: 'AI ku Miryango Itari iya Leta (NGOs) mu Rwanda | AI Education Rwanda'
    },
    metaDescription: {
      en: 'See how NGOs and community organizations in Rwanda apply AI safely for bilingual outreach, M&E report drafting, grant structuring, and Law No. 058/2021 privacy.',
      rw: 'Menya uko imiryango itari iya Leta mu Rwanda ikoresha AI mu mutekano mu gutegura raporo, ubutumwa bwo gusangiza abaturage no kurinda amakuru bwite.'
    },
    intro: {
      en: 'Responsible AI workflows for program managers, monitoring & evaluation officers, and community facilitators—grounded in beneficiary data privacy under Rwanda Law No. 058/2021.',
      rw: 'Uburyo bwizewe bwo gukoresha AI mu miryango ikorera abaturage, bwubahiriza umutekano w’amakuru bwite y’abagenerwabikorwa hakurikijwe Itegeko No. 058/2021.'
    },
    realProblemsAddressed: {
      en: [
        'Structuring concept notes, M&E summaries, and donor progress updates without sharing personal beneficiary data.',
        'Translating and simplifying community workshop guides between English and Kinyarwanda.',
        'Automating volunteer event registrations and attendance confirmation workflows.'
      ],
      rw: [
        'Gutegura incamake za raporo z’imishinga udashyize hanze amazina cyangwa amakuru bwite y’abaturage.',
        'Guhindura imfashanyigisho z’amahugurwa mu Kinyarwanda cyumvikana neza.',
        'Gutegura uburyo bwihuse bwo kwakira abiyandikisha mu mahugurwa n’ibikorwa.'
      ]
    },
    recommendedCourseIds: ['challenge-28'],
    keywords: 'AI for NGOs Rwanda, nonprofit automation Kigali, Law 058/2021 AI privacy, M&E AI workflows'
  },
  {
    id: 'agriculture',
    slug: 'ai-for-agriculture-and-cooperatives-rwanda',
    title: {
      en: 'AI for Agriculture, Agribusiness & Cooperatives',
      rw: 'AI mu Buhinzi, Ubworozi na Koperative'
    },
    shortLabel: { en: 'Agriculture & Co-ops', rw: 'Ubuhinzi na Koperative' },
    metaTitle: {
      en: 'AI for Agribusiness & Cooperatives in Rwanda | AI Education Rwanda',
      rw: 'AI mu Buhinzi na Koperative mu Rwanda | AI Education Rwanda'
    },
    metaDescription: {
      en: 'Practical digital and AI tools for Rwandan agricultural cooperatives, aggregators, and extension teams—harvest logs, training guides, and buyer communications.',
      rw: 'Uburyo bworoshye bwo gukoresha AI muri koperative z’ubuhinzi mu Rwanda: kwandika umusaruro, imfashanyigisho z’abahinzi no gushaka amasoko.'
    },
    intro: {
      en: 'Accessible smartphone workflows helping agricultural cooperatives, input suppliers, and agri-entrepreneurs organize records and produce clear Kinyarwanda extension briefs.',
      rw: 'Imikoreshereze ya telefoni ifasha koperative z’abahinzi n’abacuruzi b’umusaruro w’ubuhinzi kubika amakuru no gutegura inyigisho mu Kinyarwanda.'
    },
    realProblemsAddressed: {
      en: [
        'Summarizing cooperative harvest collection weights and input distribution lists cleanly.',
        'Turning technical agronomy manuals into clear voice-ready Kinyarwanda checklists for farmers.',
        'Drafting buyer supply updates and price-per-grade sheets for regional buyers.'
      ],
      rw: [
        'Kwegeranya imibare y’umusaruro wabonetse muri koperative mu buryo busobanutse.',
        'Guhindura amabwiriza maremare y’ubuhinzi mo inyandiko ngufi zumvikana mu Kinyarwanda.',
        'Kwandikira abaguzi b’umusaruro raporo z’ubwiza n’ingano y’ibihari.'
      ]
    },
    recommendedCourseIds: ['challenge-28'],
    keywords: 'AI agriculture Rwanda, digital cooperatives Rwanda, Kinyarwanda extension notes'
  },
  {
    id: 'general_ai',
    slug: 'practical-ai-foundations-rwanda',
    title: {
      en: 'Practical AI Foundations, Automation & Privacy',
      rw: 'Ibanze rya AI Ngiro, Automation n’Umutekano w’Amakuru'
    },
    shortLabel: { en: 'AI Foundations & Ethics', rw: 'Ibanze rya AI n’Amategeko' },
    metaTitle: {
      en: 'Learn Practical AI Foundations in Rwanda | AI Education Rwanda',
      rw: 'Iga Ibanze rya AI mu Bikorwa mu Rwanda | AI Education Rwanda'
    },
    metaDescription: {
      en: 'Understand how AI actually works, structured prompting formulas, no-code workflow automation, and data privacy habits designed for learners in Rwanda.',
      rw: 'Sobanukirwa uko AI ikora mu by’ukuri, uko bandika amabwiriza atanga umusaruro, imiyoboro yikoresha n’ubwirinzi bw’amakuru mu Rwanda.'
    },
    intro: {
      en: 'Core principles for anyone starting out in Rwanda—what AI can and cannot verify, low-bandwidth prompt techniques, and safe data practices.',
      rw: 'Amasomo shingiro ku muntu wese utangira kwiga AI mu Rwanda: icyo AI ishobora n’icyo idashobora, amabwiriza meza no kurinda amakuru bwite.'
    },
    realProblemsAddressed: {
      en: [
        'Replacing vague prompts with clear Role + Context + Task + Format instructions.',
        'Knowing when an AI response looks confident yet fabricates facts or legal citations.',
        'Understanding what sensitive information must never be pasted into public AI chat tools.'
      ],
      rw: [
        'Gusimbuza amabwiriza adasobanutse uburyo bwa Role + Context + Task + Format.',
        'Kumenya igihe AI yihimbiye igisubizo cyangwa amategeko adahari kugira ngo ugenzure.',
        'Kumenya amakuru bwite adakwiye gushyirwa mu bikoresho rusange bya AI.'
      ]
    },
    recommendedCourseIds: ['challenge-28'],
    keywords: 'practical AI Rwanda, learn AI Kinyarwanda, prompt structure Rwanda, AI automation basics'
  }
];

export const STARTER_SEO_ARTICLES: SeoArticle[] = [
  {
    id: 'starter-learn-practical-ai-rwanda-en',
    slug: 'how-to-learn-practical-ai-in-rwanda-step-by-step',
    language: 'en',
    pairedSlug: 'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe',
    category: 'general_ai',
    title: 'How to Learn Practical AI in Rwanda — Even on a Smartphone and Limited Data',
    excerpt:
      'A step-by-step roadmap for Rwandan students, entrepreneurs, and professionals to build useful AI habits without expensive hardware or hype.',
    contentMarkdown: `Learning Artificial Intelligence does not require an expensive computer or a software engineering degree. Across Kigali and secondary cities, students, shop owners, teachers, and office staff are already using accessible chat and automation tools right from a smartphone.

The biggest gap for beginners is rarely access to tools—it is knowing how to give clear instructions and verify what comes back. When someone writes a vague prompt like "write a business plan," the result sounds generic and rarely matches Rwandan market realities, currency in RWF, or local customer habits.

### 1. Start with one real weekly task
Instead of trying dozens of trending apps, pick a single task you already do every week: summarizing class notes, replying politely to WhatsApp customer inquiries, drafting meeting action items, or preparing a weekly report. Measuring whether AI saves you 30 minutes on a real task beats watching ten random tutorials.

### 2. Use the 4-Part Prompt Pattern
Every reliable instruction includes four pieces of context:
- Role: Who should the assistant act as (for example, a bilingual Kigali administrative coordinator)?
- Context: Real details about your audience, RWF budget, or language needs.
- Task: The exact action to perform (summarize, translate, draft, check structure).
- Format: A numbered checklist, short WhatsApp message, or 3-column table.

### 3. Always verify facts and protect personal data
Modern language tools predict plausible text; they do not automatically guarantee truth. Never paste client phone numbers, National IDs, confidential MoMo receipts, or private medical/student records into public AI prompts, aligning with Rwanda Law No. 058/2021 on personal data protection.

### 4. Follow a structured 28-day habit
Short, daily 30-minute practice builds far stronger skills than weekend cramming. Inside the 28-Day Practical AI Challenge, you can preview Day 1 completely free in English or Kinyarwanda before deciding whether to join the full graded cohort.`,
    practicalSteps: [
      'Pick one weekly task you want to speed up (study notes, email drafts, or customer replies).',
      'Write your prompt with Role, Context, Task, and Format before clicking send.',
      'Remove personal names, phone numbers, and National IDs before testing any workflow.',
      'Check every figure, date, and legal detail manually before sharing externally.'
    ],
    rwandaContext:
      'Designed around mobile-first connectivity in Rwanda: text-first workflows use minimal mobile data bundles while supporting both English and Kinyarwanda outputs.',
    metaTitle: 'How to Learn Practical AI in Rwanda Step by Step | AI Education Rwanda',
    metaDescription:
      'Learn practical AI skills in Rwanda using a smartphone and structured prompts. Covers daily practice, verification habits, and safe data practices.',
    ogTitle: 'How to Learn Practical AI in Rwanda — Practical Beginner Guide',
    ogDescription:
      'A practical guide for Rwandans learning AI for study, work, and business—built for low bandwidth and real-life tasks.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'AI Education Rwanda practical bilingual AI training visual',
    keywords: 'learn AI Rwanda, practical AI Kigali, AI course Rwanda, Kinyarwanda AI training',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Curriculum & Editorial Team',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'ai-for-small-businesses-in-rwanda-practical-workflows',
      'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-06-01T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-06-01T08:00:00Z',
    updatedAt: '2026-06-10T08:00:00Z'
  },
  {
    id: 'starter-learn-practical-ai-rwanda-rw',
    slug: 'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe',
    language: 'rw',
    pairedSlug: 'how-to-learn-practical-ai-in-rwanda-step-by-step',
    category: 'general_ai',
    title: 'Uko Wiga AI mu Bikorwa mu Rwanda — Intambwe ku Ntambwe ku Koresha Telefoni',
    excerpt:
      'Inzira isobanutse ku banyeshuri, abacuruzi n’abakozi bo mu Rwanda yo kwiga gukoresha AI mu mirimo ya buri munsi nta bikoresho bihenze.',
    contentMarkdown: `Kwiga ikoranabuhanga rya Artificial Intelligence (AI) ntibisaba mudasobwa ihenze cyangwa kuba warize ibya mudasobwa muri kaminuza. I Kigali no mu tundi turere tw’u Rwanda, abanyeshuri, abarimu n’abacuruzi bato bashobora gutangirira kuri telefoni isanzwe.

Ikibazo abatangizi bahura na cyo kenshi si ukubura ibikoresho bya AI, ahubwo ni ukutamenya uko bandika amabwiriza asobanutse n’uko bagenzura ibisubizo AI itanga. Iyo wanditse ibwiriza ridafite imiterere igaragara, igisubizo kiza kiri rusange kandi ntigihura n’isoko ryo mu Rwanda cyangwa ikoreshwa ry’Amafaranga y’u Rwanda (RWF).

### 1. Tangirira ku murimo umwe ukora buri cyumweru
Aho kugerageza porogaramu nyinshi icyarimwe, hitamo umurimo umwe usanzwe ukora buri cyumweru: gukora incamake z’amasomo, gusubiza abakiriya kuri WhatsApp, gutegura inyandiko z’inama cyangwa gutegura raporo y’icyumweru.

### 2. Koresha amabwiriza agizwe n’ibice 4
Buri bwiriza ryiza rigira ibice bine:
- Uruhare (Role): AI ikwiriye gufata uruhare rw’inde?
- Imiterere (Context): Abagenewe igisubizo, ururimi cyangwa ibiciro muri RWF.
- Igikorwa (Task): Kuvunjira mu ncamake, guhindura ururimi cyangwa gutegura imbonerahamwe.
- Imiterere y’igisubizo (Format): Urutonde rugufi, ubutumwa bwa WhatsApp cyangwa imbonerahamwe.

### 3. Genzura ukuri kandi urinde amakuru bwite
AI ishobora gutanga igisubizo gisa neza ariko kirimo amakosa. Irinde na rimwe gushyira muri AI rusange nimero za telefoni z’abakiriya, indangamuntu cyangwa amakuru y’ibanga ry’ibigo, ukurikiza Itegeko No. 058/2021 rirengera amakuru bwite mu Rwanda.

### 4. Wihugure iminota 30 buri munsi
Kwitoza gake ariko buri munsi bitanga umusaruro kurusha gusoma byose umunsi umwe. Ushobora gusoma isomo ry’ubuntu ry’Umunsi wa 1 muri gahunda ya 28-Day Practical AI Challenge mu Kinyarwanda cyangwa mu Cyongereza.`,
    practicalSteps: [
      'Hitamo umurimo umwe ukora buri cyumweru ushaka koroshya ukoresheje AI.',
      'Andika ibwiriza rifite Uruhare, Imiterere, Igikorwa n’Imiterere y’igisubizo.',
      'Kuramo amazina bwite, nimero za telefoni n’indangamuntu mbere yo kubaza AI.',
      'Genzura imibare, amatariki n’amagambo yose mbere yo kubigeza ku bandi.'
    ],
    rwandaContext:
      'Byateguwe bijyanye n’imikoreshereze ya telefoni n’internet iciriritse mu Rwanda, mu Kinyarwanda no mu Cyongereza.',
    metaTitle: 'Uko Wiga AI mu Bikorwa mu Rwanda | AI Education Rwanda',
    metaDescription:
      'Menya uko wiga AI mu bikorwa mu Rwanda ukoresheje telefoni, amabwiriza meza ya Role-Context-Task-Format no kurinda amakuru bwite.',
    ogTitle: 'Uko Wiga AI mu Bikorwa mu Rwanda — Imfashanyigisho y’Abatangizi',
    ogDescription:
      'Inzira igaragara yo kwiga AI mu Kinyarwanda ku banyeshuri, abacuruzi n’abakozi mu Rwanda.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Imfashanyigisho ya AI Education Rwanda mu Kinyarwanda n’Icyongereza',
    keywords: 'kwiga AI mu Rwanda, amasomo ya AI Kinyarwanda, AI Education Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Itsinda rishinzwe Imfashanyigisho',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: ['how-to-learn-practical-ai-in-rwanda-step-by-step'],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-06-01T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-06-01T08:00:00Z',
    updatedAt: '2026-06-10T08:00:00Z'
  },
  {
    id: 'starter-ai-sme-rwanda-en',
    slug: 'ai-for-small-businesses-in-rwanda-practical-workflows',
    language: 'en',
    pairedSlug: 'ai-ku-bacuruzi-bato-mu-rwanda-ibikorwa-bya-buri-munsi',
    category: 'small_business',
    title: '5 Practical Ways Rwandan Small Businesses Save Hours Every Week with AI',
    excerpt:
      'Concrete workflows for Kigali and provincial SMEs: bilingual WhatsApp customer replies, quotation templates, inventory checklists, and marketing calendars.',
    contentMarkdown: `For a shop owner in Nyarugenge, a salon in Remera, a guesthouse in Musanze, or an agribusiness cooperative in Huye, time spent answering repetitive questions and rewriting weekly updates quickly eats into family time and growth.

You do not need custom software to start benefiting from practical AI. Here are five straightforward workflows you can run today from your phone or laptop.

### 1. Bilingual WhatsApp Inquiry Templates
Many customers message in Kinyarwanda while corporate partners write in English. You can build a small set of polite, consistent message templates covering opening hours, delivery fees within Kigali vs. upcountry, and MTN MoMo / Airtel Money payment instructions—then adapt them in seconds while always checking prices yourself.

### 2. Fast Product Descriptions & Weekly Promos
Give your assistant three real facts about your product (name, price in RWF, benefit, and who it helps) and ask for three short captions tailored for WhatsApp Status and Instagram—no exaggerated claims.

### 3. Structured Supplier & Quotation Tables
Before sending a pro-forma summary or comparing three wholesale suppliers, paste your anonymized unit prices and delivery times to generate a clean comparison table you can verify line by line.

### 4. End-of-Week Cashflow & Stock Notes
At closing time, summarize raw daily sales counts into a short checklist of fast-moving items that need restocking before Monday morning.

### 5. Automated Lead Capture with Forms + Notifications
In Week 2 of our 28-Day Practical AI Challenge, SME owners practice connecting a simple web inquiry form to structured follow-up alerts so zero customer inquiries are forgotten.`,
    practicalSteps: [
      'List your 5 most common customer WhatsApp questions and write accurate base answers with real RWF prices.',
      'Use AI to polish bilingual EN/RW templates while keeping price and delivery numbers locked by hand.',
      'Anonymize customer names and phone numbers when organizing feedback or weekly sales logs.',
      'Build one repeatable 2-step notification workflow for customer orders or consultations.'
    ],
    rwandaContext:
      'Built for Rwandan retail shops, hospitality venues, freelancers, and cooperatives using mobile-friendly workflows and local payment channels.',
    metaTitle: 'AI for Small Businesses in Rwanda — 5 Practical Workflows',
    metaDescription:
      'See 5 realistic AI workflows for Rwandan SMEs: bilingual WhatsApp replies, product descriptions, supplier tables, stock summaries, and lead alerts.',
    ogTitle: '5 Practical AI Workflows for Rwandan Small Businesses',
    ogDescription:
      'Save hours each week on customer messages, marketing calendars, and operations with grounded AI habits.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Practical AI workflows for small businesses and entrepreneurs in Rwanda',
    keywords: 'AI small business Rwanda, SME automation Kigali, WhatsApp customer service AI',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'SME & Automation Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'how-to-learn-practical-ai-in-rwanda-step-by-step',
      'ai-ku-bacuruzi-bato-mu-rwanda-ibikorwa-bya-buri-munsi'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 6,
    publishedAt: '2026-06-03T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-06-03T08:00:00Z',
    updatedAt: '2026-06-10T08:00:00Z'
  },
  {
    id: 'starter-ai-sme-rwanda-rw',
    slug: 'ai-ku-bacuruzi-bato-mu-rwanda-ibikorwa-bya-buri-munsi',
    language: 'rw',
    pairedSlug: 'ai-for-small-businesses-in-rwanda-practical-workflows',
    category: 'small_business',
    title: 'Uburyo 5 Abacuruzi Bato mu Rwanda Bakoresha AI Bakazigama Igihe Buri Cyumweru',
    excerpt:
      'Imikoreshereze ifatika ya AI mu bucuruzi buto i Kigali no mu ntara: ibisubizo bya WhatsApp, ibisobanuro by’ibicuruzwa n’imbonerahamwe z’ibyacurujwe.',
    contentMarkdown: `Ku bacuruzi bo mu isoko, abafite za salo, amahoteli mato, cyangwa koperative z’ubuhinzi mu Rwanda, umwanya munini ugenda mu gusubiza ibibazo bisa kuri WhatsApp no kwandika raporo z’icyumweru.

Ntibisaba porogaramu zihambaye kugira ngo utangire gukoresha AI neza mu bucuruzi bwawe. Dore uburyo butanu bworoshye ushobora gukoresha uhereye uyu munsi.

### 1. Gutegura ibisubizo bya WhatsApp mu ndimi zombi
Abakiriya bamwe babaza mu Kinyarwanda, abandi mu Cyongereza. Ushobora gukoresha AI ugategura inyandiko zinoze zisubiza ku masaha yo gukora, ibiciro byo kugeza ibintu ku mukiriya n’amabwiriza yo kwishyura, ariko ugahora wigenzurira imibare y’ibiciro muri RWF.

### 2. Kwandika amagambo yo kumenyekanisha ibicuruzwa
Ha AI ibintu nyakuri biranga igicuruzwa cyawe (izina, igiciro muri RWF, n’akamaro kacyo) hanyuma usabe amagambo magufi abereye WhatsApp Status nta kwogeza ibitabaho.

### 3. Kugereranya abarangura n’ibiciro mu mbonerahamwe
Mbere yo guhitamo uwo uranguraho, shyira ibiciro n’igihe ibicuruzwa bizagerera mu Rwanda mu mbonerahamwe kugira ngo ugenzure neza itandukaniro.

### 4. Incamake y’ibyaguzwe n’ibishira mu bubiko
Ku mugoroba cyangwa mu mpera z’icyumweru, tegura urutonde rw’ibicuruzwa byihuta cyane kugira ngo utibagirwa kurangura kare.

### 5. Guhuza fomu y’abakiriya n’ubutumwa bubamenyesha
Mu cyumweru cya 2 cy’isomo ryacu ry’iminsi 28, abanyeshuri bubaka umuyoboro uhuza fomu y’abakiriya n’ubutumwa bwo gukurikirana buri kibazo cyose.`,
    practicalSteps: [
      'Andika ibibazo 5 abakiriya bakunze kukubaza kuri WhatsApp hamwe n’ibiciro by’ukuri muri RWF.',
      'Koresha AI mu kunoza imvugo mu Kinyarwanda n’Icyongereza ariko wigenzurire imibare.',
      'Irinde gushyira amazina cyangwa nimero z’abakiriya muri AI rusange.',
      'Tangiza gahunda yo kwandika ibyashize mu bubiko buri wa Gatanu.'
    ],
    rwandaContext:
      'Byagenewe abacuruzi bato, imishinga y’urubyiruko na koperative bakoresha telefoni mu Rwanda.',
    metaTitle: 'AI ku Bacuruzi Bato mu Rwanda | AI Education Rwanda',
    metaDescription:
      'Reba uburyo 5 abacuruzi bato mu Rwanda bakoresha AI mu gusubiza WhatsApp, gutegura ibiciro no gucunga ibyacurujwe.',
    ogTitle: 'Uburyo 5 Abacuruzi Bato mu Rwanda Bakoresha AI',
    ogDescription:
      'Imikoreshereze ya AI mu bucuruzi buto i Kigali no mu ntara itanga umusaruro ugaragara.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Imfashanyigisho ya AI ku bacuruzi bato mu Rwanda',
    keywords: 'AI ubucuruzi buto Rwanda, gucuruza ukoresheje AI, WhatsApp Business Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami ry’Ubucuruzi na Automation',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: ['ai-for-small-businesses-in-rwanda-practical-workflows'],
    status: 'published',
    noIndex: false,
    readingMinutes: 6,
    publishedAt: '2026-06-03T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-06-03T08:00:00Z',
    updatedAt: '2026-06-10T08:00:00Z'
  },
  // =========================================================================
  // Education & Schools (EN + RW)
  // =========================================================================
  {
    id: 'starter-ai-education-rwanda-en',
    slug: 'ai-for-students-and-teachers-in-rwanda-study-lesson-plans',
    language: 'en',
    pairedSlug: 'ai-ku-banyeshuri-n-abarimu-mu-rwanda',
    category: 'education',
    title: 'How Rwandan Students & Teachers Use AI for Study, Lesson Plans & CBC Rubrics',
    excerpt:
      'Ethical, practical AI habits for Rwandan secondary schools, TVET institutes, and universities—turning notes into quizzes, drafting lesson plans, and checking sources.',
    contentMarkdown: `Across universities in Kigali, Huye, and Musanze as well as TVET and secondary schools nationwide, learners and educators are exploring how AI can save preparation time without replacing real understanding.

The difference between harmful copying and strong learning comes down to how you prompt. When a student asks AI to "do my assignment," learning stops. When a student asks AI to quiz them, explain a concept in simpler Kinyarwanda or English, and highlight weak areas, retention climbs sharply.

### 1. Turn Lecture Notes into Active Recall Quizzes
Paste a short section of your class notes (never private student records) and ask for 8 multiple-choice questions with short explanations of why each wrong option is incorrect. Test yourself on paper before checking the answer key.

### 2. Draft Competence-Based (CBC) Lesson Structures
Teachers can give their class level, subject, learning objective, and 40-minute duration to generate a clear lesson outline: starter hook, guided practice, group activity, and quick exit check. Always align the final plan with official REB or TVET syllabus requirements.

### 3. Build Clear Marking Rubrics in Minutes
Ask for a 4-level scoring rubric (Emerging, Developing, Proficient, Strong) with concrete criteria for lab reports, presentations, or practical projects so learners know exactly how work is graded.

### 4. Fact-Check Every Citation Before Submitting
AI tools frequently invent author names, journal titles, and dates. Treat every suggested reference as unverified until you locate the real publication yourself.`,
    practicalSteps: [
      'Use AI as a study coach that asks you questions rather than handing over copy-paste essays.',
      'Draft lesson outlines with topic, class level, duration, and hands-on group tasks included.',
      'Double-check every academic citation, statistic, and historical date against primary sources.',
      'Never upload students’ full names, national IDs, or private grade sheets into public AI chats.'
    ],
    rwandaContext:
      'Tailored for Rwandan university, TVET, and CBC secondary educators seeking low-bandwidth, academically honest AI workflows in English and Kinyarwanda.',
    metaTitle: 'AI for Students & Teachers in Rwanda | Study & Lesson Guide',
    metaDescription:
      'Practical, ethical AI workflows for Rwandan students, TVET learners, and teachers: active recall quizzes, CBC lesson plans, rubrics, and source checks.',
    ogTitle: 'How Rwandan Students & Teachers Use AI Ethically',
    ogDescription:
      'Turn lecture notes into quizzes, draft CBC lesson outlines, and verify sources without losing academic integrity.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Rwandan students and teachers using AI ethically for study and lesson planning',
    keywords: 'AI for students Rwanda, AI for teachers Rwanda, CBC lesson plan AI, TVET AI education',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Education & Schools Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'how-to-learn-practical-ai-in-rwanda-step-by-step',
      'prompt-engineering-guide-with-rwanda-examples'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 6,
    publishedAt: '2026-07-02T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-02T08:00:00Z',
    updatedAt: '2026-07-02T08:00:00Z'
  },
  {
    id: 'starter-ai-education-rwanda-rw',
    slug: 'ai-ku-banyeshuri-n-abarimu-mu-rwanda',
    language: 'rw',
    pairedSlug: 'ai-for-students-and-teachers-in-rwanda-study-lesson-plans',
    category: 'education',
    title: 'Uko Abanyeshuri n’Abarimu mu Rwanda Bakoresha AI mu Kwiga no Gutegura Amasomo',
    excerpt:
      'Uburyo bwizewe kandi bufatika bwo gukoresha AI muri kaminuza, TVET n’amashuri yisumbuye mu Rwanda: kwisuzuma, gutegura amasomo n’ibipimo byo gukosora.',
    contentMarkdown: `Mu mashuri makuru na kaminuza i Kigali, i Huye n’i Musanze ndetse no mu mashuri y’imyuga (TVET) n’ayisumbuye, abanyeshuri n’abarimu benshi bari gukoresha AI kugira ngo bazigame igihe ariko badasibye ubumenyi nyakuri.

Itandukaniro riri hagati yo gukopera no kwiga neza riterwa n’uburyo wandika amabwiriza. Iyo umunyeshuri abwiye AI ngo "nkorera umukoro," kwiga bihagarara. Iyo ayisabye kumubaza ibibazo byo kwisuzuma no kumusobanurira ingingo zigoye, asobanukirwa kurushaho.

### 1. Hindura Inyandiko z’Amasomo mo Ibibazo byo Kwisuzuma
Shyira muri AI igice gito cy’inyandiko zawe z’isomo hanyuma uyisabe ibibazo 8 byo guhitamo igisubizo hamwe n’impamvu. Banza wisuzume ku rupapuro mbere yo kureba ibisubizo by’ukuri.

### 2. Tegura Gahunda y’Isomo Ishingiye ku Bushobozi (CBC)
Abarimu bashobora gutanga ikiciro cy’ishuri, isomo, intego n’iminota 40 kugira ngo babone incamake y’isomo irimo itangiriro, imyitozo y’amatsinda n’isuzuma rigufi. Hanyuma buri gihe bagahuza gahunda n’integanyanyigisho yemewe.

### 3. Kora Ibipimo byo Gukosora (Rubrics) mu Minota Mike
Saba AI gutegura ibipimo bifite inzego 4 kugira ngo abanyeshuri bamenye neza uko raporo cyangwa imishinga yabo izakosorwa.

### 4. Genzura Buri Nkomoko Mbere yo Gutanga Igikorwa
AI ishobora kwihimbira amazina y’abanditsi cyangwa ibitabo. Hora ugenzura inkomoko zose mbere yo kuzishyira mu nyandiko zawe.`,
    practicalSteps: [
      'Koresha AI nk’umwarimu ukubaza ibibazo aho kuyisaba gukora umukoro wose.',
      'Tegura gahunda z’amasomo ugaragaza ikiciro, igihe n’imyitozo y’abanyeshuri.',
      'Genzura imibare, amatariki n’inkomoko zose z’ubushakashatsi.',
      'Irinde gushyira amazina bwite cyangwa amanota y’abanyeshuri muri AI rusange.'
    ],
    rwandaContext:
      'Byateguwe bijyanye n’ibikenewe n’abarimu n’abanyeshuri bo muri kaminuza, TVET n’amashuri yisumbuye mu Rwanda.',
    metaTitle: 'AI ku Banyeshuri n’Abarimu mu Rwanda | AI Education Rwanda',
    metaDescription:
      'Menya uko abanyeshuri n’abarimu mu Rwanda bakoresha AI mu kwisuzuma, gutegura amasomo ya CBC n’ibipimo byo gukosora mu bunyangamugayo.',
    ogTitle: 'Uko Abanyeshuri n’Abarimu mu Rwanda Bakoresha AI Neza',
    ogDescription:
      'Imyitozo ifatika yo kwiga no kwigisha ukoresheje AI mu Kinyarwanda n’Icyongereza.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Abanyeshuri n’abarimu mu Rwanda biga gukoresha AI mu buryo bwizewe',
    keywords: 'AI mu burezi Rwanda, AI ku barimu, gutegura isomo na AI, kwiga AI mu Kinyarwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami ry’Uburezi n’Amashuri',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe',
      'uko-wandika-amabwiriza-meza-ya-ai-ingero-10'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 6,
    publishedAt: '2026-07-02T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-02T08:00:00Z',
    updatedAt: '2026-07-02T08:00:00Z'
  },
  // =========================================================================
  // Jobs & Careers (EN + RW)
  // =========================================================================
  {
    id: 'starter-ai-jobs-rwanda-en',
    slug: 'ai-skills-for-jobs-and-cvs-in-rwanda',
    language: 'en',
    pairedSlug: 'ubumenyi-bwa-ai-bufasha-kubona-akazi-mu-rwanda',
    category: 'employment',
    title: 'AI Skills Employers Look For in Rwanda: CVs, Excel, Reports & Office Workflows',
    excerpt:
      'Stand out in Kigali’s job market by using AI for honest CV tailoring, Google Sheets formulas, structured meeting minutes, and faster reporting.',
    contentMarkdown: `Graduates and working professionals across Rwanda are competing for roles in administration, finance, customer experience, project management, and communications. Employers rarely hire someone just because they know the name of an AI chatbot—they hire people who deliver cleaner work faster and spot errors early.

### 1. Tailor Your Real CV to Each Job Post
Paste the job description alongside your genuine CV text (remove your phone number and ID details). Ask AI to list which real requirements match your experience, highlight missing keywords you truly possess, and rewrite bullet points around measurable results—never inventing fake roles.

### 2. Practice Realistic Interview Questions
Give AI the role title and ask it to run a 5-question interview tailored to a Rwandan organization. Answer aloud or in short notes, then ask for clear feedback on structure and clarity.

### 3. Build Excel & Google Sheets Formulas Without Guessing
Describe your column headers (for example: Column A = Date, B = Branch, C = Amount in RWF) and ask for the exact formula to sum monthly totals or flag duplicates—then test it on three sample rows.

### 4. Convert Raw Meeting Notes into Action Logs
After any team call, summarize bullet notes into a 3-column action table: Action Item, Owner, and Deadline. Reviewing the draft takes two minutes instead of thirty.`,
    practicalSteps: [
      'Match your honest CV bullet points to real job posting criteria before applying.',
      'Practice 5 interview questions per target role using structured STAR answers.',
      'Test every generated Excel or Google Sheets formula against a small manual check.',
      'Document 2–3 real office workflows you improved to share during interviews.'
    ],
    rwandaContext:
      'Built for Rwandan university graduates, administrative staff, project officers, and professionals preparing for local and remote East African roles.',
    metaTitle: 'AI Skills for Jobs & CVs in Rwanda | Career Guide',
    metaDescription:
      'Learn practical workplace AI skills for Rwanda: honest CV tailoring, interview practice, Excel/Sheets formulas, and faster meeting action logs.',
    ogTitle: 'AI Skills Employers Look For in Rwanda',
    ogDescription:
      'Practical office AI workflows for graduates and professionals competing in Kigali and remote East African job markets.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Professionals in Rwanda learning workplace AI skills for jobs and career growth',
    keywords: 'AI jobs Rwanda, CV writing AI Kigali, Excel AI formulas, workplace AI skills Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Careers & Productivity Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'no-code-ai-automation-google-forms-sheets-email',
      'best-free-ai-tools-for-beginners-in-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-07-08T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-08T08:00:00Z',
    updatedAt: '2026-07-08T08:00:00Z'
  },
  {
    id: 'starter-ai-jobs-rwanda-rw',
    slug: 'ubumenyi-bwa-ai-bufasha-kubona-akazi-mu-rwanda',
    language: 'rw',
    pairedSlug: 'ai-skills-for-jobs-and-cvs-in-rwanda',
    category: 'employment',
    title: 'Ubumenyi bwa AI Bufasha Abashaka Akazi n’Abakozi mu Rwanda',
    excerpt:
      'Menya uko ukoresha AI mu kunoza CV yawe, kwitegura ikizamini cy’akazi, gukora amafomire ya Excel na raporo z’inama mu buryo bwihuse.',
    contentMarkdown: `Abanyeshuri barangije kaminuza n’abakozi bo mu bigo bitandukanye mu Rwanda bahiganwa ku isoko ry’umurimo mu miyoborere, icungamari, itumanaho n’imishinga. Abakoresha ntibashaka gusa umuntu uzi izina rya AI—bashaka umuntu utanga umusaruro mwiza vuba kandi agagenzura amakosa.

### 1. Huza CV Yawe Nyakuri n’Itangazo ry’Akazi
Shyira muri AI itangazo ry’akazi n’ibyanditse kuri CV yawe (ukuramo nimero ya telefoni n’indangamuntu). Yisabe kugaragaza ibihura n’ibyo ufite nyakuri no kunoza interuro zawe udahimbye ibitabaho.

### 2. Itoze Ibibazo by’Ikizamini cy’Akazi (Interview)
Saba AI gukina nk’umukoresha ikubaza ibibazo 5 bijyanye n’akazi usaba mu Rwanda. Subiza hanyuma uyisabe kukugira inama ku buryo wasubiza neza kurushaho.

### 3. Kora Amaforomire ya Excel na Google Sheets Byoroshye
Sobanura inkingi z’imbonerahamwe yawe (urugero: A = Itariki, B = Ishami, C = Amafaranga muri RWF) hanyuma usabe iforomire yo guteranya cyangwa gushaka ibyisubiyemo—uhite uyigerageza ku mibare mike.

### 4. Hindura Inyandiko z’Inama mo Gahunda y’Ibikorwa
Nyuma y’inama, kora imbonerahamwe irimo: Igikorwa, Ushinzwe kugikora, n’Itariki ntarengwa.`,
    practicalSteps: [
      'Huza ibiranga ubumenyi bwawe nyakuri n’ibisabwa mu itangazo ry’akazi.',
      'Itoze ibibazo 5 by’ikizamini mbere yo kujya mu kiganiro cy’akazi.',
      'Gerageza buri foromire ya Excel cyangwa Google Sheets ku mibare mike mbere yo kuyikoresha.',
      'Tegura ingero 2 z’akazi wihutishije ukoresheje AI uzerekana mu kizamini.'
    ],
    rwandaContext:
      'Byagenewe abarangije amashuri, abashaka akazi n’abakozi bo mu biro mu Rwanda no mu karere.',
    metaTitle: 'Ubumenyi bwa AI ku Bashaka Akazi mu Rwanda | AI Education Rwanda',
    metaDescription:
      'Iga uko ukoresha AI mu gutegura CV, kwitegura ikizamini cy’akazi, gukora amaforomire ya Excel no kwandika raporo z’inama mu Rwanda.',
    ogTitle: 'Ubumenyi bwa AI Bufasha Kubona Akazi mu Rwanda',
    ogDescription:
      'Uburyo bufatika bwo gukoresha AI mu biro no kwitegura isoko ry’umurimo i Kigali.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Ubumenyi bwa AI ku bashaka akazi n’abakozi mu Rwanda',
    keywords: 'gushaka akazi AI Rwanda, gutegura CV na AI, Excel AI Kinyarwanda, akazi Kigali',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami ry’Akazi n’Umwuga',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'kubaka-imiyoboro-yikoresha-na-ai-nta-kode',
      'porogaramu-7-z-ubuntu-za-ai-zikora-neza-mu-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-07-08T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-08T08:00:00Z',
    updatedAt: '2026-07-08T08:00:00Z'
  },
  // =========================================================================
  // NGOs & Nonprofits (EN + RW)
  // =========================================================================
  {
    id: 'starter-ai-ngos-rwanda-en',
    slug: 'ai-for-ngos-in-rwanda-and-law-058-2021-privacy',
    language: 'en',
    pairedSlug: 'ai-ku-miryango-ngos-mu-rwanda-n-itegeko-058-2021',
    category: 'ngos',
    title: 'AI for NGOs in Rwanda: M&E Reports, Donor Briefs & Law No. 058/2021 Privacy',
    excerpt:
      'Safe AI practices for Rwandan nonprofits and community programs—drafting bilingual outreach, structuring M&E summaries, and protecting beneficiary data.',
    contentMarkdown: `Nonprofits and community-based organizations across Rwanda juggle donor reporting, bilingual community training materials, and event coordination—often with lean teams. AI can cut hours of drafting time, provided every staff member follows strict privacy habits.

### 1. Follow Rwanda Law No. 058/2021 Before Pasting Anything
Never paste beneficiary names, phone numbers, health details, GPS coordinates of vulnerable households, or ID numbers into public AI tools. Replace identifiers with labels like "Participant A" or aggregate counts before asking for summaries.

### 2. Turn Field Notes into Structured M&E Summaries
Feed anonymized weekly field notes into a clear reporting template: Objectives, Activities Completed, Key Outputs (verified manually), Challenges, and Next Steps.

### 3. Translate & Simplify Community Guides
Draft English training handouts and convert them into warm, plain Kinyarwanda—then always have a fluent local facilitator review terminology so messages feel respectful and accurate.

### 4. Streamline Volunteer & Workshop Sign-Ups
Connect a simple Google Form to a tracking sheet and confirmation email template so community participants receive clear directions, dates, and Kigali venue details automatically.`,
    practicalSteps: [
      'Adopt a one-page internal AI safety rule: zero personal beneficiary data in public prompts.',
      'Anonymize field observations before summarizing M&E trends or lessons learned.',
      'Have a bilingual staff member review every Kinyarwanda translation before publishing.',
      'Double-check every budget total and indicator figure against source spreadsheets.'
    ],
    rwandaContext:
      'Designed specifically for NGOs, faith-based organizations, and youth initiatives operating in Rwanda under Law No. 058/2021 on personal data protection.',
    metaTitle: 'AI for NGOs in Rwanda & Law No. 058/2021 Privacy Guide',
    metaDescription:
      'Responsible AI workflows for NGOs in Rwanda: M&E summaries, donor briefs, bilingual outreach, and protecting beneficiary privacy under Law No. 058/2021.',
    ogTitle: 'AI for NGOs in Rwanda — Safe & Practical Workflows',
    ogDescription:
      'Save hours on M&E reports and bilingual outreach while protecting personal data under Rwanda Law No. 058/2021.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Responsible AI workflows and data protection for NGOs in Rwanda',
    keywords: 'AI for NGOs Rwanda, Law 058/2021 AI, nonprofit M&E AI Kigali, data protection Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ethics, Privacy & NGO Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'no-code-ai-automation-google-forms-sheets-email',
      'how-to-learn-practical-ai-in-rwanda-step-by-step'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 6,
    publishedAt: '2026-07-14T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-14T08:00:00Z',
    updatedAt: '2026-07-14T08:00:00Z'
  },
  {
    id: 'starter-ai-ngos-rwanda-rw',
    slug: 'ai-ku-miryango-ngos-mu-rwanda-n-itegeko-058-2021',
    language: 'rw',
    pairedSlug: 'ai-for-ngos-in-rwanda-and-law-058-2021-privacy',
    category: 'ngos',
    title: 'AI ku Miryango Itari iya Leta (NGOs) mu Rwanda n’Itegeko No. 058/2021',
    excerpt:
      'Uko imiryango ikorera abaturage mu Rwanda ikoresha AI mu mutekano: raporo z’imishinga (M&E), ubutumwa mu ndimi zombi no kurinda amakuru bwite.',
    contentMarkdown: `Imiryango itari iya Leta (NGOs) n’amashyirahamwe yo mu Rwanda akora raporo nyinshi z’abaterankunga, imfashanyigisho z’abaturage no kwakira abitabira amahugurwa. AI ishobora koroshya iyi mirimo igihe abakozi bubahiriza amategeko yo kurinda amakuru bwite.

### 1. Kurikiza Itegeko No. 058/2021 Mbere yo Gushyira Amakuru muri AI
Irinde gushyira muri AI rusange amazina y’abagenerwabikorwa, nimero za telefoni, indangamuntu cyangwa amakuru y’ubuzima. Koresha ibimenyetso nk’"Uwitabiriye A" cyangwa imibare rusange gusa.

### 2. Hindura Inyandiko z’Icyumweru mo Raporo ya M&E
Koresha AI mu gutegura incamake ya raporo igizwe na: Intego, Ibikorwa byarangiye, Ibyagezweho (wigenzurira imibare), Imbogamizi n’Ingamba zikurikiraho.

### 3. Hindura Imfashanyigisho mu Kinyarwanda Cyumvikana
Nyuma yo guhindura inyandiko mu Kinyarwanda ukoresheje AI, hora uha umukozi w’umunyarwanda kugenzura imvugo kugira ngo yubahirize umuco n’ukuri.

### 4. Koroshya Kwiyandikisha mu Mahugurwa
Huza Google Form n’imbonerahamwe kugira ngo abitabira amahugurwa babone amatariki n’aho abera mu buryo busobanutse.`,
    practicalSteps: [
      'Shyiraho itegeko mu kigo: nta makuru bwite y’abaturage ashyirwa muri AI rusange.',
      'Kura amazina n’ibimenyetso bwite mu nyandiko mbere yo gukora incamake ya M&E.',
      'Genzura buri busemuzi bw’Ikinyarwanda mbere yo kubigeza ku bagenerwabikorwa.',
      'Emeza imibare yose y’ingengo y’imari n’ibipimo ugenzuye impapuro z’ukuri.'
    ],
    rwandaContext:
      'Byateguwe bijyanye n’imirimo ya NGOs mu Rwanda n’Itegeko No. 058/2021 rirengera amakuru bwite.',
    metaTitle: 'AI ku Miryango (NGOs) mu Rwanda & Itegeko No. 058/2021',
    metaDescription:
      'Menya uko NGOs mu Rwanda zikoresha AI mu mutekano mu gutegura raporo za M&E n’inyigisho z’abaturage zubaha Itegeko No. 058/2021.',
    ogTitle: 'AI ku Miryango Itari iya Leta (NGOs) mu Rwanda',
    ogDescription:
      'Uburyo bwizewe bwo kwihutisha raporo z’imishinga no kurinda amakuru bwite mu Rwanda.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'AI n’umutekano w’amakuru bwite ku miryango itari iya Leta mu Rwanda',
    keywords: 'AI NGOs Rwanda, Itegeko 058/2021 AI, raporo M&E AI, umutekano w amakuru Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami ry’Imyitwarire n’Imiryango',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'kubaka-imiyoboro-yikoresha-na-ai-nta-kode',
      'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 6,
    publishedAt: '2026-07-14T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-14T08:00:00Z',
    updatedAt: '2026-07-14T08:00:00Z'
  },
  // =========================================================================
  // Agriculture & Cooperatives (EN + RW)
  // =========================================================================
  {
    id: 'starter-ai-agriculture-rwanda-en',
    slug: 'ai-for-agriculture-and-cooperatives-in-rwanda',
    language: 'en',
    pairedSlug: 'ai-mu-buhinzi-na-koperative-mu-rwanda',
    category: 'agriculture',
    title: 'Practical AI for Rwandan Cooperatives: Harvest Logs, Extension Guides & Market Updates',
    excerpt:
      'Simple smartphone AI workflows helping agricultural cooperatives and agribusinesses in Rwanda summarize harvests, write Kinyarwanda farmer briefs, and message buyers.',
    contentMarkdown: `Agricultural cooperatives from Kayonza to Musanze and Nyamagabe handle huge amounts of seasonal information: member delivery weights, input schedules, quality grades, and buyer requests. You do not need expensive farm sensors to gain real value from practical AI right now.

### 1. Simplify Technical Agronomy Manuals into Kinyarwanda Checklists
Paste a short section from a verified agronomy or post-harvest storage guide and ask AI to turn it into a 6-point farmer checklist in clear, everyday Kinyarwanda—ready for WhatsApp groups or field meetings. Always have an agronomist verify technical advice before distribution.

### 2. Summarize Harvest & Delivery Tables
Enter daily anonymized batch totals (kg delivered, grade, date) to draft clean weekly summaries for cooperative committees and buyers.

### 3. Draft Professional Buyer & Off-Taker Messages
When contacting supermarkets, exporters, or processors in Kigali, use AI to write concise supply updates showing available volume, harvest date, moisture/grade status, and location.

### 4. Keep Records Private and Verified
Never share individual farmers’ National IDs or mobile money details in public chat tools. Treat AI purely as a writing and organizing assistant.`,
    practicalSteps: [
      'Convert verified extension leaflets into short Kinyarwanda WhatsApp checklists.',
      'Use clean table prompts to summarize weekly kilograms harvested by crop and grade.',
      'Have a qualified agronomist confirm any pest, fertilizer, or pesticide recommendation.',
      'Write clear supply updates for buyers with real dates, volumes, and RWF prices.'
    ],
    rwandaContext:
      'Built for Rwandan agricultural cooperatives, aggregators, coffee/tea stations, and agri-entrepreneurs operating primarily via mobile phones.',
    metaTitle: 'AI for Agriculture & Cooperatives in Rwanda | Practical Guide',
    metaDescription:
      'Simple smartphone AI workflows for Rwandan agricultural cooperatives: harvest logs, Kinyarwanda farmer checklists, and buyer supply messages.',
    ogTitle: 'Practical AI for Rwandan Agricultural Cooperatives',
    ogDescription:
      'Organize harvests, write clear Kinyarwanda farmer checklists, and communicate professionally with buyers.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Practical AI workflows for agriculture and cooperatives in Rwanda',
    keywords: 'AI agriculture Rwanda, digital cooperatives Rwanda, agribusiness AI Kigali, farmer guide Kinyarwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Sector Workflows Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'ai-for-small-businesses-in-rwanda-practical-workflows',
      'best-free-ai-tools-for-beginners-in-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-07-20T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-20T08:00:00Z',
    updatedAt: '2026-07-20T08:00:00Z'
  },
  {
    id: 'starter-ai-agriculture-rwanda-rw',
    slug: 'ai-mu-buhinzi-na-koperative-mu-rwanda',
    language: 'rw',
    pairedSlug: 'ai-for-agriculture-and-cooperatives-in-rwanda',
    category: 'agriculture',
    title: 'Uko Koperative z’Ubuhinzi mu Rwanda Zikoresha AI mu Gucunga Umusaruro',
    excerpt:
      'Uburyo bworoshye kuri telefoni bufasha koperative z’ubuhinzi mu Rwanda gukora incamake z’umusaruro, inyigisho z’abahinzi mu Kinyarwanda no kwandikira abaguzi.',
    contentMarkdown: `Koperative z’ubuhinzi i Kayonza, i Musanze, i Huye n’i Nyamagabe zicunga amakuru menshi buri gihembwe: ibiro by’umusaruro, ibikoresho byatanzwe, ubuziranenge n’ibibazo by’abaguzi. Ntibisaba ibikoresho bihenze kugira ngo utangire kubyaza AI umusaruro.

### 1. Hindura Amabwiriza y’Ubuhinzi mo Inyandiko Ngufi mu Kinyarwanda
Fata igice gito cy’amabwiriza yizewe y’ubuhinzi cyangwa yo guhunika umusaruro maze usabe AI kugikora mu ngingo 6 zumvikana kuri WhatsApp. Hora usaba umuhanga mu buhinzi (agronome) kugenzura inama mbere yo kuzikwirakwiza.

### 2. Tegura Incamake y’Umusaruro Wabonetse
Shyiramo ibiro by’umusaruro wabonetse buri munsi n’ubwoko bwawo kugira ngo ukore raporo y’icyumweru igenewe komite ya koperative.

### 3. Andikira Abaguzi b’Umusaruro mu Buryo Bunoze
Koresha AI mu kwandika ubutumwa bugufi kandi bwiza bugaragaza umusaruro uhari, igihe wesaruriwe, ubuziranenge n’aho uherereye.

### 4. Rinda Amakuru y’Abanyamuryango
Irinde gushyira muri AI indangamuntu cyangwa nimero za MoMo z’abahinzi.`,
    practicalSteps: [
      'Hindura amabwiriza yizewe y’ubuhinzi mo inyandiko ngufi zo gusangiza abahinzi kuri WhatsApp.',
      'Kora raporo y’icyumweru y’ibiro by’umusaruro ukoresheje imbonerahamwe isobanutse.',
      'Genzura inama zose z’ifumbire cyangwa imiti hamwe na agronome mbere yo kuzikoresha.',
      'Andika ubutumwa busobanutse bujyanye n’ibiciro n’ingano y’umusaruro wohererezwa abaguzi.'
    ],
    rwandaContext:
      'Byagenewe koperative z’abahinzi, abakusanya umusaruro na ba rwiyemezamirimo mu buhinzi mu Rwanda.',
    metaTitle: 'AI mu Buhinzi na Koperative mu Rwanda | AI Education Rwanda',
    metaDescription:
      'Uburyo bworoshye bwo gukoresha AI muri koperative z’ubuhinzi mu Rwanda: raporo z’umusaruro, inyigisho mu Kinyarwanda no gushaka abaguzi.',
    ogTitle: 'AI mu Buhinzi na Koperative mu Rwanda',
    ogDescription:
      'Fasha koperative yawe gutegura raporo z’umusaruro n’inyigisho z’abahinzi ukoresheje telefoni.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Koperative z’ubuhinzi mu Rwanda zikoresha AI mu buryo bworoshye',
    keywords: 'AI ubuhinzi Rwanda, koperative ikoranabuhanga, raporo y umusaruro, AI Kinyarwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami ry’Ubuhinzi na Koperative',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'ai-ku-bacuruzi-bato-mu-rwanda-ibikorwa-bya-buri-munsi',
      'porogaramu-7-z-ubuntu-za-ai-zikora-neza-mu-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-07-20T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-07-20T08:00:00Z',
    updatedAt: '2026-07-20T08:00:00Z'
  },
  // =========================================================================
  // High-Intent Discovery Pillar: Free AI Workshops & Webinars (EN + RW)
  // =========================================================================
  {
    id: 'starter-ai-workshops-kigali-en',
    slug: 'free-ai-workshops-and-webinars-in-kigali-rwanda',
    language: 'en',
    pairedSlug: 'amahugurwa-n-ibiganiro-by-ubuntu-bya-ai-mu-rwanda',
    category: 'general_ai',
    title: 'Free AI Workshops, Live Webinars & Practical Training in Kigali, Rwanda (2026 Guide)',
    excerpt:
      'Looking for hands-on AI events in Kigali or online? Discover live bilingual workshops, cohort orientations, and free sample sessions from AI Education Rwanda.',
    contentMarkdown: `One of the fastest ways to move from curiosity to real skill is watching practical workflows built live—then trying the exact steps yourself right afterward. Whether you live in Kigali, Huye, Rubavu, Musanze, or outside Rwanda, live online sessions and hybrid workshops remove guesswork.

### 1. What to Expect in a Practical AI Webinar
Unlike theory-heavy lectures, every AI Education Rwanda workshop focuses on real Rwandan scenarios: writing bilingual customer messages, structuring study notes, building a Google Form-to-Sheets workflow, or checking AI outputs for factual mistakes.

### 2. Free Online Sessions vs. Graded 28-Day Cohort
Live webinars and orientations are designed to introduce one clear skill in 60–90 minutes. When you want daily structure, hands-on capstone reviews, and a verifiable Certificate of Completion, join the 28-Day Practical AI Challenge (pilot fee: 1,000 RWF via MTN MoMo or Airtel Money).

### 3. Prepare Before Joining Any Session
- Charge your phone or laptop and test audio five minutes early.
- Bring one real task you want to simplify (an email, study note, or business FAQ).
- Do not share confidential personal or client data during live screen demos.

### 4. Register on Our Events Page
Visit the Events & Workshops page anytime to RSVP for upcoming Kigali in-person sessions and online livestreams in English and Kinyarwanda.`,
    practicalSteps: [
      'Open the Events page and filter by Online or Kigali In-Person workshops.',
      'Bring one real weekly task to practice during the live demonstration.',
      'Preview Day 1 & Day 2 free lessons before attending your first session.',
      'Invite a colleague, classmate, or fellow business owner to learn together.'
    ],
    rwandaContext:
      'Sessions run on CAT (UTC+2) time with low-bandwidth mobile access options for participants across every district in Rwanda.',
    metaTitle: 'Free AI Workshops & Webinars in Kigali, Rwanda | 2026 Guide',
    metaDescription:
      'Find live bilingual AI workshops, practical webinars, and cohort orientations in Kigali and online across Rwanda. RSVP free on AI Education Rwanda.',
    ogTitle: 'Free AI Workshops & Live Webinars in Kigali, Rwanda',
    ogDescription:
      'Join hands-on bilingual AI training sessions online or in Kigali—practical workflows, zero hype.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Live AI workshops and webinars in Kigali and online across Rwanda',
    keywords: 'AI workshop Kigali, free AI webinar Rwanda, AI training Kigali 2026, live AI class Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Workshops & Community Team',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'how-to-learn-practical-ai-in-rwanda-step-by-step',
      'best-free-ai-tools-for-beginners-in-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 4,
    publishedAt: '2026-08-01T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-01T08:00:00Z',
    updatedAt: '2026-08-01T08:00:00Z'
  },
  {
    id: 'starter-ai-workshops-kigali-rw',
    slug: 'amahugurwa-n-ibiganiro-by-ubuntu-bya-ai-mu-rwanda',
    language: 'rw',
    pairedSlug: 'free-ai-workshops-and-webinars-in-kigali-rwanda',
    category: 'general_ai',
    title: 'Amahugurwa n’Ibiganiro by’Ubuntu bya AI i Kigali no kuri Murandasi (2026)',
    excerpt:
      'Menya uko witabira amahugurwa ya AI abera i Kigali n’ibiganiro byo kuri murandasi mu Cyongereza no mu Kinyarwanda kuri AI Education Rwanda.',
    contentMarkdown: `Uburyo bwihuse bwo kuva ku matsiko ukagera ku bumenyi bufatika ni ukureba uko ibikorwa bya AI bikorwa imbonankubone—hanyuma ugahita ubyitoza nawe. Waba utuye i Kigali, i Huye, i Rubavu cyangwa i Musanze, amahugurwa ya murandasi n’imbonankubone aragufasha.

### 1. Icyo Wiga mu Kiganiro cy’Imbonankubone
Buri kiganiro cya AI Education Rwanda cyibanda ku mirimo nyayo yo mu Rwanda: gusubiza abakiriya kuri WhatsApp, gutegura incamake z’amasomo, guhuza Google Forms na Sheets, no kugenzura amakosa ya AI.

### 2. Ibiganiro by’Ubuntu vs. Isomo ry’Iminsi 28
Ibiganiro bishishikariza abantu gutangira mu minota 60–90. Niba ushaka gahunda ya buri munsi, imishinga ikosorwa n’Impamyabushobozi igenzurwa, winjira muri 28-Day Practical AI Challenge (1,000 RWF na MTN MoMo cyangwa Airtel Money).

### 3. Itegure Mbere yo Kwitabira
- Shyira umuriro muri telefoni cyangwa mudasobwa kare.
- Zana umurimo umwe ukora buri cyumweru ushaka kugeragezaho.
- Irinde kwerekana amakuru bwite cyangwa nimero z’abakiriya mu biganiro rusange.

### 4. Iyandikishe ku Rupapuro rw’Ibikorwa (Events)
Sura urupapuro rw’ibikorwa igihe icyo ari cyo cyose wiyandikishe mu mahugurwa ari imbere.`,
    practicalSteps: [
      'Fungura urupapuro rwa Events uhitemo amahugurwa yo kuri murandasi cyangwa i Kigali.',
      'Zana umurimo umwe usanzwe ukora wo kwitozaho mu gihe cy’ikiganiro.',
      'Banza usome amasomo y’ubuntu y’Umunsi wa 1 n’uwa 2 mbere y’ikiganiro.',
      'Tumira mugenzi wawe cyangwa umukozi mukorana mwige hamwe.'
    ],
    rwandaContext:
      'Ibiganiro byose bikurikiza isaha y’u Rwanda CAT (UTC+2) kandi byorohera telefoni.',
    metaTitle: 'Amahugurwa n’Ibiganiro bya AI i Kigali, Rwanda | 2026',
    metaDescription:
      'Iyandikishe mu mahugurwa n’ibiganiro by’ubuntu bya AI i Kigali no kuri murandasi mu Rwanda mu Cyongereza no mu Kinyarwanda.',
    ogTitle: 'Amahugurwa n’Ibiganiro by’Ubuntu bya AI mu Rwanda',
    ogDescription:
      'Ibiganiro bifatika byo kwiga AI kuri telefoni cyangwa mudasobwa mu Rwanda.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Amahugurwa ya AI abera i Kigali no kuri murandasi mu Rwanda',
    keywords: 'amahugurwa AI Kigali, ibiganiro AI Rwanda, kwiga AI ubuntu Rwanda, webinar AI',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Itsinda ry’Amahugurwa',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe',
      'porogaramu-7-z-ubuntu-za-ai-zikora-neza-mu-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 4,
    publishedAt: '2026-08-01T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-01T08:00:00Z',
    updatedAt: '2026-08-01T08:00:00Z'
  },
  // =========================================================================
  // Free AI Tools for Beginners in Rwanda (EN + RW)
  // =========================================================================
  {
    id: 'starter-free-ai-tools-rwanda-en',
    slug: 'best-free-ai-tools-for-beginners-in-rwanda',
    language: 'en',
    pairedSlug: 'porogaramu-7-z-ubuntu-za-ai-zikora-neza-mu-rwanda',
    category: 'general_ai',
    title: '7 Best Free AI Tools That Work Smoothly in Rwanda on Any Smartphone or Laptop',
    excerpt:
      'Zero paid subscriptions required. Explore reliable free-tier AI chat, document, design, and no-code automation tools accessible across Rwanda.',
    contentMarkdown: `You do not need a credit card or expensive USD subscriptions to build real AI skills in Rwanda. Every tool below has a usable free tier and runs cleanly over standard mobile data or campus Wi-Fi.

### 1. Google Gemini (Free Tier)
Ideal for brainstorming, summarizing PDFs, translating drafts between English and Kinyarwanda, and working seamlessly with Google Docs and Sheets.

### 2. ChatGPT (Free Tier)
Great for structured prompting practice, rewriting emails, preparing interview answers, and turning notes into checklists.

### 3. NotebookLM
Powerful for students and researchers: upload your own lecture slides or PDF readings so answers stay grounded directly in your study material.

### 4. Google Forms & Google Sheets
The backbone of free no-code automation—collect event registrations, customer orders, or survey answers cleanly without writing code.

### 5. Make (Free Plan)
Visual automation builder that connects Google Forms, Sheets, Gmail, and webhooks so repetitive follow-ups run automatically.

### 6. Teachable Machine
Train simple image or sound recognition models right in your browser—used inside our Day 2 lesson to understand Machine Learning visually.

### 7. Canva (Free Tier)
Combine AI copy drafts with clean social media graphics, workshop flyers, and simple slide decks for local businesses and schools.`,
    practicalSteps: [
      'Start with just 2 tools this week instead of signing up for ten at once.',
      'Use Google Forms + Sheets for your first simple data-collection workflow.',
      'Always verify Kinyarwanda translations and numbers before publishing.',
      'Review our Projects & Tools hub for ready-to-copy templates.'
    ],
    rwandaContext:
      'Selected specifically for free-tier access in Rwanda with no foreign payment card required to learn.',
    metaTitle: '7 Best Free AI Tools in Rwanda (No Card Needed) | 2026',
    metaDescription:
      'Discover 7 free AI tools that work smoothly on phones and laptops in Rwanda—Gemini, ChatGPT, NotebookLM, Make, Teachable Machine, and more.',
    ogTitle: '7 Best Free AI Tools for Beginners in Rwanda',
    ogDescription:
      'Build real AI skills in Rwanda using free-tier tools—no paid subscriptions or foreign cards needed.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: '7 free AI tools accessible on smartphone and laptop in Rwanda',
    keywords: 'free AI tools Rwanda, best AI apps Kigali, Gemini Rwanda, ChatGPT free Rwanda, Make automation',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Tools & Automation Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'no-code-ai-automation-google-forms-sheets-email',
      'prompt-engineering-guide-with-rwanda-examples'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-08-06T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-06T08:00:00Z',
    updatedAt: '2026-08-06T08:00:00Z'
  },
  {
    id: 'starter-free-ai-tools-rwanda-rw',
    slug: 'porogaramu-7-z-ubuntu-za-ai-zikora-neza-mu-rwanda',
    language: 'rw',
    pairedSlug: 'best-free-ai-tools-for-beginners-in-rwanda',
    category: 'general_ai',
    title: 'Porogaramu 7 z’Ubuntu za AI Zikora Neza kuri Telefoni mu Rwanda',
    excerpt:
      'Nta mafaranga cyangwa ikarita ya banki mpuzamahanga bisabwa. Menya ibikoresho 7 by’ubuntu bya AI ukoresha mu kwiga no mu kazi mu Rwanda.',
    contentMarkdown: `Ntibisaba kwishyura ifatabuguzi rya buri kwezi mu madolari kugira ngo wige AI mu Rwanda. Buri gikoresho kiri hasi gifite uburyo bw’ubuntu kandi gikora neza kuri murandasi isanzwe.

### 1. Google Gemini (Ubuntu)
Ifasha gutegura ibitekerezo, gukora incamake z’inyandiko, guhindura mu Kinyarwanda n’Icyongereza, no gukorana na Google Docs na Sheets.

### 2. ChatGPT (Ubuntu)
Ntagereranywa mu kwitoza amabwiriza meza (prompts), kwandika imeli, kwitegura ikizamini cy’akazi no gutegura urutonde rw’ibikorwa.

### 3. NotebookLM
Ifasha abanyeshuri n’abashakashatsi: shyiramo PDF z’amasomo yawe kugira ngo ibisubizo bihore bishingiye ku nyandiko zawe.

### 4. Google Forms & Google Sheets
Urufatiro rwo gukusanya amakuru y’abiyandikisha mu mahugurwa cyangwa abakiriya nta kode wanditse.

### 5. Make (Ubuntu)
Porogaramu ihuza Google Forms, Sheets na Email kugira ngo ubutumwa bwoherezwe bwikoresha.

### 6. Teachable Machine
Wiga uko Machine Learning ikora ugerageza kwigisha mudasobwa kumenya amafoto cyangwa amajwi—tubikoresha mu isomo ry’Umunsi wa 2.

### 7. Canva (Ubuntu)
Huza amagambo yateguwe na AI n’amafoto meza y’amahugurwa, ubucuruzi cyangwa imbuga nkoranyambaga.`,
    practicalSteps: [
      'Tangirira ku bikoresho 2 gusa iki cyumweru aho kwiyandikisha mu icumi.',
      'Koresha Google Forms + Sheets mu gukusanya amakuru ya mbere.',
      'Genzura imvugo y’Ikinyarwanda n’imibare mbere yo kubitangaza.',
      'Sura urupapuro rwa Projects & Tools ubone inyandiko z’imyitozo.'
    ],
    rwandaContext:
      'Byatoranyijwe kuko bikora neza mu Rwanda nta karita yishyura mu mahanga ikenewe.',
    metaTitle: 'Porogaramu 7 z’Ubuntu za AI mu Rwanda | AI Education Rwanda',
    metaDescription:
      'Menya porogaramu 7 z’ubuntu za AI zikora neza mu Rwanda kuri telefoni na mudasobwa: Gemini, ChatGPT, NotebookLM, Make, Canva n’izindi.',
    ogTitle: 'Porogaramu 7 z’Ubuntu za AI mu Rwanda',
    ogDescription:
      'Iga AI mu Rwanda ukoresheje ibikoresho by’ubuntu bidasaba ikarita mpuzamahanga.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Porogaramu 7 z’ubuntu za AI zikoreshwa mu Rwanda',
    keywords: 'porogaramu za AI ubuntu, ibikoresho bya AI Rwanda, Gemini Kinyarwanda, ChatGPT Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami ry’Ibikoresho na Automation',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'kubaka-imiyoboro-yikoresha-na-ai-nta-kode',
      'uko-wandika-amabwiriza-meza-ya-ai-ingero-10'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-08-06T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-06T08:00:00Z',
    updatedAt: '2026-08-06T08:00:00Z'
  },
  // =========================================================================
  // Prompt Engineering Guide (EN + RW)
  // =========================================================================
  {
    id: 'starter-prompt-engineering-rwanda-en',
    slug: 'prompt-engineering-guide-with-rwanda-examples',
    language: 'en',
    pairedSlug: 'uko-wandika-amabwiriza-meza-ya-ai-ingero-10',
    category: 'general_ai',
    title: 'Prompt Engineering for Beginners: Practical Examples for Rwandan Work & Study',
    excerpt:
      'Stop getting generic answers from AI. Learn the Role + Context + Task + Format formula with copy-ready examples tailored for Rwanda in RWF, English, and Kinyarwanda.',
    contentMarkdown: `Most beginners get disappointing answers because their prompts are too short. Typing "write an email" leaves AI guessing your audience, tone, language, and goal. Structured prompting removes that guesswork.

### The Core Formula: Role + Context + Task + Format
- **Role**: "Act as a Kigali small-business operations assistant."
- **Context**: "We sell handmade coffee bags priced at 8,000 RWF in Remera."
- **Task**: "Draft a polite WhatsApp reply explaining pickup and Kigali delivery fees."
- **Format**: "Keep it under 60 words in English and Kinyarwanda."

### Ready-to-Use Examples
- **Study Quiz**: "Act as a university tutor. Turn these 5 bullet notes into 5 practice questions with short explanations. Hide the answers at the bottom."
- **Meeting Summary**: "Turn these messy notes into a 3-column table: Decision, Owner, Due Date. Do not invent any date that is missing—write TBD instead."
- **CV Check**: "Compare my CV summary against this job description. List 3 real strengths to emphasize and 2 unclear sentences I should simplify."
- **Cooperative Brief**: "Rewrite this post-harvest guideline into 6 plain Kinyarwanda bullet points a farmer can read on a smartphone screen."

### Always Add a Constraint Line
Adding one guard line—such as "Do not invent statistics; mark anything missing as [verify]"—immediately reduces hallucinations and saves editing time.`,
    practicalSteps: [
      'Use Role, Context, Task, and Format on every important prompt.',
      'Include real local details (RWF prices, language, audience) instead of vague wording.',
      'Add a guard instruction: "Mark missing facts as [verify] instead of guessing."',
      'Save your 3 best working prompts in a personal notes folder for weekly reuse.'
    ],
    rwandaContext:
      'Examples use RWF currency, bilingual EN/RW output rules, and mobile-length formatting built for everyday Rwandan communication.',
    metaTitle: 'Prompt Engineering Guide with Rwanda Examples | AI Education Rwanda',
    metaDescription:
      'Master prompt engineering for work and study in Rwanda using the Role + Context + Task + Format formula with ready-to-copy EN/RW examples.',
    ogTitle: 'Prompt Engineering for Beginners — Rwanda Examples',
    ogDescription:
      'Get sharper, more accurate AI results with copy-ready prompts for Kigali work, study, and business.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Structured prompt engineering examples tailored for Rwanda',
    keywords: 'prompt engineering Rwanda, how to write AI prompts, Kinyarwanda prompt examples',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Prompt Systems Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'how-to-learn-practical-ai-in-rwanda-step-by-step',
      'ai-for-small-businesses-in-rwanda-practical-workflows'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-08-12T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-12T08:00:00Z',
    updatedAt: '2026-08-12T08:00:00Z'
  },
  {
    id: 'starter-prompt-engineering-rwanda-rw',
    slug: 'uko-wandika-amabwiriza-meza-ya-ai-ingero-10',
    language: 'rw',
    pairedSlug: 'prompt-engineering-guide-with-rwanda-examples',
    category: 'general_ai',
    title: 'Uko Wandika Amabwiriza Meza ya AI (Prompt Engineering): Ingero zo mu Rwanda',
    excerpt:
      'Rekera aho kubona ibisubizo bidafite icyerekezo. Iga uburyo bwa Role + Context + Task + Format hamwe n’ingero z’ikinyarwanda n’icyongereza zikoreshwa mu Rwanda.',
    contentMarkdown: `Abantu benshi babona ibisubizo bidafatika kuko bandika amabwiriza magufi cyane. Kwandika gusa ngo "nyandikira imeli" bituma AI ihimba abo ubwira, ururimi n’intego.

### Inzira Yizewe: Role + Context + Task + Format
- **Role (Uruhare)**: "Kina nk’umufasha w’ubucuruzi buto i Kigali."
- **Context (Imiterere)**: "Tugurisha ikawa ku 8,000 RWF i Remera."
- **Task (Igikorwa)**: "Andika igisubizo cyiza kuri WhatsApp gisobanura uburyo bwo gufata ibicuruzwa."
- **Format (Imiterere y’igisubizo)**: "Ntirenze amagambo 60 mu Kinyarwanda n’Icyongereza."

### Ingero Wapfa Gukoporora
- **Kwitoza Amasomo**: "Hindura izi ngingo 5 mo ibibazo 5 byo kwisuzuma hamwe n’ibisubizo hasi."
- **Incamake y’Inama**: "Kora imbonerahamwe y’inkingi 3: Umwanzuro, Ushinzwe kubikora, Itariki. Ntuhimbe itariki idahari."
- **Guhindura Inyandiko**: "Subiramo aya mabwiriza y’ubuhinzi mu ngingo 6 zumvikana kuri telefoni."

### Ongeramo Itegeko Ryo Kutihimbira
Iyo wongeyeho ngo "Ntuhimbe imibare; ahabura amakuru wandike [genzura]," ubona ibisubizo byizewe cyane.`,
    practicalSteps: [
      'Koresha Role, Context, Task na Format kuri buri bwiriza ry’ingenzi.',
      'Shyiramo ibiciro muri RWF, ururimi n’abagenewe ubutumwa.',
      'Ongeramo itegeko: "Ahabura ukuri wandike [genzura] aho guhimba."',
      'Bika amabwiriza 3 agufasha cyane kugira ngo ujye uyakoresha buri cyumweru.'
    ],
    rwandaContext:
      'Ingero zikoresha Amafaranga y’u Rwanda (RWF), indimi zombi n’ubutumwa bugufi bworohera telefoni.',
    metaTitle: 'Uko Wandika Amabwiriza ya AI (Prompt Engineering) | Rwanda',
    metaDescription:
      'Iga kwandika amabwiriza meza ya AI ukoresheje Role + Context + Task + Format hamwe n’ingero zo mu Rwanda mu Kinyarwanda n’Icyongereza.',
    ogTitle: 'Uko Wandika Amabwiriza Meza ya AI mu Rwanda',
    ogDescription:
      'Ingero zikopororwa zo gukoresha AI mu kazi, mu kwiga no mu bucuruzi mu Rwanda.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Ingero zo kwandika amabwiriza meza ya AI mu Kinyarwanda',
    keywords: 'amabwiriza ya AI, prompt engineering Kinyarwanda, uko ukoresha AI neza',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami rya Prompt Systems',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'uko-wiga-ai-mu-bikorwa-mu-rwanda-intambwe-ku-ntambwe',
      'ai-ku-bacuruzi-bato-mu-rwanda-ibikorwa-bya-buri-munsi'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-08-12T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-12T08:00:00Z',
    updatedAt: '2026-08-12T08:00:00Z'
  },
  // =========================================================================
  // No-Code AI Automation Guide (EN + RW)
  // =========================================================================
  {
    id: 'starter-nocode-automation-rwanda-en',
    slug: 'no-code-ai-automation-google-forms-sheets-email',
    language: 'en',
    pairedSlug: 'kubaka-imiyoboro-yikoresha-na-ai-nta-kode',
    category: 'small_business',
    title: 'No-Code AI Automation Guide: Connect Google Forms, Sheets & Email Without Coding',
    excerpt:
      'Save hours of repetitive copying every week. Learn the simple 3-step automation workflow used by small businesses, schools, and NGOs in Rwanda.',
    contentMarkdown: `Automation sounds technical, yet most small organizations only need one simple pattern: **Trigger -> Organize -> Notify**. You can build this in under an hour with zero programming code.

### 1. The Trigger: Google Form
Create a short form with only the details you genuinely need—name, email or WhatsApp contact, inquiry category, and short note. Shorter forms convert far better on Rwandan smartphones.

### 2. The Log: Google Sheet
Every form submission automatically creates a clean row in Google Sheets with a timestamp. Add one "Status" column ("New", "Replied", "Done") so nothing slips through the cracks.

### 3. The Smart Step: AI Categorization + Human Approval
In Week 3 of our 28-Day Practical AI Challenge, learners connect Make to classify incoming messages (Sales, Support, Partnership) and draft a suggested bilingual reply—always keeping a **human approval step** before sending quotes or sensitive responses.

### 4. Common Mistakes to Avoid
- Never automate payments, legal promises, or final approvals blindly.
- Always test your workflow using a dummy test entry before sharing the live link.`,
    practicalSteps: [
      'Pick one repetitive form-to-email task you currently copy by hand.',
      'Set up Google Form -> Google Sheet with a simple Status tracking column.',
      'Run 3 test submissions to confirm notifications and wording work cleanly.',
      'Keep human review enabled before sending quotes or important replies.'
    ],
    rwandaContext:
      'Built around free-tier Google Workspace and Make plans that work cleanly with small teams in Kigali and secondary cities.',
    metaTitle: 'No-Code AI Automation: Forms, Sheets & Email | Rwanda Guide',
    metaDescription:
      'Learn how to automate registrations and customer inquiries using Google Forms, Sheets, Email, and Make without coding—built for teams in Rwanda.',
    ogTitle: 'No-Code AI Automation Without Coding — Rwanda Guide',
    ogDescription:
      'Connect Google Forms, Sheets, and Email with smart AI triage and human approval in under an hour.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'No-code workflow automation connecting Forms, Sheets, and Email',
    keywords: 'no-code automation Rwanda, Google Forms Sheets automation, Make tutorial Rwanda, AI automation Kigali',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Automation & Agents Track',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'ai-for-small-businesses-in-rwanda-practical-workflows',
      'best-free-ai-tools-for-beginners-in-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-08-18T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-18T08:00:00Z',
    updatedAt: '2026-08-18T08:00:00Z'
  },
  {
    id: 'starter-nocode-automation-rwanda-rw',
    slug: 'kubaka-imiyoboro-yikoresha-na-ai-nta-kode',
    language: 'rw',
    pairedSlug: 'no-code-ai-automation-google-forms-sheets-email',
    category: 'small_business',
    title: 'Kubaka Imiyoboro Yikoresha na AI Nta Kode: Google Forms, Sheets na Email',
    excerpt:
      'Rekera aho kwimura amakuru n’intoki buri munsi. Menya uko ibigo bito, amashuri na NGOs mu Rwanda bihuza Forms, Sheets na Email nta kode wanditse.',
    contentMarkdown: `Automation yumvikana nk’ikoranabuhanga rikomeye, ariko ibigo byinshi bikenera intambwe 3 gusa: **Ikitangira (Trigger) -> Gushyira ku murongo (Organize) -> Kumenyesha (Notify)**. Ushobora kubyubaka mu isaha imwe nta kode wanditse.

### 1. Ikitangira: Google Form
Kora fomu ngufi isaba gusa amakuru y’ingenzi: amazina, imeli cyangwa WhatsApp, n’icyo umuntu akeneye. Fomu ngufi yoroha kuri telefoni.

### 2. Ububiko: Google Sheet
Buri wese wujuje fomu ahita yandikwa muri Google Sheets hamwe n’igihe yabyujurije. Ongeraho inkingi ya "Status" kugira ngo utibagirwa kugira uwo usubiza.

### 3. Intambwe ya AI + Kwemezwa n’Umuntu
Mu cyumweru cya 3 cy’isomo ryacu ry’iminsi 28, abanyeshuri biga guhuza Make kugira ngo ishyire ubutumwa mu byiciro ikanategura igisubizo—ariko **umuntu akagira uruhare rwo kwemeza** mbere y’uko ibiciro cyangwa amasezerano yoherezwa.

### 4. Amakosa Yo Kwirinda
- Ntuzigere ushyira ibyo kwishyura cyangwa amasezerano bikorwa na AI yonyine.
- Hora ugerageza fomu yawe ubwawe mbere yo kuyisangiza abandi.`,
    practicalSteps: [
      'Hitamo umurimo umwe ukora n’intoki buri gihe ushaka guhuza na Form.',
      'Tegura Google Form -> Google Sheet irimo inkingi ya Status.',
      'Gerageza iyandikisha 3 kugira ngo wemeze ko ubutumwa buza neza.',
      'Komeza kugenzura ibisubizo by’ingenzi mbere yo kubyohereza.'
    ],
    rwandaContext:
      'Byubatswe kuri porogaramu z’ubuntu za Google Workspace na Make zikora neza mu Rwanda.',
    metaTitle: 'Kubaka Automation na AI Nta Kode | AI Education Rwanda',
    metaDescription:
      'Menya uko uhuza Google Forms, Sheets, Email na Make nta kode wanditse mu Rwanda kugira ngo utazigama igihe.',
    ogTitle: 'Kubaka Imiyoboro Yikoresha na AI Nta Kode',
    ogDescription:
      'Intambwe 3 zo koroshya kwakira abakiriya n’abiyandikisha mu mahugurwa mu Rwanda.',
    featuredImageUrl: '/assets/aistudio/image_c238768e.png',
    featuredImageAlt: 'Imiyoboro yikoresha ihuza Google Forms, Sheets na Email mu Rwanda',
    keywords: 'automation nta kode, Google Forms Sheets Rwanda, Make Kinyarwanda, AI business Rwanda',
    authorName: 'AI Education Rwanda Curriculum Team',
    authorRole: 'Ishami rya Automation na Agents',
    relatedCourseIds: ['challenge-28'],
    relatedGuideSlugs: [
      'ai-ku-bacuruzi-bato-mu-rwanda-ibikorwa-bya-buri-munsi',
      'porogaramu-7-z-ubuntu-za-ai-zikora-neza-mu-rwanda'
    ],
    status: 'published',
    noIndex: false,
    readingMinutes: 5,
    publishedAt: '2026-08-18T08:00:00Z',
    updatedBy: 'curriculum-team',
    createdAt: '2026-08-18T08:00:00Z',
    updatedAt: '2026-08-18T08:00:00Z'
  }
];

export function getTopicBySlugOrId(slugOrId: string): SeoTopicDefinition | undefined {
  const clean = slugOrId.trim().toLowerCase();
  return SEO_TOPICS.find((t) => t.id.toLowerCase() === clean || t.slug.toLowerCase() === clean);
}

export function mergePublishedArticles(
  firestoreArticles: SeoArticle[],
  includeStarter = true
): SeoArticle[] {
  const bySlug = new Map<string, SeoArticle>();
  if (includeStarter) {
    STARTER_SEO_ARTICLES.forEach((a) => bySlug.set(a.slug, a));
  }
  firestoreArticles.forEach((a) => {
    if (a.slug) {
      bySlug.set(a.slug, a);
    }
  });
  return Array.from(bySlug.values()).filter((a) => a.status === 'published');
}

export function getCategoryLabel(category: SeoArticleCategory, lang: Language): string {
  return SEO_TOPICS.find((t) => t.id === category)?.shortLabel[lang] || category;
}
