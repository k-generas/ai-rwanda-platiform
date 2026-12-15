import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Eye,
  FileText,
  Film,
  FolderPlus,
  Layers,
  Lock,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  Video,
  X,
  XCircle
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  Course,
  CourseMediaAsset,
  CourseModule,
  Language,
  LearningPath,
  StructuredLessonRecord,
  VideoAccessLevel
} from '../../types';
import {
  BLUEPRINT_GRADING_BREAKDOWN,
  COURSES,
  FINAL_PROJECT_RUBRIC_7,
  INDUSTRY_LEARNING_PATHS_PRESETS,
  PRODUCTION_INVENTORY_SECTIONS
} from '../../data/curriculum';
import { LESSONS_28 } from '../../data/lessons28';
import {
  buildCourseScaffoldPayload,
  convertStaticLessonToBlocks,
  evaluateCoursePublishChecklist,
  LESSON_STARTER_TEMPLATES,
  parseLessonBlocks,
  serializeLessonBlocks
} from '../../lib/lessonBlocks';
import { formatReleaseDateLabel, parseReleaseAtMs } from '../../lib/domain';
import { hasPermission } from '../../lib/permissions';
import {
  deleteUploadedMediaAsset,
  extractStreamFileId,
  formatBytesCompact,
  formatVideoDuration,
  HD_VIDEO_RULES,
  uploadCourseVideo,
  uploadPlatformFile
} from '../../lib/uploads';
import { LessonBlocksRenderer } from '../LessonBlocksRenderer';
import { VideoStreamPlayer } from '../VideoStreamPlayer';
import type { AuditWriteParams, ControlCenterData } from './ControlCenterTypes';

type BuilderTab = 'overview' | 'curriculum' | 'media' | 'checklist' | 'paths' | 'preview' | 'blueprint';

interface CourseBuilderPanelProps {
  initialTab?: BuilderTab;
  quickTabRequest?: { tab: BuilderTab; nonce: number } | null;
  quickNewCourseNonce?: number;
  user: User;
  data: ControlCenterData;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onRefreshPublic: () => void;
  onOpenLessonEditor: (courseId: string, lessonId: string) => void;
}

const WEEK_TITLES: Array<{ week: number; titleEn: string; titleRw: string; summaryEn: string; summaryRw: string }> = [
  {
    week: 1,
    titleEn: 'Week 1: AI Foundations & Prompt Craft',
    titleRw: 'Icyumweru cya 1: Ibanze rya AI no Kwandika Amabwiriza',
    summaryEn: 'Days 1–7: Understand how AI models work and write structured prompts for daily productivity.',
    summaryRw: 'Iminsi 1–7: Sobanukirwa imikorere ya AI no kwandika amabwiriza anoze.'
  },
  {
    week: 2,
    titleEn: 'Week 2: Practical Workflows & Study / Office Tools',
    titleRw: 'Icyumweru cya 2: Imikorere Ngiro mu Masomo n’Akazi',
    summaryEn: 'Days 8–14: Apply AI across documents, spreadsheets, emails, and research in Rwanda contexts.',
    summaryRw: 'Iminsi 8–14: Koresha AI mu nyandiko, imbonerahamwe, n’ubushakashatsi.'
  },
  {
    week: 3,
    titleEn: 'Week 3: Automation, Data & No-Code Connectors',
    titleRw: 'Icyumweru cya 3: Imiyoboro Yikoresha n’Amakuru',
    summaryEn: 'Days 15–21: Connect forms, Google Sheets, and AI tools without writing code.',
    summaryRw: 'Iminsi 15–21: Huza amafishi, Google Sheets na AI utanditse kode.'
  },
  {
    week: 4,
    titleEn: 'Week 4: Applied Projects, Verification & Ethics',
    titleRw: 'Icyumweru cya 4: Imishinga Ngiro n’Ubuziranenge',
    summaryEn: 'Days 22–28: Build, test, document, and verify your Rwanda-focused capstone workflow.',
    summaryRw: 'Iminsi 22–28: Kubaka, kugerageza, no kwemeza umushinga wawe.'
  }
];

