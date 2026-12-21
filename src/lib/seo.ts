import type {
  Course,
  Language,
  LearningPath,
  PageRoute,
  PlatformSettings,
  ProgrammeRecord,
  SeoArticle,
  SeoPageConfig,
  SeoPageKey,
  WorkshopEvent
} from '../types.ts';
import { COURSES, WORKSHOP_EVENTS } from '../data/curriculum.ts';
import {
  SEO_TOPICS,
  STARTER_SEO_ARTICLES,
  getTopicBySlugOrId,
  type SeoTopicDefinition
} from './seoContent.ts';

export const DEFAULT_OG_IMAGE_PATH = '/assets/aistudio/image_c238768e.png';
export const DEFAULT_LOGO_IMAGE_PATH = '/assets/aistudio/image_b14937d6.png';

export interface PublicSeoPageDefault {
  pageKey: SeoPageKey;
  path: string;
  label: string;
  metaTitleEn: string;
  metaTitleRw: string;
  metaDescriptionEn: string;
  metaDescriptionRw: string;
  keywords: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const PUBLIC_SEO_PAGES: PublicSeoPageDefault[] = [
  {
    pageKey: 'home',
    path: '/',
    label: 'Home Landing Page',
    metaTitleEn: 'AI Education Rwanda — Learn Practical AI Skills',
    metaTitleRw: 'AI Education Rwanda — Iga AI mu Bikorwa',
    metaDescriptionEn:
      'Master practical AI, structured prompting, no-code workflow automation, and AI agents in English and Kinyarwanda for Rwanda’s workforce and students.',
    metaDescriptionRw:
      'Iga ikoranabuhanga rya AI, kwandika amabwiriza meza, kubaka imiyoboro yikoresha na AI Agents mu Cyongereza no mu Kinyarwanda mu Rwanda.',
    keywords:
      'AI Education Rwanda, learn AI Rwanda, Kigali AI course, prompting, workflow automation, Kinyarwanda AI',
    changefreq: 'daily',
    priority: '1.0'
  },
  {
    pageKey: 'courses',
    path: '/courses',
    label: 'Courses & Learning Paths',
    metaTitleEn: 'AI Courses & Learning Paths | AI Education Rwanda',
    metaTitleRw: 'Amasomo ya AI n’Inzira z’Ubumenyi | AI Education Rwanda',
    metaDescriptionEn:
      'Explore the 28-Day Practical AI Challenge, prompt engineering, workflow automation, and sector-specific AI training tailored for learners in Rwanda.',
    metaDescriptionRw:
      'Reba icyiciro cy’iminsi 28 cyo kwiga AI mu bikorwa, amasomo ya automation, AI Agents n’amasomo yihariye y’inzego z’imirimo mu Rwanda.',
    keywords: '28-Day Practical AI Challenge, AI courses Rwanda, TVET AI training, Make automation course',
    changefreq: 'daily',
    priority: '0.9'
  },
  {
    pageKey: 'guides',
    path: '/guides',
    label: 'Practical AI Guides & Articles',
    metaTitleEn: 'Practical AI Guides for Rwanda | AI Education Rwanda',
    metaTitleRw: 'Inyandiko Ngiro za AI mu Rwanda | AI Education Rwanda',
    metaDescriptionEn:
      'Step-by-step bilingual guides on applying AI in Rwandan education, small businesses, jobs, NGOs, and agriculture without hype or complex setup.',
    metaDescriptionRw:
      'Soma inyandiko n’inama zifatika ku mikoreshereze ya AI mu burezi, ubucuruzi buto, akazi, imiryango n’ubuhinzi mu Rwanda.',
    keywords: 'AI guides Rwanda, Kinyarwanda AI tutorials, AI small business Kigali, AI study guide',
    changefreq: 'daily',
    priority: '0.9'
  },
  {
    pageKey: 'topics',
    path: '/topics',
    label: 'Rwanda AI Topic Hubs',
    metaTitleEn: 'AI Topic Hubs by Sector in Rwanda | AI Education Rwanda',
    metaTitleRw: 'Ibyiciro bya AI mu Nzego z’u Rwanda | AI Education Rwanda',
    metaDescriptionEn:
      'Browse practical AI learning hubs organized for Rwandan students, educators, small businesses, job seekers, nonprofits, and cooperatives.',
    metaDescriptionRw:
      'Hitamo ibyiciro by’ubumenyi bwa AI mu burezi, ubucuruzi buto, akazi, NGOs n’ubuhinzi mu Rwanda.',
    keywords: 'AI topics Rwanda, AI sectors Kigali, AI education hubs Rwanda',
    changefreq: 'weekly',
    priority: '0.8'
  },
  {
    pageKey: 'events',
    path: '/events',
    label: 'Events, Cohorts & Programmes',
    metaTitleEn: 'AI Workshops, Bootcamps & Cohorts in Kigali | AI Education Rwanda',
    metaTitleRw: 'Amahugurwa, Cohorts n’Ibikorwa bya AI mu Rwanda | AI Education Rwanda',
    metaDescriptionEn:
      'Join live Kigali in-person and online AI workshops, cohort orientations, and practical automation demonstrations across Rwanda.',
    metaDescriptionRw:
      'Iyandikishe mu mahugurwa ya AI abera i Kigali no kuri murandasi, ibiganiro n’imurikabikorwa ku ikoranabuhanga mu Rwanda.',
    keywords: 'Kigali AI workshop, Rwanda AI bootcamp, AI events Rwanda, cohort orientation',
    changefreq: 'weekly',
    priority: '0.8'
  },
  {
    pageKey: 'projects',
    path: '/projects',
    label: 'Practical AI Projects & Rubrics',
    metaTitleEn: 'Practical AI Projects & Rubrics | AI Education Rwanda',
    metaTitleRw: 'Imishinga Ngiro ya AI n’Ibipimo | AI Education Rwanda',
    metaDescriptionEn:
      'Build real-world AI study assistants, automated registration pipelines, inquiry triage bots, and documented prototypes graded against clear rubrics.',
    metaDescriptionRw:
      'Kubaka imishinga nyayo ya AI mu burezi, ubucuruzi buto, ubushakashatsi n’imiryango ukoresheje ibipimo by’ubuziranenge.',
    keywords: 'AI practical projects, Rwanda AI capstone, automated registration system, AI study assistant',
    changefreq: 'weekly',
    priority: '0.8'
  },
  {
    pageKey: 'about',
    path: '/about',
    label: 'About & Rwanda AI Mission',
    metaTitleEn: 'About AI Education Rwanda — Mission & Standards',
    metaTitleRw: 'Ibyerekeye AI Education Rwanda — Intego n’Amahame',
    metaDescriptionEn:
      'Learn how AI Education Rwanda equips students, educators, SMEs, and NGOs with low-bandwidth bilingual AI education and Law No. 058/2021 awareness.',
    metaDescriptionRw:
      'Menya intego ya AI Education Rwanda yo guha abanyeshuri, abarimu n’abacuruzi bato ubumenyi bwa AI mu Kinyarwanda n’Icyongereza.',
    keywords: 'about AI Education Rwanda, Rwanda Law 058/2021 AI, bilingual AI training',
    changefreq: 'monthly',
    priority: '0.7'
  },
  {
    pageKey: 'contact',
    path: '/contact',
    label: 'Contact & Institutional Inquiries',
    metaTitleEn: 'Contact AI Education Rwanda — Learner & Organization Inquiries',
    metaTitleRw: 'Twandikire | AI Education Rwanda',
    metaDescriptionEn:
      'Contact AI Education Rwanda in Kigali for course guidance, school or university partnerships, SME training cohorts, and learner support.',
    metaDescriptionRw:
      'Vugana n’itsinda rya AI Education Rwanda i Kigali ku masomo, ubufatanye n’amashuri cyangwa amahugurwa y’ibigo.',
    keywords: 'contact AI Education Rwanda, Kigali AI training partnership, learner support Rwanda',
    changefreq: 'monthly',
    priority: '0.6'
  },
  {
    pageKey: 'verify',
    path: '/verify',
    label: 'Public Certificate Verification',
    metaTitleEn: 'Verify AI Education Rwanda Certificate',
    metaTitleRw: 'Genzura Impamyabushobozi ya AI Education Rwanda',
    metaDescriptionEn:
      'Instantly verify an official AI Education Rwanda completion certificate ID issued to graduates who passed assessments and project reviews.',
    metaDescriptionRw:
      'Emeza kandi ugenzure ukuri kw’impamyabushobozi yatanzwe na AI Education Rwanda ukoresheje nimero yayo yihariye.',
    keywords: 'verify certificate Rwanda, AI Education Rwanda certificate lookup',
    changefreq: 'monthly',
    priority: '0.6'
  }
];

interface StaticTrustMeta {
  route: Extract<
    PageRoute,
    'programmes' | 'editorial-policy' | 'ai-ethics' | 'privacy' | 'terms' | 'sitemap'
  >;
  path: string;
  metaTitleEn: string;
  metaTitleRw: string;
  metaDescriptionEn: string;
  metaDescriptionRw: string;
  changefreq: 'weekly' | 'monthly';
  priority: string;
}

export const STATIC_TRUST_PAGES: StaticTrustMeta[] = [
  {
    route: 'programmes',
    path: '/programmes',
    metaTitleEn: 'Programmes, Cohorts & Workshops | AI Education Rwanda',
    metaTitleRw: 'Gahunda z’Amahugurwa na Cohorts | AI Education Rwanda',
    metaDescriptionEn:
      'Browse scheduled Kigali and online AI training programmes, bootcamps, and guided study cohorts from AI Education Rwanda.',
    metaDescriptionRw:
      'Reba gahunda z’amahugurwa ya AI abera i Kigali no kuri murandasi n’amasomo afite igihe cyihariye.',
    changefreq: 'weekly',
    priority: '0.7'
  },
  {
    route: 'editorial-policy',
    path: '/editorial-policy',
    metaTitleEn: 'Editorial & Curriculum Review Policy | AI Education Rwanda',
    metaTitleRw: 'Amahame yo Gutegura no Kugenzura Inyandiko | AI Education Rwanda',
    metaDescriptionEn:
      'How AI Education Rwanda authors, translates into Kinyarwanda, updates, and fact-checks every course lesson and public AI guide.',
    metaDescriptionRw:
      'Uko AI Education Rwanda itegura, ihindura mu Kinyarwanda kandi ikagenzura ukuri kw’amasomo n’inyandiko zose.',
    changefreq: 'monthly',
    priority: '0.4'
  },
  {
    route: 'ai-ethics',
    path: '/ai-ethics',
    metaTitleEn: 'AI Ethics, Responsible Use & Safety Standards | AI Education Rwanda',
    metaTitleRw: 'Imyitwarire Myiza n’Umutekano mu Gukoresha AI | AI Education Rwanda',
    metaDescriptionEn:
      'Our standards on human verification, academic integrity, avoiding AI hype, and safeguarding personal data in Rwandan classrooms and businesses.',
    metaDescriptionRw:
      'Amahame yacu ku igenzura rikorwa n’umuntu, ubunyangamugayo mu kwiga no kurinda amakuru bwite mu Rwanda.',
    changefreq: 'monthly',
    priority: '0.4'
  },
  {
    route: 'privacy',
    path: '/privacy',
    metaTitleEn: 'Privacy Policy & Law No. 058/2021 Commitment | AI Education Rwanda',
    metaTitleRw: 'Politiki yo Kurinda Amakuru Bwite (Itegeko No. 058/2021) | AI Education Rwanda',
    metaDescriptionEn:
      'Read how AI Education Rwanda collects, protects, and limits learner and visitor data in alignment with Rwanda Law No. 058/2021.',
    metaDescriptionRw:
      'Menya uko AI Education Rwanda irinda amakuru bwite y’abanyeshuri n’abasura urubuga hakurikijwe Itegeko No. 058/2021.',
    changefreq: 'monthly',
    priority: '0.4'
  },
  {
    route: 'terms',
    path: '/terms',
    metaTitleEn: 'Terms of Use & Enrollment Policy | AI Education Rwanda',
    metaTitleRw: 'Amabwiriza yo Gukoresha Urubuga | AI Education Rwanda',
    metaDescriptionEn:
      'Platform terms of service, certificate verification integrity rules, and enrollment terms for AI Education Rwanda learners and partners.',
    metaDescriptionRw:
      'Amabwiriza agenga ikoreshwa ry’urubuga, iyandikisha mu masomo n’ukuri kw’impamyabushobozi za AI Education Rwanda.',
    changefreq: 'monthly',
    priority: '0.4'
  },
  {
    route: 'sitemap',
    path: '/sitemap',
    metaTitleEn: 'Site Directory & HTML Sitemap | AI Education Rwanda',
    metaTitleRw: 'Urutonde rw’Ibice byose by’Urubuga | AI Education Rwanda',
    metaDescriptionEn:
      'Navigate every public course, Rwanda AI topic hub, bilingual educational guide, workshop programme, and trust policy on AI Education Rwanda.',
    metaDescriptionRw:
      'Reba mu buryo bworoshye amasomo yose, ibyiciro, inyandiko ngiro n’amahame kuri AI Education Rwanda.',
    changefreq: 'weekly',
    priority: '0.5'
  }
];

export interface ParsedAppUrl {
  route: PageRoute;
  langPrefix: Language | null;
  basePath: string;
  courseSlug?: string;
  guideSlug?: string;
  topicSlug?: string;
  programmeSlug?: string;
  verifyId?: string;
  queryLang?: Language | null;
  legacyCourseQuery?: string;
  legacyVerifyQuery?: string;
  legacyEventQuery?: string;
  legacyProgrammeQuery?: string;
  hasTrackingParams: boolean;
}

const KNOWN_EXACT_ROUTES: Record<string, PageRoute> = {
  '/': 'home',
  '/courses': 'courses',
  '/events': 'events',
  '/programmes': 'programmes',
  '/projects': 'projects',
  '/guides': 'guides',
  '/topics': 'topics',
  '/about': 'about',
  '/contact': 'contact',
  '/verify': 'verify',
  '/editorial-policy': 'editorial-policy',
  '/ai-ethics': 'ai-ethics',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/sitemap': 'sitemap',
  '/dashboard': 'dashboard',
  '/admin': 'admin'
};

export function parseAppPathname(rawPathname: string, rawSearch = ''): ParsedAppUrl {
  const cleanedPath = ('/' + (rawPathname || '/').replace(/^\/+|\/+$/g, '')).replace(/\/{2,}/g, '/');
  let langPrefix: Language | null = null;
  let basePath = cleanedPath;

  if (cleanedPath === '/rw' || cleanedPath.startsWith('/rw/')) {
    langPrefix = 'rw';
    basePath = cleanedPath === '/rw' ? '/' : cleanedPath.slice(3) || '/';
  } else if (cleanedPath === '/en' || cleanedPath.startsWith('/en/')) {
    langPrefix = 'en';
    basePath = cleanedPath === '/en' ? '/' : cleanedPath.slice(3) || '/';
  }

  const sp = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  const rawLang = sp.get('lang');
  const queryLang: Language | null = rawLang === 'rw' || rawLang === 'en' ? rawLang : null;
  const legacyCourseQuery = sp.get('course')?.trim() || undefined;
  const legacyVerifyQuery = sp.get('verify')?.trim() || undefined;
  const legacyEventQuery = sp.get('event')?.trim() || undefined;
  const legacyProgrammeQuery = sp.get('programme')?.trim() || undefined;

  let hasTrackingParams = false;
  sp.forEach((_v, k) => {
    if (/^(utm_|ref$|fbclid$|gclid$|lang$)/i.test(k)) {
      hasTrackingParams = true;
    }
  });

  if (KNOWN_EXACT_ROUTES[basePath]) {
    let route = KNOWN_EXACT_ROUTES[basePath];
    if (basePath === '/' && legacyVerifyQuery) {
      route = 'verify';
    } else if (basePath === '/' && legacyCourseQuery) {
      route = 'course-detail';
    }
    return {
      route,
      langPrefix,
      basePath,
      courseSlug: legacyCourseQuery,
      verifyId: legacyVerifyQuery,
      queryLang,
      legacyCourseQuery,
      legacyVerifyQuery,
      legacyEventQuery,
      legacyProgrammeQuery,
      hasTrackingParams
    };
  }

  const segments = basePath.slice(1).split('/').filter(Boolean);
  if (segments.length === 2) {
    const [section, slug] = segments;
    const decoded = decodeURIComponent(slug);
    if (section === 'courses') {
      return {
        route: 'course-detail',
        langPrefix,
        basePath,
        courseSlug: decoded,
        queryLang,
        hasTrackingParams
      };
    }
    if (section === 'guides') {
      return {
        route: 'guide-detail',
        langPrefix,
        basePath,
        guideSlug: decoded,
        queryLang,
        hasTrackingParams
      };
    }
    if (section === 'topics') {
      return {
        route: 'topic-detail',
        langPrefix,
        basePath,
        topicSlug: decoded,
        queryLang,
        hasTrackingParams
      };
    }
    if (section === 'programmes') {
      return {
        route: 'programme-detail',
        langPrefix,
        basePath,
        programmeSlug: decoded,
        queryLang,
        hasTrackingParams
      };
    }
    if (section === 'verify') {
      return {
        route: 'verify',
        langPrefix,
        basePath,
        verifyId: decoded,
        queryLang,
        hasTrackingParams
      };
    }
  }

  return {
    route: 'not-found',
    langPrefix,
    basePath,
    queryLang,
    hasTrackingParams
  };
}

export function localizeRoutePath(basePath: string, lang: Language): string {
  const normalized = basePath === '/' ? '/' : `/${basePath.replace(/^\/+|\/+$/g, '')}`;
  if (lang === 'rw') {
    return normalized === '/' ? '/rw' : `/rw${normalized}`;
  }
  return normalized;
}

export function resolveCanonicalBaseUrl(
  settingsBaseUrl?: string,
  runtimeOrigin?: string
): string {
  const candidate = (settingsBaseUrl || runtimeOrigin || '').trim().replace(/\/+$/, '');
  if (!candidate) return 'https://ai.education.rw';
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return `https://${candidate.replace(/^\/+/, '')}`;
}

export function resolveAbsoluteMediaUrl(rawUrl: string | undefined, baseUrl: string): string {
  const clean = (rawUrl || '').trim();
  const origin = baseUrl.replace(/\/+$/, '');
  if (!clean) return `${origin}${DEFAULT_OG_IMAGE_PATH}`;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('/')) return `${origin}${clean}`;
  return `${origin}/${clean}`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  category: 'landing' | 'course' | 'topic' | 'guide' | 'programme' | 'trust';
  alternates?: { hreflang: string; href: string }[];
}

