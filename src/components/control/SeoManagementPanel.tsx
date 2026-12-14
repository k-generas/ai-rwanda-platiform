import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FilePlus2,
  Globe,
  Image as ImageIcon,
  Plus,
  Save,
  Search,
  Share2,
  Trash2,
  Upload
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  Course,
  Language,
  SeoArticle,
  SeoArticleCategory,
  SeoArticleStatus,
  SeoPageConfig,
  SeoPageKey,
  SeoRedirect
} from '../../types';
import { UPLOAD_RULES, uploadPlatformFile } from '../../lib/uploads';
import {
  DEFAULT_OG_IMAGE_PATH,
  PUBLIC_SEO_PAGES,
  resolveAbsoluteMediaUrl,
  resolveCanonicalBaseUrl
} from '../../lib/seo';
import {
  SEO_TOPICS,
  STARTER_SEO_ARTICLES,
  mergePublishedArticles
} from '../../lib/seoContent';
import type { AuditWriteParams, ControlCenterData } from './ControlCenterTypes';

interface SeoManagementPanelProps {
  user: User;
  data: ControlCenterData;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onRefreshPublic: () => void;
}

type SeoTabId = 'courses' | 'pages' | 'articles' | 'redirects' | 'console';

function getCharBadge(len: number, minRecommended: number, maxRecommended: number) {
  if (len === 0) return { label: 'Auto fallback', cls: 'text-[#5D5D66] bg-[#F4F5F7]' };
  if (len < minRecommended) return { label: `${len} chars (short)`, cls: 'text-[#D97706] bg-[#FFFBEB]' };
  if (len > maxRecommended) return { label: `${len} chars (long)`, cls: 'text-[#DC2626] bg-[#FEF2F2]' };
  return { label: `${len} chars (ideal)`, cls: 'text-[#0D7A5F] bg-[#F2FBF8]' };
}

function slugifyTitle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 120);
}

