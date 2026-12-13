import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Save,
  Search,
  Share2,
  Upload
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type { Course, Language, SeoPageConfig, SeoPageKey } from '../../types';
import { UPLOAD_RULES, uploadPlatformFile } from '../../lib/uploads';
import {
  DEFAULT_OG_IMAGE_PATH,
  PUBLIC_SEO_PAGES,
  resolveAbsoluteMediaUrl,
  resolveCanonicalBaseUrl
} from '../../lib/seo';
import type { AuditWriteParams, ControlCenterData } from './ControlCenterTypes';

interface SeoManagementPanelProps {
  user: User;
  data: ControlCenterData;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onRefreshPublic: () => void;
}

function getCharBadge(len: number, minRecommended: number, maxRecommended: number) {
  if (len === 0) return { label: 'Auto fallback', cls: 'text-[#5D5D66] bg-[#F4F5F7]' };
  if (len < minRecommended) return { label: `${len} chars (short)`, cls: 'text-[#D97706] bg-[#FFFBEB]' };
  if (len > maxRecommended) return { label: `${len} chars (long)`, cls: 'text-[#DC2626] bg-[#FEF2F2]' };
  return { label: `${len} chars (ideal)`, cls: 'text-[#0D7A5F] bg-[#F2FBF8]' };
}