export interface BuildSitemapParams {
  baseUrl: string;
  settings?: Partial<PlatformSettings> | null;
  courses?: Course[];
  learningPaths?: LearningPath[];
  programmes?: ProgrammeRecord[];
  events?: WorkshopEvent[];
  seoPages?: SeoPageConfig[];
  articles?: SeoArticle[];
}

function toIsoDate(raw: unknown, fallbackIso: string): string {
  if (!raw) return fallbackIso;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  }
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as { seconds?: number; _seconds?: number; toDate?: () => Date };
    if (typeof obj.toDate === 'function') {
      return obj.toDate().toISOString().slice(0, 10);
    }
    const sec = typeof obj.seconds === 'number' ? obj.seconds : obj._seconds;
    if (typeof sec === 'number' && Number.isFinite(sec)) {
      return new Date(sec * 1000).toISOString().slice(0, 10);
    }
  }
  return fallbackIso;
}

export function buildSitemapEntries({
  baseUrl,
  settings,
  courses = COURSES,
  programmes = [],
  seoPages = [],
  articles = STARTER_SEO_ARTICLES
}: BuildSitemapParams): SitemapUrlEntry[] {
  const origin = resolveCanonicalBaseUrl(settings?.siteBaseUrl, baseUrl);
  const todayIso = new Date().toISOString().slice(0, 10);
  const sitemapEnabled = settings?.sitemapEnabled !== false;
  if (!sitemapEnabled) return [];

  const includeCourses = settings?.sitemapIncludeCourses !== false;
  const includeProgrammes = settings?.sitemapIncludeProgrammes !== false;
  const includeBilingual = settings?.sitemapIncludeBilingual !== false;
  const includeGuides = settings?.sitemapIncludeGuides !== false;

  const pageOverrideByKey = new Map<SeoPageKey, SeoPageConfig>();
  seoPages.forEach((p) => pageOverrideByKey.set(p.pageKey, p));

  const seenLocs = new Set<string>();
  const entries: SitemapUrlEntry[] = [];

  const pushEntry = (entry: SitemapUrlEntry) => {
    if (seenLocs.has(entry.loc)) return;
    seenLocs.add(entry.loc);
    entries.push(entry);
  };

  const makeBilingualAlternates = (basePath: string) => {
    const enHref = `${origin}${localizeRoutePath(basePath, 'en')}`;
    const rwHref = `${origin}${localizeRoutePath(basePath, 'rw')}`;
    return [
      { hreflang: 'x-default', href: enHref },
      { hreflang: 'en-RW', href: enHref },
      { hreflang: 'rw-RW', href: rwHref }
    ];
  };

  // 1. Public static / bilingual landing pages
  for (const def of PUBLIC_SEO_PAGES) {
    const override = pageOverrideByKey.get(def.pageKey);
    if (override?.noIndex) continue;
    if (def.pageKey === 'verify' && settings?.enablePublicVerify === false) continue;

    const enHref = `${origin}${localizeRoutePath(def.path, 'en')}`;
    const rwHref = `${origin}${localizeRoutePath(def.path, 'rw')}`;
    const alternates = includeBilingual ? makeBilingualAlternates(def.path) : undefined;
    const lastmod = toIsoDate(override?.updatedAt, todayIso);

    pushEntry({
      loc: enHref,
      lastmod,
      changefreq: def.changefreq,
      priority: def.priority,
      category: 'landing',
      alternates
    });

    if (includeBilingual) {
      pushEntry({
        loc: rwHref,
        lastmod,
        changefreq: def.changefreq,
        priority: def.pageKey === 'home' ? '0.9' : def.priority,
        category: 'landing',
        alternates
      });
    }
  }

  // 2. Public Courses
  if (includeCourses) {
    const sourceCourses = courses.length > 0 ? courses : COURSES;
    for (const c of sourceCourses) {
      if (c.noIndex) continue;
      if (c.status === 'draft' || c.status === 'archived') continue;
      if (c.visibility === 'private' || c.visibility === 'unlisted') continue;

      const slug = encodeURIComponent((c.slug || c.id).trim());
      const basePath = `/courses/${slug}`;
      const alternates = includeBilingual ? makeBilingualAlternates(basePath) : undefined;
      const lastmod = toIsoDate(c.updatedAt, todayIso);

      pushEntry({
        loc: `${origin}${localizeRoutePath(basePath, 'en')}`,
        lastmod,
        changefreq: c.status === 'active' ? 'daily' : 'weekly',
        priority: c.status === 'active' ? '0.9' : '0.8',
        category: 'course',
        alternates
      });

      if (includeBilingual) {
        pushEntry({
          loc: `${origin}${localizeRoutePath(basePath, 'rw')}`,
          lastmod,
          changefreq: c.status === 'active' ? 'daily' : 'weekly',
          priority: '0.8',
          category: 'course',
          alternates
        });
      }
    }
  }

  // 3. Rwanda Topic Hubs
  for (const topic of SEO_TOPICS) {
    const basePath = `/topics/${encodeURIComponent(topic.slug)}`;
    const alternates = includeBilingual ? makeBilingualAlternates(basePath) : undefined;
    pushEntry({
      loc: `${origin}${localizeRoutePath(basePath, 'en')}`,
      lastmod: todayIso,
      changefreq: 'weekly',
      priority: '0.8',
      category: 'topic',
      alternates
    });
    if (includeBilingual) {
      pushEntry({
        loc: `${origin}${localizeRoutePath(basePath, 'rw')}`,
        lastmod: todayIso,
        changefreq: 'weekly',
        priority: '0.7',
        category: 'topic',
        alternates
      });
    }
  }

  // 4. Published Educational Guides & Articles (emit reciprocal hreflang ONLY when a real translation pair exists)
  if (includeGuides) {
    const publishedArticles = articles.filter((a) => a.status === 'published' && !a.noIndex);
    const bySlug = new Map<string, SeoArticle>();
    publishedArticles.forEach((a) => bySlug.set(a.slug, a));

    for (const article of publishedArticles) {
      const basePath = `/guides/${encodeURIComponent(article.slug)}`;
      const loc = `${origin}${localizeRoutePath(basePath, article.language)}`;
      const lastmod = toIsoDate(article.updatedAt || article.publishedAt, todayIso);
      const paired = article.pairedSlug ? bySlug.get(article.pairedSlug) : undefined;

      const alternates: { hreflang: string; href: string }[] = [
        { hreflang: article.language === 'rw' ? 'rw-RW' : 'en-RW', href: loc }
      ];
      if (paired && paired.language !== article.language) {
        const pairedHref = `${origin}${localizeRoutePath(
          `/guides/${encodeURIComponent(paired.slug)}`,
          paired.language
        )}`;
        alternates.push({
          hreflang: paired.language === 'rw' ? 'rw-RW' : 'en-RW',
          href: pairedHref
        });
        alternates.unshift({
          hreflang: 'x-default',
          href: article.language === 'en' ? loc : pairedHref
        });
      }

      pushEntry({
        loc,
        lastmod,
        changefreq: 'weekly',
        priority: '0.8',
        category: 'guide',
        alternates: alternates.length > 1 ? alternates : undefined
      });
    }
  }

  // 5. Public Programmes
  if (includeProgrammes) {
    const publicProgrammes = programmes.filter(
      (p) => p.status !== 'draft' && p.status !== 'cancelled'
    );
    for (const prog of publicProgrammes) {
      const key = encodeURIComponent((prog.slug || prog.id).trim());
      const basePath = `/programmes/${key}`;
      const alternates = includeBilingual ? makeBilingualAlternates(basePath) : undefined;
      const lastmod = toIsoDate(prog.updatedAt, todayIso);

      pushEntry({
        loc: `${origin}${localizeRoutePath(basePath, 'en')}`,
        lastmod,
        changefreq: 'weekly',
        priority: prog.featured ? '0.8' : '0.6',
        category: 'programme',
        alternates
      });
      if (includeBilingual) {
        pushEntry({
          loc: `${origin}${localizeRoutePath(basePath, 'rw')}`,
          lastmod,
          changefreq: 'weekly',
          priority: '0.6',
          category: 'programme',
          alternates
        });
      }
    }
  }

  // 6. Trust, Policy & HTML Sitemap pages
  for (const trust of STATIC_TRUST_PAGES) {
    const alternates = includeBilingual ? makeBilingualAlternates(trust.path) : undefined;
    pushEntry({
      loc: `${origin}${localizeRoutePath(trust.path, 'en')}`,
      lastmod: todayIso,
      changefreq: trust.changefreq,
      priority: trust.priority,
      category: 'trust',
      alternates
    });
  }

  return entries;
}

