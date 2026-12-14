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