export function SeoManagementPanel({
  user,
  data,
  onWriteAudit,
  onRefreshData,
  onRefreshPublic
}: SeoManagementPanelProps) {
  const { courses, seoPages, seoArticles = [], seoRedirects = [], settings, access } = data;
  const [activeTab, setActiveTab] = useState<SeoTabId>('courses');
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

  // Guides & Articles CMS state
  const combinedArticlesList = useMemo(() => {
    const byId = new Map<string, SeoArticle>();
    const fsBySlug = new Set(seoArticles.map((a) => a.slug));
    STARTER_SEO_ARTICLES.forEach((starter) => {
      if (!fsBySlug.has(starter.slug)) {
        byId.set(starter.id, starter);
      }
    });
    seoArticles.forEach((fsItem) => byId.set(fsItem.id, fsItem));
    return Array.from(byId.values());
  }, [seoArticles]);

  const [articleStatusFilter, setArticleStatusFilter] = useState<'all' | SeoArticleStatus>('all');
  const [articleSearch, setArticleSearch] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState<string>(
    combinedArticlesList[0]?.id || 'new'
  );
  const [articlePreviewMode, setArticlePreviewMode] = useState(false);

  const [artTitle, setArtTitle] = useState('');
  const [artSlug, setArtSlug] = useState('');
  const [artSlugEdited, setArtSlugEdited] = useState(false);
  const [artLanguage, setArtLanguage] = useState<Language>('en');
  const [artPairedSlug, setArtPairedSlug] = useState('');
  const [artCategory, setArtCategory] = useState<SeoArticleCategory>('education');
  const [artAuthorName, setArtAuthorName] = useState('AI Education Rwanda Curriculum Team');
  const [artAuthorRole, setArtAuthorRole] = useState('Curriculum & Pedagogy');
  const [artReadingMinutes, setArtReadingMinutes] = useState(5);
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artContentMarkdown, setArtContentMarkdown] = useState('');
  const [artPracticalStepsText, setArtPracticalStepsText] = useState('');
  const [artRwandaContext, setArtRwandaContext] = useState('');
  const [artFeaturedImgUrl, setArtFeaturedImgUrl] = useState(DEFAULT_OG_IMAGE_PATH);
  const [artFeaturedImgAlt, setArtFeaturedImgAlt] = useState('');
  const [artMetaTitle, setArtMetaTitle] = useState('');
  const [artMetaDesc, setArtMetaDesc] = useState('');
  const [artOgTitle, setArtOgTitle] = useState('');
  const [artOgDesc, setArtOgDesc] = useState('');
  const [artKeywords, setArtKeywords] = useState('');
  const [artRelatedCourseIds, setArtRelatedCourseIds] = useState<string[]>(['challenge-28']);
  const [artRelatedGuideSlugs, setArtRelatedGuideSlugs] = useState('');
  const [artNoIndex, setArtNoIndex] = useState(false);

  const selectedArticleRecord = useMemo(
    () => combinedArticlesList.find((a) => a.id === selectedArticleId) ?? null,
    [combinedArticlesList, selectedArticleId]
  );

  const loadArticleIntoEditor = (art: SeoArticle | null) => {
    if (!art) {
      setArtTitle('');
      setArtSlug('');
      setArtSlugEdited(false);
      setArtLanguage('en');
      setArtPairedSlug('');
      setArtCategory('education');
      setArtAuthorName('AI Education Rwanda Curriculum Team');
      setArtAuthorRole('Curriculum & Pedagogy');
      setArtReadingMinutes(5);
      setArtExcerpt('');
      setArtContentMarkdown('');
      setArtPracticalStepsText('');
      setArtRwandaContext('');
      setArtFeaturedImgUrl(DEFAULT_OG_IMAGE_PATH);
      setArtFeaturedImgAlt('AI Education Rwanda practical learning guide');
      setArtMetaTitle('');
      setArtMetaDesc('');
      setArtOgTitle('');
      setArtOgDesc('');
      setArtKeywords('');
      setArtRelatedCourseIds(['challenge-28']);
      setArtRelatedGuideSlugs('');
      setArtNoIndex(false);
      return;
    }
    setArtTitle(art.title || '');
    setArtSlug(art.slug || '');
    setArtSlugEdited(true);
    setArtLanguage(art.language || 'en');
    setArtPairedSlug(art.pairedSlug || '');
    setArtCategory(art.category || 'education');
    setArtAuthorName(art.authorName || 'AI Education Rwanda Curriculum Team');
    setArtAuthorRole(art.authorRole || '');
    setArtReadingMinutes(art.readingMinutes || 5);
    setArtExcerpt(art.excerpt || '');
    setArtContentMarkdown(art.contentMarkdown || '');
    setArtPracticalStepsText((art.practicalSteps || []).join('\n'));
    setArtRwandaContext(art.rwandaContext || '');
    setArtFeaturedImgUrl(art.featuredImageUrl || DEFAULT_OG_IMAGE_PATH);
    setArtFeaturedImgAlt(art.featuredImageAlt || 'AI Education Rwanda guide cover');
    setArtMetaTitle(art.metaTitle || '');
    setArtMetaDesc(art.metaDescription || '');
    setArtOgTitle(art.ogTitle || '');
    setArtOgDesc(art.ogDescription || '');
    setArtKeywords(art.keywords || '');
    setArtRelatedCourseIds(art.relatedCourseIds || []);
    setArtRelatedGuideSlugs((art.relatedGuideSlugs || []).join(', '));
    setArtNoIndex(Boolean(art.noIndex));
  };

  useEffect(() => {
    if (selectedArticleId === 'new') {
      loadArticleIntoEditor(null);
    } else if (selectedArticleRecord) {
      loadArticleIntoEditor(selectedArticleRecord);
    }
  }, [selectedArticleId, selectedArticleRecord]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return combinedArticlesList.filter((a) => {
      if (articleStatusFilter !== 'all' && a.status !== articleStatusFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [combinedArticlesList, articleStatusFilter, articleSearch]);

  // URL Redirects state
  const [redirFromPath, setRedirFromPath] = useState('');
  const [redirToPath, setRedirToPath] = useState('');
  const [redirStatusCode, setRedirStatusCode] = useState<301 | 302>(301);
  const [redirNote, setRedirNote] = useState('');

  const buildCourseWritePayload = (c: Course) => {
    const cleanSlug =
      slugifyTitle(courseSlug) || c.slug || c.id;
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
      ...(c.promoVideoAssetId ? { promoVideoAssetId: c.promoVideoAssetId } : {}),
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

  const handleSaveArticle = async (nextStatus: SeoArticleStatus) => {
    setStatusMsg(null);
    const cleanTitle = artTitle.trim();
    const cleanSlug = slugifyTitle(artSlug || cleanTitle);
    const cleanExcerpt = artExcerpt.trim();
    const cleanBody = artContentMarkdown.trim();
    const cleanAlt = artFeaturedImgAlt.trim();

    if (cleanTitle.length < 5) {
      setStatusMsg({ ok: false, text: 'Article title must be at least 5 characters.' });
      return;
    }
    if (cleanSlug.length < 2) {
      setStatusMsg({ ok: false, text: 'URL slug must be at least 2 characters.' });
      return;
    }
    if (cleanExcerpt.length < 20) {
      setStatusMsg({ ok: false, text: 'Summary excerpt must be at least 20 characters.' });
      return;
    }
    if (cleanBody.length < (nextStatus === 'published' ? 80 : 40)) {
      setStatusMsg({
        ok: false,
        text:
          nextStatus === 'published'
            ? 'Guide body must be at least 80 characters before publishing.'
            : 'Guide body must be at least 40 characters.'
      });
      return;
    }
    if (cleanAlt.length < 3) {
      setStatusMsg({
        ok: false,
        text: 'Descriptive image alt text (minimum 3 characters) is required for accessibility & SEO.'
      });
      return;
    }

    const existingFsDoc =
      seoArticles.find((a) => a.id === selectedArticleId) ||
      seoArticles.find((a) => a.slug === cleanSlug) ||
      null;

    // Slug collision check against other articles or existing courses
    const slugCollidesWithOther = combinedArticlesList.some(
      (a) =>
        a.slug === cleanSlug &&
        a.id !== (existingFsDoc?.id || selectedArticleId)
    );
    const slugCollidesWithCourse = courses.some((c) => c.slug === cleanSlug);
    if (slugCollidesWithOther || slugCollidesWithCourse) {
      setStatusMsg({
        ok: false,
        text: `The slug "${cleanSlug}" is already used by another guide or course.`
      });
      return;
    }

    const docId = existingFsDoc?.id || `guide_${Date.now()}`;
    const resolvedMetaTitle = (artMetaTitle.trim() || `${cleanTitle} | AI Education Rwanda`).slice(0, 160);
    const resolvedMetaDesc = (artMetaDesc.trim() || cleanExcerpt).slice(0, 320);
    if (resolvedMetaDesc.length < 20) {
      setStatusMsg({ ok: false, text: 'Meta description must be at least 20 characters.' });
      return;
    }

    const stepsList = artPracticalStepsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);
    const relatedSlugs = artRelatedGuideSlugs
      .split(',')
      .map((s) => slugifyTitle(s))
      .filter(Boolean)
      .slice(0, 10);

    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        id: docId,
        slug: cleanSlug,
        language: artLanguage,
        ...(artPairedSlug.trim() ? { pairedSlug: slugifyTitle(artPairedSlug) } : {}),
        category: artCategory,
        title: cleanTitle.slice(0, 180),
        excerpt: cleanExcerpt.slice(0, 420),
        contentMarkdown: cleanBody.slice(0, 40000),
        practicalSteps: stepsList,
        ...(artRwandaContext.trim() ? { rwandaContext: artRwandaContext.trim().slice(0, 2000) } : {}),
        metaTitle: resolvedMetaTitle,
        metaDescription: resolvedMetaDesc,
        ...(artOgTitle.trim() ? { ogTitle: artOgTitle.trim().slice(0, 160) } : {}),
        ...(artOgDesc.trim() ? { ogDescription: artOgDesc.trim().slice(0, 320) } : {}),
        featuredImageUrl: (artFeaturedImgUrl.trim() || DEFAULT_OG_IMAGE_PATH).slice(0, 600),
        featuredImageAlt: cleanAlt.slice(0, 240),
        ...(artKeywords.trim() ? { keywords: artKeywords.trim().slice(0, 300) } : {}),
        authorName: (artAuthorName.trim() || 'AI Education Rwanda Curriculum Team').slice(0, 120),
        ...(artAuthorRole.trim() ? { authorRole: artAuthorRole.trim().slice(0, 120) } : {}),
        relatedCourseIds: artRelatedCourseIds.slice(0, 10),
        relatedGuideSlugs: relatedSlugs,
        status: nextStatus,
        noIndex: artNoIndex,
        readingMinutes: Math.max(1, Math.min(120, Math.round(Number(artReadingMinutes) || 5))),
        updatedBy: user.email || user.uid,
        createdAt: existingFsDoc?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      if (nextStatus === 'published') {
        payload.publishedAt = existingFsDoc?.publishedAt ?? serverTimestamp();
      } else if (existingFsDoc?.publishedAt) {
        payload.publishedAt = existingFsDoc.publishedAt;
      }

      await setDoc(doc(db, 'seoArticles', docId), payload);
      await onWriteAudit({
        action:
          nextStatus === 'published'
            ? 'PUBLISH_SEO_GUIDE'
            : nextStatus === 'unpublished'
              ? 'UNPUBLISH_SEO_GUIDE'
              : 'SAVE_SEO_GUIDE_DRAFT',
        targetCollection: 'seoArticles',
        targetId: docId,
        newState: `slug=${cleanSlug}, lang=${artLanguage}, status=${nextStatus}`,
        summary: `${nextStatus === 'published' ? 'Published' : nextStatus === 'unpublished' ? 'Unpublished' : 'Saved draft'} SEO guide "${cleanTitle}" (${artLanguage})`
      });

      setSelectedArticleId(docId);
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg({
        ok: true,
        text:
          nextStatus === 'published'
            ? `Published guide at ${artLanguage === 'rw' ? `/rw/guides/${cleanSlug}` : `/guides/${cleanSlug}`}.`
            : nextStatus === 'unpublished'
              ? `Unpublished "${cleanTitle}" and removed from search index.`
              : `Saved draft "${cleanTitle}".`
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `seoArticles/${docId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArticle = async (art: SeoArticle) => {
    if (!access.isSuperadmin) return;
    if (!seoArticles.some((a) => a.id === art.id)) {
      setStatusMsg({ ok: false, text: 'Built-in starter guides can be unpublished by saving an Unpublished override.' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      await deleteDoc(doc(db, 'seoArticles', art.id));
      await onWriteAudit({
        action: 'DELETE_SEO_GUIDE',
        targetCollection: 'seoArticles',
        targetId: art.id,
        previousState: art.slug,
        summary: `Deleted SEO guide "${art.title}"`
      });
      setSelectedArticleId('new');
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg({ ok: true, text: `Deleted guide "${art.title}".` });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `seoArticles/${art.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const cleanFrom = `/${redirFromPath.trim().replace(/^\/+/, '').replace(/\/+$/, '')}`;
    const rawTo = redirToPath.trim();
    const cleanTo = /^https?:\/\//i.test(rawTo)
      ? rawTo
      : rawTo === '/'
        ? '/'
        : `/${rawTo.replace(/^\/+/, '').replace(/\/+$/, '')}`;

    if (cleanFrom.length < 2 || cleanFrom === '/') {
      setStatusMsg({ ok: false, text: 'Source path must be a non-root path starting with / (e.g. /old-course).' });
      return;
    }
    if (!cleanTo) {
      setStatusMsg({ ok: false, text: 'Destination path or URL is required.' });
      return;
    }
    if (cleanFrom === cleanTo) {
      setStatusMsg({ ok: false, text: 'Redirect loop blocked: source and destination paths cannot match.' });
      return;
    }

    const id = `redir_${Date.now()}`;
    setBusy(true);
    try {
      await setDoc(doc(db, 'seoRedirects', id), {
        id,
        fromPath: cleanFrom.slice(0, 240),
        toPath: cleanTo.slice(0, 240),
        statusCode: redirStatusCode,
        isActive: true,
        ...(redirNote.trim() ? { note: redirNote.trim().slice(0, 240) } : {}),
        updatedBy: user.email || user.uid,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'CREATE_SEO_REDIRECT',
        targetCollection: 'seoRedirects',
        targetId: id,
        newState: `${cleanFrom} -> ${cleanTo} (${redirStatusCode})`,
        summary: `Created ${redirStatusCode} redirect ${cleanFrom} -> ${cleanTo}`
      });
      setRedirFromPath('');
      setRedirToPath('');
      setRedirNote('');
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg({ ok: true, text: `Saved ${redirStatusCode} redirect from ${cleanFrom} to ${cleanTo}.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `seoRedirects/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRedirect = async (r: SeoRedirect) => {
    setBusy(true);
    try {
      await setDoc(doc(db, 'seoRedirects', r.id), {
        ...r,
        isActive: !r.isActive,
        updatedBy: user.email || user.uid,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'TOGGLE_SEO_REDIRECT',
        targetCollection: 'seoRedirects',
        targetId: r.id,
        newState: `isActive=${!r.isActive}`,
        summary: `${!r.isActive ? 'Enabled' : 'Paused'} redirect ${r.fromPath} -> ${r.toPath}`
      });
      onRefreshPublic();
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `seoRedirects/${r.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRedirect = async (r: SeoRedirect) => {
    if (!access.isSuperadmin) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'seoRedirects', r.id));
      await onWriteAudit({
        action: 'DELETE_SEO_REDIRECT',
        targetCollection: 'seoRedirects',
        targetId: r.id,
        previousState: `${r.fromPath} -> ${r.toPath}`,
        summary: `Deleted redirect ${r.fromPath}`
      });
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg({ ok: true, text: `Deleted redirect ${r.fromPath}.` });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `seoRedirects/${r.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadOgImage = async (file: File, target: 'course' | 'page' | 'article') => {
    setUploadingOg(true);
    setStatusMsg(null);
    try {
      const uploaded = await uploadPlatformFile(file, 'course_media', user);
      if (target === 'course') setCourseOgImage(uploaded.url);
      else if (target === 'page') setPageOgImage(uploaded.url);
      else setArtFeaturedImgUrl(uploaded.url);
      setStatusMsg({
        ok: true,
        text: `Uploaded ${uploaded.filename}. Save changes below to publish.`
      });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Image upload failed.'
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

  const artPreviewTitle = artMetaTitle.trim() || `${artTitle.trim() || 'Practical AI Guide'} | AI Education Rwanda`;
  const artPreviewDesc = artMetaDesc.trim() || artExcerpt.trim() || 'Bilingual practical guide for learners and organizations in Rwanda.';
  const artPreviewSlug = slugifyTitle(artSlug || artTitle || 'guide-slug');
  const artPreviewUrl = `${baseUrl}${artLanguage === 'rw' ? '/rw' : ''}/guides/${artPreviewSlug}`;

  const publishedGuidesCount = mergePublishedArticles(seoArticles, true).length;
  const readinessChecks = [
    {
      label: 'Canonical domain configured (settings/platformSettings)',
      ok: Boolean(baseUrl && /^https?:\/\//i.test(baseUrl)),
      detail: baseUrl
    },
    {
      label: 'XML Sitemap & Sitemap Index enabled',
      ok: settings?.sitemapEnabled !== false,
      detail: `${baseUrl}/sitemap.xml · ${baseUrl}/sitemap-index.xml`
    },
    {
      label: 'Search engine indexing allowed in /robots.txt',
      ok: settings?.robotsAllowIndexing !== false,
      detail: settings?.robotsAllowIndexing === false ? 'Currently Disallow: /' : 'Allow: / (blocks /admin & /dashboard)'
    },
    {
      label: 'Google Search Console meta verification token',
      ok: Boolean(settings?.googleSiteVerification?.trim()),
      detail: settings?.googleSiteVerification?.trim()
        ? 'Meta tag <meta name="google-site-verification" ...> active'
        : 'Add token in Settings & Integrations -> XML Sitemap & Crawler Rules'
    },
    {
      label: 'Published Bilingual Guides & Sector Topic Hubs',
      ok: publishedGuidesCount >= 2,
      detail: `${publishedGuidesCount} published guide(s) · ${SEO_TOPICS.length} Rwanda topic hubs`
    },
    {
      label: 'PII-Free Consent-Aware Analytics (optional GA4)',
      ok: Boolean(settings?.gaMeasurementId?.trim()),
      detail: settings?.gaMeasurementId?.trim() || 'Optional — configure GA4 Measurement ID in Settings'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#0D7A5F]">
            Search, Bilingual Publishing &amp; Crawler Operations
          </p>
          <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#0D0D0F]">
            SEO, Guides CMS &amp; Redirects Manager
          </h2>
          <p className="text-[15px] text-[#5D5D66] mt-1">
            Manage Course &amp; Landing Page meta tags, publish EN/RW Rwanda AI guides, configure 301/302 redirects, and verify Search Console readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap bg-[#F4F5F7] p-1 rounded-xl gap-1">
            {(
              [
                { id: 'courses', label: `Course SEO (${courses.length})` },
                { id: 'pages', label: `Landing Pages (${PUBLIC_SEO_PAGES.length})` },
                { id: 'articles', label: `Guides CMS (${combinedArticlesList.length})` },
                { id: 'redirects', label: `Redirects (${seoRedirects.length})` },
                { id: 'console', label: 'Search Console' }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setStatusMsg(null);
                }}
                className={`px-3.5 py-2 text-[14px] font-medium rounded-lg transition-colors ${
                  activeTab === t.id
                    ? 'bg-white text-[#0D0D0F] shadow-xs'
                    : 'text-[#5D5D66] hover:text-[#0D0D0F]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[14px] font-medium border border-black/15 rounded-lg hover:border-black/35 text-[#0D0D0F]"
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

      {/* TAB 3: BILINGUAL GUIDES & ARTICLES CMS */}
      {activeTab === 'articles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Article Selector Column */}
          <div className="lg:col-span-4 bg-white border border-black/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-bold font-display text-[#0D0D0F]">
                Guides &amp; Articles
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedArticleId('new');
                  setStatusMsg(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>New Guide</span>
              </button>
            </div>

            <div className="flex gap-1.5">
              {(['all', 'published', 'draft', 'unpublished'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setArticleStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-semibold uppercase rounded-md border ${
                    articleStatusFilter === st
                      ? 'bg-[#0D0D0F] text-white border-[#0D0D0F]'
                      : 'bg-white text-[#5D5D66] border-black/10'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#8E8E98] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={articleSearch}
                onChange={(e) => setArticleSearch(e.target.value)}
                placeholder="Search title, slug, sector..."
                className="w-full pl-9 pr-3 py-2 text-[14px] border border-black/15 rounded-lg bg-[#FAFAFA]"
              />
            </div>

            <div className="max-h-[540px] overflow-y-auto admin-scroll divide-y divide-black/[0.06] border border-black/[0.06] rounded-xl">
              {filteredArticles.map((art) => {
                const isSelected = selectedArticleId === art.id;
                const isBuiltIn = !seoArticles.some((s) => s.id === art.id);
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      setSelectedArticleId(art.id);
                      setStatusMsg(null);
                    }}
                    className={`w-full text-left p-3.5 transition-colors ${
                      isSelected ? 'bg-[#F2FBF8]' : 'hover:bg-[#F9F9FB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold uppercase text-[#0D7A5F]">
                        {art.language} · {art.category}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          art.status === 'published'
                            ? 'bg-[#E6F4F0] text-[#0D7A5F]'
                            : art.status === 'draft'
                              ? 'bg-[#FFFBEB] text-[#D97706]'
                              : 'bg-[#F4F5F7] text-[#5D5D66]'
                        }`}
                      >
                        {art.status}{isBuiltIn ? ' (starter)' : ''}
                      </span>
                    </div>
                    <p className="text-[15px] font-semibold text-[#0D0D0F] mt-1 line-clamp-1">
                      {art.title}
                    </p>
                    <p className="text-xs font-mono text-[#5D5D66] truncate mt-0.5">
                      {art.language === 'rw' ? `/rw/guides/${art.slug}` : `/guides/${art.slug}`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Guide Editor Column */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
                <div>
                  <p className="text-xs font-mono uppercase text-[#0D7A5F]">
                    {selectedArticleId === 'new' ? 'New Guide Draft' : `Editing Guide (${selectedArticleRecord?.status || 'draft'})`}
                  </p>
                  <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
                    {artTitle.trim() || 'Untitled Rwanda AI Guide'}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setArticlePreviewMode((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35"
                  >
                    <Eye className="w-4 h-4 text-[#0D7A5F]" />
                    <span>{articlePreviewMode ? 'Back to Editor' : 'Reader Preview'}</span>
                  </button>
                  {access.isSuperadmin && selectedArticleRecord && seoArticles.some((s) => s.id === selectedArticleRecord.id) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteArticle(selectedArticleRecord)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-[#DC2626] border border-[#DC2626]/25 rounded-lg hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              {articlePreviewMode ? (
                <div className="bg-[#FAFAFA] border border-black/[0.06] rounded-xl p-6 space-y-4">
                  <p className="text-xs font-mono text-[#0D7A5F] uppercase">
                    {artLanguage.toUpperCase()} · {artCategory} · {artReadingMinutes} min read
                  </p>
                  <h2 className="text-2xl font-display font-bold text-[#0D0D0F]">{artTitle || 'Guide Title'}</h2>
                  <p className="text-[15px] text-[#4B4B55]">{artExcerpt}</p>
                  <div className="border-t border-black/[0.08] pt-4 whitespace-pre-wrap text-[15px] text-[#0D0D0F] leading-relaxed">
                    {artContentMarkdown}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Guide Headline
                      </label>
                      <input
                        type="text"
                        maxLength={180}
                        value={artTitle}
                        onChange={(e) => {
                          setArtTitle(e.target.value);
                          if (!artSlugEdited) setArtSlug(slugifyTitle(e.target.value));
                        }}
                        placeholder="e.g. How Small Businesses in Kigali Use AI for Customer Inquiry Triage"
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Language
                      </label>
                      <select
                        value={artLanguage}
                        onChange={(e) => setArtLanguage(e.target.value as Language)}
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                      >
                        <option value="en">English (en-RW)</option>
                        <option value="rw">Kinyarwanda (rw-RW)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Permanent URL Slug
                      </label>
                      <input
                        type="text"
                        maxLength={140}
                        value={artSlug}
                        onChange={(e) => {
                          setArtSlugEdited(true);
                          setArtSlug(e.target.value);
                        }}
                        placeholder="how-to-learn-ai-in-rwanda"
                        className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Sector Topic Hub
                      </label>
                      <select
                        value={artCategory}
                        onChange={(e) => setArtCategory(e.target.value as SeoArticleCategory)}
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                      >
                        {SEO_TOPICS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.shortLabel.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Paired Translation Slug ({artLanguage === 'en' ? 'RW' : 'EN'})
                      </label>
                      <select
                        value={artPairedSlug}
                        onChange={(e) => setArtPairedSlug(e.target.value)}
                        className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg bg-white"
                      >
                        <option value="">None (standalone)</option>
                        {combinedArticlesList
                          .filter((a) => a.language !== artLanguage)
                          .map((a) => (
                            <option key={a.id} value={a.slug}>
                              {a.slug}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                      Summary Excerpt (20–420 chars)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={420}
                      value={artExcerpt}
                      onChange={(e) => setArtExcerpt(e.target.value)}
                      placeholder="Clear, practical overview answering the reader's core question..."
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                      Guide Content (Markdown headings ## / ### &amp; paragraphs)
                    </label>
                    <textarea
                      rows={9}
                      maxLength={40000}
                      value={artContentMarkdown}
                      onChange={(e) => setArtContentMarkdown(e.target.value)}
                      placeholder={'## Why Practical AI Workflows Matter\n\nExplain real steps clearly...'}
                      className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Actionable Steps (one per line)
                      </label>
                      <textarea
                        rows={4}
                        value={artPracticalStepsText}
                        onChange={(e) => setArtPracticalStepsText(e.target.value)}
                        placeholder={'Define your goal\nCheck outputs carefully'}
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Rwanda Local Context Note
                      </label>
                      <textarea
                        rows={4}
                        maxLength={2000}
                        value={artRwandaContext}
                        onChange={(e) => setArtRwandaContext(e.target.value)}
                        placeholder="Notes on smartphone bandwidth, Kinyarwanda nuance, RWF workflows, or Law No. 058/2021 privacy..."
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Author Name
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={artAuthorName}
                        onChange={(e) => setArtAuthorName(e.target.value)}
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Author Role / Team
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={artAuthorRole}
                        onChange={(e) => setArtAuthorRole(e.target.value)}
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Reading Time (minutes)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={artReadingMinutes}
                        onChange={(e) => setArtReadingMinutes(Number(e.target.value))}
                        className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Featured Image URL
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={600}
                          value={artFeaturedImgUrl}
                          onChange={(e) => setArtFeaturedImgUrl(e.target.value)}
                          className="flex-1 px-3.5 py-2 text-[14px] font-mono border border-black/15 rounded-lg"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer text-sm font-medium">
                          <Upload className="w-4 h-4 text-[#0D7A5F]" />
                          <input
                            type="file"
                            className="hidden"
                            accept={UPLOAD_RULES.course_media.acceptAttr}
                            disabled={uploadingOg}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) void handleUploadOgImage(file, 'article');
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                        Descriptive Alt Text (required)
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={artFeaturedImgAlt}
                        onChange={(e) => setArtFeaturedImgAlt(e.target.value)}
                        placeholder="Describe image clearly for screen readers & Google Images"
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-black/[0.06] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[16px] font-semibold text-[#0D0D0F]">
                        Search Snippet &amp; Internal Linking
                      </h4>
                      <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0D0D0F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={artNoIndex}
                          onChange={(e) => setArtNoIndex(e.target.checked)}
                        />
                        <span>Exclude from search (`noindex`)</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                          Meta Title ({artPreviewTitle.length} chars)
                        </label>
                        <input
                          type="text"
                          maxLength={160}
                          value={artMetaTitle}
                          onChange={(e) => setArtMetaTitle(e.target.value)}
                          placeholder={`${artTitle || 'Guide Title'} | AI Education Rwanda`}
                          className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                          Target Keywords
                        </label>
                        <input
                          type="text"
                          maxLength={300}
                          value={artKeywords}
                          onChange={(e) => setArtKeywords(e.target.value)}
                          placeholder="AI guide Rwanda, prompting, education"
                          className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#0D0D0F] mb-1">
                        Meta Description ({artPreviewDesc.length} chars)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={320}
                        value={artMetaDesc}
                        onChange={(e) => setArtMetaDesc(e.target.value)}
                        placeholder={artExcerpt}
                        className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                      />
                    </div>

                    <div>
                      <p className="text-sm font-medium text-[#0D0D0F] mb-1.5">
                        Recommended Courses Linked From This Guide
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {courses.slice(0, 8).map((c) => {
                          const checked = artRelatedCourseIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border cursor-pointer ${
                                checked
                                  ? 'bg-[#F2FBF8] border-[#0D7A5F]/40 text-[#0D7A5F] font-medium'
                                  : 'bg-[#FAFAFA] border-black/10 text-[#5D5D66]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setArtRelatedCourseIds((prev) =>
                                    prev.includes(c.id)
                                      ? prev.filter((id) => id !== c.id)
                                      : [...prev, c.id]
                                  )
                                }
                              />
                              <span>{c.code}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-mono text-[#5D5D66] truncate max-w-sm">
                      URL: {artPreviewUrl}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveArticle('draft')}
                        className="px-4 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35 bg-white"
                      >
                        Save Draft
                      </button>
                      {selectedArticleRecord?.status === 'published' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSaveArticle('unpublished')}
                          className="px-4 py-2 text-[15px] font-medium text-[#D97706] border border-[#D97706]/30 rounded-lg hover:bg-[#FFFBEB]"
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveArticle('published')}
                        className="inline-flex items-center gap-1.5 px-5 py-2 text-[15px] font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg"
                      >
                        <BookOpen className="w-4 h-4" />
                        <span>{busy ? 'Saving...' : 'Publish Guide'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <SeoPreviewGrid
              previewLang={artLanguage}
              onChangeLang={setArtLanguage}
              searchTitle={artPreviewTitle}
              searchUrl={artPreviewUrl}
              searchDescription={artPreviewDesc}
              ogTitle={artOgTitle.trim() || artPreviewTitle}
              ogDescription={artOgDesc.trim() || artPreviewDesc}
              ogImage={resolveAbsoluteMediaUrl(artFeaturedImgUrl, baseUrl)}
              noIndex={artNoIndex}
            />
          </div>
        </div>
      )}

      {/* TAB 4: URL REDIRECTS MANAGER */}
      {activeTab === 'redirects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
              Add Search-Preserving Redirect
            </h3>
            <p className="text-[15px] text-[#5D5D66]">
              Preserve Google rankings and prevent 404 errors whenever a course slug or guide URL changes. Applied automatically on server SSR and client routing.
            </p>
            <form onSubmit={handleCreateRedirect} className="space-y-4">
              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  Old Source Path (fromPath)
                </label>
                <input
                  type="text"
                  required
                  value={redirFromPath}
                  onChange={(e) => setRedirFromPath(e.target.value)}
                  placeholder="/courses/old-slug"
                  className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                  New Destination Path (toPath)
                </label>
                <input
                  type="text"
                  required
                  value={redirToPath}
                  onChange={(e) => setRedirToPath(e.target.value)}
                  placeholder="/courses/28-day-practical-ai-challenge"
                  className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    HTTP Status
                  </label>
                  <select
                    value={redirStatusCode}
                    onChange={(e) => setRedirStatusCode(Number(e.target.value) as 301 | 302)}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                  >
                    <option value={301}>301 Permanent</option>
                    <option value={302}>302 Temporary</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[15px] font-medium text-[#0D0D0F] mb-1">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={redirNote}
                    onChange={(e) => setRedirNote(e.target.value)}
                    placeholder="Slug migration"
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg"
              >
                <Plus className="w-4 h-4" />
                <span>{busy ? 'Saving...' : 'Save Redirect Rule'}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
              Configured Redirect Rules ({seoRedirects.length})
            </h3>
            {seoRedirects.length === 0 ? (
              <div className="bg-[#FAFAFA] border border-black/[0.06] rounded-xl p-6 text-[15px] text-[#5D5D66]">
                No custom redirect rules configured yet.
              </div>
            ) : (
              <div className="divide-y divide-black/[0.06] border border-black/[0.06] rounded-xl">
                {seoRedirects.map((r) => (
                  <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
                        <span className="font-semibold text-[#0D0D0F]">{r.fromPath}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#5D5D66]" />
                        <span className="text-[#0D7A5F]">{r.toPath}</span>
                        <span className="px-2 py-0.5 text-xs bg-[#F4F5F7] rounded font-semibold">
                          {r.statusCode}
                        </span>
                      </div>
                      {r.note && <p className="text-xs text-[#5D5D66]">{r.note}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleRedirect(r)}
                        className={`px-3 py-1.5 text-sm font-medium rounded-lg border ${
                          r.isActive
                            ? 'bg-[#F2FBF8] text-[#0D7A5F] border-[#0D7A5F]/25'
                            : 'bg-[#F4F5F7] text-[#5D5D66] border-black/15'
                        }`}
                      >
                        {r.isActive ? 'Active' : 'Paused'}
                      </button>
                      {access.isSuperadmin && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteRedirect(r)}
                          className="p-2 text-[#DC2626] border border-[#DC2626]/20 rounded-lg hover:bg-[#FEF2F2]"
                          aria-label={`Delete redirect ${r.fromPath}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: GOOGLE SEARCH CONSOLE & READINESS CHECKLIST */}
      {activeTab === 'console' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
              Automated Technical SEO &amp; Indexing Readiness
            </h3>
            <div className="divide-y divide-black/[0.06] border border-black/[0.06] rounded-xl">
              {readinessChecks.map((item) => (
                <div key={item.label} className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[15px] font-semibold text-[#0D0D0F]">{item.label}</p>
                    <p className="text-sm text-[#5D5D66] font-mono break-all">{item.detail}</p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded shrink-0 ${
                      item.ok
                        ? 'bg-[#F2FBF8] text-[#0D7A5F]'
                        : 'bg-[#FFFBEB] text-[#D97706]'
                    }`}
                  >
                    {item.ok ? 'Ready' : 'Action Needed'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h3 className="text-[19px] font-bold font-display text-[#0D0D0F]">
              Google Search Console Setup Steps
            </h3>
            <ol className="list-decimal pl-5 space-y-3 text-[15px] text-[#4B4B55] leading-relaxed">
              <li>
                Open Google Search Console and add property <code className="font-mono text-[#0D0D0F]">{baseUrl}</code>.
              </li>
              <li>
                Choose <strong>HTML Tag</strong> verification, copy the <code className="font-mono text-[#0D0D0F]">content</code> token, and save it in <strong>Settings &amp; Integrations → Google Search Console Verification Token</strong>.
              </li>
              <li>
                Click <strong>Sitemaps</strong> in Search Console and submit <code className="font-mono text-[#0D0D0F]">sitemap-index.xml</code> or <code className="font-mono text-[#0D0D0F]">sitemap.xml</code>.
              </li>
              <li>
                Use <strong>URL Inspection</strong> to verify live SSR tags and rich <code className="font-mono text-[#0D0D0F]">Course</code>, <code className="font-mono text-[#0D0D0F]">Article</code>, and <code className="font-mono text-[#0D0D0F]">Event</code> JSON-LD on key English and <code className="font-mono text-[#0D0D0F]">/rw/</code> URLs.
              </li>
            </ol>

            <div className="pt-2 space-y-2">
              {[
                { label: 'Sitemap URL', url: `${baseUrl}/sitemap.xml` },
                { label: 'Sitemap Index', url: `${baseUrl}/sitemap-index.xml` },
                { label: 'Robots Policy', url: `${baseUrl}/robots.txt` }
              ].map((ep) => (
                <div
                  key={ep.label}
                  className="flex items-center justify-between gap-2 bg-[#FAFAFA] border border-black/[0.06] rounded-lg px-3 py-2 text-sm"
                >
                  <span className="font-mono text-[#0D0D0F] truncate">{ep.url}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(ep.url);
                        setStatusMsg({ ok: true, text: `Copied ${ep.label} to clipboard.` });
                      } catch {
                        // ignore clipboard errors
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0D7A5F] hover:underline shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              ))}
            </div>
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