export function buildXmlSitemap(params: BuildSitemapParams): string {
  const entries = buildSitemapEntries(params);
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">'
  ];

  for (const entry of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.lastmod) {
      lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    }
    lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
    lines.push(`    <priority>${entry.priority}</priority>`);
    if (entry.alternates && entry.alternates.length > 0) {
      for (const alt of entry.alternates) {
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
        );
      }
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return lines.join('\n');
}

export function buildSitemapIndexXml(params: {
  baseUrl: string;
  settings?: Partial<PlatformSettings> | null;
}): string {
  const origin = resolveCanonicalBaseUrl(params.settings?.siteBaseUrl, params.baseUrl);
  const todayIso = new Date().toISOString().slice(0, 10);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <sitemap>',
    `    <loc>${escapeXml(`${origin}/sitemap.xml`)}</loc>`,
    `    <lastmod>${todayIso}</lastmod>`,
    '  </sitemap>',
    '</sitemapindex>'
  ].join('\n');
}

export function buildRobotsTxt(params: {
  baseUrl: string;
  settings?: Partial<PlatformSettings> | null;
}): string {
  const origin = resolveCanonicalBaseUrl(params.settings?.siteBaseUrl, params.baseUrl);
  const allowIndexing = params.settings?.robotsAllowIndexing !== false;
  const sitemapEnabled = params.settings?.sitemapEnabled !== false;
  const disallowRaw = params.settings?.robotsDisallowPaths ?? '/admin\n/dashboard\n/api/';
  const customRules = (params.settings?.robotsCustomRules || '').trim();

  const lines: string[] = [
    '# AI Education Rwanda — Automated crawler policy',
    'User-agent: *'
  ];

  if (!allowIndexing) {
    lines.push('Disallow: /');
  } else {
    lines.push('Allow: /');
    const paths = disallowRaw
      .split(/\r?\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    const uniquePaths = Array.from(new Set(paths));
    uniquePaths.forEach((p) => {
      const normalized = p.startsWith('/') ? p : `/${p}`;
      lines.push(`Disallow: ${normalized}`);
    });
  }

  if (customRules) {
    lines.push('');
    lines.push('# Custom directives');
    lines.push(customRules);
  }

  if (sitemapEnabled) {
    lines.push('');
    lines.push(`Sitemap: ${origin}/sitemap.xml`);
  }

  return `${lines.join('\n')}\n`;
}

export interface ResolvedSeoMetadata {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogType: 'website' | 'article';
  canonicalUrl: string;
  keywords: string;
  noIndex: boolean;
  isNotFound?: boolean;
  alternateEnUrl: string | null;
  alternateRwUrl: string | null;
  xDefaultUrl: string | null;
  jsonLd: Record<string, unknown>;
  fallbackHeading: string;
  fallbackBody: string;
  fallbackLinks: { href: string; label: string }[];
}

function buildOrgGraphNode(origin: string, orgName: string, logoUrl: string) {
  return {
    '@type': 'EducationalOrganization',
    '@id': `${origin}/#organization`,
    name: orgName,
    url: origin,
    logo: {
      '@type': 'ImageObject',
      url: logoUrl
    },
    areaServed: {
      '@type': 'Country',
      name: 'Rwanda'
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Kigali',
      addressCountry: 'RW'
    },
    availableLanguage: ['English', 'Kinyarwanda']
  };
}

function buildBreadcrumbNode(origin: string, items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith('http') ? item.path : `${origin}${item.path}`
    }))
  };
}

