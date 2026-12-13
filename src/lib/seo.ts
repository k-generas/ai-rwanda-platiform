import type {
  Course,
  Language,
  LearningPath,
  PageRoute,
  PlatformSettings,
  ProgrammeRecord,
  SeoPageConfig,
  SeoPageKey,
  WorkshopEvent
} from '../types.ts';
import {
  COURSES,
  INDUSTRY_LEARNING_PATHS_PRESETS,
  WORKSHOP_EVENTS
} from '../data/curriculum.ts';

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
    keywords: 'AI Education Rwanda, learn AI Rwanda, Kigali AI course, prompting, workflow automation, Kinyarwanda AI',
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
      'Explore the 28-Day Practical AI Challenge, prompt engineering, Make/n8n automation, AI agents, and sector-specific tracks tailored for Rwanda.',
    metaDescriptionRw:
      'Reba icyiciro cy’iminsi 28 cyo kwiga AI mu bikorwa, amasomo ya automation, AI Agents n’amasomo yihariye y’inzego z’imirimo mu Rwanda.',
    keywords: '28-Day Practical AI Challenge, AI courses Rwanda, TVET AI training, Make automation course',
    changefreq: 'daily',
    priority: '0.9'
  },
  {
    pageKey: 'events',
    path: '/events',
    label: 'Events, Cohorts & Workshops',
    metaTitleEn: 'AI Workshops, Bootcamps & Cohorts in Kigali',
    metaTitleRw: 'Amahugurwa, Cohorts n’Ibikorwa bya AI mu Rwanda',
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

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  category: 'landing' | 'course' | 'learning_path' | 'programme';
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
  learningPaths = [],
  programmes = [],
  events = WORKSHOP_EVENTS,
  seoPages = []
}: BuildSitemapParams): SitemapUrlEntry[] {
  const origin = resolveCanonicalBaseUrl(settings?.siteBaseUrl, baseUrl);
  const todayIso = new Date().toISOString().slice(0, 10);
  const sitemapEnabled = settings?.sitemapEnabled !== false;
  if (!sitemapEnabled) return [];

  const includeCourses = settings?.sitemapIncludeCourses !== false;
  const includePaths = settings?.sitemapIncludePaths !== false;
  const includeProgrammes = settings?.sitemapIncludeProgrammes !== false;
  const includeBilingual = settings?.sitemapIncludeBilingual !== false;

  const pageOverrideByKey = new Map<SeoPageKey, SeoPageConfig>();
  seoPages.forEach((p) => pageOverrideByKey.set(p.pageKey, p));

  const seenLocs = new Set<string>();
  const entries: SitemapUrlEntry[] = [];

  const pushEntry = (entry: SitemapUrlEntry) => {
    if (seenLocs.has(entry.loc)) return;
    seenLocs.add(entry.loc);
    entries.push(entry);
  };

  // 1. Public static / bilingual landing pages
  for (const def of PUBLIC_SEO_PAGES) {
    const override = pageOverrideByKey.get(def.pageKey);
    if (override?.noIndex) continue;
    if (def.pageKey === 'verify' && settings?.enablePublicVerify === false) continue;

    const canonical = def.path === '/' ? `${origin}/` : `${origin}${def.path}`;
    const alternates = includeBilingual
      ? [
          { hreflang: 'x-default', href: canonical },
          { hreflang: 'en', href: `${canonical}${canonical.includes('?') ? '&' : '?'}lang=en` },
          { hreflang: 'rw', href: `${canonical}${canonical.includes('?') ? '&' : '?'}lang=rw` }
        ]
      : undefined;

    pushEntry({
      loc: canonical,
      lastmod: toIsoDate(override?.updatedAt, todayIso),
      changefreq: def.changefreq,
      priority: def.priority,
      category: 'landing',
      alternates
    });

    if (includeBilingual) {
      pushEntry({
        loc: `${canonical}${canonical.includes('?') ? '&' : '?'}lang=rw`,
        lastmod: toIsoDate(override?.updatedAt, todayIso),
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
      const courseUrl = `${origin}/courses/${slug}`;
      const alternates = includeBilingual
        ? [
            { hreflang: 'x-default', href: courseUrl },
            { hreflang: 'en', href: `${courseUrl}?lang=en` },
            { hreflang: 'rw', href: `${courseUrl}?lang=rw` }
          ]
        : undefined;

      pushEntry({
        loc: courseUrl,
        lastmod: todayIso,
        changefreq: c.status === 'active' ? 'daily' : 'weekly',
        priority: c.status === 'active' ? '0.9' : '0.8',
        category: 'course',
        alternates
      });

      if (includeBilingual) {
        pushEntry({
          loc: `${courseUrl}?lang=rw`,
          lastmod: todayIso,
          changefreq: c.status === 'active' ? 'daily' : 'weekly',
          priority: '0.8',
          category: 'course',
          alternates
        });
      }
    }
  }

  // 3. Learning Paths (published Firestore paths + built-in sector presets)
  if (includePaths) {
    const publishedPaths = learningPaths.filter((p) => p.isPublished !== false);
    const mergedPathIds = new Set<string>(publishedPaths.map((p) => p.id));

    for (const p of publishedPaths) {
      const url = `${origin}/courses?path=${encodeURIComponent(p.id)}`;
      pushEntry({
        loc: url,
        lastmod: toIsoDate(p.updatedAt, todayIso),
        changefreq: 'weekly',
        priority: '0.7',
        category: 'learning_path',
        alternates: includeBilingual
          ? [
              { hreflang: 'x-default', href: url },
              { hreflang: 'en', href: `${url}&lang=en` },
              { hreflang: 'rw', href: `${url}&lang=rw` }
            ]
          : undefined
      });
    }

    for (const preset of INDUSTRY_LEARNING_PATHS_PRESETS) {
      if (mergedPathIds.has(preset.id)) continue;
      const url = `${origin}/courses?path=${encodeURIComponent(preset.id)}`;
      pushEntry({
        loc: url,
        lastmod: todayIso,
        changefreq: 'weekly',
        priority: '0.7',
        category: 'learning_path',
        alternates: includeBilingual
          ? [
              { hreflang: 'x-default', href: url },
              { hreflang: 'en', href: `${url}&lang=en` },
              { hreflang: 'rw', href: `${url}&lang=rw` }
            ]
          : undefined
      });
    }
  }

  // 4. Programmes & Events
  if (includeProgrammes) {
    const publicProgrammes = programmes.filter(
      (p) => p.status !== 'draft' && p.status !== 'cancelled'
    );
    if (publicProgrammes.length > 0) {
      for (const prog of publicProgrammes) {
        const key = encodeURIComponent((prog.slug || prog.id).trim());
        const url = `${origin}/events?programme=${key}`;
        pushEntry({
          loc: url,
          lastmod: toIsoDate(prog.updatedAt, todayIso),
          changefreq: 'weekly',
          priority: prog.featured ? '0.8' : '0.6',
          category: 'programme',
          alternates: includeBilingual
            ? [
                { hreflang: 'x-default', href: url },
                { hreflang: 'en', href: `${url}&lang=en` },
                { hreflang: 'rw', href: `${url}&lang=rw` }
              ]
            : undefined
        });
      }
    } else {
      for (const ev of events) {
        const url = `${origin}/events?event=${encodeURIComponent(ev.id)}`;
        pushEntry({
          loc: url,
          lastmod: todayIso,
          changefreq: 'weekly',
          priority: ev.featured ? '0.7' : '0.6',
          category: 'programme'
        });
      }
    }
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

export function buildRobotsTxt(params: {
  baseUrl: string;
  settings?: Partial<PlatformSettings> | null;
}): string {
  const origin = resolveCanonicalBaseUrl(params.settings?.siteBaseUrl, params.baseUrl);
  const allowIndexing = params.settings?.robotsAllowIndexing !== false;
  const sitemapEnabled = params.settings?.sitemapEnabled !== false;
  const disallowRaw =
    params.settings?.robotsDisallowPaths ?? '/admin\n/dashboard\n/api/';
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
  canonicalUrl: string;
  keywords: string;
  noIndex: boolean;
  alternateEnUrl: string;
  alternateRwUrl: string;
  jsonLd: Record<string, unknown>;
}

export function resolveSeoForRoute(params: {
  route: PageRoute;
  lang: Language;
  baseUrl: string;
  selectedCourse?: Course | null;
  seoPages?: SeoPageConfig[];
  settings?: Partial<PlatformSettings> | null;
}): ResolvedSeoMetadata {
  const { route, lang, selectedCourse, seoPages = [], settings } = params;
  const origin = resolveCanonicalBaseUrl(settings?.siteBaseUrl, params.baseUrl);
  const orgName = settings?.platformName || 'AI Education Rwanda';

  // Private dashboards are always noindex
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
      canonicalUrl: `${origin}/`,
      keywords: '',
      noIndex: true,
      alternateEnUrl: `${origin}/`,
      alternateRwUrl: `${origin}/?lang=rw`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: orgName,
        url: origin,
        logo: `${origin}${DEFAULT_LOGO_IMAGE_PATH}`
      }
    };
  }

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
    const canonicalUrl = `${origin}/courses/${slug}`;
    const isPrivate =
      Boolean(selectedCourse.noIndex) ||
      selectedCourse.status === 'draft' ||
      selectedCourse.status === 'archived' ||
      selectedCourse.visibility === 'private' ||
      selectedCourse.visibility === 'unlisted' ||
      settings?.robotsAllowIndexing === false;

    return {
      title,
      description,
      ogTitle,
      ogDescription,
      ogImage,
      canonicalUrl,
      keywords:
        selectedCourse.seoKeywords ||
        `${selectedCourse.title.en}, ${selectedCourse.title.rw}, AI Education Rwanda`,
      noIndex: isPrivate,
      alternateEnUrl: `${canonicalUrl}?lang=en`,
      alternateRwUrl: `${canonicalUrl}?lang=rw`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: selectedCourse.title[lang],
        description,
        courseCode: selectedCourse.code,
        inLanguage: ['en', 'rw'],
        image: ogImage,
        provider: {
          '@type': 'EducationalOrganization',
          name: orgName,
          sameAs: origin
        },
        offers: {
          '@type': 'Offer',
          price: selectedCourse.isFree ? 0 : selectedCourse.priceRwf,
          priceCurrency: 'RWF',
          availability:
            selectedCourse.status === 'active'
              ? 'https://schema.org/InStock'
              : 'https://schema.org/PreOrder'
        }
      }
    };
  }

  const pageKey: SeoPageKey =
    route === 'courses' ||
    route === 'events' ||
    route === 'projects' ||
    route === 'about' ||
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
  const canonicalUrl =
    def.path === '/' ? `${origin}/` : `${origin}${def.path}`;
  const keywords = (override?.keywords || def.keywords).trim();
  const noIndex =
    Boolean(override?.noIndex) || settings?.robotsAllowIndexing === false;

  return {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    canonicalUrl,
    keywords,
    noIndex,
    alternateEnUrl: `${canonicalUrl}${canonicalUrl.includes('?') ? '&' : '?'}lang=en`,
    alternateRwUrl: `${canonicalUrl}${canonicalUrl.includes('?') ? '&' : '?'}lang=rw`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'EducationalOrganization',
      name: orgName,
      description,
      url: origin,
      image: ogImage,
      logo: `${origin}${DEFAULT_LOGO_IMAGE_PATH}`,
      inLanguage: ['en', 'rw']
    }
  };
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

export function applyDocumentSeo(meta: ResolvedSeoMetadata, lang: Language) {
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

  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:title', meta.ogTitle);
  upsertMetaTag('property', 'og:description', meta.ogDescription);
  upsertMetaTag('property', 'og:image', meta.ogImage);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.ogTitle);
  upsertMetaTag('name', 'twitter:description', meta.ogDescription);
  upsertMetaTag('name', 'twitter:image', meta.ogImage);

  upsertLinkTag('canonical', meta.canonicalUrl);
  if (!meta.noIndex) {
    upsertLinkTag('alternate', meta.canonicalUrl, 'x-default');
    upsertLinkTag('alternate', meta.alternateEnUrl, 'en');
    upsertLinkTag('alternate', meta.alternateRwUrl, 'rw');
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