export function SeoManagementPanel({
  user,
  data,
  onWriteAudit,
  onRefreshData,
  onRefreshPublic
}: SeoManagementPanelProps) {
  const { courses, seoPages, settings } = data;
  const [activeTab, setActiveTab] = useState<'courses' | 'pages'>('courses');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || 'challenge-28');
  const [selectedPageKey, setSelectedPageKey] = useState<SeoPageKey>('home');
  const [previewLang, setPreviewLang] = useState<Language>('en');
  const [busy, setBusy] = useState(false);
  const [uploadingOg, setUploadingOg] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const runtimeOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://ai.education.rw';
  const baseUrl = resolveCanonicalBaseUrl(settings?.siteBaseUrl, runtimeOrigin);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0],
    [courses, selectedCourseId]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.title.en.toLowerCase().includes(q) ||
        c.title.rw.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q)
    );
  }, [courses, courseSearch]);

  // Course SEO draft state
  const [courseSlug, setCourseSlug] = useState('');
  const [courseSeoTitle, setCourseSeoTitle] = useState('');
  const [courseSeoDesc, setCourseSeoDesc] = useState('');
  const [courseOgTitle, setCourseOgTitle] = useState('');
  const [courseOgDesc, setCourseOgDesc] = useState('');
  const [courseOgImage, setCourseOgImage] = useState('');
  const [courseKeywords, setCourseKeywords] = useState('');
  const [courseNoIndex, setCourseNoIndex] = useState(false);

  useEffect(() => {
    if (!selectedCourse) return;
    setCourseSlug(selectedCourse.slug || selectedCourse.id);
    setCourseSeoTitle(selectedCourse.seoTitle || '');
    setCourseSeoDesc(selectedCourse.seoDescription || '');
    setCourseOgTitle(selectedCourse.ogTitle || '');
    setCourseOgDesc(selectedCourse.ogDescription || '');
    setCourseOgImage(selectedCourse.ogImageUrl || '');
    setCourseKeywords(selectedCourse.seoKeywords || '');
    setCourseNoIndex(Boolean(selectedCourse.noIndex));
  }, [selectedCourse]);

  // Landing Page SEO draft state
  const activePageDef = useMemo(
    () => PUBLIC_SEO_PAGES.find((p) => p.pageKey === selectedPageKey) ?? PUBLIC_SEO_PAGES[0],
    [selectedPageKey]
  );
  const activePageOverride = useMemo(
    () => seoPages.find((p) => p.pageKey === selectedPageKey),
    [seoPages, selectedPageKey]
  );

  const [pageTitleEn, setPageTitleEn] = useState(activePageDef.metaTitleEn);
  const [pageTitleRw, setPageTitleRw] = useState(activePageDef.metaTitleRw);
  const [pageDescEn, setPageDescEn] = useState(activePageDef.metaDescriptionEn);
  const [pageDescRw, setPageDescRw] = useState(activePageDef.metaDescriptionRw);
  const [pageOgTitle, setPageOgTitle] = useState('');
  const [pageOgDesc, setPageOgDesc] = useState('');
  const [pageOgImage, setPageOgImage] = useState('');
  const [pageKeywords, setPageKeywords] = useState(activePageDef.keywords);
  const [pageNoIndex, setPageNoIndex] = useState(false);

  useEffect(() => {
    setPageTitleEn(activePageOverride?.metaTitleEn || activePageDef.metaTitleEn);
    setPageTitleRw(activePageOverride?.metaTitleRw || activePageDef.metaTitleRw);
    setPageDescEn(activePageOverride?.metaDescriptionEn || activePageDef.metaDescriptionEn);
    setPageDescRw(activePageOverride?.metaDescriptionRw || activePageDef.metaDescriptionRw);
    setPageOgTitle(activePageOverride?.ogTitle || '');
    setPageOgDesc(activePageOverride?.ogDescription || '');
    setPageOgImage(activePageOverride?.ogImageUrl || '');
    setPageKeywords(activePageOverride?.keywords || activePageDef.keywords);
    setPageNoIndex(Boolean(activePageOverride?.noIndex));
  }, [activePageDef, activePageOverride]);

  const buildCourseWritePayload = (c: Course) => {
    const cleanSlug =
      courseSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/(^-|-$)/g, '') || c.slug || c.id;
    const trimmedSeoTitle = courseSeoTitle.trim().slice(0, 160);
    const trimmedSeoDesc = courseSeoDesc.trim().slice(0, 320);
    const trimmedOgTitle = courseOgTitle.trim().slice(0, 160);
    const trimmedOgDesc = courseOgDesc.trim().slice(0, 320);
    const trimmedOgImg = courseOgImage.trim().slice(0, 500);
    const trimmedKeywords = courseKeywords.trim().slice(0, 300);

    return {
      id: c.id,
      slug: cleanSlug,
      code: c.code,
      status: c.status,
      category: c.category,
      visibility: c.visibility || 'public',
      isFree: Boolean(c.isFree),
      priceRwf: c.isFree ? 0 : Math.max(0, Number(c.priceRwf || 0)),
      durationDays: Math.max(1, Number(c.durationDays || 1)),
      capacity: Math.max(0, Number(c.capacity ?? 0)),
      certificateEligible: c.certificateEligible !== false,
      levelRange: (c.levelRange || 'Levels 1–2').slice(0, 40),
      ownerUid: c.ownerUid || user.uid,
      ...(c.startDate ? { startDate: c.startDate } : {}),
      ...(c.endDate ? { endDate: c.endDate } : {}),
      ...(c.coverImageUrl ? { coverImageUrl: c.coverImageUrl } : {}),
      ...(c.promoVideoUrl ? { promoVideoUrl: c.promoVideoUrl } : {}),
      ...(c.prerequisitesText ? { prerequisitesText: c.prerequisitesText } : {}),
      ...(trimmedSeoTitle ? { seoTitle: trimmedSeoTitle } : {}),
      ...(trimmedSeoDesc ? { seoDescription: trimmedSeoDesc } : {}),
      ...(trimmedOgTitle ? { ogTitle: trimmedOgTitle } : {}),
      ...(trimmedOgDesc ? { ogDescription: trimmedOgDesc } : {}),
      ...(trimmedOgImg ? { ogImageUrl: trimmedOgImg } : {}),
      ...(trimmedKeywords ? { seoKeywords: trimmedKeywords } : {}),
      noIndex: courseNoIndex,
      titleEn: c.title.en.trim().slice(0, 160),
      titleRw: (c.title.rw.trim() || c.title.en.trim()).slice(0, 160),
      subtitleEn: c.subtitle.en.trim().slice(0, 260),
      subtitleRw: (c.subtitle.rw.trim() || c.subtitle.en.trim()).slice(0, 260),
      descriptionEn: c.description.en.trim().slice(0, 2000),
      descriptionRw: (c.description.rw.trim() || c.description.en.trim()).slice(0, 2000),
      outcomesEn: c.outcomes.en.map((s) => s.trim()).filter(Boolean).slice(0, 15),
      outcomesRw: c.outcomes.rw.map((s) => s.trim()).filter(Boolean).slice(0, 15),
      audienceEn: (c.audience?.en || []).map((s) => s.trim()).filter(Boolean).slice(0, 15),
      audienceRw: (c.audience?.rw || []).map((s) => s.trim()).filter(Boolean).slice(0, 15),
      deviceNoteEn: (c.deviceNote?.en || '').trim().slice(0, 990),
      deviceNoteRw: (c.deviceNote?.rw || '').trim().slice(0, 990),
      updatedAt: serverTimestamp()
    };
  };

  const handleSaveCourseSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const payload = buildCourseWritePayload(selectedCourse);
      await setDoc(doc(db, 'courses', selectedCourse.id), payload);
      await onWriteAudit({
        action: 'UPDATE_COURSE_SEO',
        targetCollection: 'courses',
        targetId: selectedCourse.id,
        newState: `title=${payload.seoTitle || '(auto)'}, noIndex=${payload.noIndex}`,
        summary: `Updated SEO & OpenGraph metadata for course ${selectedCourse.code} (${selectedCourse.title.en})`
      });
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg({
        ok: true,
        text: `Saved SEO & OpenGraph metadata for ${selectedCourse.code}.`
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${selectedCourse.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSavePageSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const cleanOgTitle = pageOgTitle.trim().slice(0, 160);
      const cleanOgDesc = pageOgDesc.trim().slice(0, 320);
      const cleanOgImg = pageOgImage.trim().slice(0, 500);
      const cleanKeywords = pageKeywords.trim().slice(0, 300);

      const payload: SeoPageConfig = {
        id: selectedPageKey,
        pageKey: selectedPageKey,
        path: activePageDef.path,
        metaTitleEn: (pageTitleEn.trim() || activePageDef.metaTitleEn).slice(0, 160),
        metaTitleRw: (pageTitleRw.trim() || activePageDef.metaTitleRw).slice(0, 160),
        metaDescriptionEn: (pageDescEn.trim() || activePageDef.metaDescriptionEn).slice(0, 320),
        metaDescriptionRw: (pageDescRw.trim() || activePageDef.metaDescriptionRw).slice(0, 320),
        ...(cleanOgTitle ? { ogTitle: cleanOgTitle } : {}),
        ...(cleanOgDesc ? { ogDescription: cleanOgDesc } : {}),
        ...(cleanOgImg ? { ogImageUrl: cleanOgImg } : {}),
        ...(cleanKeywords ? { keywords: cleanKeywords } : {}),
        noIndex: pageNoIndex,
        updatedBy: user.email || user.uid
      };

      await setDoc(doc(db, 'seoPages', selectedPageKey), {
        ...payload,
        updatedAt: serverTimestamp()
      });

      await onWriteAudit({
        action: 'UPDATE_PAGE_SEO',
        targetCollection: 'seoPages',
        targetId: selectedPageKey,
        newState: `path=${activePageDef.path}, noIndex=${pageNoIndex}`,
        summary: `Updated bilingual SEO & OpenGraph metadata for landing page "${activePageDef.label}"`
      });

      onRefreshPublic();
      await onRefreshData();
      setStatusMsg({
        ok: true,
        text: `Saved bilingual SEO & OpenGraph metadata for ${activePageDef.label}.`
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `seoPages/${selectedPageKey}`);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadOgImage = async (file: File, target: 'course' | 'page') => {
    setUploadingOg(true);
    setStatusMsg(null);
    try {
      const uploaded = await uploadPlatformFile(file, 'course_media', user);
      if (target === 'course') {
        setCourseOgImage(uploaded.url);
      } else {
        setPageOgImage(uploaded.url);
      }
      setStatusMsg({
        ok: true,
        text: `Uploaded ${uploaded.filename}. Save changes below to publish.`
      });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'OpenGraph image upload failed.'
      });
    } finally {
      setUploadingOg(false);
    }
  };

  // Resolved live previews
  const coursePreviewTitle =
    courseSeoTitle.trim() ||
    (selectedCourse ? `${selectedCourse.title[previewLang]} | AI Education Rwanda` : '');
  const coursePreviewDesc =
    courseSeoDesc.trim() ||
    (selectedCourse ? selectedCourse.subtitle[previewLang] || selectedCourse.description[previewLang] : '');
  const coursePreviewOgTitle = courseOgTitle.trim() || coursePreviewTitle;
  const coursePreviewOgDesc = courseOgDesc.trim() || coursePreviewDesc;
  const coursePreviewOgImg = resolveAbsoluteMediaUrl(
    courseOgImage.trim() || selectedCourse?.coverImageUrl || DEFAULT_OG_IMAGE_PATH,
    baseUrl
  );
  const coursePreviewUrl = `${baseUrl}/courses/${encodeURIComponent(
    (courseSlug || selectedCourse?.slug || selectedCourse?.id || '').trim()
  )}`;

  const pagePreviewTitle =
    previewLang === 'rw'
      ? pageTitleRw.trim() || activePageDef.metaTitleRw
      : pageTitleEn.trim() || activePageDef.metaTitleEn;
  const pagePreviewDesc =
    previewLang === 'rw'
      ? pageDescRw.trim() || activePageDef.metaDescriptionRw
      : pageDescEn.trim() || activePageDef.metaDescriptionEn;
  const pagePreviewOgTitle = pageOgTitle.trim() || pagePreviewTitle;
  const pagePreviewOgDesc = pageOgDesc.trim() || pagePreviewDesc;
  const pagePreviewOgImg = resolveAbsoluteMediaUrl(
    pageOgImage.trim() || DEFAULT_OG_IMAGE_PATH,
    baseUrl
  );
  const pagePreviewUrl =
    activePageDef.path === '/' ? `${baseUrl}/` : `${baseUrl}${activePageDef.path}`;

  const courseTitleBadge = getCharBadge(coursePreviewTitle.length, 30, 60);
  const courseDescBadge = getCharBadge(coursePreviewDesc.length, 120, 160);
  const pageTitleBadge = getCharBadge(
    (previewLang === 'rw' ? pageTitleRw : pageTitleEn).trim().length,
    30,
    60
  );
  const pageDescBadge = getCharBadge(
    (previewLang === 'rw' ? pageDescRw : pageDescEn).trim().length,
    120,
    160
  );

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#0D7A5F]">
            Search &amp; Social Optimization
          </p>
          <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
            SEO Metadata &amp; OpenGraph Manager
          </h2>
          <p className="text-[15px] text-[#5D5D66] mt-1">
            Customize Google search titles, descriptions, keywords, and social sharing previews for every course and public landing page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#F4F5F7] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setActiveTab('courses');
                setStatusMsg(null);
              }}
              className={`px-4 py-2 text-[15px] font-medium rounded-lg transition-colors ${
                activeTab === 'courses'
                  ? 'bg-white text-[#0D0D0F] shadow-xs'
                  : 'text-[#5D5D66] hover:text-[#0D0D0F]'
              }`}
            >
              Course SEO ({courses.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('pages');
                setStatusMsg(null);
              }}
              className={`px-4 py-2 text-[15px] font-medium rounded-lg transition-colors ${
                activeTab === 'pages'
                  ? 'bg-white text-[#0D0D0F] shadow-xs'
                  : 'text-[#5D5D66] hover:text-[#0D0D0F]'
              }`}
            >
              Landing Pages ({PUBLIC_SEO_PAGES.length})
            </button>
          </div>

          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35 text-[#0D0D0F]"
          >
            <span>sitemap.xml</span>
            <ExternalLink className="w-4 h-4 text-[#5D5D66]" />
          </a>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-[15px] font-medium border flex items-center gap-2 ${
            statusMsg.ok
              ? 'bg-[#F2FBF8] border-[#0D7A5F]/25 text-[#0D7A5F]'
              : 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#DC2626]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* TAB 1: COURSE SEO & OPENGRAPH */}
      {activeTab === 'courses' && selectedCourse && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Course Picker Column */}
          <div className="lg:col-span-4 bg-white border border-black/[0.08] rounded-2xl p-5 space-y-4">
            <div>
              <label className="block text-[15px] font-semibold text-[#0D0D0F] mb-2">
                Select Course to Optimize
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#8E8E98] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Search course title, code, or slug..."
                  className="w-full pl-9 pr-3 py-2 text-[15px] border border-black/15 rounded-lg bg-[#FAFAFA]"
                />
              </div>
            </div>

            <div className="max-h-[480px] overflow-y-auto admin-scroll divide-y divide-black/[0.06] border border-black/[0.06] rounded-xl">
              {filteredCourses.map((c) => {
                const isSelected = c.id === selectedCourse.id;
                const hasCustomSeo = Boolean(c.seoTitle || c.seoDescription || c.ogTitle || c.ogImageUrl);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCourseId(c.id);
                      setStatusMsg(null);
                    }}
                    className={`w-full text-left p-3.5 transition-colors ${
                      isSelected ? 'bg-[#F2FBF8]' : 'hover:bg-[#F9F9FB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#0D7A5F]">
                        {c.code}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          c.noIndex
                            ? 'bg-[#FEF2F2] text-[#DC2626]'
                            : hasCustomSeo
                              ? 'bg-[#E6F4F0] text-[#0D7A5F]'
                              : 'bg-[#F4F5F7] text-[#5D5D66]'
                        }`}
                      >
                        {c.noIndex ? 'noindex' : hasCustomSeo ? 'Custom SEO' : 'Auto SEO'}
                      </span>
                    </div>
                    <p className="text-[15px] font-semibold text-[#0D0D0F] mt-1 line-clamp-1">
                      {c.title.en}
                    </p>
                    <p className="text-sm font-mono text-[#5D5D66] truncate mt-0.5">
                      /courses/{c.slug || c.id}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Course SEO Form + Live Previews */}
          <div className="lg:col-span-8 space-y-6">
            <form
              onSubmit={handleSaveCourseSeo}
              className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
                <div>
                  <p className="text-sm font-mono text-[#0D7A5F]">{selectedCourse.code}</p>
                  <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
                    {selectedCourse.title.en}
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 text-[15px] font-medium text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={courseNoIndex}
                    onChange={(e) => setCourseNoIndex(e.target.checked)}
                  />
                  <span>Exclude from search &amp; sitemap (noindex)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    required
                    value={courseSlug}
                    onChange={(e) => setCourseSlug(e.target.value)}
                    placeholder="28-day-practical-ai-challenge"
                    className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    Target SEO Keywords
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={courseKeywords}
                    onChange={(e) => setCourseKeywords(e.target.value)}
                    placeholder="AI course Rwanda, Kinyarwanda prompting, automation"
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[15px] font-medium text-[#0D0D0F]">
                    Custom Meta Title (recommended 30–60 chars)
                  </label>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded ${courseTitleBadge.cls}`}>
                    {courseTitleBadge.label}
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={160}
                  value={courseSeoTitle}
                  onChange={(e) => setCourseSeoTitle(e.target.value)}
                  placeholder={`${selectedCourse.title.en} | AI Education Rwanda`}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[15px] font-medium text-[#0D0D0F]">
                    Custom Meta Description (recommended 120–160 chars)
                  </label>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded ${courseDescBadge.cls}`}>
                    {courseDescBadge.label}
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={320}
                  value={courseSeoDesc}
                  onChange={(e) => setCourseSeoDesc(e.target.value)}
                  placeholder={selectedCourse.subtitle.en}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div className="pt-4 border-t border-black/[0.06] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[16px] font-semibold text-[#0D0D0F] flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-[#0D7A5F]" />
                    <span>OpenGraph &amp; Social Share Tags</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setCourseOgTitle(courseSeoTitle || selectedCourse.title.en);
                      setCourseOgDesc(courseSeoDesc || selectedCourse.subtitle.en);
                    }}
                    className="text-sm font-medium text-[#0D7A5F] hover:underline"
                  >
                    Copy from Meta Title &amp; Description
                  </button>
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    OpenGraph Title (`og:title`)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={courseOgTitle}
                    onChange={(e) => setCourseOgTitle(e.target.value)}
                    placeholder={coursePreviewTitle}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    OpenGraph Description (`og:description`)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={courseOgDesc}
                    onChange={(e) => setCourseOgDesc(e.target.value)}
                    placeholder={coursePreviewDesc}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    OpenGraph Share Image (`og:image`, recommended 1200×630)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={500}
                      value={courseOgImage}
                      onChange={(e) => setCourseOgImage(e.target.value)}
                      placeholder={selectedCourse.coverImageUrl || DEFAULT_OG_IMAGE_PATH}
                      className="flex-1 min-w-[220px] px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                    {selectedCourse.coverImageUrl && (
                      <button
                        type="button"
                        onClick={() => setCourseOgImage(selectedCourse.coverImageUrl || '')}
                        className="px-3 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35"
                      >
                        Use Cover Image
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] text-[15px] font-medium">
                      <Upload className="w-4 h-4 text-[#0D7A5F]" />
                      <span>{uploadingOg ? 'Uploading...' : 'Upload Image'}</span>
                      <input
                        type="file"
                        className="hidden"
                        accept={UPLOAD_RULES.course_media.acceptAttr}
                        disabled={uploadingOg}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) void handleUploadOgImage(file, 'course');
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-[#5D5D66] font-mono truncate max-w-md">
                  Canonical: {coursePreviewUrl}
                </span>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg hover:bg-[#232329]"
                >
                  <Save className="w-4 h-4" />
                  <span>{busy ? 'Saving...' : 'Save Course SEO & OpenGraph'}</span>
                </button>
              </div>
            </form>

            {/* Live Previews for Course */}
            <SeoPreviewGrid
              previewLang={previewLang}
              onChangeLang={setPreviewLang}
              searchTitle={coursePreviewTitle}
              searchUrl={coursePreviewUrl}
              searchDescription={coursePreviewDesc}
              ogTitle={coursePreviewOgTitle}
              ogDescription={coursePreviewOgDesc}
              ogImage={coursePreviewOgImg}
              noIndex={courseNoIndex}
            />
          </div>
        </div>
      )}

      {/* TAB 2: PUBLIC LANDING PAGES SEO & OPENGRAPH */}
      {activeTab === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-black/[0.08] rounded-2xl p-5 space-y-3">
            <p className="text-[15px] font-semibold text-[#0D0D0F]">
              Public Landing Pages
            </p>
            <div className="divide-y divide-black/[0.06] border border-black/[0.06] rounded-xl overflow-hidden">
              {PUBLIC_SEO_PAGES.map((p) => {
                const isSelected = p.pageKey === selectedPageKey;
                const hasCustom = seoPages.some((sp) => sp.pageKey === p.pageKey);
                const override = seoPages.find((sp) => sp.pageKey === p.pageKey);
                return (
                  <button
                    key={p.pageKey}
                    type="button"
                    onClick={() => {
                      setSelectedPageKey(p.pageKey);
                      setStatusMsg(null);
                    }}
                    className={`w-full text-left p-3.5 transition-colors ${
                      isSelected ? 'bg-[#F2FBF8]' : 'hover:bg-[#F9F9FB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#0D7A5F]">
                        {p.path}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          override?.noIndex
                            ? 'bg-[#FEF2F2] text-[#DC2626]'
                            : hasCustom
                              ? 'bg-[#E6F4F0] text-[#0D7A5F]'
                              : 'bg-[#F4F5F7] text-[#5D5D66]'
                        }`}
                      >
                        {override?.noIndex ? 'noindex' : hasCustom ? 'Custom' : 'Default'}
                      </span>
                    </div>
                    <p className="text-[15px] font-semibold text-[#0D0D0F] mt-1">{p.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            <form
              onSubmit={handleSavePageSeo}
              className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
                <div>
                  <p className="text-sm font-mono text-[#0D7A5F]">{activePageDef.path}</p>
                  <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
                    {activePageDef.label}
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 text-[15px] font-medium text-[#0D0D0F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pageNoIndex}
                    onChange={(e) => setPageNoIndex(e.target.checked)}
                  />
                  <span>Exclude from search &amp; sitemap (noindex)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[15px] font-medium text-[#0D0D0F]">
                      English Meta Title
                    </label>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${getCharBadge(pageTitleEn.trim().length, 30, 60).cls}`}>
                      {pageTitleEn.trim().length} chars
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={pageTitleEn}
                    onChange={(e) => setPageTitleEn(e.target.value)}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[15px] font-medium text-[#0D0D0F]">
                      Kinyarwanda Meta Title
                    </label>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${getCharBadge(pageTitleRw.trim().length, 30, 60).cls}`}>
                      {pageTitleRw.trim().length} chars
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={pageTitleRw}
                    onChange={(e) => setPageTitleRw(e.target.value)}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[15px] font-medium text-[#0D0D0F]">
                      English Meta Description
                    </label>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${pageTitleBadge ? getCharBadge(pageDescEn.trim().length, 120, 160).cls : ''}`}>
                      {pageDescEn.trim().length} chars
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    maxLength={320}
                    value={pageDescEn}
                    onChange={(e) => setPageDescEn(e.target.value)}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[15px] font-medium text-[#0D0D0F]">
                      Kinyarwanda Meta Description
                    </label>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded ${pageDescBadge ? getCharBadge(pageDescRw.trim().length, 120, 160).cls : ''}`}>
                      {pageDescRw.trim().length} chars
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    maxLength={320}
                    value={pageDescRw}
                    onChange={(e) => setPageDescRw(e.target.value)}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  Meta Keywords
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={pageKeywords}
                  onChange={(e) => setPageKeywords(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div className="pt-4 border-t border-black/[0.06] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[16px] font-semibold text-[#0D0D0F] flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-[#0D7A5F]" />
                    <span>OpenGraph &amp; Social Share Tags</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setPageOgTitle(pageTitleEn);
                      setPageOgDesc(pageDescEn);
                    }}
                    className="text-sm font-medium text-[#0D7A5F] hover:underline"
                  >
                    Copy from English Meta
                  </button>
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    OpenGraph Title (`og:title`)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={pageOgTitle}
                    onChange={(e) => setPageOgTitle(e.target.value)}
                    placeholder={pageTitleEn}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    OpenGraph Description (`og:description`)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={pageOgDesc}
                    onChange={(e) => setPageOgDesc(e.target.value)}
                    placeholder={pageDescEn}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    OpenGraph Share Image (`og:image`, recommended 1200×630)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={500}
                      value={pageOgImage}
                      onChange={(e) => setPageOgImage(e.target.value)}
                      placeholder={DEFAULT_OG_IMAGE_PATH}
                      className="flex-1 min-w-[220px] px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] text-[15px] font-medium">
                      <Upload className="w-4 h-4 text-[#0D7A5F]" />
                      <span>{uploadingOg ? 'Uploading...' : 'Upload Image'}</span>
                      <input
                        type="file"
                        className="hidden"
                        accept={UPLOAD_RULES.course_media.acceptAttr}
                        disabled={uploadingOg}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) void handleUploadOgImage(file, 'page');
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-[#5D5D66] font-mono">
                  Canonical: {pagePreviewUrl}
                </span>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg hover:bg-[#232329]"
                >
                  <Save className="w-4 h-4" />
                  <span>{busy ? 'Saving...' : 'Save Page SEO & OpenGraph'}</span>
                </button>
              </div>
            </form>

            <SeoPreviewGrid
              previewLang={previewLang}
              onChangeLang={setPreviewLang}
              searchTitle={pagePreviewTitle}
              searchUrl={pagePreviewUrl}
              searchDescription={pagePreviewDesc}
              ogTitle={pagePreviewOgTitle}
              ogDescription={pagePreviewOgDesc}
              ogImage={pagePreviewOgImg}
              noIndex={pageNoIndex}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface SeoPreviewGridProps {
  previewLang: Language;
  onChangeLang: (lang: Language) => void;
  searchTitle: string;
  searchUrl: string;
  searchDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  noIndex: boolean;
}

function SeoPreviewGrid({
  previewLang,
  onChangeLang,
  searchTitle,
  searchUrl,
  searchDescription,
  ogTitle,
  ogDescription,
  ogImage,
  noIndex
}: SeoPreviewGridProps) {
  return (
    <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[17px] font-bold font-display text-[#0D0D0F] flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#0D7A5F]" />
          <span>Live Search &amp; OpenGraph Previews</span>
        </h4>
        <div className="inline-flex bg-[#F4F5F7] p-1 rounded-lg">
          <button
            type="button"
            onClick={() => onChangeLang('en')}
            className={`px-3 py-1 text-sm font-medium rounded-md ${
              previewLang === 'en' ? 'bg-white text-[#0D0D0F] shadow-xs' : 'text-[#5D5D66]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeLang('rw')}
            className={`px-3 py-1 text-sm font-medium rounded-md ${
              previewLang === 'rw' ? 'bg-white text-[#0D0D0F] shadow-xs' : 'text-[#5D5D66]'
            }`}
          >
            Kinyarwanda
          </button>
        </div>
      </div>

      {noIndex && (
        <div className="bg-[#FEF2F2] border border-[#DC2626]/20 rounded-xl px-4 py-2.5 text-sm text-[#DC2626] font-medium">
          Robots directive set to `noindex, nofollow` — hidden from Google &amp; `/sitemap.xml`.
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Google Search Result Snippet */}
        <div className="border border-black/[0.08] rounded-xl p-4 bg-[#FAFAFA] space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#5D5D66] mb-2">
            Google Search Snippet
          </p>
          <p className="text-sm text-[#0D7A5F] font-mono truncate">{searchUrl}</p>
          <p className="text-[18px] font-medium text-[#1A0DAB] leading-snug line-clamp-2">
            {searchTitle}
          </p>
          <p className="text-sm text-[#4D5156] leading-relaxed line-clamp-3">
            {searchDescription}
          </p>
        </div>

        {/* Social OpenGraph Card */}
        <div className="border border-black/[0.08] rounded-xl overflow-hidden bg-white">
          <div className="aspect-[1.91/1] bg-[#F4F5F7] relative overflow-hidden border-b border-black/[0.06] flex items-center justify-center">
            {ogImage ? (
              <img
                src={ogImage}
                alt="OpenGraph share card preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex items-center gap-2 text-sm text-[#8E8E98]">
                <ImageIcon className="w-4 h-4" />
                <span>No OpenGraph image selected</span>
              </div>
            )}
          </div>
          <div className="p-3.5 space-y-1">
            <p className="text-xs uppercase tracking-wide text-[#5D5D66] font-mono truncate">
              {searchUrl.replace(/^https?:\/\//, '').split('/')[0]}
            </p>
            <p className="text-[15px] font-semibold text-[#0D0D0F] line-clamp-1">
              {ogTitle}
            </p>
            <p className="text-sm text-[#5D5D66] line-clamp-2">{ogDescription}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