export function resolveSeoForRoute(params: {
  route: PageRoute;
  lang: Language;
  baseUrl: string;
  selectedCourse?: Course | null;
  selectedArticle?: SeoArticle | null;
  pairedArticle?: SeoArticle | null;
  selectedTopic?: SeoTopicDefinition | null;
  selectedProgramme?: ProgrammeRecord | null;
  seoPages?: SeoPageConfig[];
  settings?: Partial<PlatformSettings> | null;
}): ResolvedSeoMetadata {
  const {
    route,
    lang,
    selectedCourse,
    selectedArticle,
    pairedArticle,
    selectedTopic,
    selectedProgramme,
    seoPages = [],
    settings
  } = params;
  const origin = resolveCanonicalBaseUrl(settings?.siteBaseUrl, params.baseUrl);
  const orgName = settings?.platformName || 'AI Education Rwanda';
  const logoUrl = `${origin}${DEFAULT_LOGO_IMAGE_PATH}`;
  const orgNode = buildOrgGraphNode(origin, orgName, logoUrl);
  const globalBlocked = settings?.robotsAllowIndexing === false;

  // 1. Private authenticated routes: always strict noindex, nofollow
  if (route === 'admin' || route === 'dashboard') {
    const dashTitle =
      route === 'admin'
        ? `Founder & Admin Control Center | ${orgName}`
        : `Learner Workspace | ${orgName}`;
    return {
      title: dashTitle,
      description: 'Authenticated learning & operations workspace.',
      ogTitle: dashTitle,
      ogDescription: 'Authenticated learning & operations workspace.',
      ogImage: `${origin}${DEFAULT_OG_IMAGE_PATH}`,
      ogType: 'website',
      canonicalUrl: `${origin}/`,
      keywords: '',
      noIndex: true,
      alternateEnUrl: null,
      alternateRwUrl: null,
      xDefaultUrl: null,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [orgNode]
      },
      fallbackHeading: orgName,
      fallbackBody: 'Authenticated workspace. Sign in required.',
      fallbackLinks: [
        { href: '/', label: 'Home' },
        { href: '/courses', label: 'Courses' }
      ]
    };
  }

  // 2. 404 Not Found
  if (route === 'not-found') {
    const title =
      lang === 'rw'
        ? `Urupapuro ntirubonetse (404) | ${orgName}`
        : `Page Not Found (404) | ${orgName}`;
    const desc =
      lang === 'rw'
        ? 'Icyo ushaka ntikibonetse kuri uru rubuga. Subira ku masomo cyangwa ku nyandiko ngiro.'
        : 'The requested page could not be found. Browse our courses, Rwanda AI guides, or topic hubs.';
    return {
      title,
      description: desc,
      ogTitle: title,
      ogDescription: desc,
      ogImage: `${origin}${DEFAULT_OG_IMAGE_PATH}`,
      ogType: 'website',
      canonicalUrl: `${origin}/not-found`,
      keywords: '',
      noIndex: true,
      isNotFound: true,
      alternateEnUrl: null,
      alternateRwUrl: null,
      xDefaultUrl: null,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [orgNode]
      },
      fallbackHeading: lang === 'rw' ? 'Urupapuro ntirubonetse (404)' : 'Page Not Found (404)',
      fallbackBody: desc,
      fallbackLinks: [
        { href: localizeRoutePath('/', lang), label: lang === 'rw' ? 'Ahabanza' : 'Home' },
        { href: localizeRoutePath('/courses', lang), label: lang === 'rw' ? 'Amasomo' : 'Courses' },
        { href: localizeRoutePath('/guides', lang), label: lang === 'rw' ? 'Inyandiko' : 'Guides' }
      ]
    };
  }

  // 3. Course Detail
  if (route === 'course-detail' && selectedCourse) {
    const fallbackTitle = `${selectedCourse.title[lang]} | ${orgName}`;
    const title = (selectedCourse.seoTitle || fallbackTitle).trim();
    const description = (
      selectedCourse.seoDescription ||
      selectedCourse.subtitle[lang] ||
      selectedCourse.description[lang]
    ).trim();
    const ogTitle = (selectedCourse.ogTitle || title).trim();
    const ogDescription = (selectedCourse.ogDescription || description).trim();
    const ogImage = resolveAbsoluteMediaUrl(
      selectedCourse.ogImageUrl || selectedCourse.coverImageUrl,
      origin
    );
    const slug = encodeURIComponent(selectedCourse.slug || selectedCourse.id);
    const basePath = `/courses/${slug}`;
    const canonicalUrl = `${origin}${localizeRoutePath(basePath, lang)}`;
    const alternateEnUrl = `${origin}${localizeRoutePath(basePath, 'en')}`;
    const alternateRwUrl = `${origin}${localizeRoutePath(basePath, 'rw')}`;
    const isPrivate =
      Boolean(selectedCourse.noIndex) ||
      selectedCourse.status === 'draft' ||
      selectedCourse.status === 'archived' ||
      selectedCourse.visibility === 'private' ||
      selectedCourse.visibility === 'unlisted' ||
      globalBlocked;

    const courseSchema: Record<string, unknown> = {
      '@type': 'Course',
      '@id': `${canonicalUrl}#course`,
      name: selectedCourse.title[lang],
      description,
      courseCode: selectedCourse.code,
      inLanguage: ['en', 'rw'],
      image: ogImage,
      url: canonicalUrl,
      educationalLevel: selectedCourse.levelRange,
      timeRequired: `P${selectedCourse.durationDays}D`,
      provider: { '@id': `${origin}/#organization` },
      offers: {
        '@type': 'Offer',
        price: selectedCourse.isFree ? 0 : selectedCourse.priceRwf,
        priceCurrency: 'RWF',
        availability:
          selectedCourse.status === 'active'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/PreOrder',
        url: canonicalUrl
      }
    };

    const graph: Record<string, unknown>[] = [
      orgNode,
      courseSchema,
      buildBreadcrumbNode(origin, [
        { name: lang === 'rw' ? 'Ahabanza' : 'Home', path: localizeRoutePath('/', lang) },
        { name: lang === 'rw' ? 'Amasomo' : 'Courses', path: localizeRoutePath('/courses', lang) },
        { name: selectedCourse.title[lang], path: localizeRoutePath(basePath, lang) }
      ])
    ];

    if (selectedCourse.promoVideoUrl && /^https?:\/\//i.test(selectedCourse.promoVideoUrl)) {
      graph.push({
        '@type': 'VideoObject',
        name: selectedCourse.title[lang],
        description,
        thumbnailUrl: [ogImage],
        contentUrl: selectedCourse.promoVideoUrl,
        inLanguage: lang
      });
    }

    return {
      title,
      description,
      ogTitle,
      ogDescription,
      ogImage,
      ogType: 'website',
      canonicalUrl,
      keywords:
        selectedCourse.seoKeywords ||
        `${selectedCourse.title.en}, ${selectedCourse.title.rw}, AI Education Rwanda`,
      noIndex: isPrivate,
      alternateEnUrl,
      alternateRwUrl,
      xDefaultUrl: alternateEnUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': graph
      },
      fallbackHeading: selectedCourse.title[lang],
      fallbackBody: description,
      fallbackLinks: [
        { href: localizeRoutePath('/courses', lang), label: lang === 'rw' ? 'Amasomo yose' : 'All Courses' },
        { href: localizeRoutePath('/guides', lang), label: lang === 'rw' ? 'Inyandiko Ngiro' : 'Practical Guides' }
      ]
    };
  }

  // 4. Educational Guide / Article Detail
  if (route === 'guide-detail' && selectedArticle) {
    const title = selectedArticle.metaTitle || `${selectedArticle.title} | ${orgName}`;
    const description = selectedArticle.metaDescription || selectedArticle.excerpt;
    const ogTitle = selectedArticle.ogTitle || title;
    const ogDescription = selectedArticle.ogDescription || description;
    const ogImage = resolveAbsoluteMediaUrl(selectedArticle.featuredImageUrl, origin);
    const basePath = `/guides/${encodeURIComponent(selectedArticle.slug)}`;
    const canonicalUrl =
      selectedArticle.canonicalUrl?.trim() ||
      `${origin}${localizeRoutePath(basePath, selectedArticle.language)}`;
    const noIndex =
      Boolean(selectedArticle.noIndex) ||
      selectedArticle.status !== 'published' ||
      globalBlocked;

    const validPair =
      pairedArticle &&
      pairedArticle.status === 'published' &&
      pairedArticle.language !== selectedArticle.language
        ? `${origin}${localizeRoutePath(
            `/guides/${encodeURIComponent(pairedArticle.slug)}`,
            pairedArticle.language
          )}`
        : null;

    const alternateEnUrl =
      selectedArticle.language === 'en' ? canonicalUrl : validPair;
    const alternateRwUrl =
      selectedArticle.language === 'rw' ? canonicalUrl : validPair;

    const topicDef = getTopicBySlugOrId(selectedArticle.category);
    const wordCount = (selectedArticle.contentMarkdown || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const articleKeywords =
      selectedArticle.keywords?.trim() || 'AI Education Rwanda, practical AI guide';

    const articleSchema = {
      '@type': 'Article',
      '@id': `${canonicalUrl}#article`,
      headline: selectedArticle.title,
      description,
      image: [ogImage],
      inLanguage: selectedArticle.language === 'rw' ? 'rw-RW' : 'en-RW',
      keywords: articleKeywords,
      articleSection: topicDef
        ? topicDef.shortLabel[selectedArticle.language]
        : selectedArticle.category,
      ...(wordCount > 0 ? { wordCount } : {}),
      about: {
        '@type': 'Place',
        name: 'Rwanda'
      },
      isAccessibleForFree: true,
      datePublished: toIsoDate(selectedArticle.publishedAt || selectedArticle.createdAt, new Date().toISOString().slice(0, 10)),
      dateModified: toIsoDate(selectedArticle.updatedAt || selectedArticle.publishedAt, new Date().toISOString().slice(0, 10)),
      author: {
        '@type': 'Person',
        name: selectedArticle.authorName || `${orgName} Editorial Team`
      },
      publisher: { '@id': `${origin}/#organization` },
      mainEntityOfPage: canonicalUrl
    };
    const breadcrumbItems = [
      {
        name: selectedArticle.language === 'rw' ? 'Ahabanza' : 'Home',
        path: localizeRoutePath('/', selectedArticle.language)
      },
      {
        name: selectedArticle.language === 'rw' ? 'Inyandiko' : 'Guides',
        path: localizeRoutePath('/guides', selectedArticle.language)
      },
      ...(topicDef
        ? [
            {
              name: topicDef.shortLabel[selectedArticle.language],
              path: localizeRoutePath(`/topics/${topicDef.slug}`, selectedArticle.language)
            }
          ]
        : []),
      {
        name: selectedArticle.title,
        path: localizeRoutePath(basePath, selectedArticle.language)
      }
    ];

    return {
      title,
      description,
      ogTitle,
      ogDescription,
      ogImage,
      ogType: 'article',
      canonicalUrl,
      keywords: selectedArticle.keywords || 'AI Education Rwanda, practical AI guide',
      noIndex,
      alternateEnUrl,
      alternateRwUrl,
      xDefaultUrl: validPair ? alternateEnUrl : null,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [orgNode, articleSchema, buildBreadcrumbNode(origin, breadcrumbItems)]
      },
      fallbackHeading: selectedArticle.title,
      fallbackBody: selectedArticle.excerpt,
      fallbackLinks: [
        {
          href: localizeRoutePath('/guides', selectedArticle.language),
          label: selectedArticle.language === 'rw' ? 'Inyandiko zose' : 'All AI Guides'
        },
        {
          href: localizeRoutePath('/courses/28-day-practical-ai-challenge', selectedArticle.language),
          label: '28-Day Practical AI Challenge'
        }
      ]
    };
  }

  // 5. Topic Hub Detail
  if (route === 'topic-detail' && selectedTopic) {
    const title = selectedTopic.metaTitle[lang];
    const description = selectedTopic.metaDescription[lang];
    const basePath = `/topics/${encodeURIComponent(selectedTopic.slug)}`;
    const canonicalUrl = `${origin}${localizeRoutePath(basePath, lang)}`;
    const alternateEnUrl = `${origin}${localizeRoutePath(basePath, 'en')}`;
    const alternateRwUrl = `${origin}${localizeRoutePath(basePath, 'rw')}`;

    return {
      title,
      description,
      ogTitle: title,
      ogDescription: description,
      ogImage: `${origin}${DEFAULT_OG_IMAGE_PATH}`,
      ogType: 'website',
      canonicalUrl,
      keywords: selectedTopic.keywords,
      noIndex: globalBlocked,
      alternateEnUrl,
      alternateRwUrl,
      xDefaultUrl: alternateEnUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          orgNode,
          {
            '@type': 'CollectionPage',
            name: selectedTopic.title[lang],
            description,
            url: canonicalUrl,
            inLanguage: lang === 'rw' ? 'rw-RW' : 'en-RW'
          },
          buildBreadcrumbNode(origin, [
            { name: lang === 'rw' ? 'Ahabanza' : 'Home', path: localizeRoutePath('/', lang) },
            { name: lang === 'rw' ? 'Ibyiciro' : 'Topics', path: localizeRoutePath('/topics', lang) },
            { name: selectedTopic.shortLabel[lang], path: localizeRoutePath(basePath, lang) }
          ])
        ]
      },
      fallbackHeading: selectedTopic.title[lang],
      fallbackBody: selectedTopic.intro[lang],
      fallbackLinks: [
        { href: localizeRoutePath('/topics', lang), label: lang === 'rw' ? 'Ibyiciro byose' : 'All Topics' },
        { href: localizeRoutePath('/courses', lang), label: lang === 'rw' ? 'Amasomo' : 'Courses' }
      ]
    };
  }

  // 6. Programme Detail
  if (route === 'programme-detail' && selectedProgramme) {
    const programmeTitle =
      lang === 'rw'
        ? selectedProgramme.titleRw || selectedProgramme.titleEn
        : selectedProgramme.titleEn;
    const description =
      lang === 'rw'
        ? selectedProgramme.descriptionRw || selectedProgramme.descriptionEn
        : selectedProgramme.descriptionEn;
    const locationName =
      lang === 'rw'
        ? selectedProgramme.locationRw || selectedProgramme.locationEn
        : selectedProgramme.locationEn;
    const title = `${programmeTitle} | ${orgName}`;
    const slug = encodeURIComponent(selectedProgramme.slug || selectedProgramme.id);
    const basePath = `/programmes/${slug}`;
    const canonicalUrl = `${origin}${localizeRoutePath(basePath, lang)}`;
    const alternateEnUrl = `${origin}${localizeRoutePath(basePath, 'en')}`;
    const alternateRwUrl = `${origin}${localizeRoutePath(basePath, 'rw')}`;
    const noIndex =
      selectedProgramme.status === 'draft' ||
      selectedProgramme.status === 'cancelled' ||
      globalBlocked;

    const programmeOgImage = selectedProgramme.coverImageUrl
      ? resolveAbsoluteMediaUrl(selectedProgramme.coverImageUrl, origin)
      : `${origin}${DEFAULT_OG_IMAGE_PATH}`;

    const eventSchema = {
      '@type': 'Event',
      name: programmeTitle,
      description,
      image: [programmeOgImage],
      eventStatus:
        selectedProgramme.status === 'completed'
          ? 'https://schema.org/EventCompleted'
          : selectedProgramme.status === 'cancelled'
          ? 'https://schema.org/EventCancelled'
          : 'https://schema.org/EventScheduled',
      eventAttendanceMode:
        selectedProgramme.format === 'online'
          ? 'https://schema.org/OnlineEventAttendanceMode'
          : selectedProgramme.format === 'hybrid'
          ? 'https://schema.org/MixedEventAttendanceMode'
          : 'https://schema.org/OfflineEventAttendanceMode',
      location:
        selectedProgramme.format === 'online'
          ? { '@type': 'VirtualLocation', url: canonicalUrl }
          : {
              '@type': 'Place',
              name: locationName,
              address: {
                '@type': 'PostalAddress',
                addressLocality: 'Kigali',
                addressCountry: 'RW'
              }
            },
      organizer: { '@id': `${origin}/#organization` },
      performer: {
        '@type': 'Organization',
        name: selectedProgramme.speaker || orgName
      },
      isAccessibleForFree: selectedProgramme.priceRwf === 0,
      offers: {
        '@type': 'Offer',
        price: selectedProgramme.priceRwf,
        priceCurrency: 'RWF',
        url: canonicalUrl
      }
    };

    return {
      title,
      description,
      ogTitle: title,
      ogDescription: description,
      ogImage: programmeOgImage,
      ogType: 'website',
      canonicalUrl,
      keywords: `${selectedProgramme.titleEn}, AI programme Kigali, AI workshop Rwanda`,
      noIndex,
      alternateEnUrl,
      alternateRwUrl,
      xDefaultUrl: alternateEnUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          orgNode,
          eventSchema,
          buildBreadcrumbNode(origin, [
            { name: lang === 'rw' ? 'Ahabanza' : 'Home', path: localizeRoutePath('/', lang) },
            { name: lang === 'rw' ? 'Ibikorwa' : 'Events', path: localizeRoutePath('/events', lang) },
            { name: programmeTitle, path: localizeRoutePath(basePath, lang) }
          ])
        ]
      },
      fallbackHeading: programmeTitle,
      fallbackBody: description,
      fallbackLinks: [
        { href: localizeRoutePath('/events', lang), label: lang === 'rw' ? 'Ibikorwa byose' : 'All Events' },
        { href: localizeRoutePath('/courses', lang), label: lang === 'rw' ? 'Amasomo' : 'Courses' }
      ]
    };
  }

  // 7. Trust & HTML Sitemap static pages
  const trustMatch = STATIC_TRUST_PAGES.find((t) => t.route === route);
  if (trustMatch) {
    const title = lang === 'rw' ? trustMatch.metaTitleRw : trustMatch.metaTitleEn;
    const description = lang === 'rw' ? trustMatch.metaDescriptionRw : trustMatch.metaDescriptionEn;
    const canonicalUrl = `${origin}${localizeRoutePath(trustMatch.path, lang)}`;
    const alternateEnUrl = `${origin}${localizeRoutePath(trustMatch.path, 'en')}`;
    const alternateRwUrl = `${origin}${localizeRoutePath(trustMatch.path, 'rw')}`;

    return {
      title,
      description,
      ogTitle: title,
      ogDescription: description,
      ogImage: `${origin}${DEFAULT_OG_IMAGE_PATH}`,
      ogType: 'website',
      canonicalUrl,
      keywords: 'AI Education Rwanda, privacy Law 058/2021, editorial policy, AI ethics Rwanda',
      noIndex: globalBlocked,
      alternateEnUrl,
      alternateRwUrl,
      xDefaultUrl: alternateEnUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          orgNode,
          buildBreadcrumbNode(origin, [
            { name: lang === 'rw' ? 'Ahabanza' : 'Home', path: localizeRoutePath('/', lang) },
            { name: title.split('|')[0].trim(), path: localizeRoutePath(trustMatch.path, lang) }
          ])
        ]
      },
      fallbackHeading: title.split('|')[0].trim(),
      fallbackBody: description,
      fallbackLinks: [
        { href: localizeRoutePath('/', lang), label: lang === 'rw' ? 'Ahabanza' : 'Home' },
        { href: localizeRoutePath('/courses', lang), label: lang === 'rw' ? 'Amasomo' : 'Courses' },
        { href: localizeRoutePath('/guides', lang), label: lang === 'rw' ? 'Inyandiko' : 'Guides' }
      ]
    };
  }

  // 8. Primary landing pages (`home`, `courses`, `guides`, `topics`, `events`, `projects`, `about`, `contact`, `verify`)
  const pageKey: SeoPageKey =
    route === 'courses' ||
    route === 'events' ||
    route === 'projects' ||
    route === 'guides' ||
    route === 'topics' ||
    route === 'about' ||
    route === 'contact' ||
    route === 'verify'
      ? route
      : 'home';

  const def = PUBLIC_SEO_PAGES.find((p) => p.pageKey === pageKey) ?? PUBLIC_SEO_PAGES[0];
  const override = seoPages.find((p) => p.pageKey === pageKey);

  const title =
    lang === 'rw'
      ? override?.metaTitleRw?.trim() || def.metaTitleRw
      : override?.metaTitleEn?.trim() || def.metaTitleEn;
  const description =
    lang === 'rw'
      ? override?.metaDescriptionRw?.trim() || def.metaDescriptionRw
      : override?.metaDescriptionEn?.trim() || def.metaDescriptionEn;
  const ogTitle = (override?.ogTitle || title).trim();
  const ogDescription = (override?.ogDescription || description).trim();
  const ogImage = resolveAbsoluteMediaUrl(override?.ogImageUrl, origin);
  const canonicalUrl = `${origin}${localizeRoutePath(def.path, lang)}`;
  const alternateEnUrl = `${origin}${localizeRoutePath(def.path, 'en')}`;
  const alternateRwUrl = `${origin}${localizeRoutePath(def.path, 'rw')}`;
  const keywords = (override?.keywords || def.keywords).trim();
  const noIndex = Boolean(override?.noIndex) || globalBlocked;

  const graph: Record<string, unknown>[] = [orgNode];
  if (pageKey === 'home') {
    graph.push({
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: orgName,
      url: origin,
      inLanguage: ['en-RW', 'rw-RW'],
      publisher: { '@id': `${origin}/#organization` }
    });
  } else {
    graph.push({
      '@type': pageKey === 'courses' || pageKey === 'guides' || pageKey === 'topics' ? 'CollectionPage' : 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: lang === 'rw' ? 'rw-RW' : 'en-RW',
      isPartOf: { '@id': `${origin}/#website` }
    });
    graph.push(
      buildBreadcrumbNode(origin, [
        { name: lang === 'rw' ? 'Ahabanza' : 'Home', path: localizeRoutePath('/', lang) },
        { name: def.label, path: localizeRoutePath(def.path, lang) }
      ])
    );
  }

  return {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    ogType: 'website',
    canonicalUrl,
    keywords,
    noIndex,
    alternateEnUrl,
    alternateRwUrl,
    xDefaultUrl: alternateEnUrl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': graph
    },
    fallbackHeading: title.split('—')[0].split('|')[0].trim(),
    fallbackBody: description,
    fallbackLinks: [
      { href: localizeRoutePath('/courses', lang), label: lang === 'rw' ? 'Amasomo ya AI' : 'AI Courses' },
      { href: localizeRoutePath('/guides', lang), label: lang === 'rw' ? 'Inyandiko Ngiro' : 'Practical AI Guides' },
      { href: localizeRoutePath('/topics', lang), label: lang === 'rw' ? 'Ibyiciro' : 'Rwanda Topics' },
      { href: localizeRoutePath('/events', lang), label: lang === 'rw' ? 'Amahugurwa' : 'Workshops & Events' },
      { href: localizeRoutePath('/about', lang), label: lang === 'rw' ? 'Ibyerekeye' : 'About' },
      { href: localizeRoutePath('/contact', lang), label: lang === 'rw' ? 'Twandikire' : 'Contact' }
    ]
  };
}