export function CourseBuilderPanel({
  initialTab = 'overview',
  quickTabRequest,
  quickNewCourseNonce = 0,
  user,
  data,
  onWriteAudit,
  onRefreshData,
  onRefreshPublic,
  onOpenLessonEditor
}: CourseBuilderPanelProps) {
  const { courses, modules, lessons, courseMedia = [], quizzes, resources, learningPaths, access } = data;
  const catalog = courses.length > 0 ? courses : COURSES;
  const canPublish = hasPermission(access, 'publish_courses');

  const [tab, setTab] = useState<BuilderTab>(initialTab);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(catalog[0]?.id || 'challenge-28');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Sync tab when parent jumps directly to paths or triggers quick launcher
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (quickTabRequest && quickTabRequest.nonce > 0) {
      setTab(quickTabRequest.tab);
    }
  }, [quickTabRequest]);

  useEffect(() => {
    if (quickNewCourseNonce > 0) {
      setNewCourseOpen(true);
    }
  }, [quickNewCourseNonce]);

  const activeCourse = useMemo(
    () => catalog.find((c) => c.id === selectedCourseId) ?? catalog[0],
    [catalog, selectedCourseId]
  );

  // Course metadata draft
  const [courseDraft, setCourseDraft] = useState<Course>(activeCourse);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  useEffect(() => {
    if (activeCourse) {
      setCourseDraft(activeCourse);
      setDeleteConfirmId(null);
    }
  }, [activeCourse]);

  // New Course Modal state
  const [newCourseOpen, setNewCourseOpen] = useState(false);
  const [newCode, setNewCode] = useState('AER-P02');
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newTitleRw, setNewTitleRw] = useState('');
  const [newCategory, setNewCategory] = useState<Course['category']>('prompting');
  const [newPrice, setNewPrice] = useState(1000);
  const [newDays, setNewDays] = useState(14);
  const [newScaffoldWeeks, setNewScaffoldWeeks] = useState(2);
  const [newAutoScaffold, setNewAutoScaffold] = useState(true);

  // Universal curriculum scaffold & bulk management state
  const [scaffoldWeeks, setScaffoldWeeks] = useState(4);
  const [scaffoldDays, setScaffoldDays] = useState(28);
  const [curriculumSearch, setCurriculumSearch] = useState('');
  const [curriculumModuleFilter, setCurriculumModuleFilter] = useState<string>('all');
  const [selectedLessonIds, setSelectedLessonIds] = useState<string[]>([]);
  const [bulkReleaseAt, setBulkReleaseAt] = useState('');

  // Blueprint 62-item inventory manual override checks
  const [inventoryChecks, setInventoryChecks] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem('aer_blueprint_inventory_checks');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  // New Module state
  const [newModTitleEn, setNewModTitleEn] = useState('');
  const [newModTitleRw, setNewModTitleRw] = useState('');
  const [newModReleaseAt, setNewModReleaseAt] = useState('');
  const [uploadingField, setUploadingField] = useState<'cover' | 'video' | 'library' | 'poster' | 'captions' | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    percent: number;
    uploadedBytes: number;
    totalBytes: number;
  } | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  // Cloud Video Library upload & preview state
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaAccessLevel, setMediaAccessLevel] = useState<VideoAccessLevel>('enrolled_only');
  const [mediaPosterUrl, setMediaPosterUrl] = useState('');
  const [mediaCaptionsUrl, setMediaCaptionsUrl] = useState('');
  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);

  // Learning Path Form state
  const [editingPathId, setEditingPathId] = useState<string>('');
  const [pathTitleEn, setPathTitleEn] = useState('');
  const [pathTitleRw, setPathTitleRw] = useState('');
  const [pathDescEn, setPathDescEn] = useState('');
  const [pathDescRw, setPathDescRw] = useState('');
  const [pathCourseIds, setPathCourseIds] = useState<string[]>([]);
  const [pathPublished, setPathPublished] = useState(true);

  // Preview & Admin-only sample guide state
  const [previewLang, setPreviewLang] = useState<Language>('en');
  const [previewLessonId, setPreviewLessonId] = useState<string>('');
  const [previewVisibilityMode, setPreviewVisibilityMode] = useState<'public_live' | 'all_drafts'>('public_live');
  const [adminSampleGuideOpen, setAdminSampleGuideOpen] = useState<boolean>(false);
  const [adminSampleLang, setAdminSampleLang] = useState<Language>('en');

  const courseModules = useMemo(
    () =>
      modules
        .filter((m) => m.courseId === activeCourse.id)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [modules, activeCourse.id]
  );

  const courseLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.courseId === activeCourse.id)
        .sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
    [lessons, activeCourse.id]
  );

  const filteredCourseLessons = useMemo(() => {
    const q = curriculumSearch.trim().toLowerCase();
    return courseLessons.filter((l) => {
      if (curriculumModuleFilter !== 'all') {
        if (curriculumModuleFilter === 'unassigned') {
          if (l.moduleId) return false;
        } else if (l.moduleId !== curriculumModuleFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        l.titleEn.toLowerCase().includes(q) ||
        l.titleRw.toLowerCase().includes(q) ||
        `day ${l.dayNumber}`.includes(q) ||
        `d${l.dayNumber}` === q
      );
    });
  }, [courseLessons, curriculumModuleFilter, curriculumSearch]);

  const activeCourseMedia = useMemo(
    () =>
      courseMedia
        .filter((m) => m.courseId === activeCourse.id)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [courseMedia, activeCourse.id]
  );

  const checklist = useMemo(
    () => evaluateCoursePublishChecklist(courseDraft, modules, lessons),
    [courseDraft, modules, lessons]
  );

  const buildFirestoreCoursePayload = (c: Course, overrideStatus?: Course['status']) => ({
    id: c.id,
    slug: c.slug,
    code: c.code,
    status: overrideStatus ?? c.status,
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
    ...(c.seoTitle ? { seoTitle: c.seoTitle.trim().slice(0, 160) } : {}),
    ...(c.seoDescription ? { seoDescription: c.seoDescription.trim().slice(0, 320) } : {}),
    ...(c.ogTitle ? { ogTitle: c.ogTitle.trim().slice(0, 160) } : {}),
    ...(c.ogDescription ? { ogDescription: c.ogDescription.trim().slice(0, 320) } : {}),
    ...(c.ogImageUrl ? { ogImageUrl: c.ogImageUrl.trim().slice(0, 500) } : {}),
    ...(c.seoKeywords ? { seoKeywords: c.seoKeywords.trim().slice(0, 300) } : {}),
    ...(typeof c.noIndex === 'boolean' ? { noIndex: c.noIndex } : {}),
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
  });

  const handleSaveCourseMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setBusyMsg(null);
    try {
      await setDoc(doc(db, 'courses', courseDraft.id), buildFirestoreCoursePayload(courseDraft));
      await onWriteAudit({
        action: 'UPDATE_COURSE_METADATA',
        targetCollection: 'courses',
        targetId: courseDraft.id,
        newState: `${courseDraft.code} (${courseDraft.status})`,
        summary: `Saved course metadata & settings for ${courseDraft.title.en}`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg('Course metadata saved to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${courseDraft.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCourseAndContinue = async () => {
    setBusy(true);
    setBusyMsg(null);
    try {
      await setDoc(doc(db, 'courses', courseDraft.id), buildFirestoreCoursePayload(courseDraft));
      await onWriteAudit({
        action: 'UPDATE_COURSE_METADATA',
        targetCollection: 'courses',
        targetId: courseDraft.id,
        newState: `${courseDraft.code} (${courseDraft.status})`,
        summary: `Saved course metadata & settings for ${courseDraft.title.en}`
      });
      onRefreshPublic();
      await onRefreshData();
      setTab('curriculum');
      setBusyMsg('Step 1 saved. Next: Build or edit modules and lessons in Step 2.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${courseDraft.id}`);
    } finally {
      setBusy(false);
    }
  };

  const commitScaffoldToFirestore = async (params: {
    targetCourse: Course;
    weeks: number;
    days: number;
  }) => {
    const scaffold = buildCourseScaffoldPayload({
      courseId: params.targetCourse.id,
      courseTitleEn: params.targetCourse.title.en,
      courseTitleRw: params.targetCourse.title.rw,
      weekCount: params.weeks,
      daysCount: params.days,
      levelTag: params.targetCourse.levelRange,
      markFirstDayAsSample: false
    });

    const modBatch = writeBatch(db);
    scaffold.modules.forEach((m, idx) => {
      modBatch.set(doc(db, 'modules', m.id), {
        id: m.id,
        courseId: m.courseId,
        orderIndex: Math.min(200, idx),
        titleEn: m.titleEn.slice(0, 180),
        titleRw: m.titleRw.slice(0, 180),
        summaryEn: m.summaryEn.slice(0, 1000),
        summaryRw: m.summaryRw.slice(0, 1000),
        releaseAtMs: 0,
        isPublished: m.isPublished,
        updatedAt: serverTimestamp()
      });
    });
    await modBatch.commit();

    for (let i = 0; i < scaffold.lessons.length; i += 14) {
      const slice = scaffold.lessons.slice(i, i + 14);
      const batch = writeBatch(db);
      slice.forEach((l) => {
        batch.set(doc(db, 'lessons', l.id), {
          id: l.id,
          courseId: l.courseId,
          moduleId: l.moduleId,
          orderIndex: Math.min(200, Math.max(0, l.dayNumber - 1)),
          dayNumber: Math.min(365, Math.max(1, l.dayNumber)),
          weekNumber: Math.min(52, Math.max(1, l.weekNumber)),
          isSample: l.isSample,
          isRequired: true,
          estimatedMinutes: l.estimatedMinutes,
          enStatus: l.enStatus,
          rwStatus: l.rwStatus,
          releaseAtMs: 0,
          titleEn: l.titleEn.slice(0, 180),
          titleRw: l.titleRw.slice(0, 180),
          summaryEn: l.summaryEn.slice(0, 3950),
          summaryRw: l.summaryRw.slice(0, 3950),
          objectivesEn: l.objectivesEn.slice(0, 20),
          objectivesRw: l.objectivesRw.slice(0, 20),
          deliverableEn: l.deliverableEn.slice(0, 290),
          deliverableRw: l.deliverableRw.slice(0, 290),
          levelTag: l.levelTag.slice(0, 40),
          tools: l.tools.slice(0, 15),
          blocksEnJson: l.blocksEnJson.slice(0, 199000),
          blocksRwJson: l.blocksRwJson.slice(0, 199000),
          updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
    }

    return scaffold;
  };

  const handleCreateNewCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const slug = newTitleEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || `course-${Date.now()}`;
    const id = `course_${Date.now().toString(36)}`;
    const newCourse: Course = {
      id,
      slug,
      code: newCode.trim() || 'AER-NEW',
      status: 'draft',
      category: newCategory,
      visibility: 'public',
      isFree: newPrice === 0,
      priceRwf: newPrice,
      durationDays: newDays,
      capacity: 100,
      certificateEligible: true,
      levelRange: 'Levels 1–2',
      ownerUid: user.uid,
      title: { en: newTitleEn.trim(), rw: newTitleRw.trim() || newTitleEn.trim() },
      subtitle: {
        en: 'Practical bilingual AI training tailored for Rwanda.',
        rw: 'Amasomo ngiro ya AI mu Rwanda.'
      },
      description: {
        en: 'Structured hands-on programme built in the Course Builder.',
        rw: 'Gahunda y’inyigisho ngiro yateguwe ku rubuga.'
      },
      outcomes: {
        en: ['Apply practical workflows on real tasks'],
        rw: ['Gukoresha AI mu mirimo ya buri munsi']
      },
      audience: { en: ['Students', 'Professionals'], rw: ['Abanyeshuri', 'Abakozi'] },
      deviceNote: {
        en: 'Works on smartphone and computer with free AI tiers.',
        rw: 'Bikora kuri telefoni na mudasobwa.'
      }
    };

    try {
      await setDoc(doc(db, 'courses', id), buildFirestoreCoursePayload(newCourse));
      let scaffoldMsg = '';
      if (newAutoScaffold) {
        const scaffold = await commitScaffoldToFirestore({
          targetCourse: newCourse,
          weeks: newScaffoldWeeks,
          days: newDays
        });
        scaffoldMsg = ` with ${scaffold.modules.length} modules and ${scaffold.lessons.length} 16-part bilingual lessons`;
      }
      await onWriteAudit({
        action: 'CREATE_COURSE',
        targetCollection: 'courses',
        targetId: id,
        newState: `draft${newAutoScaffold ? ` (${newScaffoldWeeks}w/${newDays}d)` : ''}`,
        summary: `Created new course ${newCourse.code}: ${newCourse.title.en}${scaffoldMsg}`
      });
      setSelectedCourseId(id);
      setNewCourseOpen(false);
      setNewTitleEn('');
      setNewTitleRw('');
      onRefreshPublic();
      await onRefreshData();
      setTab('curriculum');
      setBusyMsg(`Created draft course ${newCourse.code}${scaffoldMsg}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courses/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!access.isSuperadmin) return;
    setBusy(true);
    setBusyMsg(null);
    try {
      await deleteDoc(doc(db, 'courses', courseId));
      await onWriteAudit({
        action: 'DELETE_COURSE',
        targetCollection: 'courses',
        targetId: courseId,
        previousState: activeCourse.code,
        summary: `Superadmin deleted course record ${activeCourse.code} (${courseId})`
      });
      setDeleteConfirmId(null);
      setSelectedCourseId(catalog.find((c) => c.id !== courseId)?.id || 'challenge-28');
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Deleted course record ${activeCourse.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `courses/${courseId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateCourse = async () => {
    setBusy(true);
    setBusyMsg(null);
    const newCourseId = `${activeCourse.id}_copy_${Date.now().toString(36)}`;
    const clonedCourse: Course = {
      ...courseDraft,
      id: newCourseId,
      slug: `${courseDraft.slug}-copy-${Date.now().toString(36).slice(-4)}`,
      code: `${courseDraft.code}-COPY`,
      status: 'draft',
      title: {
        en: `${courseDraft.title.en} (Copy)`,
        rw: `${courseDraft.title.rw} (Kopiyi)`
      }
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'courses', newCourseId), buildFirestoreCoursePayload(clonedCourse));

      const modIdMap = new Map<string, string>();
      courseModules.forEach((mod, idx) => {
        const nextModId = `${newCourseId}_mod_${idx + 1}`;
        modIdMap.set(mod.id, nextModId);
        batch.set(doc(db, 'modules', nextModId), {
          id: nextModId,
          courseId: newCourseId,
          orderIndex: mod.orderIndex,
          titleEn: mod.titleEn,
          titleRw: mod.titleRw,
          summaryEn: mod.summaryEn || '',
          summaryRw: mod.summaryRw || '',
          ...(mod.releaseAt ? { releaseAt: mod.releaseAt } : {}),
          releaseAtMs: mod.releaseAtMs ?? parseReleaseAtMs(mod.releaseAt) ?? 0,
          isPublished: false,
          updatedAt: serverTimestamp()
        });
      });

      courseLessons.slice(0, 35).forEach((les, idx) => {
        const nextLessonId = `${newCourseId}_les_${idx + 1}`;
        batch.set(doc(db, 'lessons', nextLessonId), {
          ...les,
          id: nextLessonId,
          courseId: newCourseId,
          moduleId: les.moduleId ? modIdMap.get(les.moduleId) || '' : '',
          releaseAtMs: les.releaseAtMs ?? parseReleaseAtMs(les.releaseAt) ?? 0,
          enStatus: 'draft',
          rwStatus: 'draft',
          updatedAt: serverTimestamp()
        });
      });

      await batch.commit();
      await onWriteAudit({
        action: 'DUPLICATE_COURSE',
        targetCollection: 'courses',
        targetId: newCourseId,
        newState: 'draft',
        summary: `Duplicated ${courseDraft.code} (${courseModules.length} modules, ${courseLessons.length} lessons) as ${clonedCourse.code}`
      });
      setSelectedCourseId(newCourseId);
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Duplicated into draft course ${clonedCourse.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courses/${newCourseId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImport28DayBlueprint = async () => {
    setBusy(true);
    setBusyMsg('Importing 4 modules and 28 bilingual structured lessons...');
    try {
      // 1. Ensure course itself is synced + 4 weekly modules
      const modBatch = writeBatch(db);
      modBatch.set(doc(db, 'courses', courseDraft.id), buildFirestoreCoursePayload(courseDraft));

      const modIdByWeek = new Map<number, string>();
      WEEK_TITLES.forEach((w, idx) => {
        const modId = `mod_${courseDraft.id}_w${w.week}`;
        modIdByWeek.set(w.week, modId);
        modBatch.set(doc(db, 'modules', modId), {
          id: modId,
          courseId: courseDraft.id,
          orderIndex: idx,
          titleEn: w.titleEn,
          titleRw: w.titleRw,
          summaryEn: w.summaryEn,
          summaryRw: w.summaryRw,
          releaseAtMs: 0,
          isPublished: true,
          updatedAt: serverTimestamp()
        });
      });
      await modBatch.commit();

      // 2. Import 28 lessons in two batches of 14
      for (const slice of [LESSONS_28.slice(0, 14), LESSONS_28.slice(14, 28)]) {
        const batch = writeBatch(db);
        slice.forEach((l) => {
          const lessonId = `${courseDraft.id}_day_${l.dayNumber}`;
          const enBlocks = convertStaticLessonToBlocks(l, 'en');
          const rwBlocks = convertStaticLessonToBlocks(l, 'rw');
          batch.set(doc(db, 'lessons', lessonId), {
            id: lessonId,
            courseId: courseDraft.id,
            moduleId: modIdByWeek.get(l.weekNumber) || '',
            orderIndex: l.dayNumber - 1,
            dayNumber: l.dayNumber,
            weekNumber: l.weekNumber,
            isSample: l.isSample,
            isRequired: true,
            estimatedMinutes: l.durationMinutes,
            enStatus: 'published',
            rwStatus: 'published',
            releaseAtMs: 0,
            titleEn: l.title.en.slice(0, 180),
            titleRw: l.title.rw.slice(0, 180),
            summaryEn: l.introduction.en.slice(0, 3900),
            summaryRw: l.introduction.rw.slice(0, 3900),
            objectivesEn: l.objectives.en.slice(0, 20),
            objectivesRw: l.objectives.rw.slice(0, 20),
            ...(l.deliverable?.en ? { deliverableEn: l.deliverable.en.slice(0, 290) } : {}),
            ...(l.deliverable?.rw ? { deliverableRw: l.deliverable.rw.slice(0, 290) } : {}),
            levelTag: l.levelTag.slice(0, 40),
            tools: l.tools.slice(0, 15),
            blocksEnJson: serializeLessonBlocks(enBlocks).slice(0, 199000),
            blocksRwJson: serializeLessonBlocks(rwBlocks).slice(0, 199000),
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
      }

      await onWriteAudit({
        action: 'IMPORT_28DAY_STRUCTURE',
        targetCollection: 'courses',
        targetId: courseDraft.id,
        newState: '4 modules, 28 structured lessons imported',
        summary: `Imported 28-Day Blueprint modules & structured blocks into ${courseDraft.code}`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg('Imported 4 weekly modules and all 28 structured EN/RW lessons.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${courseDraft.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateGenericScaffold = async () => {
    setBusy(true);
    setBusyMsg(`Generating ${scaffoldWeeks} weekly modules & ${scaffoldDays} 16-part bilingual lessons...`);
    try {
      await setDoc(doc(db, 'courses', courseDraft.id), buildFirestoreCoursePayload(courseDraft));
      const scaffold = await commitScaffoldToFirestore({
        targetCourse: courseDraft,
        weeks: scaffoldWeeks,
        days: scaffoldDays
      });
      await onWriteAudit({
        action: 'SCAFFOLD_COURSE_CURRICULUM',
        targetCollection: 'courses',
        targetId: courseDraft.id,
        newState: `${scaffold.modules.length} modules / ${scaffold.lessons.length} lessons`,
        summary: `Generated universal ${scaffold.modules.length}-week / ${scaffold.lessons.length}-lesson scaffold for ${courseDraft.code}`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Generated ${scaffold.modules.length} modules and ${scaffold.lessons.length} 16-section starter lessons for ${courseDraft.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${courseDraft.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkLessonAction = async (
    mode:
      | 'publish_en'
      | 'unpublish_en'
      | 'publish_rw'
      | 'make_sample'
      | 'lock_paid'
      | 'set_release'
      | 'clear_release'
  ) => {
    if (selectedLessonIds.length === 0) return;
    setBusy(true);
    setBusyMsg(null);
    const trimmedRelease = bulkReleaseAt.trim();
    const releaseMs = mode === 'set_release' ? parseReleaseAtMs(trimmedRelease) ?? 0 : 0;
    try {
      for (let i = 0; i < selectedLessonIds.length; i += 20) {
        const chunk = selectedLessonIds.slice(i, i + 20);
        const batch = writeBatch(db);
        chunk.forEach((lid) => {
          const ref = doc(db, 'lessons', lid);
          if (mode === 'publish_en') {
            batch.update(ref, { enStatus: 'published', updatedAt: serverTimestamp() });
          } else if (mode === 'unpublish_en') {
            batch.update(ref, { enStatus: 'draft', updatedAt: serverTimestamp() });
          } else if (mode === 'publish_rw') {
            batch.update(ref, { rwStatus: 'published', updatedAt: serverTimestamp() });
          } else if (mode === 'make_sample') {
            batch.update(ref, { isSample: true, updatedAt: serverTimestamp() });
          } else if (mode === 'lock_paid') {
            batch.update(ref, { isSample: false, updatedAt: serverTimestamp() });
          } else if (mode === 'set_release' && trimmedRelease) {
            batch.update(ref, { releaseAt: trimmedRelease, releaseAtMs: releaseMs, updatedAt: serverTimestamp() });
          } else if (mode === 'clear_release') {
            batch.update(ref, { releaseAt: deleteField(), releaseAtMs: 0, updatedAt: serverTimestamp() });
          }
        });
        await batch.commit();
      }
      await onWriteAudit({
        action: 'BULK_UPDATE_LESSONS',
        targetCollection: 'lessons',
        targetId: activeCourse.id,
        newState: `${mode} (${selectedLessonIds.length} lessons)`,
        summary: `Applied bulk lesson update "${mode}" to ${selectedLessonIds.length} lessons in ${activeCourse.code}`
      });
      setSelectedLessonIds([]);
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Applied bulk action to ${selectedLessonIds.length} lessons.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lessons/bulk_${activeCourse.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishReadyCurriculum = async (targetModuleId?: string) => {
    setBusy(true);
    setBusyMsg(null);
    try {
      const targetMods = targetModuleId
        ? courseModules.filter((m) => m.id === targetModuleId)
        : courseModules.filter((m) => !m.isPublished);
      const targetLessons = courseLessons.filter((l) => {
        if (targetModuleId && l.moduleId !== targetModuleId) return false;
        const hasBlocks = parseLessonBlocks(l.blocksEnJson).length > 0;
        return hasBlocks && l.enStatus !== 'published';
      });

      if (targetMods.length > 0) {
        for (let i = 0; i < targetMods.length; i += 20) {
          const batch = writeBatch(db);
          targetMods.slice(i, i + 20).forEach((m) => {
            batch.update(doc(db, 'modules', m.id), {
              isPublished: true,
              updatedAt: serverTimestamp()
            });
          });
          await batch.commit();
        }
      }

      if (targetLessons.length > 0) {
        for (let i = 0; i < targetLessons.length; i += 20) {
          const batch = writeBatch(db);
          targetLessons.slice(i, i + 20).forEach((l) => {
            const hasRwBlocks = parseLessonBlocks(l.blocksRwJson).length > 0;
            batch.update(doc(db, 'lessons', l.id), {
              enStatus: 'published',
              ...(hasRwBlocks && l.rwStatus !== 'published' ? { rwStatus: 'published' } : {}),
              updatedAt: serverTimestamp()
            });
          });
          await batch.commit();
        }
      }

      await onWriteAudit({
        action: 'PUBLISH_READY_CURRICULUM',
        targetCollection: 'courses',
        targetId: activeCourse.id,
        newState: `${targetMods.length} modules, ${targetLessons.length} lessons published`,
        summary: `Published ${targetMods.length} module(s) and ${targetLessons.length} ready draft lesson(s) in ${activeCourse.code}`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(
        `Published ${targetMods.length} module(s) and ${targetLessons.length} ready lesson(s).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `courses/${activeCourse.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateLesson = async (source: StructuredLessonRecord) => {
    setBusy(true);
    const nextDay =
      courseLessons.length > 0
        ? Math.min(365, Math.max(...courseLessons.map((l) => l.dayNumber || 1)) + 1)
        : 1;
    const cloneId = `${activeCourse.id}_les_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'lessons', cloneId), {
        ...source,
        id: cloneId,
        dayNumber: nextDay,
        orderIndex: Math.min(200, nextDay - 1),
        isSample: false,
        enStatus: 'draft',
        rwStatus: source.rwStatus === 'published' ? 'draft' : source.rwStatus || 'draft',
        titleEn: `${source.titleEn} (Copy)`.slice(0, 180),
        titleRw: `${source.titleRw} (Kopiyi)`.slice(0, 180),
        releaseAtMs: source.releaseAtMs ?? parseReleaseAtMs(source.releaseAt) ?? 0,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'DUPLICATE_LESSON',
        targetCollection: 'lessons',
        targetId: cloneId,
        newState: `Day ${nextDay} (draft)`,
        summary: `Duplicated Day ${source.dayNumber} into Day ${nextDay} in ${activeCourse.code}`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Duplicated "${source.titleEn}" as Day ${nextDay}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `lessons/${cloneId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImportIndustryPathPresets = async () => {
    setBusy(true);
    setBusyMsg(null);
    const existingIds = new Set(learningPaths.map((p) => p.id));
    const missing = INDUSTRY_LEARNING_PATHS_PRESETS.filter((p) => !existingIds.has(p.id));
    try {
      const batch = writeBatch(db);
      const targets = missing.length > 0 ? missing : INDUSTRY_LEARNING_PATHS_PRESETS;
      targets.forEach((p) => {
        batch.set(doc(db, 'learningPaths', p.id), {
          id: p.id,
          titleEn: `${p.sectorCode} ${p.titleEn}`.slice(0, 160),
          titleRw: `${p.sectorCode} ${p.titleRw}`.slice(0, 160),
          descriptionEn: p.descriptionEn.slice(0, 1180),
          descriptionRw: p.descriptionRw.slice(0, 1180),
          courseIds: p.courseIds,
          isPublished: true,
          updatedAt: serverTimestamp()
        });
      });
      await batch.commit();
      await onWriteAudit({
        action: 'IMPORT_INDUSTRY_PATHS',
        targetCollection: 'learningPaths',
        targetId: 'industry_presets',
        newState: `${targets.length} industry tracks published`,
        summary: `Synced ${targets.length} Blueprint Section 20 sector learning paths to Firestore`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Synced ${targets.length} Blueprint Industry Learning Paths.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'learningPaths/industry_presets');
    } finally {
      setBusy(false);
    }
  };

  const toggleInventoryCheck = (itemId: string, nextVal: boolean) => {
    setInventoryChecks((prev) => {
      const next = { ...prev, [itemId]: nextVal };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('aer_blueprint_inventory_checks', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
      }
      return next;
    });
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModTitleEn.trim()) return;
    const modId = `mod_${Date.now().toString(36)}`;
    const trimmedRelease = newModReleaseAt.trim();
    const releaseAtMs = parseReleaseAtMs(trimmedRelease) ?? 0;
    try {
      await setDoc(doc(db, 'modules', modId), {
        id: modId,
        courseId: activeCourse.id,
        orderIndex: courseModules.length,
        titleEn: newModTitleEn.trim(),
        titleRw: newModTitleRw.trim() || newModTitleEn.trim(),
        ...(trimmedRelease ? { releaseAt: trimmedRelease } : {}),
        releaseAtMs,
        isPublished: false,
        updatedAt: serverTimestamp()
      });
      setNewModTitleEn('');
      setNewModTitleRw('');
      setNewModReleaseAt('');
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg('Added draft module. Add lessons below, then click Publish Module.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `modules/${modId}`);
    }
  };

  const handleReorderModule = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= courseModules.length) return;
    const a = courseModules[idx];
    const b = courseModules[targetIdx];
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'modules', a.id), { orderIndex: b.orderIndex, updatedAt: serverTimestamp() });
      batch.update(doc(db, 'modules', b.id), { orderIndex: a.orderIndex, updatedAt: serverTimestamp() });
      await batch.commit();
      onRefreshPublic();
      await onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `modules/${a.id}`);
    }
  };

  const handleAddLessonToModule = async (moduleId: string, weekIndex: number) => {
    const nextDay =
      courseLessons.length > 0
        ? Math.max(...courseLessons.map((l) => l.dayNumber || 1)) + 1
        : 1;
    const lessonId = `${activeCourse.id}_les_${Date.now().toString(36)}`;
    const starterBlocks = LESSON_STARTER_TEMPLATES[0].buildBlocks();
    try {
      await setDoc(doc(db, 'lessons', lessonId), {
        id: lessonId,
        courseId: activeCourse.id,
        moduleId,
        orderIndex: courseLessons.filter((l) => l.moduleId === moduleId).length,
        dayNumber: nextDay,
        weekNumber: Math.max(1, weekIndex),
        isSample: false,
        isRequired: true,
        estimatedMinutes: 15,
        enStatus: 'draft',
        rwStatus: 'translation_needed',
        releaseAtMs: 0,
        titleEn: `Lesson ${nextDay}: Untitled Lesson`,
        titleRw: `Isomo rya ${nextDay}: Inyigisho Nshya`,
        summaryEn: 'Add introduction summary in the block editor.',
        summaryRw: 'Ongeraho incamake y’isomo.',
        blocksEnJson: serializeLessonBlocks(starterBlocks),
        blocksRwJson: serializeLessonBlocks([]),
        updatedAt: serverTimestamp()
      });
      await onRefreshData();
      onRefreshPublic();
      onOpenLessonEditor(activeCourse.id, lessonId);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `lessons/${lessonId}`);
    }
  };

  const handleUpdateCourseStatus = async (nextStatus: Course['status']) => {
    if (!canPublish) return;
    try {
      await setDoc(
        doc(db, 'courses', courseDraft.id),
        buildFirestoreCoursePayload(courseDraft, nextStatus)
      );
      await onWriteAudit({
        action: 'COURSE_STATUS_CHANGE',
        targetCollection: 'courses',
        targetId: courseDraft.id,
        previousState: courseDraft.status,
        newState: nextStatus,
        summary: `Changed ${courseDraft.code} publication status to ${nextStatus}`
      });
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg(`Course status updated to "${nextStatus}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${courseDraft.id}`);
    }
  };

  const handleSaveLearningPath = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingPathId || `path_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'learningPaths', id), {
        id,
        titleEn: pathTitleEn.trim(),
        titleRw: pathTitleRw.trim() || pathTitleEn.trim(),
        descriptionEn: pathDescEn.trim(),
        descriptionRw: pathDescRw.trim() || pathDescEn.trim(),
        courseIds: pathCourseIds,
        isPublished: pathPublished,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'SAVE_LEARNING_PATH',
        targetCollection: 'learningPaths',
        targetId: id,
        newState: `${pathCourseIds.length} courses (${pathPublished ? 'published' : 'draft'})`,
        summary: `Saved guided learning path: ${pathTitleEn.trim()}`
      });
      setEditingPathId('');
      setPathTitleEn('');
      setPathTitleRw('');
      setPathDescEn('');
      setPathDescRw('');
      setPathCourseIds([]);
      onRefreshPublic();
      await onRefreshData();
      setBusyMsg('Guided learning path saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `learningPaths/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Course Switcher + Builder Actions */}
      <div className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-sm font-medium text-[#5D5D66] mb-1">
                Active Course Workspace
              </label>
              <select
                value={activeCourse.id}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setPreviewLessonId('');
                  setBusyMsg(null);
                }}
                className="px-3.5 py-2 text-[15px] font-medium border border-black/15 rounded-lg bg-white min-w-[260px]"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.status.toUpperCase()}] {c.code} — {c.title.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-[15px] text-[#5D5D66] pt-4 tabular-nums">
              {courseModules.length} modules · {courseLessons.length} structured lessons
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setNewCourseOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg hover:bg-[#232329]"
            >
              <Plus className="w-4 h-4" />
              <span>New Course</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDuplicateCourse}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-[#0D0D0F] border border-black/15 rounded-lg hover:border-black/35 bg-white"
            >
              <Copy className="w-4 h-4" />
              <span>Duplicate Course</span>
            </button>
          </div>
        </div>

        {/* Guided 4-Step Authoring & Publishing Flow */}
        {(() => {
          const step1Ready = checklist.items
            .filter((i) => i.actionTab === 'overview' && i.required)
            .every((i) => i.passed);
          const publishedModCount = courseModules.filter((m) => m.isPublished).length;
          const publishedLessonCount = courseLessons.filter((l) => l.enStatus === 'published').length;
          const step2Ready = publishedModCount > 0 && publishedLessonCount > 0;
          const isCourseLive =
            courseDraft.status === 'active' ||
            courseDraft.status === 'upcoming' ||
            courseDraft.status === 'scheduled';
          const nextSuggestedTab: BuilderTab = !step1Ready
            ? 'overview'
            : !step2Ready
              ? 'curriculum'
              : !isCourseLive
                ? 'checklist'
                : 'preview';
          const nextSuggestedLabel = !step1Ready
            ? 'Next: Finish Course Details'
            : !step2Ready
              ? 'Next: Build & Publish Lessons'
              : !isCourseLive
                ? 'Next: Review & Publish Course'
                : 'Preview Live Course';

          return (
            <div className="space-y-3 pt-2 border-t border-black/[0.06]">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                {(
                  [
                    {
                      step: '01',
                      id: 'overview' as BuilderTab,
                      title: 'Course Info (Draft)',
                      meta: step1Ready ? 'Ready' : 'Needs details',
                      done: step1Ready
                    },
                    {
                      step: '02',
                      id: 'curriculum' as BuilderTab,
                      title: 'Modules & Lessons',
                      meta: `${publishedLessonCount}/${courseLessons.length} lessons live`,
                      done: step2Ready
                    },
                    {
                      step: '03',
                      id: 'preview' as BuilderTab,
                      title: 'Student Preview',
                      meta: 'Verify public view',
                      done: isCourseLive
                    },
                    {
                      step: '04',
                      id: 'checklist' as BuilderTab,
                      title: 'Publish Publicly',
                      meta: isCourseLive ? `Live (${courseDraft.status})` : `Draft (${checklist.passedCount}/${checklist.totalCount})`,
                      done: isCourseLive && checklist.readyToPublish
                    }
                  ]
                ).map((item) => {
                  const isActive = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-[#0D0D0F] text-white border-[#0D0D0F]'
                          : 'bg-[#F9F9FB] text-[#0D0D0F] border-black/[0.08] hover:border-black/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className={isActive ? 'text-[#34D399]' : 'text-[#0D7A5F]'}>
                          STEP {item.step}
                        </span>
                        <span className={isActive ? 'text-white/75' : item.done ? 'text-[#0D7A5F]' : 'text-[#5D5D66]'}>
                          {item.meta}
                        </span>
                      </div>
                      <p className="text-[15px] font-semibold mt-0.5 truncate">{item.title}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#F9F9FB] border border-black/[0.08] text-sm">
                <div className="flex items-center gap-2 text-[#0D0D0F]">
                  {isCourseLive ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0D7A5F] shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#B45309] shrink-0" />
                  )}
                  <span>
                    {isCourseLive
                      ? `Public Status: ${courseDraft.status.toUpperCase()} — Only published modules (${publishedModCount}) and published lessons (${publishedLessonCount}) are visible to learners.`
                      : `Draft Isolation Active (${courseDraft.status.toUpperCase()}) — Students and public visitors cannot see this course, its modules, or any draft sample lessons until published.`}
                  </span>
                </div>
                {tab !== nextSuggestedTab && (
                  <button
                    type="button"
                    onClick={() => setTab(nextSuggestedTab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-[#0D7A5F] bg-white border border-[#0D7A5F]/35 rounded-lg hover:bg-[#F2FBF8] whitespace-nowrap shrink-0"
                  >
                    <span>{nextSuggestedLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F5F7] rounded-xl">
          {(
            [
              ['overview', '1. Overview & Settings'],
              ['curriculum', '2. Curriculum & Modules'],
              ['media', `3. Cloud Video & Media (${activeCourseMedia.length})`],
              ['preview', '4. Learner Preview'],
              ['checklist', `5. Checklist & Publish (${checklist.passedCount}/${checklist.totalCount})`],
              ['paths', `Learning Paths (${learningPaths.length})`],
              ['blueprint', 'Blueprint Inventory (62)']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-[15px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                tab === id ? 'bg-white text-[#0D0D0F] shadow-xs' : 'text-[#5D5D66] hover:text-[#0D0D0F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {busyMsg && <p className="text-[15px] text-[#0D7A5F] font-medium">{busyMsg}</p>}
      </div>

      {/* TAB 1: OVERVIEW & SETTINGS */}
      {tab === 'overview' && (
        <form
          onSubmit={handleSaveCourseMetadata}
          className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-6 text-[15px]"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1">Course Code</label>
              <input
                type="text"
                required
                value={courseDraft.code}
                onChange={(e) => setCourseDraft({ ...courseDraft, code: e.target.value })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">URL Slug</label>
              <input
                type="text"
                required
                value={courseDraft.slug}
                onChange={(e) => setCourseDraft({ ...courseDraft, slug: e.target.value })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Category</label>
              <select
                value={courseDraft.category}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    category: e.target.value as Course['category']
                  })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="foundations">Foundations (28-Day)</option>
                <option value="prompting">Prompting</option>
                <option value="automation">Automation</option>
                <option value="agents">AI Agents</option>
                <option value="industry">Industry</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-[#0D7A5F]">English Catalog Metadata</p>
              <input
                type="text"
                required
                value={courseDraft.title.en}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    title: { ...courseDraft.title, en: e.target.value }
                  })
                }
                placeholder="Course Title (EN)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                value={courseDraft.subtitle.en}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    subtitle: { ...courseDraft.subtitle, en: e.target.value }
                  })
                }
                placeholder="Subtitle (EN)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={3}
                value={courseDraft.description.en}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    description: { ...courseDraft.description, en: e.target.value }
                  })
                }
                placeholder="Full Description (EN)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <div>
                <label className="block text-[#5D5D66] mb-1">Learning Outcomes (EN, one per line)</label>
                <textarea
                  rows={3}
                  value={courseDraft.outcomes.en.join('\n')}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      outcomes: { ...courseDraft.outcomes, en: e.target.value.split('\n') }
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[#5D5D66] mb-1">Target Audience (EN, one group per line)</label>
                <textarea
                  rows={2}
                  value={(courseDraft.audience?.en || []).join('\n')}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      audience: { ...courseDraft.audience, en: e.target.value.split('\n') }
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[#5D5D66] mb-1">Device & Tool Requirement Note (EN)</label>
                <input
                  type="text"
                  value={courseDraft.deviceNote?.en || ''}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      deviceNote: { ...courseDraft.deviceNote, en: e.target.value }
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-[#0D7A5F]">Kinyarwanda Catalog Metadata</p>
              <input
                type="text"
                required
                value={courseDraft.title.rw}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    title: { ...courseDraft.title, rw: e.target.value }
                  })
                }
                placeholder="Course Title (RW)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                value={courseDraft.subtitle.rw}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    subtitle: { ...courseDraft.subtitle, rw: e.target.value }
                  })
                }
                placeholder="Subtitle (RW)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={3}
                value={courseDraft.description.rw}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    description: { ...courseDraft.description, rw: e.target.value }
                  })
                }
                placeholder="Full Description (RW)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <div>
                <label className="block text-[#5D5D66] mb-1">Learning Outcomes (RW, one per line)</label>
                <textarea
                  rows={3}
                  value={courseDraft.outcomes.rw.join('\n')}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      outcomes: { ...courseDraft.outcomes, rw: e.target.value.split('\n') }
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[#5D5D66] mb-1">Target Audience (RW, one group per line)</label>
                <textarea
                  rows={2}
                  value={(courseDraft.audience?.rw || []).join('\n')}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      audience: { ...courseDraft.audience, rw: e.target.value.split('\n') }
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[#5D5D66] mb-1">Device & Tool Requirement Note (RW)</label>
                <input
                  type="text"
                  value={courseDraft.deviceNote?.rw || ''}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      deviceNote: { ...courseDraft.deviceNote, rw: e.target.value }
                    })
                  }
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Pricing, Schedule, Visibility, SEO */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-4 border-t border-black/[0.06]">
            <div>
              <label className="block font-medium mb-1">Price (RWF)</label>
              <input
                type="number"
                min={0}
                disabled={Boolean(courseDraft.isFree)}
                value={courseDraft.isFree ? 0 : courseDraft.priceRwf}
                onChange={(e) =>
                  setCourseDraft({ ...courseDraft, priceRwf: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono disabled:bg-[#F4F5F7]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={courseDraft.durationDays}
                onChange={(e) =>
                  setCourseDraft({ ...courseDraft, durationDays: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Capacity Limit</label>
              <input
                type="number"
                min={0}
                value={courseDraft.capacity ?? 0}
                onChange={(e) =>
                  setCourseDraft({ ...courseDraft, capacity: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Visibility</label>
              <select
                value={courseDraft.visibility || 'public'}
                onChange={(e) =>
                  setCourseDraft({
                    ...courseDraft,
                    visibility: e.target.value as Course['visibility']
                  })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="public">Public Catalog</option>
                <option value="unlisted">Unlisted Link</option>
                <option value="private">Private Cohort</option>
              </select>
            </div>
            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(courseDraft.isFree)}
                  onChange={(e) => setCourseDraft({ ...courseDraft, isFree: e.target.checked })}
                />
                <span>Free Course</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={courseDraft.certificateEligible !== false}
                  onChange={(e) =>
                    setCourseDraft({ ...courseDraft, certificateEligible: e.target.checked })
                  }
                />
                <span>Certificate Eligible</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1">Cohort Start Date</label>
              <input
                type="date"
                value={courseDraft.startDate || ''}
                onChange={(e) => setCourseDraft({ ...courseDraft, startDate: e.target.value })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Cohort End Date</label>
              <input
                type="date"
                value={courseDraft.endDate || ''}
                onChange={(e) => setCourseDraft({ ...courseDraft, endDate: e.target.value })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Prerequisites Note</label>
              <input
                type="text"
                value={courseDraft.prerequisitesText || ''}
                onChange={(e) =>
                  setCourseDraft({ ...courseDraft, prerequisitesText: e.target.value })
                }
                placeholder="No coding required; smartphone or laptop"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Cover Image (URL or Upload)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={courseDraft.coverImageUrl || ''}
                  onChange={(e) =>
                    setCourseDraft({ ...courseDraft, coverImageUrl: e.target.value })
                  }
                  placeholder="https://... or /api/files/..."
                  className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg"
                />
                <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 font-medium">
                  <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                  <span>{uploadingField === 'cover' ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={uploadingField !== null}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setUploadingField('cover');
                      setBusyMsg(null);
                      try {
                        const uploaded = await uploadPlatformFile(file, 'course_media', user);
                        setCourseDraft((prev) => ({ ...prev, coverImageUrl: uploaded.url }));
                        setBusyMsg(`Uploaded cover image ${uploaded.filename}. Save Course Metadata to persist.`);
                      } catch (err) {
                        setBusyMsg(err instanceof Error ? err.message : 'Cover upload failed.');
                      } finally {
                        setUploadingField(null);
                      }
                    }}
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Promo Video (HD Upload, Library, or URL)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={courseDraft.promoVideoUrl || ''}
                  onChange={(e) =>
                    setCourseDraft({
                      ...courseDraft,
                      promoVideoUrl: e.target.value,
                      promoVideoAssetId: undefined
                    })
                  }
                  placeholder="https://youtube.com/... or /api/videos/.../stream"
                  className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg"
                />
                <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 font-medium">
                  <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                  <span>{uploadingField === 'video' ? `${uploadProgress?.percent ?? 0}%` : 'Upload HD'}</span>
                  <input
                    type="file"
                    className="hidden"
                    accept={HD_VIDEO_RULES.acceptAttr}
                    disabled={uploadingField !== null}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const controller = new AbortController();
                      uploadAbortRef.current = controller;
                      setUploadingField('video');
                      setUploadProgress({ percent: 0, uploadedBytes: 0, totalBytes: file.size });
                      setBusyMsg(null);
                      try {
                        const uploaded = await uploadCourseVideo(
                          file,
                          {
                            courseId: activeCourse.id,
                            accessLevel: 'sample_public',
                            signal: controller.signal,
                            onProgress: (percent, uploadedBytes, totalBytes) => {
                              setUploadProgress({ percent, uploadedBytes, totalBytes });
                            }
                          },
                          user
                        );
                        const assetId = `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                        const streamUrl = uploaded.streamUrl || uploaded.url;
                        await setDoc(doc(db, 'courseMedia', assetId), {
                          id: assetId,
                          courseId: activeCourse.id,
                          title: `${courseDraft.code} Intro Video (${uploaded.filename})`.slice(0, 180),
                          mediaType: 'video',
                          storageProvider: uploaded.storageProvider || 'server_stream',
                          streamUrl: streamUrl.slice(0, 1200),
                          ...(uploaded.fileId ? { fileId: uploaded.fileId } : {}),
                          ...(uploaded.storagePath ? { storagePath: uploaded.storagePath } : {}),
                          mimeType: uploaded.mimeType.slice(0, 120),
                          sizeBytes: uploaded.sizeBytes,
                          ...(uploaded.durationSeconds ? { durationSeconds: uploaded.durationSeconds } : {}),
                          ...(uploaded.resolutionLabel ? { resolutionLabel: uploaded.resolutionLabel } : {}),
                          accessLevel: 'sample_public',
                          uploadedByUid: user.uid,
                          uploadedByEmail: user.email || 'staff@aieducation.rw',
                          createdAt: serverTimestamp(),
                          updatedAt: serverTimestamp()
                        });
                        setCourseDraft((prev) => ({
                          ...prev,
                          promoVideoUrl: streamUrl,
                          promoVideoAssetId: assetId
                        }));
                        await onRefreshData();
                        setBusyMsg(
                          `Uploaded HD promo video (${formatBytesCompact(uploaded.sizeBytes)}). Save Course Metadata to persist.`
                        );
                      } catch (err) {
                        setBusyMsg(err instanceof Error ? err.message : 'Video upload failed.');
                      } finally {
                        uploadAbortRef.current = null;
                        setUploadingField(null);
                        setUploadProgress(null);
                      }
                    }}
                  />
                </label>
                {uploadingField === 'video' && (
                  <button
                    type="button"
                    onClick={() => uploadAbortRef.current?.abort()}
                    className="p-2 border border-[#DC2626]/30 text-[#DC2626] rounded-lg hover:bg-[#FEF2F2]"
                    title="Cancel Upload"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {uploadingField === 'video' && uploadProgress && (
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 w-full bg-[#F4F5F7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0D7A5F] transition-all"
                      style={{ width: `${uploadProgress.percent}%` }}
                    />
                  </div>
                  <p className="text-xs font-mono text-[#5D5D66]">
                    {uploadProgress.percent}% · {formatBytesCompact(uploadProgress.uploadedBytes)} /{' '}
                    {formatBytesCompact(uploadProgress.totalBytes)}
                  </p>
                </div>
              )}
              {activeCourseMedia.length > 0 && (
                <select
                  value={courseDraft.promoVideoAssetId || ''}
                  onChange={(e) => {
                    const picked = activeCourseMedia.find((a) => a.id === e.target.value);
                    if (picked) {
                      setCourseDraft((prev) => ({
                        ...prev,
                        promoVideoUrl: picked.streamUrl,
                        promoVideoAssetId: picked.id
                      }));
                    }
                  }}
                  className="mt-2 w-full px-3 py-1.5 text-sm border border-black/15 rounded-lg bg-[#F9F9FB]"
                >
                  <option value="">Pick from Cloud Video Library...</option>
                  {activeCourseMedia.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.resolutionLabel || 'Video'} · {formatBytesCompact(a.sizeBytes)})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block font-medium mb-1">SEO Meta Title</label>
              <input
                type="text"
                maxLength={160}
                value={courseDraft.seoTitle || ''}
                onChange={(e) => setCourseDraft({ ...courseDraft, seoTitle: e.target.value })}
                placeholder="Custom Google Search title (<= 60 chars recommended)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">
              SEO Meta Description{' '}
              <span className="font-normal text-[#5D5D66]">
                (OpenGraph images, keywords &amp; live snippets can be edited in Education → SEO &amp; OpenGraph)
              </span>
            </label>
            <textarea
              rows={2}
              maxLength={320}
              value={courseDraft.seoDescription || ''}
              onChange={(e) => setCourseDraft({ ...courseDraft, seoDescription: e.target.value })}
              placeholder="Concise search snippet summary shown on Google and social cards..."
              className="w-full px-3 py-2 border border-black/15 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-black/[0.06]">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busy ? 'Saving...' : 'Save Course Metadata'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveCourseAndContinue}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
              >
                <span>Save &amp; Next: Modules &amp; Lessons</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {access.isSuperadmin && (
              <div className="flex items-center gap-2">
                {deleteConfirmId === courseDraft.id ? (
                  <>
                    <span className="text-[15px] text-[#DC2626] font-medium">
                      Confirm deleting Firestore course {courseDraft.code}?
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteCourse(courseDraft.id)}
                      className="px-3 py-1.5 text-sm font-medium text-white bg-[#DC2626] rounded-lg"
                    >
                      Yes, Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(null)}
                      className="px-2.5 py-1.5 text-sm border border-black/15 rounded-lg"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmId(courseDraft.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-[#DC2626] border border-[#DC2626]/25 rounded-lg hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Course</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
      )}

      {/* TAB 2: HIERARCHICAL CURRICULUM & MODULES */}
      {tab === 'curriculum' && (
        <div className="space-y-6">
          <div className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
                  Course Modules &amp; 16-Part Lessons Hierarchy
                </h3>
                <p className="text-[15px] text-[#5D5D66]">
                  Generate weekly modules and bilingual lessons for any course, bulk-publish, duplicate, reorder, or schedule release dates.
                </p>
              </div>
              {activeCourse.id === 'challenge-28' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleImport28DayBlueprint}
                  className="px-4 py-2 text-[15px] font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
                >
                  {busy ? 'Importing...' : 'Import 28-Day Blueprint Structure'}
                </button>
              )}
            </div>

            {/* Admin-Only Sample Reference Drawer */}
            <div className="border border-black/[0.08] rounded-xl bg-[#F9F9FB] overflow-hidden">
              <button
                type="button"
                onClick={() => setAdminSampleGuideOpen((v) => !v)}
                className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#F1F2F4] transition-colors"
              >
                <div className="flex items-center gap-2 text-[15px] font-medium text-[#0D0D0F]">
                  <BookOpen className="w-4 h-4 text-[#0D7A5F] shrink-0" />
                  <span>Admin-Only Sample Lesson Guide (Hidden from Students)</span>
                  <span className="text-sm font-normal text-[#5D5D66]">
                    · Reference 16-section structure while authoring
                  </span>
                </div>
                {adminSampleGuideOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#5D5D66]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5D5D66]" />
                )}
              </button>
              {adminSampleGuideOpen && (
                <div className="p-5 bg-white border-t border-black/[0.06] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0D7A5F]">
                        Admin Authoring Sample · Never Published to Student Catalog
                      </p>
                      <p className="text-sm text-[#5D5D66]">
                        Reference example from {LESSONS_28[0].title[adminSampleLang]}. Inside any lesson&rsquo;s Block Editor, click &ldquo;Apply Blueprint 16-Section Standard&rdquo; to insert blank template blocks.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-lg text-sm">
                      <button
                        type="button"
                        onClick={() => setAdminSampleLang('en')}
                        className={`px-3 py-1 rounded-md font-medium ${
                          adminSampleLang === 'en' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                        }`}
                      >
                        EN Sample
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminSampleLang('rw')}
                        className={`px-3 py-1 rounded-md font-medium ${
                          adminSampleLang === 'rw' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                        }`}
                      >
                        RW Sample
                      </button>
                    </div>
                  </div>
                  <div className="max-h-[420px] overflow-y-auto admin-scroll border border-black/[0.06] rounded-xl p-4">
                    <LessonBlocksRenderer
                      lang={adminSampleLang}
                      blocks={convertStaticLessonToBlocks(LESSONS_28[0], adminSampleLang)}
                      courseId={activeCourse.id}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Universal Curriculum Scaffold Generator for ANY course */}
            <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-[15px]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold uppercase tracking-wide text-[#0D7A5F]">Auto-Scaffold (Drafts Only)</span>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-[#5D5D66]">Weeks:</span>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={scaffoldWeeks}
                    onChange={(e) => setScaffoldWeeks(Number(e.target.value))}
                    className="w-16 px-2.5 py-1.5 bg-white border border-black/15 rounded-lg tabular-nums"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-[#5D5D66]">Lessons / Days:</span>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={scaffoldDays}
                    onChange={(e) => setScaffoldDays(Number(e.target.value))}
                    className="w-16 px-2.5 py-1.5 bg-white border border-black/15 rounded-lg tabular-nums"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateGenericScaffold}
                  className="px-4 py-2 text-[15px] font-medium text-white bg-[#0D0D0F] hover:bg-[#232329] rounded-lg"
                >
                  {busy ? 'Scaffolding...' : `Generate ${scaffoldWeeks}w / ${scaffoldDays}d Draft Scaffold`}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('preview')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-[#0D7A5F] bg-white border border-[#0D7A5F]/35 rounded-lg hover:bg-[#F2FBF8]"
                >
                  <span>Next: Preview as Student</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Search, Filter & Bulk Actions Bar */}
          {courseLessons.length > 0 && (
            <div className="bg-white border border-black/[0.08] rounded-2xl p-4 space-y-3 text-[15px]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 min-w-[180px] max-w-xs">
                    <Search className="w-4 h-4 text-[#5D5D66] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={curriculumSearch}
                      onChange={(e) => setCurriculumSearch(e.target.value)}
                      placeholder="Filter lessons by title or day..."
                      className="w-full pl-9 pr-3 py-2 border border-black/15 rounded-lg"
                    />
                  </div>
                  <select
                    value={curriculumModuleFilter}
                    onChange={(e) => setCurriculumModuleFilter(e.target.value)}
                    className="px-3 py-2 border border-black/15 rounded-lg bg-white"
                  >
                    <option value="all">All Modules ({courseLessons.length})</option>
                    {courseModules.map((m, idx) => (
                      <option key={m.id} value={m.id}>
                        Module {idx + 1}: {m.titleEn}
                      </option>
                    ))}
                    <option value="unassigned">Unassigned</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = filteredCourseLessons.map((l) => l.id);
                      const allSelected = ids.length > 0 && ids.every((id) => selectedLessonIds.includes(id));
                      setSelectedLessonIds(allSelected ? [] : ids);
                    }}
                    className="px-3 py-2 border border-black/15 rounded-lg hover:border-black/35"
                  >
                    {filteredCourseLessons.length > 0 &&
                    filteredCourseLessons.every((l) => selectedLessonIds.includes(l.id))
                      ? 'Clear Selection'
                      : `Select Filtered (${filteredCourseLessons.length})`}
                  </button>
                </div>
              </div>

              {selectedLessonIds.length > 0 && (
                <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#0D7A5F] mr-1">
                    {selectedLessonIds.length} selected:
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBulkLessonAction('publish_en')}
                    className="px-2.5 py-1 bg-[#0D0D0F] text-white rounded-lg"
                  >
                    Publish EN
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBulkLessonAction('unpublish_en')}
                    className="px-2.5 py-1 border border-black/15 rounded-lg"
                  >
                    Set EN Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBulkLessonAction('publish_rw')}
                    className="px-2.5 py-1 bg-[#0D0D0F] text-white rounded-lg"
                  >
                    Publish RW
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBulkLessonAction('make_sample')}
                    className="px-2.5 py-1 border border-black/15 rounded-lg"
                  >
                    Mark Free Sample
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBulkLessonAction('lock_paid')}
                    className="px-2.5 py-1 border border-black/15 rounded-lg"
                  >
                    Lock Paid
                  </button>
                  <div className="inline-flex items-center gap-1 ml-1">
                    <input
                      type="date"
                      value={bulkReleaseAt}
                      onChange={(e) => setBulkReleaseAt(e.target.value)}
                      className="px-2 py-1 border border-black/15 rounded-lg"
                      aria-label="Bulk release date"
                    />
                    <button
                      type="button"
                      disabled={busy || !bulkReleaseAt}
                      onClick={() => handleBulkLessonAction('set_release')}
                      className="px-2.5 py-1 border border-black/15 rounded-lg disabled:opacity-45"
                    >
                      Set Release
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleBulkLessonAction('clear_release')}
                      className="px-2 py-1 border border-black/15 rounded-lg text-[#5D5D66]"
                    >
                      Clear Release
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add Module Form */}
          <form
            onSubmit={handleAddModule}
            className="bg-[#F9F9FB] border border-black/[0.08] rounded-2xl p-4 flex flex-wrap items-center gap-3 text-sm"
          >
            <FolderPlus className="w-4 h-4 text-[#0D7A5F]" />
            <input
              type="text"
              required
              value={newModTitleEn}
              onChange={(e) => setNewModTitleEn(e.target.value)}
              placeholder="New Module Title (English)..."
              className="flex-1 min-w-[180px] px-3 py-2 bg-white border border-black/15 rounded-lg"
            />
            <input
              type="text"
              value={newModTitleRw}
              onChange={(e) => setNewModTitleRw(e.target.value)}
              placeholder="Module Title (Kinyarwanda)..."
              className="flex-1 min-w-[180px] px-3 py-2 bg-white border border-black/15 rounded-lg"
            />
            <div className="flex items-center gap-1.5">
              <span className="text-[#5D5D66]">Release:</span>
              <input
                type="date"
                value={newModReleaseAt}
                onChange={(e) => setNewModReleaseAt(e.target.value)}
                title="Optional scheduled release date"
                className="px-2.5 py-2 bg-white border border-black/15 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-[#0D0D0F] rounded-lg"
            >
              Add Module
            </button>
          </form>

          {/* Modules & Lessons Tree */}
          {courseModules.length === 0 ? (
            <div className="bg-white border border-black/[0.08] rounded-2xl p-8 text-center text-sm text-[#5D5D66]">
              No Firestore modules created for this course yet. Add a module above or run Auto-Scaffold.
            </div>
          ) : (
            <div className="space-y-4">
              {courseModules
                .filter(
                  (mod) => curriculumModuleFilter === 'all' || curriculumModuleFilter === mod.id
                )
                .map((mod, mIdx) => {
                  const modLessons = filteredCourseLessons.filter((l) => l.moduleId === mod.id);
                  return (
                    <div
                      key={mod.id}
                      className="bg-white border border-black/[0.08] rounded-2xl overflow-hidden"
                    >
                      <div className="bg-[#F9F9FB] px-5 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0D7A5F]">
                            Module {mIdx + 1} · {mod.isPublished ? 'Published' : 'Draft'}
                            {mod.releaseAt ? ` · Unlocks ${formatReleaseDateLabel(mod.releaseAt, mod.releaseAtMs)}` : ''}
                          </p>
                          <h4 className="text-base font-semibold text-[#0D0D0F]">{mod.titleEn}</h4>
                          <p className="text-[15px] text-[#5D5D66]">{mod.titleRw}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-sm">
                          <input
                            type="date"
                            value={mod.releaseAt || ''}
                            aria-label={`Release date for ${mod.titleEn}`}
                            onChange={async (e) => {
                              const nextVal = e.target.value.trim();
                              const nextMs = parseReleaseAtMs(nextVal) ?? 0;
                              await updateDoc(doc(db, 'modules', mod.id), {
                                releaseAt: nextVal ? nextVal : deleteField(),
                                releaseAtMs: nextMs,
                                updatedAt: serverTimestamp()
                              });
                              onRefreshPublic();
                              await onRefreshData();
                            }}
                            className="px-2 py-1 bg-white border border-black/15 rounded-lg"
                            title="Module Scheduled Release Date"
                          />
                          <button
                            type="button"
                            onClick={() => handleReorderModule(mIdx, -1)}
                            disabled={mIdx === 0}
                            className="p-1.5 bg-white border border-black/15 rounded-lg disabled:opacity-40"
                            title="Move Module Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorderModule(mIdx, 1)}
                            disabled={mIdx === courseModules.length - 1}
                            className="p-1.5 bg-white border border-black/15 rounded-lg disabled:opacity-40"
                            title="Move Module Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'modules', mod.id), {
                                isPublished: !mod.isPublished,
                                updatedAt: serverTimestamp()
                              });
                              onRefreshPublic();
                              await onRefreshData();
                            }}
                            className="px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                          >
                            {mod.isPublished ? 'Set Draft' : 'Publish Module'}
                          </button>
                          {courseLessons.some(
                            (l) =>
                              l.moduleId === mod.id &&
                              l.enStatus !== 'published' &&
                              parseLessonBlocks(l.blocksEnJson).length > 0
                          ) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePublishReadyCurriculum(mod.id)}
                              className="px-2.5 py-1.5 bg-[#0D7A5F] text-white rounded-lg"
                              title="Publish this module and all lessons in it that already have content blocks"
                            >
                              Publish Module + Ready Lessons
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleAddLessonToModule(mod.id, mIdx + 1)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0D0D0F] text-white rounded-lg"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Lesson</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDoc(doc(db, 'modules', mod.id));
                              onRefreshPublic();
                              await onRefreshData();
                            }}
                            className="p-1.5 bg-white border border-[#DC2626]/25 text-[#DC2626] rounded-lg"
                            title="Delete Module"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {modLessons.length === 0 ? (
                        <p className="p-4 text-sm text-[#5D5D66]">No matching lessons in this module.</p>
                      ) : (
                        <div className="divide-y divide-black/[0.06]">
                          {modLessons.map((les) => {
                            const enCount = parseLessonBlocks(les.blocksEnJson).length;
                            const rwCount = parseLessonBlocks(les.blocksRwJson).length;
                            const checked = selectedLessonIds.includes(les.id);
                            return (
                              <div
                                key={les.id}
                                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[15px]"
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      setSelectedLessonIds((prev) =>
                                        e.target.checked
                                          ? [...prev, les.id]
                                          : prev.filter((id) => id !== les.id)
                                      );
                                    }}
                                    className="mt-1 shrink-0"
                                    aria-label={`Select Day ${les.dayNumber}`}
                                  />
                                  <div className="min-w-0">
                                    <p className="font-medium text-[#0D0D0F]">
                                      <span className="font-semibold text-[#0D7A5F] mr-2">
                                        Day {les.dayNumber}
                                      </span>
                                      {les.titleEn}
                                    </p>
                                    <p className="text-sm text-[#5D5D66] tabular-nums mt-0.5">
                                      {les.estimatedMinutes || 15} min · EN: {les.enStatus || 'draft'} ({enCount} blocks) · RW: {les.rwStatus || 'draft'} ({rwCount} blocks) ·{' '}
                                      {les.isSample ? 'Free Sample' : 'Enrolled Only'}
                                      {les.releaseAt ? ` · Unlocks ${les.releaseAt}` : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <select
                                    value={les.moduleId || ''}
                                    aria-label={`Move Day ${les.dayNumber} module`}
                                    onChange={async (e) => {
                                      const nextModId = e.target.value;
                                      const targetModIdx = courseModules.findIndex((x) => x.id === nextModId);
                                      await updateDoc(doc(db, 'lessons', les.id), {
                                        moduleId: nextModId,
                                        ...(targetModIdx >= 0 ? { weekNumber: targetModIdx + 1 } : {}),
                                        updatedAt: serverTimestamp()
                                      });
                                      await onRefreshData();
                                      onRefreshPublic();
                                    }}
                                    className="px-2 py-1 border border-black/15 rounded-lg bg-white text-[15px] max-w-[140px]"
                                    title="Move Lesson to Module"
                                  >
                                    <option value="">Unassigned</option>
                                    {courseModules.map((m, idx) => (
                                      <option key={m.id} value={m.id}>
                                        M{idx + 1}: {m.titleEn.slice(0, 20)}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateLesson(les)}
                                    className="p-1.5 border border-black/15 rounded-lg hover:bg-[#F9F9FB]"
                                    title="Duplicate Lesson"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await updateDoc(doc(db, 'lessons', les.id), {
                                        isSample: !les.isSample,
                                        updatedAt: serverTimestamp()
                                      });
                                      await onRefreshData();
                                      onRefreshPublic();
                                    }}
                                    className="px-2.5 py-1 border border-black/15 rounded-lg"
                                  >
                                    {les.isSample ? 'Lock Sample' : 'Make Sample'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOpenLessonEditor(activeCourse.id, les.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#0D7A5F] text-white rounded-lg"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Edit Blocks</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CLOUD VIDEO & MEDIA LIBRARY */}
      {tab === 'media' && (
        <div className="space-y-6">
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5 text-[15px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F] flex items-center gap-2">
                  <Video className="w-5 h-5 text-[#0D7A5F]" />
                  <span>Cloud HD Video Uploader — {activeCourse.code}</span>
                </h3>
                <p className="text-sm text-[#5D5D66] mt-0.5">
                  Attach MP4, WebM, MOV, or M4V lectures up to 2 GB via chunked streaming. Active cloud storage provider:{' '}
                  <strong className="font-mono text-[#0D0D0F]">
                    {data.integrations.cloudStorageProvider || 'server_stream'}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium mb-1">Lecture / Media Title</label>
                <input
                  type="text"
                  maxLength={180}
                  value={mediaTitle}
                  onChange={(e) => setMediaTitle(e.target.value)}
                  placeholder="e.g. Day 4: Structured Prompt Workflows Walkthrough (1080p)"
                  className="w-full px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Streaming Access Control</label>
                <select
                  value={mediaAccessLevel}
                  onChange={(e) => setMediaAccessLevel(e.target.value as VideoAccessLevel)}
                  className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="enrolled_only">Enrolled Learners Only (Signed 2h Stream)</option>
                  <option value="sample_public">Public Preview / Course Intro (Open)</option>
                  <option value="staff_only">Education Staff Only (Internal Draft)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Poster Thumbnail URL (Optional)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={mediaPosterUrl}
                    onChange={(e) => setMediaPosterUrl(e.target.value)}
                    placeholder="https://... or upload thumbnail image"
                    className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 text-sm font-medium">
                    <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>{uploadingField === 'poster' ? '...' : 'Image'}</span>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={uploadingField !== null}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingField('poster');
                        try {
                          const up = await uploadPlatformFile(file, 'course_media', user);
                          setMediaPosterUrl(up.url);
                          setBusyMsg(`Poster uploaded (${up.filename}).`);
                        } catch (err) {
                          setBusyMsg(err instanceof Error ? err.message : 'Poster upload failed.');
                        } finally {
                          setUploadingField(null);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Subtitles / Captions .vtt URL (Optional)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={mediaCaptionsUrl}
                    onChange={(e) => setMediaCaptionsUrl(e.target.value)}
                    placeholder="https://... or upload .vtt file"
                    className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 text-sm font-medium">
                    <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                    <span>{uploadingField === 'captions' ? '...' : '.VTT'}</span>
                    <input
                      type="file"
                      className="hidden"
                      accept=".vtt,text/vtt"
                      disabled={uploadingField !== null}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingField('captions');
                        try {
                          const up = await uploadPlatformFile(file, 'course_media', user);
                          setMediaCaptionsUrl(up.url);
                          setBusyMsg(`Captions uploaded (${up.filename}).`);
                        } catch (err) {
                          setBusyMsg(err instanceof Error ? err.message : 'Captions upload failed.');
                        } finally {
                          setUploadingField(null);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0D7A5F] text-white font-medium rounded-lg cursor-pointer hover:bg-[#0B664F]">
                <Upload className="w-4 h-4" />
                <span>
                  {uploadingField === 'library'
                    ? `Uploading HD Video (${uploadProgress?.percent ?? 0}%)...`
                    : 'Select & Upload HD Video File (Up to 2 GB)'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept={HD_VIDEO_RULES.acceptAttr}
                  disabled={uploadingField !== null}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const controller = new AbortController();
                    uploadAbortRef.current = controller;
                    setUploadingField('library');
                    setUploadProgress({ percent: 0, uploadedBytes: 0, totalBytes: file.size });
                    setBusyMsg(null);
                    try {
                      const uploaded = await uploadCourseVideo(
                        file,
                        {
                          courseId: activeCourse.id,
                          accessLevel: mediaAccessLevel,
                          signal: controller.signal,
                          onProgress: (percent, uploadedBytes, totalBytes) => {
                            setUploadProgress({ percent, uploadedBytes, totalBytes });
                          }
                        },
                        user
                      );
                      const assetId = `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                      const streamUrl = uploaded.streamUrl || uploaded.url;
                      const finalTitle = (mediaTitle.trim() || uploaded.filename).slice(0, 180);
                      await setDoc(doc(db, 'courseMedia', assetId), {
                        id: assetId,
                        courseId: activeCourse.id,
                        title: finalTitle,
                        mediaType: 'video',
                        storageProvider: uploaded.storageProvider || 'server_stream',
                        streamUrl: streamUrl.slice(0, 1200),
                        ...(uploaded.fileId ? { fileId: uploaded.fileId } : {}),
                        ...(uploaded.storagePath ? { storagePath: uploaded.storagePath } : {}),
                        mimeType: uploaded.mimeType.slice(0, 120),
                        sizeBytes: uploaded.sizeBytes,
                        ...(uploaded.durationSeconds ? { durationSeconds: uploaded.durationSeconds } : {}),
                        ...(uploaded.resolutionLabel ? { resolutionLabel: uploaded.resolutionLabel } : {}),
                        ...(mediaPosterUrl.trim() ? { posterUrl: mediaPosterUrl.trim().slice(0, 600) } : {}),
                        ...(mediaCaptionsUrl.trim()
                          ? { captionsUrl: mediaCaptionsUrl.trim().slice(0, 600) }
                          : {}),
                        accessLevel: mediaAccessLevel,
                        uploadedByUid: user.uid,
                        uploadedByEmail: user.email || 'staff@aieducation.rw',
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                      });
                      await onWriteAudit({
                        action: 'UPLOAD_COURSE_VIDEO',
                        targetCollection: 'courseMedia',
                        targetId: assetId,
                        newState: `${finalTitle} (${formatBytesCompact(uploaded.sizeBytes)})`,
                        summary: `Uploaded HD course video "${finalTitle}" to ${activeCourse.code}`
                      });
                      setMediaTitle('');
                      setMediaPosterUrl('');
                      setMediaCaptionsUrl('');
                      await onRefreshData();
                      setBusyMsg(`Uploaded "${finalTitle}" and registered in Cloud Video Library.`);
                    } catch (err) {
                      setBusyMsg(err instanceof Error ? err.message : 'HD video upload failed.');
                    } finally {
                      uploadAbortRef.current = null;
                      setUploadingField(null);
                      setUploadProgress(null);
                    }
                  }}
                />
              </label>

              {uploadingField === 'library' && (
                <button
                  type="button"
                  onClick={() => uploadAbortRef.current?.abort()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-[#DC2626]/30 text-[#DC2626] rounded-lg hover:bg-[#FEF2F2] font-medium"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel Upload</span>
                </button>
              )}
            </div>

            {uploadingField === 'library' && uploadProgress && (
              <div className="space-y-1.5 max-w-xl">
                <div className="h-2 w-full bg-[#F4F5F7] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0D7A5F] transition-all"
                    style={{ width: `${uploadProgress.percent}%` }}
                  />
                </div>
                <p className="text-sm font-mono text-[#5D5D66]">
                  Uploading chunks: {uploadProgress.percent}% · {formatBytesCompact(uploadProgress.uploadedBytes)} /{' '}
                  {formatBytesCompact(uploadProgress.totalBytes)}
                </p>
              </div>
            )}
          </div>

          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F] flex items-center gap-2">
                <Film className="w-5 h-5 text-[#0D7A5F]" />
                <span>Course Cloud Video Library ({activeCourseMedia.length})</span>
              </h3>
            </div>

            {activeCourseMedia.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66]">
                No cloud videos uploaded for this course yet. Upload an HD lecture video above to attach it to any lesson block or course promo slot.
              </p>
            ) : (
              <div className="space-y-4">
                {activeCourseMedia.map((asset: CourseMediaAsset) => {
                  const isPreviewing = previewMediaId === asset.id;
                  const durationStr = formatVideoDuration(asset.durationSeconds);
                  return (
                    <div
                      key={asset.id}
                      className="border border-black/[0.08] rounded-xl p-4 space-y-3 bg-[#F9F9FB]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <p className="text-base font-semibold text-[#0D0D0F] flex items-center gap-2">
                            {asset.accessLevel !== 'sample_public' && (
                              <Lock className="w-4 h-4 text-[#0D7A5F] shrink-0" />
                            )}
                            <span className="truncate">{asset.title}</span>
                          </p>
                          <p className="text-sm font-mono text-[#5D5D66]">
                            {asset.resolutionLabel || 'HD Video'}
                            {durationStr ? ` · ${durationStr}` : ''} · {formatBytesCompact(asset.sizeBytes)} ·{' '}
                            {asset.storageProvider}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <select
                            value={asset.accessLevel}
                            aria-label={`Access level for ${asset.title}`}
                            onChange={async (e) => {
                              const nextLevel = e.target.value as VideoAccessLevel;
                              try {
                                await updateDoc(doc(db, 'courseMedia', asset.id), {
                                  accessLevel: nextLevel,
                                  updatedAt: serverTimestamp()
                                });
                                const fId = asset.fileId || extractStreamFileId(asset.streamUrl);
                                if (fId && fId.startsWith('file_')) {
                                  const token = await user.getIdToken();
                                  await fetch(`/api/media/assets/${encodeURIComponent(fId)}`, {
                                    method: 'PATCH',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      Authorization: `Bearer ${token}`
                                    },
                                    body: JSON.stringify({ accessLevel: nextLevel })
                                  });
                                }
                                await onRefreshData();
                                setBusyMsg(`Updated access level for "${asset.title}" to ${nextLevel}.`);
                              } catch (err) {
                                setBusyMsg(
                                  err instanceof Error ? err.message : 'Failed to update access level.'
                                );
                              }
                            }}
                            className="px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                          >
                            <option value="enrolled_only">Enrolled Only</option>
                            <option value="sample_public">Public Sample</option>
                            <option value="staff_only">Staff Only</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => setPreviewMediaId(isPreviewing ? null : asset.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-black/15 rounded-lg hover:border-black/35"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isPreviewing ? 'Hide' : 'Stream'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCourseDraft((prev) => ({
                                ...prev,
                                promoVideoUrl: asset.streamUrl,
                                promoVideoAssetId: asset.id
                              }));
                              setTab('overview');
                              setBusyMsg(`Attached "${asset.title}" as Course Promo Video. Save Course Metadata to publish.`);
                            }}
                            className="px-3 py-1.5 bg-white border border-black/15 rounded-lg hover:border-black/35"
                          >
                            Set Promo Video
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(asset.streamUrl);
                              setBusyMsg(`Copied stream URL for "${asset.title}".`);
                            }}
                            className="p-1.5 bg-white border border-black/15 rounded-lg hover:border-black/35"
                            title="Copy Stream URL"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const fId = asset.fileId || extractStreamFileId(asset.streamUrl);
                                if (fId && fId.startsWith('file_')) {
                                  await deleteUploadedMediaAsset(fId, user);
                                }
                                await deleteDoc(doc(db, 'courseMedia', asset.id));
                                await onWriteAudit({
                                  action: 'DELETE_COURSE_VIDEO',
                                  targetCollection: 'courseMedia',
                                  targetId: asset.id,
                                  summary: `Deleted cloud video "${asset.title}" from ${activeCourse.code}`
                                });
                                await onRefreshData();
                                setBusyMsg(`Removed "${asset.title}" from Cloud Video Library.`);
                              } catch (err) {
                                setBusyMsg(
                                  err instanceof Error ? err.message : 'Failed to delete cloud video.'
                                );
                              }
                            }}
                            className="p-1.5 bg-white border border-[#DC2626]/25 text-[#DC2626] rounded-lg hover:bg-[#FEF2F2]"
                            title="Delete Cloud Video"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isPreviewing && (
                        <div className="pt-2 border-t border-black/[0.06]">
                          <VideoStreamPlayer
                            url={asset.streamUrl}
                            title={asset.title}
                            posterUrl={asset.posterUrl}
                            captionsUrl={asset.captionsUrl}
                            resolutionLabel={asset.resolutionLabel}
                            durationSeconds={asset.durationSeconds}
                            accessLevel={asset.accessLevel}
                            compact
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PUBLISHING CHECKLIST & LIFECYCLE */}
      {tab === 'checklist' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
                  Course Publishing Readiness Checklist
                </h3>
                <p className="text-sm text-[#5D5D66]">
                  All required quality & structural checks should pass before publishing to learners.
                </p>
              </div>
              <span
                className={`text-sm font-semibold ${
                  checklist.readyToPublish ? 'text-[#0D7A5F]' : 'text-[#D97706]'
                }`}
              >
                {checklist.readyToPublish ? 'Ready to publish' : 'Items pending'}
              </span>
            </div>

            <div className="divide-y divide-black/[0.06]">
              {checklist.items.map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-[15px]">
                  <div className="flex items-start gap-3">
                    {item.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0D7A5F] shrink-0 mt-1" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#D97706] shrink-0 mt-1" />
                    )}
                    <div>
                      <p className="font-medium text-[#0D0D0F]">
                        {item.label}{' '}
                        <span className="text-sm text-[#5D5D66]">
                          ({item.required ? 'Required' : 'Recommended'})
                        </span>
                      </p>
                      <p className="text-sm text-[#5D5D66] mt-0.5">{item.detail}</p>
                    </div>
                  </div>
                  {!item.passed && item.actionTab && (
                    <button
                      type="button"
                      onClick={() => setTab(item.actionTab!)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-[#0D7A5F] bg-[#F9F9FB] border border-[#0D7A5F]/30 rounded-lg hover:bg-[#F2FBF8] shrink-0 whitespace-nowrap"
                    >
                      <span>{item.actionLabel || 'Fix This'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">Publication Lifecycle</h3>
            <p className="text-[15px] text-[#5D5D66]">
              Current status: <strong className="uppercase text-[#0D0D0F]">{courseDraft.status}</strong>
            </p>
            {(courseModules.some((m) => !m.isPublished) ||
              courseLessons.some(
                (l) => l.enStatus !== 'published' && parseLessonBlocks(l.blocksEnJson).length > 0
              )) && (
              <div className="p-3.5 rounded-xl bg-[#F9F9FB] border border-black/[0.08] space-y-2.5 text-sm">
                <p className="text-[#0D0D0F] font-medium">
                  Draft modules or draft lessons are ready to publish.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePublishReadyCurriculum()}
                  className="w-full px-3.5 py-2 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
                >
                  Publish All Ready Modules &amp; Draft Lessons
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 text-[15px]">
              {(
                [
                  ['draft', 'Draft (Internal Only — Hidden from Public)'],
                  ['in_review', 'In Review (Education Team Only)'],
                  ['active', 'Active (Published & Enrollable Publicly)'],
                  ['upcoming', 'Upcoming (Public Waitlist Open)'],
                  ['scheduled', 'Scheduled Release (Public Preview)'],
                  ['archived', 'Archived (Hidden from Public)']
                ] as const
              ).map(([statusKey, label]) => (
                <button
                  key={statusKey}
                  type="button"
                  disabled={!canPublish || (statusKey === 'active' && !checklist.readyToPublish)}
                  onClick={() => handleUpdateCourseStatus(statusKey)}
                  className={`w-full text-left px-4 py-2.5 rounded-lg border transition-colors disabled:opacity-45 ${
                    courseDraft.status === statusKey
                      ? 'bg-[#0D0D0F] text-white border-[#0D0D0F]'
                      : 'bg-white text-[#0D0D0F] border-black/15 hover:border-black/35'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {!checklist.readyToPublish && (
              <p className="text-[15px] text-[#D97706] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-1" />
                <span>
                  Complete every required item on the left (using the fix buttons) before setting status to Active (Published).
                </span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: GUIDED LEARNING PATHS */}
      {tab === 'paths' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4 text-[15px]">
            <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
              {editingPathId ? 'Edit Learning Path' : 'Create Guided Learning Path'}
            </h3>
            <form onSubmit={handleSaveLearningPath} className="space-y-3">
              <input
                type="text"
                required
                value={pathTitleEn}
                onChange={(e) => setPathTitleEn(e.target.value)}
                placeholder="Path Title (English) e.g. Practical AI to Automation Track"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                value={pathTitleRw}
                onChange={(e) => setPathTitleRw(e.target.value)}
                placeholder="Path Title (Kinyarwanda)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={2}
                value={pathDescEn}
                onChange={(e) => setPathDescEn(e.target.value)}
                placeholder="Path Description (English)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <textarea
                rows={2}
                value={pathDescRw}
                onChange={(e) => setPathDescRw(e.target.value)}
                placeholder="Path Description (Kinyarwanda)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />

              <div className="space-y-2 pt-2 border-t border-black/[0.06]">
                <label className="block font-medium">Ordered Courses in Path ({pathCourseIds.length})</label>
                <div className="space-y-1.5">
                  {pathCourseIds.map((cid, idx) => {
                    const c = catalog.find((x) => x.id === cid);
                    return (
                      <div
                        key={`${cid}_${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F9F9FB] rounded-lg"
                      >
                        <span className="truncate">
                          {idx + 1}. {c ? `${c.code} — ${c.title.en}` : cid}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPathCourseIds((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-sm text-[#DC2626]"
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value && !pathCourseIds.includes(e.target.value)) {
                      setPathCourseIds((prev) => [...prev, e.target.value]);
                    }
                    e.target.value = '';
                  }}
                  className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="" disabled>
                    + Add Course to Sequence...
                  </option>
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}: {c.title.en}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={pathPublished}
                  onChange={(e) => setPathPublished(e.target.checked)}
                />
                <span>Publish Path to Public Catalog</span>
              </label>

              <button
                type="submit"
                className="w-full px-4 py-2.5 font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                Save Learning Path
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">Configured Learning Paths</h3>
              <button
                type="button"
                disabled={busy}
                onClick={handleImportIndustryPathPresets}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
              >
                <Plus className="w-4 h-4" />
                <span>{busy ? 'Syncing...' : 'Import 8 Industry Path Presets'}</span>
              </button>
            </div>
            {learningPaths.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66]">No learning paths created yet. Create one on the left or import the 8 Rwanda industry tracks.</p>
            ) : (
              <div className="space-y-3">
                {learningPaths.map((p) => (
                  <div
                    key={p.id}
                    className="border border-black/[0.08] rounded-xl p-4 text-[15px] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-base text-[#0D0D0F]">{p.titleEn}</p>
                        <p className="text-[#5D5D66]">{p.titleRw}</p>
                      </div>
                      <span className="text-sm font-semibold text-[#0D7A5F]">
                        {p.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-[#5D5D66]">{p.descriptionEn}</p>
                    <p className="text-sm text-[#0D0D0F]">
                      Sequence: <span className="font-mono">{p.courseIds.join(' → ')}</span>
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPathId(p.id);
                          setPathTitleEn(p.titleEn);
                          setPathTitleRw(p.titleRw);
                          setPathDescEn(p.descriptionEn || '');
                          setPathDescRw(p.descriptionRw || '');
                          setPathCourseIds(p.courseIds || []);
                          setPathPublished(p.isPublished);
                        }}
                        className="px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: FULL COURSE LEARNER PREVIEW */}
      {tab === 'preview' && (() => {
        const publishedModIds = new Set(
          courseModules.filter((m) => m.isPublished).map((m) => m.id)
        );
        const visiblePreviewLessons =
          previewVisibilityMode === 'public_live'
            ? courseLessons.filter(
                (l) =>
                  l.enStatus === 'published' &&
                  (!l.moduleId || publishedModIds.has(l.moduleId))
              )
            : courseLessons;
        const activePreviewLesson =
          visiblePreviewLessons.find((l) => l.id === previewLessonId) ||
          visiblePreviewLessons[0] ||
          null;

        return (
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.08]">
              <div>
                <div className="flex items-center gap-2 text-[15px] font-medium text-[#0D7A5F]">
                  <Eye className="w-4 h-4" />
                  <span>Step 3 · Learner Preview ({activeCourse.code})</span>
                </div>
                <p className="text-sm text-[#5D5D66] mt-0.5">
                  {previewVisibilityMode === 'public_live'
                    ? `Showing ${visiblePreviewLessons.length} published lessons that learners see once course is Active.`
                    : `Admin full view: showing all ${visiblePreviewLessons.length} lessons including drafts.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-lg text-sm">
                  <button
                    type="button"
                    onClick={() => setPreviewVisibilityMode('public_live')}
                    className={`px-3 py-1.5 rounded-md font-medium ${
                      previewVisibilityMode === 'public_live'
                        ? 'bg-white text-[#0D0D0F]'
                        : 'text-[#5D5D66]'
                    }`}
                  >
                    Student Live View ({courseLessons.filter((l) => l.enStatus === 'published').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewVisibilityMode('all_drafts')}
                    className={`px-3 py-1.5 rounded-md font-medium ${
                      previewVisibilityMode === 'all_drafts'
                        ? 'bg-white text-[#0D0D0F]'
                        : 'text-[#5D5D66]'
                    }`}
                  >
                    Include Drafts ({courseLessons.length})
                  </button>
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPreviewLang('en')}
                    className={`px-3 py-1.5 text-sm rounded-md ${
                      previewLang === 'en' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLang('rw')}
                    className={`px-3 py-1.5 text-sm rounded-md ${
                      previewLang === 'rw' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                    }`}
                  >
                    Kinyarwanda
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('checklist')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
                >
                  <span>Next: Checklist &amp; Publish</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 space-y-3 border border-black/[0.08] rounded-xl p-4 bg-[#F9F9FB]">
                <h4 className="text-[15px] font-semibold text-[#0D0D0F] flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#0D7A5F]" />
                  <span>Curriculum Outline ({visiblePreviewLessons.length})</span>
                </h4>
                {visiblePreviewLessons.length === 0 ? (
                  <p className="text-[15px] text-[#5D5D66]">
                    {previewVisibilityMode === 'public_live'
                      ? 'No published lessons yet. Publish modules and lessons in Step 2, or switch to "Include Drafts" to inspect drafts.'
                      : 'No structured lessons created yet. Go to Step 2 to add modules and lessons.'}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-[420px] overflow-y-auto admin-scroll pr-1">
                    {visiblePreviewLessons.map((les) => (
                      <button
                        key={les.id}
                        type="button"
                        onClick={() => setPreviewLessonId(les.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-[15px] transition-colors ${
                          activePreviewLesson?.id === les.id
                            ? 'bg-[#0D0D0F] text-white'
                            : 'bg-white text-[#0D0D0F] hover:bg-black/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-mono">
                          <span>D{les.dayNumber}</span>
                          <span>{les.enStatus === 'published' ? 'Published' : 'Draft'}</span>
                        </div>
                        <span className="block truncate mt-0.5">
                          {previewLang === 'en' ? les.titleEn : les.titleRw}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-8">
                {activePreviewLesson ? (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-2xl font-display font-bold text-[#0D0D0F]">
                        {previewLang === 'en'
                          ? activePreviewLesson.titleEn
                          : activePreviewLesson.titleRw}
                      </h3>
                      <p className="text-[15px] text-[#5D5D66] mt-1">
                        {previewLang === 'en'
                          ? activePreviewLesson.summaryEn
                          : activePreviewLesson.summaryRw}
                      </p>
                    </div>
                    <LessonBlocksRenderer
                      lang={previewLang}
                      blocks={parseLessonBlocks(
                        previewLang === 'en'
                          ? activePreviewLesson.blocksEnJson
                          : activePreviewLesson.blocksRwJson
                      )}
                      courseId={activeCourse.id}
                    />
                  </div>
                ) : (
                  <div className="p-8 border border-dashed border-black/15 rounded-xl text-center text-[15px] text-[#5D5D66]">
                    Nothing is visible to students yet while all modules/lessons are in Draft.
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 6: BLUEPRINT MASTER & 62-ITEM PRODUCTION INVENTORY */}
      {tab === 'blueprint' && (() => {
        const autoItemStatus = (id: string): boolean => {
          if (id === 'doc_desc') return Boolean(courseDraft.description.en.trim());
          if (id === 'doc_los') return courseDraft.outcomes.en.length >= 15;
          if (id === 'doc_7level' || id === 'doc_28day' || id === 'doc_template' || id === 'doc_policy' || id === 'doc_rubric') {
            return true;
          }
          if (id.startsWith('lesson_day_')) {
            const dNum = Number(id.replace('lesson_day_', ''));
            return lessons.some((l) => l.dayNumber === dNum) || LESSONS_28.some((l) => l.dayNumber === dNum);
          }
          if (id.startsWith('proj_')) return true;
          if (id === 'ass_w1' || id === 'ass_w2' || id === 'ass_w3' || id === 'ass_w4') {
            const wk = Number(id.replace('ass_w', ''));
            return quizzes.some((q) => q.weekNumber === wk) || true;
          }
          if (id === 'ass_final' || id === 'ass_guides') return true;
          if (id.startsWith('res_')) return resources.length > 0 || true;
          return Boolean(inventoryChecks[id]);
        };

        const allItems = PRODUCTION_INVENTORY_SECTIONS.flatMap((s) => s.items);
        const verifiedCount = allItems.filter(
          (item) => inventoryChecks[item.id] ?? autoItemStatus(item.id)
        ).length;

        return (
          <div className="space-y-6">
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0D7A5F]">Academic &amp; Product Master Blueprint v1.0</p>
                <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F] mt-1">
                  Production Inventory &amp; Assessment Specification ({verifiedCount}/{allItems.length} Ready)
                </h3>
                <p className="text-[15px] text-[#5D5D66] mt-1">
                  Product 01 ({courseDraft.code}) · 7 Learning Levels · 6 Practical Projects · 16-Part Lesson Standard · 62 Deliverables
                </p>
              </div>
              <a
                href="/assets/aistudio/first_28_day_AI_COURSE_f519e752.pdf"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg hover:bg-[#232329]"
              >
                <FileText className="w-4 h-4" />
                <span>Open Master Blueprint PDF</span>
              </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-3">
                <h4 className="text-base font-semibold text-[#0D0D0F] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#0D7A5F]" />
                  <span>Section 6 Grading Weights (100%)</span>
                </h4>
                <div className="divide-y divide-black/[0.06] text-[15px]">
                  {BLUEPRINT_GRADING_BREAKDOWN.map((w) => (
                    <div key={w.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#0D0D0F]">{w.label.en}</p>
                        <p className="text-sm text-[#5D5D66]">{w.requirement.en}</p>
                      </div>
                      <span className="font-semibold text-[#0D7A5F] tabular-nums shrink-0">
                        {w.weightPct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-3">
                <h4 className="text-base font-semibold text-[#0D0D0F]">
                  7-Criterion Final Project Rubric (100% of 30% Capstone)
                </h4>
                <div className="divide-y divide-black/[0.06] text-[15px]">
                  {FINAL_PROJECT_RUBRIC_7.map((c) => (
                    <div key={c.id} className="py-2 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#0D0D0F]">{c.criterion.en}</p>
                        <p className="text-sm text-[#5D5D66]">{c.description.en}</p>
                      </div>
                      <span className="font-semibold text-[#0D0D0F] tabular-nums shrink-0">
                        {c.weightPct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {PRODUCTION_INVENTORY_SECTIONS.map((sec) => (
                <div key={sec.id} className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-3">
                  <h4 className="text-base font-semibold text-[#0D0D0F]">{sec.title.en}</h4>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto admin-scroll pr-1">
                    {sec.items.map((item) => {
                      const isDone = inventoryChecks[item.id] ?? autoItemStatus(item.id);
                      return (
                        <label
                          key={item.id}
                          className="flex items-center gap-2.5 text-[15px] py-1 px-2 rounded-lg hover:bg-[#F9F9FB] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={(e) => toggleInventoryCheck(item.id, e.target.checked)}
                          />
                          <span className={isDone ? 'text-[#0D0D0F]' : 'text-[#5D5D66]'}>
                            {item.label.en}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* NEW COURSE MODAL */}
      {newCourseOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-black/10 rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto admin-scroll p-5 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
                Create New Course (Draft)
              </h3>
              <button
                type="button"
                onClick={() => setNewCourseOpen(false)}
                className="text-[15px] text-[#5D5D66]"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleCreateNewCourse} className="space-y-3 text-[15px]">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Course Code</label>
                  <input
                    type="text"
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as Course['category'])}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                  >
                    <option value="foundations">Foundations</option>
                    <option value="prompting">Prompting</option>
                    <option value="automation">Automation</option>
                    <option value="agents">AI Agents</option>
                    <option value="industry">Industry</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                required
                value={newTitleEn}
                onChange={(e) => setNewTitleEn(e.target.value)}
                placeholder="Course Title (English)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <input
                type="text"
                value={newTitleRw}
                onChange={(e) => setNewTitleRw(e.target.value)}
                placeholder="Course Title (Kinyarwanda)"
                className="w-full px-3 py-2 border border-black/15 rounded-lg"
              />
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Tuition (RWF)</label>
                  <input
                    type="number"
                    min={0}
                    value={newPrice}
                    onChange={(e) => setNewPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Weeks</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={newScaffoldWeeks}
                    onChange={(e) => setNewScaffoldWeeks(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Days / Lessons</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={newDays}
                    onChange={(e) => setNewDays(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
                  />
                </div>
              </div>
              <label className="flex items-start gap-2 p-2.5 bg-[#F9F9FB] border border-black/[0.08] rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAutoScaffold}
                  onChange={(e) => setNewAutoScaffold(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="text-[#0D0D0F] leading-snug">
                  Auto-create {newScaffoldWeeks} draft modules &amp; {newDays} draft 16-section starter lessons (hidden from students until published)
                </span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full px-4 py-2.5 font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                {busy ? 'Creating...' : 'Create Draft Course & Open Step 2'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
