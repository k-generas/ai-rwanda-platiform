import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Globe,
  Search
} from 'lucide-react';
import type {
  Course,
  Language,
  PageRoute,
  SeoArticle,
  SeoArticleCategory
} from '../types';
import { COURSES } from '../data/curriculum';
import {
  SEO_TOPICS,
  getCategoryLabel,
  getTopicBySlugOrId,
  type SeoTopicDefinition
} from '../lib/seoContent';
import { trackEvent } from '../lib/analytics';
import { LuminousCover } from './BrandVisuals';

interface GuidesHubViewProps {
  mode: 'guides' | 'guide-detail' | 'topics' | 'topic-detail';
  lang: Language;
  articles: SeoArticle[];
  courses: Course[];
  selectedSlug?: string;
  onNavigate: (route: PageRoute) => void;
  onOpenGuide: (slug: string, articleLang?: Language) => void;
  onOpenTopic: (slug: string) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenSampleDay: (dayNumber: number) => void;
}

function formatReadableDate(raw: unknown, lang: Language): string {
  if (!raw) return lang === 'rw' ? 'Yavuguruwe' : 'Published';
  let ms = NaN;
  if (typeof raw === 'string') ms = Date.parse(raw);
  else if (typeof raw === 'object' && raw !== null) {
    const obj = raw as { seconds?: number; _seconds?: number; toDate?: () => Date };
    if (typeof obj.toDate === 'function') ms = obj.toDate().getTime();
    else {
      const s = typeof obj.seconds === 'number' ? obj.seconds : obj._seconds;
      if (typeof s === 'number') ms = s * 1000;
    }
  }
  if (Number.isNaN(ms)) return lang === 'rw' ? 'Yavuguruwe' : 'Published';
  return new Date(ms).toLocaleDateString(lang === 'rw' ? 'rw-RW' : 'en-RW', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function SafeMarkdownContent({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const out: Array<
      | { kind: 'h2' | 'h3' | 'p'; text: string }
      | { kind: 'ul'; items: string[] }
    > = [];
    let paragraphBuf: string[] = [];
    let listBuf: string[] = [];

    const flushParagraph = () => {
      if (paragraphBuf.length > 0) {
        out.push({ kind: 'p', text: paragraphBuf.join(' ').trim() });
        paragraphBuf = [];
      }
    };
    const flushList = () => {
      if (listBuf.length > 0) {
        out.push({ kind: 'ul', items: [...listBuf] });
        listBuf = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushParagraph();
        flushList();
        continue;
      }
      if (line.startsWith('### ')) {
        flushParagraph();
        flushList();
        out.push({ kind: 'h3', text: line.slice(4).trim() });
      } else if (line.startsWith('## ')) {
        flushParagraph();
        flushList();
        out.push({ kind: 'h2', text: line.slice(3).trim() });
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        flushParagraph();
        listBuf.push(line.slice(2).trim());
      } else {
        flushList();
        paragraphBuf.push(line);
      }
    }
    flushParagraph();
    flushList();
    return out;
  }, [markdown]);

  return (
    <div className="space-y-5 text-[16px] sm:text-[17px] text-[#27272A] leading-[1.72]">
      {blocks.map((block, idx) => {
        if (block.kind === 'h2') {
          return (
            <h2
              key={idx}
              className="text-[24px] sm:text-[28px] font-display font-bold tracking-[-0.02em] leading-[1.2] text-[#14191F] pt-3"
            >
              {block.text}
            </h2>
          );
        }
        if (block.kind === 'h3') {
          return (
            <h3
              key={idx}
              className="text-[20px] sm:text-[22px] font-display font-bold tracking-[-0.015em] leading-[1.28] text-[#14191F] pt-2"
            >
              {block.text}
            </h3>
          );
        }
        if (block.kind === 'ul') {
          return (
            <ul key={idx} className="space-y-2.5 pl-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#007A38] shrink-0 mt-2.5"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          );
        }
        return <p key={idx}>{block.text}</p>;
      })}
    </div>
  );
}

export function GuidesHubView({
  mode,
  lang,
  articles,
  courses,
  selectedSlug,
  onNavigate,
  onOpenGuide,
  onOpenTopic,
  onSelectCourse,
  onOpenSampleDay
}: GuidesHubViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SeoArticleCategory | 'all'>('all');
  const [langFilter, setLangFilter] = useState<'current' | 'all'>('all');

  const catalogCourses = courses.length > 0 ? courses : COURSES;
  const publishedArticles = useMemo(
    () => articles.filter((a) => a.status === 'published' && !a.noIndex),
    [articles]
  );

  // 1. Guide Detail View (/guides/:slug)
  if (mode === 'guide-detail') {
    const article = publishedArticles.find(
      (a) => a.slug.toLowerCase() === (selectedSlug || '').toLowerCase()
    );

    if (!article) {
      return (
        <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
          <p className="text-sm font-mono uppercase text-[#007A38]">404 · Guide Not Found</p>
          <h1 className="text-[32px] font-display font-bold text-[#14191F]">
            {lang === 'rw' ? 'Iyi nyandiko ntiyabonetse' : 'This educational guide was not found'}
          </h1>
          <p className="text-[16px] text-[#5D5D66]">
            {lang === 'rw'
              ? 'Yashobora kuba yimuwe cyangwa itarasohoka. Reba izindi nyandiko zihari.'
              : 'It may be unpublished or moved. Browse our published AI guides for Rwanda below.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('guides')}
              className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
            >
              {lang === 'rw' ? 'Reba Inyandiko zose' : 'Browse All Guides'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="px-5 py-2.5 text-[15px] font-semibold text-[#14191F] border border-black/15 rounded-lg hover:border-black/35"
            >
              {lang === 'rw' ? 'Amasomo' : 'Courses'}
            </button>
          </div>
        </div>
      );
    }

    const articleLang = article.language;
    const topicDef = getTopicBySlugOrId(article.category);
    const pairedArticle = article.pairedSlug
      ? publishedArticles.find((a) => a.slug === article.pairedSlug)
      : undefined;

    const relatedCourses = catalogCourses.filter(
      (c) =>
        (article.relatedCourseIds || []).includes(c.id) &&
        c.status !== 'draft' &&
        c.status !== 'archived'
    );
    const fallbackCourse =
      relatedCourses.length > 0
        ? relatedCourses
        : catalogCourses.filter((c) => c.status === 'active').slice(0, 1);

    const relatedGuides = publishedArticles
      .filter(
        (a) =>
          a.slug !== article.slug &&
          ((article.relatedGuideSlugs || []).includes(a.slug) || a.category === article.category)
      )
      .slice(0, 3);

    return (
      <article className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10">
        {/* Breadcrumb & Back */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#5D5D66]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('guides')}
              className="inline-flex items-center gap-1.5 font-medium text-[#14191F] hover:text-[#007A38]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{articleLang === 'rw' ? 'Inyandiko zose' : 'All AI Guides'}</span>
            </button>
            {topicDef && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => onOpenTopic(topicDef.slug)}
                  className="text-[#007A38] font-medium hover:underline"
                >
                  {topicDef.shortLabel[articleLang]}
                </button>
              </>
            )}
          </div>

          {pairedArticle && (
            <button
              type="button"
              onClick={() => onOpenGuide(pairedArticle.slug, pairedArticle.language)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A38] hover:underline"
            >
              <Globe className="w-4 h-4" />
              <span>
                {pairedArticle.language === 'rw'
                  ? 'Soma mu Kinyarwanda'
                  : 'Read English version'}
              </span>
            </button>
          )}
        </nav>

        {/* Article Hero Header */}
        <header className="space-y-4">
          <p className="text-[14px] font-medium text-[#007A38]">
            {getCategoryLabel(article.category, articleLang)} ·{' '}
            {article.language === 'rw' ? 'Kinyarwanda' : 'English'} ·{' '}
            {article.readingMinutes || 5} {articleLang === 'rw' ? 'min zo gusoma' : 'min read'}
          </p>
          <h1 className="text-[32px] sm:text-[44px] font-display font-bold tracking-[-0.028em] leading-[1.1] text-[#14191F] text-balance">
            {article.title}
          </h1>
          <p className="text-[17px] sm:text-[19px] text-[#5D5D66] leading-relaxed max-w-3xl">
            {article.excerpt}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#5D5D66] pt-1">
            <span>
              {articleLang === 'rw' ? 'Umwanditsi:' : 'By'}{' '}
              <strong className="text-[#14191F] font-medium">{article.authorName}</strong>
              {article.authorRole ? ` (${article.authorRole})` : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {articleLang === 'rw' ? 'Yavuguruwe:' : 'Updated'}{' '}
              {formatReadableDate(article.updatedAt || article.publishedAt, articleLang)}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('editorial-policy')}
              className="text-[#007A38] hover:underline"
            >
              {articleLang === 'rw' ? 'Amahame y’Ubwanditsi' : 'Editorial Standards'}
            </button>
          </div>
        </header>

        {article.featuredImageUrl && (
          <figure className="rounded-2xl overflow-hidden border border-black/[0.08] bg-[#F4F7FA]">
            <img
              src={article.featuredImageUrl}
              alt={article.featuredImageAlt}
              width={1344}
              height={756}
              loading="eager"
              decoding="async"
              className="w-full max-h-[420px] object-cover"
            />
          </figure>
        )}

        {/* Main Body + Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8">
              <SafeMarkdownContent markdown={article.contentMarkdown} />
            </div>

            {article.practicalSteps && article.practicalSteps.length > 0 && (
              <section className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-4">
                <h2 className="text-[22px] sm:text-[26px] font-display font-bold text-[#14191F]">
                  {articleLang === 'rw'
                    ? 'Ibikorwa by’Ibanze Ushyira mu Bikorwa'
                    : 'Practical Action Checklist'}
                </h2>
                <ol className="space-y-3">
                  {article.practicalSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 text-[15px] sm:text-[16px] text-[#14191F]">
                      <CheckCircle2 className="w-5 h-5 text-[#007A38] shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {article.rwandaContext && (
              <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-2">
                <p className="text-sm font-mono uppercase text-[#007A38]">
                  {articleLang === 'rw' ? 'Imiterere yo mu Rwanda' : 'Rwanda Practical Context'}
                </p>
                <p className="text-[15px] sm:text-[16px] text-[#5D5D66] leading-relaxed">
                  {article.rwandaContext}
                </p>
              </section>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-6">
            {/* Recommended Courses */}
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
              <p className="text-xs font-mono uppercase text-[#007A38]">
                {articleLang === 'rw' ? 'Isomo Rijyanye n’Ibi' : 'Recommended Training'}
              </p>
              {fallbackCourse.map((course) => (
                <div key={course.id} className="space-y-3">
                  <h2 className="text-[20px] font-display font-bold text-[#14191F] leading-snug">
                    {course.title[articleLang]}
                  </h2>
                  <p className="text-sm text-[#5D5D66] leading-relaxed">
                    {course.subtitle[articleLang]}
                  </p>
                  <p className="text-sm font-mono text-[#14191F]">
                    {course.durationDays} {articleLang === 'rw' ? 'Iminsi' : 'Days'} ·{' '}
                    {course.isFree || course.priceRwf === 0
                      ? articleLang === 'rw'
                        ? 'Ubuntu'
                        : 'Free'
                      : `${course.priceRwf.toLocaleString()} RWF`}
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent('course_view', { course_id: course.id, source: 'guide_detail' });
                        onSelectCourse(course.id);
                      }}
                      className="w-full px-4 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
                    >
                      {articleLang === 'rw' ? 'Reba Isomo' : 'View Course Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent('sample_lesson_click', { course_id: course.id, day: 1, source: 'guide_detail' });
                        onOpenSampleDay(1);
                      }}
                      className="w-full px-4 py-2.5 text-[15px] font-semibold text-[#14191F] border border-black/15 hover:border-black/35 rounded-lg"
                    >
                      {articleLang === 'rw' ? 'Soma Umunsi wa 1 ku Buntu' : 'Try Day 1 Free Sample'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {topicDef && (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 space-y-3">
                <p className="text-xs font-mono uppercase text-[#007A38]">
                  {articleLang === 'rw' ? 'Icyiciro Rusange' : 'Sector Topic Hub'}
                </p>
                <h3 className="text-[18px] font-display font-bold text-[#14191F]">
                  {topicDef.title[articleLang]}
                </h3>
                <p className="text-sm text-[#5D5D66] leading-relaxed">
                  {topicDef.intro[articleLang]}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenTopic(topicDef.slug)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A38] hover:underline"
                >
                  <span>
                    {articleLang === 'rw' ? 'Fungura Icyiciro' : 'Explore Topic Hub'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {relatedGuides.length > 0 && (
              <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
                <h3 className="text-[17px] font-display font-bold text-[#14191F]">
                  {articleLang === 'rw' ? 'Izindi Nyandiko' : 'Related Guides'}
                </h3>
                <div className="space-y-3">
                  {relatedGuides.map((rel) => (
                    <button
                      key={rel.slug}
                      type="button"
                      onClick={() => onOpenGuide(rel.slug, rel.language)}
                      className="block w-full text-left pb-3 border-b border-black/[0.06] last:border-none last:pb-0 group"
                    >
                      <span className="block text-[15px] font-semibold text-[#14191F] group-hover:text-[#007A38] leading-snug">
                        {rel.title}
                      </span>
                      <span className="block text-xs text-[#5D5D66] mt-1">
                        {rel.language === 'rw' ? 'Kinyarwanda' : 'English'} · {rel.readingMinutes || 5} min
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </article>
    );
  }

  // 2. Topic Hub Detail View (/topics/:slug)
  if (mode === 'topic-detail') {
    const topic: SeoTopicDefinition | undefined = selectedSlug
      ? getTopicBySlugOrId(selectedSlug)
      : undefined;

    if (!topic) {
      return (
        <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
          <p className="text-sm font-mono uppercase text-[#007A38]">404 · Topic Hub Not Found</p>
          <h1 className="text-[32px] font-display font-bold text-[#14191F]">
            {lang === 'rw' ? 'Icyiciro nticyabonetse' : 'Topic hub not found'}
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('topics')}
            className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
          >
            {lang === 'rw' ? 'Reba Ibyiciro byose' : 'View All Topic Hubs'}
          </button>
        </div>
      );
    }

    const topicGuides = publishedArticles.filter((a) => a.category === topic.id);
    const topicCourses = catalogCourses.filter(
      (c) =>
        topic.recommendedCourseIds.includes(c.id) &&
        c.status !== 'draft' &&
        c.status !== 'archived'
    );

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('topics')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14191F] hover:text-[#007A38] mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'rw' ? 'Ibyiciro byose mu Rwanda' : 'All Rwanda AI Topic Hubs'}</span>
          </button>

          <p className="text-sm font-mono uppercase text-[#007A38] mb-1.5">
            {topic.shortLabel[lang]}
          </p>
          <h1 className="text-[34px] sm:text-[46px] font-display font-bold tracking-[-0.03em] leading-[1.08] text-[#14191F] mb-3 max-w-3xl">
            {topic.title[lang]}
          </h1>
          <p className="text-[17px] text-[#5D5D66] leading-relaxed max-w-3xl">
            {topic.intro[lang]}
          </p>
        </div>

        {/* Real Problems Addressed */}
        <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-4">
          <h2 className="text-[22px] sm:text-[26px] font-display font-bold text-[#14191F]">
            {lang === 'rw'
              ? 'Ibibazo by’Ukuri Bivugutirwa Umuti'
              : 'Real Practical Tasks Solved in This Track'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {topic.realProblemsAddressed[lang].map((item, idx) => (
              <div
                key={idx}
                className="bg-[#F4F7FA] border border-black/[0.07] rounded-xl p-4 flex items-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-[#007A38] shrink-0 mt-0.5" />
                <p className="text-[15px] text-[#14191F] leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Guides in this Topic */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[24px] sm:text-[28px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Inyandiko Ngiro Zijyanye' : 'Step-by-Step Guides in This Sector'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('guides')}
              className="text-[15px] font-semibold text-[#007A38] hover:underline"
            >
              {lang === 'rw' ? 'Reba Inyandiko zose' : 'Browse all guides'}
            </button>
          </div>

          {topicGuides.length === 0 ? (
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
              <p className="text-[15px] text-[#5D5D66]">
                {lang === 'rw'
                  ? 'Inyandiko zihariye z’iki cyiciro ziri gutegurwa. Ushobora guhera ku isomo ry’iminsi 28 cyangwa inyandiko rusange.'
                  : 'Sector-specific guides are currently being authored. Start with our core 28-Day Practical AI Challenge or general AI guides.'}
              </p>
              <button
                type="button"
                onClick={() => onOpenSampleDay(1)}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
              >
                {lang === 'rw' ? 'Tangira Umunsi wa 1 ku Buntu' : 'Start Free Day 1 Sample'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {topicGuides.map((guide) => (
                <article
                  key={guide.id}
                  className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-sm text-[#007A38] font-medium mb-1.5">
                      {guide.language === 'rw' ? 'Kinyarwanda' : 'English'} ·{' '}
                      {guide.readingMinutes || 5} min
                    </p>
                    <h3 className="text-[20px] font-display font-bold text-[#14191F] leading-snug mb-2">
                      {guide.title}
                    </h3>
                    <p className="text-[15px] text-[#5D5D66] leading-relaxed">{guide.excerpt}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenGuide(guide.slug, guide.language)}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#007A38] hover:underline self-start"
                  >
                    <span>{guide.language === 'rw' ? 'Soma Inyandiko' : 'Read Guide'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Recommended Courses */}
        <section className="space-y-4">
          <h2 className="text-[24px] font-display font-bold text-[#14191F]">
            {lang === 'rw' ? 'Amasomo Akwiye Iki Cyiciro' : 'Recommended Structured Courses'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {topicCourses.map((course) => (
              <div
                key={course.id}
                className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-mono text-[#007A38] mb-1">
                    {course.code} · {course.durationDays} {lang === 'rw' ? 'Iminsi' : 'Days'}
                  </p>
                  <h3 className="text-[21px] font-display font-bold text-[#14191F] mb-2">
                    {course.title[lang]}
                  </h3>
                  <p className="text-[15px] text-[#5D5D66] leading-relaxed">
                    {course.description[lang]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectCourse(course.id)}
                    className="px-4 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
                  >
                    {lang === 'rw' ? 'Reba Isomo' : 'Go to Course'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSampleDay(1)}
                    className="px-4 py-2.5 text-[15px] font-semibold text-[#14191F] border border-black/15 rounded-lg hover:border-black/35"
                  >
                    {lang === 'rw' ? 'Isomo ry’Ubuntu (Umunsi wa 1)' : 'Free Day 1 Sample'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // 3. Topics Directory (/topics)
  if (mode === 'topics') {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <header className="max-w-3xl space-y-3">
          <p className="text-sm font-mono uppercase text-[#007A38]">
            {lang === 'rw' ? 'Ibyiciro by’Ubumenyi mu Rwanda' : 'Rwanda Sector AI Hubs'}
          </p>
          <h1 className="text-[34px] sm:text-[46px] font-display font-bold tracking-[-0.03em] leading-[1.08] text-[#14191F]">
            {lang === 'rw'
              ? 'Hitamo Icyiciro Kijyanye n’Umurimo Wawe'
              : 'Choose an AI Learning Hub Built for Your Work in Rwanda'}
          </h1>
          <p className="text-[17px] text-[#5D5D66] leading-relaxed">
            {lang === 'rw'
              ? 'Buri cyiciro gihuza ibibazo by’ukuri, inyandiko zisobanutse n’amasomo ngiro kuri telefoni cyangwa mudasobwa.'
              : 'Each topic hub connects practical daily tasks with bilingual educational guides and structured training courses.'}
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SEO_TOPICS.map((topic) => {
            const count = publishedArticles.filter((a) => a.category === topic.id).length;
            return (
              <article
                key={topic.id}
                className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <p className="text-sm font-mono text-[#007A38] mb-2">
                    {topic.shortLabel[lang]} · {count}{' '}
                    {lang === 'rw' ? 'inyandiko' : count === 1 ? 'guide' : 'guides'}
                  </p>
                  <h2 className="text-[21px] font-display font-bold text-[#14191F] leading-snug mb-2.5">
                    {topic.title[lang]}
                  </h2>
                  <p className="text-[15px] text-[#5D5D66] leading-relaxed">
                    {topic.intro[lang]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTopic(topic.slug)}
                  className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#007A38] hover:underline self-start"
                >
                  <span>{lang === 'rw' ? 'Fungura Icyiciro' : 'Open Topic Hub'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // 4. Guides Directory (/guides)
  const filteredGuides = publishedArticles.filter((a) => {
    if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
    if (langFilter === 'current' && a.language !== lang) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.excerpt.toLowerCase().includes(q) ||
      (a.keywords || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <header className="relative rounded-2xl overflow-hidden bg-[#0D1218] text-white border border-black/[0.08]">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
        >
          <LuminousCover variant="banner" className="w-full h-full opacity-95" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D1218]/92 via-[#0D1218]/70 to-[#0D1218]/35" />
        </div>

        <div className="relative z-10 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs sm:text-sm font-mono font-semibold uppercase tracking-[0.14em] text-[#FAD201]">
              {lang === 'rw'
                ? 'Inyandiko Ngiro za AI • Rwanda'
                : 'Bilingual AI Knowledge Hub • Rwanda'}
            </p>
            <h1 className="text-[32px] sm:text-[46px] font-display font-extrabold tracking-[-0.03em] leading-[1.06] text-white">
              {lang === 'rw' ? (
                <>
                  Inyandiko Ngiro ku Mikoreshereze ya{' '}
                  <span className="text-[#38BDF8]">AI mu Rwanda</span>
                </>
              ) : (
                <>
                  Practical AI Guides for{' '}
                  <span className="text-[#38BDF8]">Rwanda</span>
                </>
              )}
            </h1>
            <p className="text-[15px] sm:text-[17px] text-[#E2E8F0] leading-relaxed">
              {lang === 'rw'
                ? 'Amabwiriza asobanutse afasha abanyeshuri, abarimu, abacuruzi bato, imiryango n’ubuhinzi gukoresha AI mu mutekano.'
                : 'Grounded, step-by-step guides, free prompt playbooks, and workshop summaries for Rwandan students, teachers, SMEs, NGOs, and cooperatives.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSampleDay(1)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-[14px] sm:text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#009E49] rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>{lang === 'rw' ? 'Umunsi wa 1 ku Buntu' : 'Free Day 1 Sample'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-[14px] sm:text-[15px] font-semibold text-[#14191F] bg-white hover:bg-[#F4F7FA] rounded-lg transition-colors whitespace-nowrap"
            >
              <Calendar className="w-4 h-4 text-[#0077B3]" />
              <span>{lang === 'rw' ? 'Amahugurwa' : 'Live Workshops'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('topics')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-[14px] sm:text-[15px] font-semibold text-white border border-white/30 hover:border-white/60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-[#FAD201]" />
              <span>{lang === 'rw' ? 'Ibyiciro' : 'Topic Hubs'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Quick Sector Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[14px] font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
            selectedCategory === 'all'
              ? 'bg-[#007A38] text-white border-[#007A38]'
              : 'bg-white text-[#14191F] border-black/15 hover:border-[#007A38]'
          }`}
        >
          <span>{lang === 'rw' ? 'Byose' : 'All Sectors'}</span>
          <span
            className={`text-xs font-mono ${
              selectedCategory === 'all' ? 'text-white/85' : 'text-[#5D5D66]'
            }`}
          >
            {
              publishedArticles.filter((a) =>
                langFilter === 'current' ? a.language === lang : true
              ).length
            }
          </span>
        </button>
        {SEO_TOPICS.map((t) => {
          const count = publishedArticles.filter(
            (a) =>
              a.category === t.id &&
              (langFilter === 'current' ? a.language === lang : true)
          ).length;
          const active = selectedCategory === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedCategory(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[14px] font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#007A38] text-white border-[#007A38]'
                  : 'bg-white text-[#14191F] border-black/15 hover:border-[#007A38]'
              }`}
            >
              <span>{t.shortLabel[lang]}</span>
              <span
                className={`text-xs font-mono ${
                  active ? 'text-white/85' : 'text-[#5D5D66]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5D5D66] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'rw' ? 'Shakisha inyandiko...' : 'Search guides by topic or keyword...'
            }
            className="w-full pl-10 pr-4 py-2.5 text-[15px] bg-white border border-black/15 rounded-lg focus:outline-none focus:border-[#007A38]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as SeoArticleCategory | 'all')}
            aria-label={lang === 'rw' ? 'Hitamo icyiciro' : 'Filter by sector'}
            className="px-3.5 py-2.5 text-[15px] bg-white border border-black/15 rounded-lg text-[#14191F]"
          >
            <option value="all">{lang === 'rw' ? 'Ibyiciro byose' : 'All Sectors'}</option>
            {SEO_TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortLabel[lang]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setLangFilter((prev) => (prev === 'all' ? 'current' : 'all'))}
            className="px-3.5 py-2.5 text-[15px] font-medium bg-white border border-black/15 rounded-lg hover:border-[#007A38] text-[#14191F] whitespace-nowrap"
          >
            {langFilter === 'all'
              ? lang === 'rw'
                ? 'Indimi: EN + RW'
                : 'Languages: EN + RW'
              : lang === 'rw'
                ? 'Ururimi: Kinyarwanda gusa'
                : 'Language: English only'}
          </button>
        </div>
      </div>

      {/* Articles Grid */}
      {filteredGuides.length === 0 ? (
        <div className="bg-white border border-black/[0.08] rounded-2xl p-10 text-center space-y-2">
          <p className="text-[17px] font-semibold text-[#14191F]">
            {lang === 'rw' ? 'Nta nyandiko zibonetse' : 'No matching guides found'}
          </p>
          <p className="text-[15px] text-[#5D5D66]">
            {lang === 'rw'
              ? 'Gerageza irindi jambo cyangwa uhitemo ibyiciro byose.'
              : 'Try clearing your search filter or exploring all sectors.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredGuides.map((guide) => (
            <article
              key={guide.id}
              className="bg-white border border-black/[0.08] rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {guide.featuredImageUrl && (
                  <img
                    src={guide.featuredImageUrl}
                    alt={guide.featuredImageAlt}
                    width={1344}
                    height={756}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-44 object-cover border-b border-black/[0.06]"
                  />
                )}
                <div className="p-6 space-y-2.5">
                  <p className="text-sm font-medium text-[#007A38]">
                    {getCategoryLabel(guide.category, guide.language)} ·{' '}
                    {guide.language === 'rw' ? 'Kinyarwanda' : 'English'} ·{' '}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 inline" />
                      {guide.readingMinutes || 5} min
                    </span>
                  </p>
                  <h2 className="text-[21px] font-display font-bold text-[#14191F] leading-snug">
                    {guide.title}
                  </h2>
                  <p className="text-[15px] text-[#5D5D66] leading-relaxed">{guide.excerpt}</p>
                </div>
              </div>
              <div className="px-6 pb-6 pt-2 flex items-center justify-between gap-4 border-t border-black/[0.06]">
                <span className="text-sm text-[#5D5D66] truncate">{guide.authorName}</span>
                <button
                  type="button"
                  onClick={() => onOpenGuide(guide.slug, guide.language)}
                  className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#007A38] hover:underline shrink-0"
                >
                  <span>{guide.language === 'rw' ? 'Soma byose' : 'Read guide'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