export function buildSsrFallbackHtml(meta: ResolvedSeoMetadata, lang: Language): string {
  const navLinks = meta.fallbackLinks
    .map(
      (link) =>
        `<li><a href="${escapeHtmlAttr(link.href)}">${escapeHtmlText(link.label)}</a></li>`
    )
    .join('');

  return `<noscript><main style="font-family:system-ui,sans-serif;max-width:760px;margin:2rem auto;padding:0 1.25rem;color:#0F172A;line-height:1.6"><h1>${escapeHtmlText(
    meta.fallbackHeading
  )}</h1><p>${escapeHtmlText(
    meta.fallbackBody
  )}</p><nav aria-label="${lang === 'rw' ? 'Ibice byingenzi' : 'Key sections'}"><ul>${navLinks}</ul></nav></main></noscript>`;
}

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string
) {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${selectorAttr}="${attrValue}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(selectorAttr, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(selectorAttr: 'name' | 'property', attrValue: string) {
  document.head
    .querySelectorAll(`meta[${selectorAttr}="${attrValue}"]`)
    .forEach((n) => n.remove());
}

function upsertLinkTag(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applyDocumentSeo(
  meta: ResolvedSeoMetadata,
  lang: Language,
  googleSiteVerification?: string
) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.title = meta.title;

  upsertMetaTag('name', 'description', meta.description);
  if (meta.keywords) {
    upsertMetaTag('name', 'keywords', meta.keywords);
  }
  upsertMetaTag(
    'name',
    'robots',
    meta.noIndex ? 'noindex, nofollow' : 'index, follow'
  );

  const gscCode = (googleSiteVerification || '').trim();
  if (gscCode) {
    upsertMetaTag('name', 'google-site-verification', gscCode);
  } else {
    removeMetaTag('name', 'google-site-verification');
  }

  upsertMetaTag('property', 'og:type', meta.ogType);
  upsertMetaTag('property', 'og:title', meta.ogTitle);
  upsertMetaTag('property', 'og:description', meta.ogDescription);
  upsertMetaTag('property', 'og:image', meta.ogImage);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:locale', lang === 'rw' ? 'rw_RW' : 'en_RW');

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.ogTitle);
  upsertMetaTag('name', 'twitter:description', meta.ogDescription);
  upsertMetaTag('name', 'twitter:image', meta.ogImage);

  upsertLinkTag('canonical', meta.canonicalUrl);

  // Remove stale hreflang alternates before applying exact valid set
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());

  if (!meta.noIndex) {
    if (meta.xDefaultUrl) {
      upsertLinkTag('alternate', meta.xDefaultUrl, 'x-default');
    }
    if (meta.alternateEnUrl) {
      upsertLinkTag('alternate', meta.alternateEnUrl, 'en-RW');
    }
    if (meta.alternateRwUrl) {
      upsertLinkTag('alternate', meta.alternateRwUrl, 'rw-RW');
    }
  }

  let ldScript = document.head.querySelector<HTMLScriptElement>(
    'script[type="application/ld+json"]'
  );
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify(meta.jsonLd);
}
