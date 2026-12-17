import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bold,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Eye,
  History,
  Languages,
  Link2,
  List,
  ListOrdered,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  Course,
  CourseMediaAsset,
  CourseModule,
  Language,
  LessonBlock,
  LessonBlockType,
  LessonVersion,
  StructuredLessonRecord,
  VideoAccessLevel
} from '../../types';
import { COURSES } from '../../data/curriculum';
import { LESSONS_28 } from '../../data/lessons28';
import {
  BLOCK_TYPE_META,
  convertStaticLessonToBlocks,
  createDefaultBlock,
  evaluateTranslationCompleteness,
  LESSON_STARTER_TEMPLATES,
  makeBlockId,
  parseLessonBlocks,
  serializeLessonBlocks
} from '../../lib/lessonBlocks';
import { parseReleaseAtMs } from '../../lib/domain';
import {
  formatBytesCompact,
  formatVideoDuration,
  HD_VIDEO_RULES,
  UPLOAD_RULES,
  uploadCourseVideo,
  uploadPlatformFile
} from '../../lib/uploads';
import { LessonBlocksRenderer } from '../LessonBlocksRenderer';
import { VideoStreamPlayer } from '../VideoStreamPlayer';
import type { AuditWriteParams } from './ControlCenterTypes';

interface StructuredLessonEditorProps {
  user: User;
  courses: Course[];
  modules: CourseModule[];
  lessons: StructuredLessonRecord[];
  courseMedia?: CourseMediaAsset[];
  initialCourseId?: string | null;
  initialLessonId?: string | null;
  quickCreateNonce?: number;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onRefreshPublic: () => void;
}

export function StructuredLessonEditor({
  user,
  courses,
  modules,
  lessons,
  courseMedia = [],
  initialCourseId,
  initialLessonId,
  quickCreateNonce = 0,
  onWriteAudit,
  onRefreshData,
  onRefreshPublic
}: StructuredLessonEditorProps) {
  const catalog = courses.length > 0 ? courses : COURSES;

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId || catalog[0]?.id || 'challenge-28'
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    initialLessonId || ''
  );
  const [activeLang, setActiveLang] = useState<Language>('en');
  const [previewMode, setPreviewMode] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState<LessonVersion[]>([]);
  const [versionNote, setVersionNote] = useState('');
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [railSearch, setRailSearch] = useState('');

  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [uploadingBlockId, setUploadingBlockId] = useState<string | null>(null);
  const [videoUploadProgress, setVideoUploadProgress] = useState<{
    blockId: string;
    percent: number;
    uploadedBytes: number;
    totalBytes: number;
  } | null>(null);
  const videoUploadAbortRef = useRef<AbortController | null>(null);
  const [newBlockType, setNewBlockType] = useState<LessonBlockType>('rich_text');
  const [sideBySideMode, setSideBySideMode] = useState(false);
  const [confirmDeleteLesson, setConfirmDeleteLesson] = useState(false);
  const [adminSampleOpen, setAdminSampleOpen] = useState(false);
  const [adminSampleLang, setAdminSampleLang] = useState<Language>('en');
  const bodyTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // Editable Draft State
  const [draft, setDraft] = useState<StructuredLessonRecord | null>(null);
  const [blocksEn, setBlocksEn] = useState<LessonBlock[]>([]);
  const [blocksRw, setBlocksRw] = useState<LessonBlock[]>([]);
  const skipNextAutosave = useRef(true);
  const lastCreateNonceRef = useRef(0);

  useEffect(() => {
    if (initialLessonId) {
      const found = lessons.find((l) => l.id === initialLessonId);
      if (found) {
        setSelectedCourseId(found.courseId);
        setSelectedLessonId(found.id);
      }
    }
  }, [initialLessonId, lessons]);

  const courseModules = useMemo(
    () =>
      modules
        .filter((m) => m.courseId === selectedCourseId)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [modules, selectedCourseId]
  );

  const courseLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.courseId === selectedCourseId)
        .sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
    [lessons, selectedCourseId]
  );

  const filteredRailLessons = useMemo(() => {
    const q = railSearch.trim().toLowerCase();
    if (!q) return courseLessons;
    return courseLessons.filter(
      (l) =>
        l.titleEn.toLowerCase().includes(q) ||
        l.titleRw.toLowerCase().includes(q) ||
        `day ${l.dayNumber}`.includes(q) ||
        `d${l.dayNumber}` === q
    );
  }, [courseLessons, railSearch]);

  const loadDraftFromLesson = useCallback((rec: StructuredLessonRecord) => {
    skipNextAutosave.current = true;
    setDraft(rec);
    setBlocksEn(parseLessonBlocks(rec.blocksEnJson));
    setBlocksRw(parseLessonBlocks(rec.blocksRwJson));
    setSaveState('idle');
    setStatusMessage(null);
  }, []);

  // Initialize selected lesson when course changes or lessons arrive
  useEffect(() => {
    if (courseLessons.length > 0) {
      const stillValid = courseLessons.find((l) => l.id === selectedLessonId);
      const target = stillValid || courseLessons[0];
      if (target && (!draft || draft.id !== target.id)) {
        loadDraftFromLesson(target);
        setSelectedLessonId(target.id);
      }
    } else if (draft && draft.courseId !== selectedCourseId) {
      setDraft(null);
      setBlocksEn([]);
      setBlocksRw([]);
    }
  }, [courseLessons, selectedCourseId, selectedLessonId, draft, loadDraftFromLesson]);

  const persistLesson = useCallback(
    async (
      rec: StructuredLessonRecord,
      nextEn: LessonBlock[],
      nextRw: LessonBlock[],
      writeAuditLog: boolean
    ) => {
      setSaveState('saving');
      const payload: Record<string, unknown> = {
        id: rec.id,
        courseId: rec.courseId,
        moduleId: rec.moduleId || '',
        orderIndex: Math.min(200, Math.max(0, Number(rec.orderIndex ?? 0))),
        dayNumber: Math.min(365, Math.max(1, Number(rec.dayNumber || 1))),
        weekNumber: Math.min(52, Math.max(1, Number(rec.weekNumber || 1))),
        isSample: Boolean(rec.isSample),
        isRequired: rec.isRequired !== false,
        estimatedMinutes: Math.max(1, Number(rec.estimatedMinutes || 15)),
        enStatus: rec.enStatus || 'draft',
        rwStatus: rec.rwStatus || 'draft',
        ...(rec.releaseAt ? { releaseAt: rec.releaseAt } : {}),
        releaseAtMs: parseReleaseAtMs(rec.releaseAt) ?? 0,
        titleEn: (rec.titleEn.trim() || 'Untitled Lesson').slice(0, 180),
        titleRw: (rec.titleRw.trim() || rec.titleEn.trim() || 'Isomo ritarahabwa izina').slice(0, 180),
        summaryEn: (rec.summaryEn || '').slice(0, 3950),
        summaryRw: (rec.summaryRw || '').slice(0, 3950),
        objectivesEn: (rec.objectivesEn || []).slice(0, 20),
        objectivesRw: (rec.objectivesRw || []).slice(0, 20),
        ...(rec.deliverableEn?.trim() ? { deliverableEn: rec.deliverableEn.trim().slice(0, 290) } : {}),
        ...(rec.deliverableRw?.trim() ? { deliverableRw: rec.deliverableRw.trim().slice(0, 290) } : {}),
        ...(rec.levelTag?.trim() ? { levelTag: rec.levelTag.trim().slice(0, 40) } : {}),
        ...(rec.tools && rec.tools.length > 0 ? { tools: rec.tools.slice(0, 15) } : {}),
        blocksEnJson: serializeLessonBlocks(nextEn).slice(0, 199000),
        blocksRwJson: serializeLessonBlocks(nextRw).slice(0, 199000),
        updatedAt: serverTimestamp()
      };

      try {
        await setDoc(doc(db, 'lessons', rec.id), payload);
        if (writeAuditLog) {
          await onWriteAudit({
            action: 'SAVE_STRUCTURED_LESSON',
            targetCollection: 'lessons',
            targetId: rec.id,
            newState: `EN:${rec.enStatus || 'draft'} / RW:${rec.rwStatus || 'draft'} (${nextEn.length} blocks)`,
            summary: `Saved structured bilingual lesson ${rec.titleEn} (${rec.id})`
          });
          await onRefreshData();
          onRefreshPublic();
        }
        setSaveState('saved');
        setStatusMessage(`Saved at ${new Date().toLocaleTimeString()}`);
      } catch (err) {
        setSaveState('dirty');
        handleFirestoreError(err, OperationType.WRITE, `lessons/${rec.id}`);
      }
    },
    [onWriteAudit, onRefreshData, onRefreshPublic]
  );

  // Debounced autosave when editing an existing Firestore lesson
  useEffect(() => {
    if (!draft) return;
    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return;
    }
    const existsInFirestore = lessons.some((l) => l.id === draft.id);
    if (!existsInFirestore) return;

    setSaveState('dirty');
    const timer = setTimeout(() => {
      persistLesson(draft, blocksEn, blocksRw, false);
    }, 1800);

    return () => clearTimeout(timer);
  }, [draft, blocksEn, blocksRw, lessons, persistLesson]);

  const handleCreateLesson = useCallback(async () => {
    const nextDay =
      courseLessons.length > 0
        ? Math.min(365, Math.max(...courseLessons.map((l) => l.dayNumber || 1)) + 1)
        : 1;
    const newId = `${selectedCourseId}_lesson_${Date.now().toString(36)}`;
    const blueprintPreset =
      LESSON_STARTER_TEMPLATES.find((t) => t.id === 'blueprint_16_part') ??
      LESSON_STARTER_TEMPLATES[0];
    const starterBlocks = blueprintPreset.buildBlocks();
    const newRec: StructuredLessonRecord = {
      id: newId,
      courseId: selectedCourseId,
      moduleId: courseModules[0]?.id || '',
      orderIndex: Math.min(200, courseLessons.length),
      dayNumber: nextDay,
      weekNumber: Math.min(52, Math.max(1, Math.ceil(nextDay / 7))),
      isSample: false,
      isRequired: true,
      estimatedMinutes: 15,
      enStatus: 'draft',
      rwStatus: 'translation_needed',
      releaseAtMs: 0,
      titleEn: `Day ${nextDay}: New Practical Lesson`,
      titleRw: `Umunsi wa ${nextDay}: Inyigisho Nshya`,
      summaryEn: 'Describe what the learner will achieve in this lesson.',
      summaryRw: 'Sobanura icyo umunyeshuri azungukira muri iri somo.',
      deliverableEn: `Completed Day ${nextDay} practical worksheet`,
      deliverableRw: `Umwitozo w’Umunsi wa ${nextDay} wuzuye`,
      levelTag: 'Practical AI',
      objectivesEn: ['Understand core principle', 'Practice with a Rwanda example'],
      objectivesRw: ['Gusobanukirwa ihame shingiro', 'Kwimenyereza ukoresheje urugero rwo mu Rwanda'],
      blocksEnJson: serializeLessonBlocks(starterBlocks),
      blocksRwJson: serializeLessonBlocks([])
    };

    await persistLesson(newRec, starterBlocks, [], true);
    setSelectedLessonId(newId);
    loadDraftFromLesson(newRec);
  }, [courseLessons, courseModules, loadDraftFromLesson, persistLesson, selectedCourseId]);

  const sampleGuideLesson = LESSONS_28[0];
  const sampleGuideBlocks = useMemo(
    () => convertStaticLessonToBlocks(sampleGuideLesson, adminSampleLang),
    [sampleGuideLesson, adminSampleLang]
  );

  const handleCreateDraftFromSampleStructure = useCallback(async () => {
    const nextDay =
      courseLessons.length > 0
        ? Math.min(365, Math.max(...courseLessons.map((l) => l.dayNumber || 1)) + 1)
        : 1;
    const newId = `${selectedCourseId}_lesson_${Date.now().toString(36)}`;
    const sampleEnBlocks = convertStaticLessonToBlocks(sampleGuideLesson, 'en');
    const sampleRwBlocks = convertStaticLessonToBlocks(sampleGuideLesson, 'rw');
    const newRec: StructuredLessonRecord = {
      id: newId,
      courseId: selectedCourseId,
      moduleId: courseModules[0]?.id || '',
      orderIndex: Math.min(200, courseLessons.length),
      dayNumber: nextDay,
      weekNumber: Math.min(52, Math.max(1, Math.ceil(nextDay / 7))),
      isSample: false,
      isRequired: true,
      estimatedMinutes: sampleGuideLesson.durationMinutes || 15,
      enStatus: 'draft',
      rwStatus: 'draft',
      releaseAtMs: 0,
      titleEn: `Day ${nextDay}: ${sampleGuideLesson.title.en} (Draft Template)`,
      titleRw: `Umunsi wa ${nextDay}: ${sampleGuideLesson.title.rw} (Draft)`,
      summaryEn: sampleGuideLesson.introduction.en,
      summaryRw: sampleGuideLesson.introduction.rw,
      deliverableEn: sampleGuideLesson.deliverable?.en || '',
      deliverableRw: sampleGuideLesson.deliverable?.rw || '',
      levelTag: sampleGuideLesson.levelTag || 'Practical AI',
      tools: sampleGuideLesson.tools || [],
      objectivesEn: sampleGuideLesson.objectives.en,
      objectivesRw: sampleGuideLesson.objectives.rw,
      blocksEnJson: serializeLessonBlocks(sampleEnBlocks),
      blocksRwJson: serializeLessonBlocks(sampleRwBlocks)
    };

    await persistLesson(newRec, sampleEnBlocks, sampleRwBlocks, true);
    setSelectedLessonId(newId);
    loadDraftFromLesson(newRec);
    setAdminSampleOpen(false);
    setStatusMessage('Created a new hidden draft from the Admin Sample Guide structure.');
  }, [courseLessons, courseModules, loadDraftFromLesson, persistLesson, sampleGuideLesson, selectedCourseId]);

  const handleCopySampleBlocksIntoDraft = useCallback(() => {
    if (!draft) return;
    const sampleEnBlocks = convertStaticLessonToBlocks(sampleGuideLesson, 'en');
    const sampleRwBlocks = convertStaticLessonToBlocks(sampleGuideLesson, 'rw');
    setBlocksEn(sampleEnBlocks);
    setBlocksRw(sampleRwBlocks);
    setDraft({
      ...draft,
      enStatus: 'draft',
      rwStatus: 'draft',
      isSample: false
    });
    setAdminSampleOpen(false);
    setStatusMessage('Copied sample block structure into current draft (kept hidden as Draft).');
  }, [draft, sampleGuideLesson]);

  useEffect(() => {
    if (quickCreateNonce > 0 && quickCreateNonce !== lastCreateNonceRef.current) {
      lastCreateNonceRef.current = quickCreateNonce;
      handleCreateLesson();
    }
  }, [quickCreateNonce, handleCreateLesson]);

  const handleDeleteLesson = async () => {
    if (!draft) return;
    const existsInFirestore = lessons.some((l) => l.id === draft.id);
    if (!existsInFirestore) return;
    const deletingId = draft.id;
    const deletingTitle = draft.titleEn;
    const remaining = courseLessons.filter((l) => l.id !== deletingId);
    try {
      await deleteDoc(doc(db, 'lessons', deletingId));
      await onWriteAudit({
        action: 'DELETE_LESSON',
        targetCollection: 'lessons',
        targetId: deletingId,
        summary: `Deleted lesson ${deletingTitle} (${deletingId})`
      });
      setConfirmDeleteLesson(false);
      if (remaining.length > 0) {
        setSelectedLessonId(remaining[0].id);
        loadDraftFromLesson(remaining[0]);
      } else {
        setSelectedLessonId('');
        setDraft(null);
        setBlocksEn([]);
        setBlocksRw([]);
      }
      await onRefreshData();
      onRefreshPublic();
      setStatusMessage(`Deleted "${deletingTitle}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `lessons/${deletingId}`);
    }
  };

  const loadVersions = async (lessonId: string) => {
    setLoadingVersions(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'lessonVersions'),
          where('lessonId', '==', lessonId),
          orderBy('createdAt', 'desc'),
          limit(20)
        )
      );
      setVersions(snap.docs.map((d) => d.data() as LessonVersion));
    } catch {
      // Fallback query without composite index requirement if index isn't created yet
      try {
        const snap = await getDocs(
          query(collection(db, 'lessonVersions'), where('lessonId', '==', lessonId), limit(20))
        );
        setVersions(snap.docs.map((d) => d.data() as LessonVersion));
      } catch {
        setVersions([]);
      }
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!draft) return;
    const versionId = `ver_${Date.now()}`;
    const snapshotPayload = {
      ...draft,
      blocksEnJson: serializeLessonBlocks(blocksEn),
      blocksRwJson: serializeLessonBlocks(blocksRw)
    };
    try {
      await setDoc(doc(db, 'lessonVersions', versionId), {
        id: versionId,
        lessonId: draft.id,
        courseId: draft.courseId,
        savedBy: user.email || user.uid,
        note: versionNote.trim() || `Manual snapshot (${blocksEn.length} EN / ${blocksRw.length} RW blocks)`,
        snapshotJson: JSON.stringify(snapshotPayload).slice(0, 249000),
        createdAt: serverTimestamp()
      });
      setVersionNote('');
      setStatusMessage('Version snapshot saved to history.');
      await loadVersions(draft.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `lessonVersions/${versionId}`);
    }
  };

  const handleRestoreVersion = async (ver: LessonVersion) => {
    try {
      const restored = JSON.parse(ver.snapshotJson) as StructuredLessonRecord;
      const nextEn = parseLessonBlocks(restored.blocksEnJson);
      const nextRw = parseLessonBlocks(restored.blocksRwJson);
      loadDraftFromLesson(restored);
      await persistLesson(restored, nextEn, nextRw, true);
      setStatusMessage(`Restored snapshot saved by ${ver.savedBy}`);
      setHistoryOpen(false);
    } catch {
      setStatusMessage('Could not parse version snapshot.');
    }
  };

  const handleCopyEnToRwDraft = () => {
    if (!draft) return;
    const copiedBlocks = blocksEn.map((b) => ({
      ...b,
      id: makeBlockId()
    }));
    setBlocksRw(copiedBlocks);
    setDraft({
      ...draft,
      titleRw: draft.titleRw.trim() || draft.titleEn,
      summaryRw: draft.summaryRw?.trim() || draft.summaryEn || '',
      objectivesRw:
        draft.objectivesRw && draft.objectivesRw.length > 0
          ? draft.objectivesRw
          : [...(draft.objectivesEn || [])],
      rwStatus: 'translation_needed'
    });
    setActiveLang('rw');
    setStatusMessage('Copied English structure into Kinyarwanda draft (marked Translation Needed).');
  };

  const handleLoadStaticBlueprintDay = (dayNum: number) => {
    if (!draft) return;
    const base = LESSONS_28.find((l) => l.dayNumber === dayNum);
    if (!base) return;
    const enB = convertStaticLessonToBlocks(base, 'en');
    const rwB = convertStaticLessonToBlocks(base, 'rw');
    setBlocksEn(enB);
    setBlocksRw(rwB);
    setDraft({
      ...draft,
      titleEn: base.title.en,
      titleRw: base.title.rw,
      summaryEn: base.introduction.en,
      summaryRw: base.introduction.rw,
      deliverableEn: base.deliverable?.en || draft.deliverableEn || '',
      deliverableRw: base.deliverable?.rw || draft.deliverableRw || '',
      levelTag: base.levelTag || draft.levelTag || '',
      tools: base.tools,
      objectivesEn: base.objectives.en,
      objectivesRw: base.objectives.rw,
      estimatedMinutes: base.durationMinutes
    });
    setStatusMessage(`Loaded Day ${dayNum} bilingual curriculum blocks.`);
  };

  const activeBlocks = activeLang === 'en' ? blocksEn : blocksRw;
  const setActiveBlocks = (updater: (prev: LessonBlock[]) => LessonBlock[]) => {
    if (activeLang === 'en') {
      setBlocksEn(updater);
    } else {
      setBlocksRw(updater);
    }
  };

  const updateBlock = (index: number, patch: Partial<LessonBlock>) => {
    setActiveBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  };

  const updateLangBlock = (targetLang: Language, index: number, patch: Partial<LessonBlock>) => {
    if (targetLang === 'en') {
      setBlocksEn((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
    } else {
      setBlocksRw((prev) => prev.map((b, i) => (i === index ? { ...b, ...patch } : b)));
    }
  };

  const applyFormatToken = (
    targetLang: Language,
    blockIndex: number,
    block: LessonBlock,
    tokenKind: 'bold' | 'bullets' | 'numbered' | 'link'
  ) => {
    const refKey = `${targetLang}_${block.id}`;
    const el = bodyTextareaRefs.current[refKey];
    const current = block.body || '';
    const start = el ? el.selectionStart : current.length;
    const end = el ? el.selectionEnd : current.length;
    const selected = current.slice(start, end);

    let insertText = '';
    if (tokenKind === 'bold') {
      insertText = `**${selected || 'important point'}**`;
    } else if (tokenKind === 'bullets') {
      const lines = (selected || 'Key takeaway one\nKey takeaway two')
        .split('\n')
        .map((l) => (l.trim().startsWith('- ') ? l : `- ${l.trim()}`))
        .join('\n');
      insertText = `${start > 0 && current[start - 1] !== '\n' ? '\n' : ''}${lines}`;
    } else if (tokenKind === 'numbered') {
      const lines = (selected || 'First step\nSecond step')
        .split('\n')
        .map((l, i) => (/^\d+\.\s/.test(l.trim()) ? l : `${i + 1}. ${l.trim()}`))
        .join('\n');
      insertText = `${start > 0 && current[start - 1] !== '\n' ? '\n' : ''}${lines}`;
    } else {
      insertText = `[${selected || 'Resource Label'}](https://)`;
    }

    const nextBody = current.slice(0, start) + insertText + current.slice(end);
    updateLangBlock(targetLang, blockIndex, { body: nextBody });
  };

  const copySingleBlockEnToRw = (idx: number) => {
    const src = blocksEn[idx];
    if (!src) return;
    const clone: LessonBlock = {
      ...src,
      id: makeBlockId(),
      ...(src.options ? { options: [...src.options] } : {}),
      ...(src.items ? { items: [...src.items] } : {}),
      ...(src.headers ? { headers: [...src.headers] } : {}),
      ...(src.rows ? { rows: src.rows.map((r) => [...r]) } : {})
    };
    setBlocksRw((prev) => {
      const next = [...prev];
      if (idx < next.length) {
        next[idx] = clone;
      } else {
        while (next.length < idx) {
          next.push(createDefaultBlock(blocksEn[next.length]?.type || 'rich_text'));
        }
        next.push(clone);
      }
      return next;
    });
    setStatusMessage(`Copied block #${idx + 1} from EN into RW.`);
  };

  const renderBlockTypeEditor = (
    block: LessonBlock,
    idx: number,
    blockLang: Language,
    onPatch: (patch: Partial<LessonBlock>) => void
  ) => {
    const courseMediaPool = draft
      ? courseMedia.filter((m) => m.courseId === draft.courseId)
      : [];

    return (
      <>
        {/* Common Title Field */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[15px]">
          <div>
            <label className="block text-sm text-[#5D5D66] mb-1">Block Heading / Title</label>
            <input
              type="text"
              value={block.title || ''}
              onChange={(e) => onPatch({ title: e.target.value })}
              className="w-full px-3 py-2 border border-black/15 rounded-lg"
            />
          </div>

          {block.type === 'callout' && (
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">Callout Style</label>
              <select
                value={block.variant || 'note'}
                onChange={(e) =>
                  onPatch({
                    variant: e.target.value as LessonBlock['variant']
                  })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="rwanda_context">Rwanda Context</option>
                <option value="tip">Practical Tip</option>
                <option value="warning">Mistake / Warning</option>
                <option value="note">Reference Note</option>
              </select>
            </div>
          )}

          {block.type === 'code' && (
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">Language / Format</label>
              <input
                type="text"
                value={block.language || 'prompt'}
                onChange={(e) => onPatch({ language: e.target.value })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
          )}
        </div>

        {/* Prose Blocks with Formatting Toolbar */}
        {(block.type === 'rich_text' ||
          block.type === 'callout' ||
          block.type === 'assignment' ||
          block.type === 'reflection') && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[#F9F9FB] border border-black/[0.08] rounded-lg">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => applyFormatToken(blockLang, idx, block, 'bold')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-white border border-black/10 rounded hover:border-[#0D7A5F]"
                  title="Wrap selected text in bold (**text**)"
                >
                  <Bold className="w-3.5 h-3.5" />
                  <span>Bold</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyFormatToken(blockLang, idx, block, 'bullets')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-white border border-black/10 rounded hover:border-[#0D7A5F]"
                  title="Insert bullet list"
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Bullets</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyFormatToken(blockLang, idx, block, 'numbered')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-white border border-black/10 rounded hover:border-[#0D7A5F]"
                  title="Insert numbered list"
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  <span>Numbered</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyFormatToken(blockLang, idx, block, 'link')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-white border border-black/10 rounded hover:border-[#0D7A5F]"
                  title="Insert clickable link"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Link</span>
                </button>
              </div>
              <span className="text-[11px] font-mono text-[#5D5D66]">
                Supports **bold**, lists &amp; links
              </span>
            </div>
            <textarea
              ref={(el) => {
                bodyTextareaRefs.current[`${blockLang}_${block.id}`] = el;
              }}
              rows={4}
              value={block.body || ''}
              onChange={(e) => onPatch({ body: e.target.value })}
              placeholder="Write instructional content..."
              className="w-full px-3 py-2.5 text-[15px] border border-black/15 rounded-lg"
            />
          </div>
        )}

        {block.type === 'code' && (
          <textarea
            rows={5}
            value={block.code || ''}
            onChange={(e) => onPatch({ code: e.target.value })}
            placeholder="Prompt formula or code snippet..."
            className="w-full px-3 py-2 text-sm font-mono border border-black/15 rounded-lg bg-[#F9F9FB]"
          />
        )}

        {(block.type === 'image' ||
          block.type === 'video' ||
          block.type === 'audio' ||
          block.type === 'download' ||
          block.type === 'external_resource') &&
          draft && (
            <div className="space-y-3 text-sm">
              {block.type === 'video' && (
                <div className="p-3 bg-[#F9F9FB] border border-black/[0.08] rounded-xl space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[#5D5D66] mb-1">
                        Attach from Course Video Library
                      </label>
                      <select
                        value={block.assetId || ''}
                        onChange={(e) => {
                          const picked = courseMediaPool.find((a) => a.id === e.target.value);
                          if (!picked) return;
                          onPatch({
                            url: picked.streamUrl,
                            assetId: picked.id,
                            storageProvider: picked.storageProvider,
                            accessLevel: picked.accessLevel,
                            ...(picked.posterUrl ? { posterUrl: picked.posterUrl } : {}),
                            ...(picked.captionsUrl ? { captionsUrl: picked.captionsUrl } : {}),
                            ...(picked.durationSeconds ? { durationSeconds: picked.durationSeconds } : {}),
                            ...(picked.resolutionLabel ? { resolutionLabel: picked.resolutionLabel } : {}),
                            fileSizeBytes: picked.sizeBytes,
                            ...(!block.title ? { title: picked.title } : {})
                          });
                        }}
                        className="w-full px-3 py-1.5 border border-black/15 rounded-lg bg-white"
                      >
                        <option value="">Select uploaded course video...</option>
                        {courseMediaPool
                          .filter((m) => m.mediaType === 'video')
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.title} ({a.resolutionLabel || 'HD'} · {formatBytesCompact(a.sizeBytes)})
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#5D5D66] mb-1">Streaming Access Policy</label>
                      <select
                        value={block.accessLevel || (draft.isSample ? 'sample_public' : 'enrolled_only')}
                        onChange={(e) =>
                          onPatch({
                            accessLevel: e.target.value as VideoAccessLevel
                          })
                        }
                        className="w-full px-3 py-1.5 border border-black/15 rounded-lg bg-white"
                      >
                        <option value="enrolled_only">Enrolled Learners Only</option>
                        <option value="sample_public">Public Sample Preview</option>
                        <option value="staff_only">Education Staff Only</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {(block.type === 'image' || block.type === 'audio' || block.type === 'download') && (
                <div className="p-3 bg-[#F9F9FB] border border-black/[0.08] rounded-xl">
                  <label className="block text-[#5D5D66] mb-1">
                    {block.type === 'image'
                      ? 'Pick from Course Image Library'
                      : block.type === 'audio'
                        ? 'Pick from Course Audio Library'
                        : 'Pick from Course Document Library'}
                  </label>
                  <select
                    value={block.assetId || ''}
                    onChange={(e) => {
                      const picked = courseMediaPool.find((a) => a.id === e.target.value);
                      if (!picked) return;
                      onPatch({
                        url: picked.streamUrl,
                        assetId: picked.id,
                        fileSizeBytes: picked.sizeBytes,
                        ...(!block.title ? { title: picked.title } : {}),
                        ...(block.type === 'download' && !block.label
                          ? { label: `Download ${picked.title}` }
                          : {})
                      });
                    }}
                    className="w-full px-3 py-1.5 border border-black/15 rounded-lg bg-white"
                  >
                    <option value="">
                      Select uploaded {block.type === 'download' ? 'document' : block.type} asset...
                    </option>
                    {courseMediaPool
                      .filter((m) =>
                        block.type === 'download'
                          ? m.mediaType === 'document'
                          : m.mediaType === block.type
                      )
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title} ({formatBytesCompact(a.sizeBytes)})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#5D5D66] mb-1">
                    {block.type === 'video'
                      ? 'Video Stream URL (or upload HD up to 2 GB)'
                      : 'Resource URL (or upload file)'}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={block.url || ''}
                      onChange={(e) => onPatch({ url: e.target.value })}
                      placeholder={
                        block.type === 'video'
                          ? 'https://youtube.com/... or /api/videos/.../stream'
                          : 'https://... or /api/files/...'
                      }
                      className="flex-1 min-w-0 px-3 py-1.5 border border-black/15 rounded-lg"
                    />
                    {block.type !== 'external_resource' && (
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 font-medium text-[#0D0D0F]">
                        <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                        <span>
                          {uploadingBlockId === `${blockLang}_${block.id}`
                            ? videoUploadProgress?.blockId === `${blockLang}_${block.id}`
                              ? `${videoUploadProgress.percent}%`
                              : 'Uploading...'
                            : block.type === 'video'
                              ? 'Upload HD'
                              : 'Upload'}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          accept={
                            block.type === 'download'
                              ? UPLOAD_RULES.resource.acceptAttr
                              : block.type === 'video'
                                ? HD_VIDEO_RULES.acceptAttr
                                : UPLOAD_RULES.course_media.acceptAttr
                          }
                          disabled={uploadingBlockId !== null}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            const uploadKey = `${blockLang}_${block.id}`;
                            setUploadingBlockId(uploadKey);
                            setStatusMessage(null);
                            try {
                              if (block.type === 'video') {
                                const controller = new AbortController();
                                videoUploadAbortRef.current = controller;
                                const accessLvl: VideoAccessLevel =
                                  block.accessLevel ||
                                  (draft.isSample ? 'sample_public' : 'enrolled_only');
                                setVideoUploadProgress({
                                  blockId: uploadKey,
                                  percent: 0,
                                  uploadedBytes: 0,
                                  totalBytes: file.size
                                });
                                const uploaded = await uploadCourseVideo(
                                  file,
                                  {
                                    courseId: draft.courseId,
                                    accessLevel: accessLvl,
                                    signal: controller.signal,
                                    onProgress: (percent, uploadedBytes, totalBytes) => {
                                      setVideoUploadProgress({
                                        blockId: uploadKey,
                                        percent,
                                        uploadedBytes,
                                        totalBytes
                                      });
                                    }
                                  },
                                  user
                                );
                                const assetId = `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                                const streamUrl = uploaded.streamUrl || uploaded.url;
                                const assetTitle = (
                                  block.title?.trim() || `D${draft.dayNumber}: ${uploaded.filename}`
                                ).slice(0, 180);
                                await setDoc(doc(db, 'courseMedia', assetId), {
                                  id: assetId,
                                  courseId: draft.courseId,
                                  title: assetTitle,
                                  mediaType: 'video',
                                  storageProvider: uploaded.storageProvider || 'server_stream',
                                  streamUrl: streamUrl.slice(0, 1200),
                                  ...(uploaded.fileId ? { fileId: uploaded.fileId } : {}),
                                  ...(uploaded.storagePath ? { storagePath: uploaded.storagePath } : {}),
                                  mimeType: uploaded.mimeType.slice(0, 120),
                                  sizeBytes: uploaded.sizeBytes,
                                  ...(uploaded.durationSeconds ? { durationSeconds: uploaded.durationSeconds } : {}),
                                  ...(uploaded.resolutionLabel ? { resolutionLabel: uploaded.resolutionLabel } : {}),
                                  ...(block.posterUrl ? { posterUrl: block.posterUrl.slice(0, 600) } : {}),
                                  ...(block.captionsUrl ? { captionsUrl: block.captionsUrl.slice(0, 600) } : {}),
                                  accessLevel: accessLvl,
                                  uploadedByUid: user.uid,
                                  uploadedByEmail: user.email || 'staff@aieducation.rw',
                                  createdAt: serverTimestamp(),
                                  updatedAt: serverTimestamp()
                                });
                                onPatch({
                                  url: streamUrl,
                                  assetId,
                                  storageProvider: uploaded.storageProvider || 'server_stream',
                                  accessLevel: accessLvl,
                                  fileSizeBytes: uploaded.sizeBytes,
                                  ...(uploaded.durationSeconds ? { durationSeconds: uploaded.durationSeconds } : {}),
                                  ...(uploaded.resolutionLabel ? { resolutionLabel: uploaded.resolutionLabel } : {})
                                });
                                await onRefreshData();
                                setStatusMessage(
                                  `Uploaded HD video "${uploaded.filename}" (${formatBytesCompact(uploaded.sizeBytes)}).`
                                );
                              } else {
                                const scope = block.type === 'download' ? 'resource' : 'course_media';
                                const uploaded = await uploadPlatformFile(file, scope, user);
                                const inferredMediaType: CourseMediaAsset['mediaType'] =
                                  block.type === 'download'
                                    ? 'document'
                                    : block.type === 'audio'
                                      ? 'audio'
                                      : 'image';
                                const assetId = `media_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                                await setDoc(doc(db, 'courseMedia', assetId), {
                                  id: assetId,
                                  courseId: draft.courseId,
                                  title: (block.title?.trim() || uploaded.filename).slice(0, 180),
                                  mediaType: inferredMediaType,
                                  storageProvider: uploaded.storageProvider || 'server_stream',
                                  streamUrl: uploaded.url.slice(0, 1200),
                                  fileId: uploaded.fileId,
                                  mimeType: (uploaded.mimeType || 'application/octet-stream').slice(0, 120),
                                  sizeBytes: Math.max(1, uploaded.sizeBytes || file.size),
                                  accessLevel: draft.isSample ? 'sample_public' : 'enrolled_only',
                                  uploadedByUid: user.uid,
                                  uploadedByEmail: user.email || 'staff@aieducation.rw',
                                  createdAt: serverTimestamp(),
                                  updatedAt: serverTimestamp()
                                });
                                onPatch({
                                  url: uploaded.url,
                                  assetId,
                                  fileSizeBytes: uploaded.sizeBytes,
                                  ...(block.type === 'download' && !block.label
                                    ? { label: `Download ${uploaded.filename}` }
                                    : {})
                                });
                                await onRefreshData();
                                setStatusMessage(`Uploaded ${uploaded.filename} and saved to Media Library.`);
                              }
                            } catch (err) {
                              setStatusMessage(err instanceof Error ? err.message : 'File upload failed.');
                            } finally {
                              videoUploadAbortRef.current = null;
                              setVideoUploadProgress(null);
                              setUploadingBlockId(null);
                            }
                          }}
                        />
                      </label>
                    )}
                    {videoUploadProgress?.blockId === `${blockLang}_${block.id}` && (
                      <button
                        type="button"
                        onClick={() => videoUploadAbortRef.current?.abort()}
                        className="p-1.5 border border-[#DC2626]/30 text-[#DC2626] rounded-lg hover:bg-[#FEF2F2]"
                        title="Cancel HD Upload"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {videoUploadProgress?.blockId === `${blockLang}_${block.id}` && (
                    <div className="mt-1.5 space-y-1">
                      <div className="h-1.5 w-full bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0D7A5F] transition-all"
                          style={{ width: `${videoUploadProgress.percent}%` }}
                        />
                      </div>
                      <p className="text-xs font-mono text-[#5D5D66]">
                        {videoUploadProgress.percent}% ·{' '}
                        {formatBytesCompact(videoUploadProgress.uploadedBytes)} /{' '}
                        {formatBytesCompact(videoUploadProgress.totalBytes)}
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[#5D5D66] mb-1">
                    {block.type === 'download' || block.type === 'external_resource'
                      ? 'Button Label'
                      : 'Caption'}
                  </label>
                  <input
                    type="text"
                    value={
                      block.type === 'download' || block.type === 'external_resource'
                        ? block.label || ''
                        : block.caption || ''
                    }
                    onChange={(e) =>
                      onPatch(
                        block.type === 'download' || block.type === 'external_resource'
                          ? { label: e.target.value }
                          : { caption: e.target.value }
                      )
                    }
                    className="w-full px-3 py-1.5 border border-black/15 rounded-lg"
                  />
                </div>
                {block.type === 'video' && (
                  <>
                    <div>
                      <label className="block text-[#5D5D66] mb-1">Poster Thumbnail URL</label>
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={block.posterUrl || ''}
                            onChange={(e) => onPatch({ posterUrl: e.target.value })}
                            placeholder="https://... or upload image"
                            className="flex-1 min-w-0 px-3 py-1.5 border border-black/15 rounded-lg"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 font-medium">
                            <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                            <span>Img</span>
                            <input
                              type="file"
                              className="hidden"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={uploadingBlockId !== null}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                setUploadingBlockId(`${blockLang}_${block.id}_poster`);
                                try {
                                  const up = await uploadPlatformFile(file, 'course_media', user);
                                  onPatch({ posterUrl: up.url });
                                  setStatusMessage(`Uploaded poster ${up.filename}`);
                                } catch (err) {
                                  setStatusMessage(
                                    err instanceof Error ? err.message : 'Poster upload failed.'
                                  );
                                } finally {
                                  setUploadingBlockId(null);
                                }
                              }}
                            />
                          </label>
                        </div>
                        {courseMediaPool.some((m) => m.mediaType === 'image') && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) onPatch({ posterUrl: e.target.value });
                            }}
                            className="w-full px-2.5 py-1 text-xs border border-black/15 rounded-lg bg-white text-[#5D5D66]"
                          >
                            <option value="">Or pick poster from Course Images...</option>
                            {courseMediaPool
                              .filter((m) => m.mediaType === 'image')
                              .map((img) => (
                                <option key={img.id} value={img.streamUrl}>
                                  {img.title}
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[#5D5D66] mb-1">Captions / Subtitles (.vtt URL)</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={block.captionsUrl || ''}
                          onChange={(e) => onPatch({ captionsUrl: e.target.value })}
                          placeholder="https://... or upload .vtt"
                          className="flex-1 min-w-0 px-3 py-1.5 border border-black/15 rounded-lg"
                        />
                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 font-medium">
                          <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                          <span>.VTT</span>
                          <input
                            type="file"
                            className="hidden"
                            accept=".vtt,text/vtt"
                            disabled={uploadingBlockId !== null}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingBlockId(`${blockLang}_${block.id}_vtt`);
                              try {
                                const up = await uploadPlatformFile(file, 'course_media', user);
                                onPatch({ captionsUrl: up.url });
                                setStatusMessage(`Uploaded captions ${up.filename}`);
                              } catch (err) {
                                setStatusMessage(
                                  err instanceof Error ? err.message : 'Captions upload failed.'
                                );
                              } finally {
                                setUploadingBlockId(null);
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    {(block.resolutionLabel || block.durationSeconds || block.fileSizeBytes) && (
                      <div className="md:col-span-2 text-xs font-mono text-[#5D5D66]">
                        Video metadata:{' '}
                        {[
                          block.resolutionLabel,
                          formatVideoDuration(block.durationSeconds),
                          block.fileSizeBytes ? formatBytesCompact(block.fileSizeBytes) : ''
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                    {block.url && (
                      <div className="md:col-span-2 pt-2">
                        <VideoStreamPlayer
                          url={block.url}
                          title={block.title || 'Lesson video preview'}
                          posterUrl={block.posterUrl}
                          captionsUrl={block.captionsUrl}
                          resolutionLabel={block.resolutionLabel}
                          durationSeconds={block.durationSeconds}
                          accessLevel={block.accessLevel}
                          lang={blockLang}
                          compact
                        />
                      </div>
                    )}
                  </>
                )}
                {block.type === 'image' && (
                  <div className="md:col-span-2">
                    <label className="block text-[#5D5D66] mb-1">Alt Text</label>
                    <input
                      type="text"
                      value={block.altText || ''}
                      onChange={(e) => onPatch({ altText: e.target.value })}
                      className="w-full px-3 py-1.5 border border-black/15 rounded-lg"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

        {block.type === 'interactive' && (
          <div className="space-y-2 text-sm">
            <input
              type="text"
              value={block.body || ''}
              onChange={(e) => onPatch({ body: e.target.value })}
              placeholder="Sandbox instruction for learner..."
              className="w-full px-3 py-1.5 border border-black/15 rounded-lg"
            />
            <textarea
              rows={3}
              value={block.promptTemplate || ''}
              onChange={(e) => onPatch({ promptTemplate: e.target.value })}
              placeholder="Editable starter prompt template..."
              className="w-full px-3 py-2 font-mono border border-black/15 rounded-lg bg-[#F9F9FB]"
            />
          </div>
        )}

        {block.type === 'checklist' && (
          <div className="space-y-2 text-sm">
            <input
              type="text"
              value={block.body || ''}
              onChange={(e) => onPatch({ body: e.target.value })}
              placeholder="Optional context sentence..."
              className="w-full px-3 py-1.5 border border-black/15 rounded-lg"
            />
            <label className="block text-[#5D5D66]">Checklist items (one per line)</label>
            <textarea
              rows={3}
              value={(block.items || []).join('\n')}
              onChange={(e) => onPatch({ items: e.target.value.split('\n') })}
              className="w-full px-3 py-2 border border-black/15 rounded-lg"
            />
          </div>
        )}

        {block.type === 'table' && (() => {
          const headers = block.headers && block.headers.length > 0 ? block.headers : ['Column 1', 'Column 2'];
          const rows =
            block.rows && block.rows.length > 0
              ? block.rows
              : [headers.map(() => '')];
          return (
            <div className="space-y-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#5D5D66] font-medium">
                  Visual Table Grid ({headers.length} columns · {rows.length} rows)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextHeaders = [...headers, `Column ${headers.length + 1}`];
                      const nextRows = rows.map((r) => [...r, '']);
                      onPatch({ headers: nextHeaders, rows: nextRows });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#F4F5F7] border border-black/10 rounded-lg hover:border-[#0D7A5F]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Column</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPatch({ headers, rows: [...rows, headers.map(() => '')] });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#F4F5F7] border border-black/10 rounded-lg hover:border-[#0D7A5F]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Row</span>
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto border border-black/10 rounded-xl bg-[#F9F9FB] p-2">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr>
                      {headers.map((h, cIdx) => (
                        <th key={cIdx} className="p-1 min-w-[120px]">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={h}
                              onChange={(e) => {
                                const nextH = headers.map((v, i) => (i === cIdx ? e.target.value : v));
                                onPatch({ headers: nextH, rows });
                              }}
                              placeholder={`Header ${cIdx + 1}`}
                              className="w-full px-2 py-1 text-xs font-semibold bg-white border border-black/15 rounded"
                            />
                            {headers.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextH = headers.filter((_, i) => i !== cIdx);
                                  const nextR = rows.map((r) => r.filter((_, i) => i !== cIdx));
                                  onPatch({ headers: nextH, rows: nextR });
                                }}
                                className="p-1 text-[#DC2626] hover:bg-white rounded"
                                title="Remove column"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {headers.map((_, cIdx) => (
                          <td key={cIdx} className="p-1">
                            <input
                              type="text"
                              value={row[cIdx] ?? ''}
                              onChange={(e) => {
                                const nextR = rows.map((r, ri) => {
                                  if (ri !== rIdx) return r;
                                  const padded = headers.map((_, ci) => r[ci] ?? '');
                                  padded[cIdx] = e.target.value;
                                  return padded;
                                });
                                onPatch({ headers, rows: nextR });
                              }}
                              placeholder="Cell value..."
                              className="w-full px-2 py-1 text-xs bg-white border border-black/10 rounded"
                            />
                          </td>
                        ))}
                        <td className="p-1 text-center">
                          {rows.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onPatch({ headers, rows: rows.filter((_, ri) => ri !== rIdx) })
                              }
                              className="p-1 text-[#DC2626] hover:bg-white rounded"
                              title="Remove row"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {block.type === 'quiz' && (() => {
          const opts = block.options && block.options.length > 0 ? block.options : ['Option A', 'Option B'];
          const safeCorrect = Math.min(Math.max(0, block.correctIndex ?? 0), opts.length - 1);
          return (
            <div className="space-y-3 text-sm">
              <input
                type="text"
                value={block.question || ''}
                onChange={(e) => onPatch({ question: e.target.value })}
                placeholder="Write the quick check question..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-medium"
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#5D5D66] font-medium">
                    Answer Choices (select the correct answer radio button)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onPatch({ options: [...opts, `Option ${opts.length + 1}`], correctIndex: safeCorrect })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#F4F5F7] border border-black/10 rounded-lg hover:border-[#0D7A5F]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Option</span>
                  </button>
                </div>
                {opts.map((opt, oIdx) => (
                  <div key={oIdx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`quiz_blk_${blockLang}_${block.id}`}
                      checked={safeCorrect === oIdx}
                      onChange={() => onPatch({ correctIndex: oIdx })}
                      title="Mark as correct option"
                      className="accent-[#0D7A5F]"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        onPatch({
                          options: opts.map((v, j) => (j === oIdx ? e.target.value : v))
                        })
                      }
                      placeholder={`Option ${oIdx + 1}`}
                      className={`flex-1 px-3 py-1.5 border rounded-lg ${
                        safeCorrect === oIdx ? 'border-[#0D7A5F]/50 bg-[#F2FBF8]' : 'border-black/15'
                      }`}
                    />
                    {opts.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextOpts = opts.filter((_, j) => j !== oIdx);
                          const nextCorrect =
                            safeCorrect >= nextOpts.length
                              ? Math.max(0, nextOpts.length - 1)
                              : safeCorrect > oIdx
                                ? safeCorrect - 1
                                : safeCorrect;
                          onPatch({ options: nextOpts, correctIndex: nextCorrect });
                        }}
                        className="p-1.5 text-[#DC2626] hover:bg-[#FEF2F2] rounded"
                        title="Remove option"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-[#5D5D66] mb-1">
                  Feedback Explanation (shown to learner after clicking)
                </label>
                <input
                  type="text"
                  value={block.explanation || ''}
                  onChange={(e) => onPatch({ explanation: e.target.value })}
                  placeholder="Explain why the correct answer is right..."
                  className="w-full px-3 py-1.5 border border-black/15 rounded-lg"
                />
              </div>
            </div>
          );
        })()}
      </>
    );
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    setActiveBlocks((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const completeness = draft
    ? evaluateTranslationCompleteness({
        titleEn: draft.titleEn,
        titleRw: draft.titleRw,
        summaryEn: draft.summaryEn,
        summaryRw: draft.summaryRw,
        blocksEnJson: serializeLessonBlocks(blocksEn),
        blocksRwJson: serializeLessonBlocks(blocksRw)
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Course + Lesson Picker + Actions */}
      <div className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-sm font-medium text-[#5D5D66] mb-1">Course</label>
              <select
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSelectedLessonId('');
                  setDraft(null);
                }}
                className="px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white min-w-[200px]"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}: {c.title.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#5D5D66] mb-1">
                Lesson ({courseLessons.length} in catalog)
              </label>
              <select
                value={draft?.id || selectedLessonId}
                onChange={(e) => {
                  const found = courseLessons.find((l) => l.id === e.target.value);
                  if (found) {
                    setSelectedLessonId(found.id);
                    loadDraftFromLesson(found);
                  }
                }}
                className="px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white min-w-[240px]"
              >
                {courseLessons.length === 0 ? (
                  <option value="">No Firestore lessons yet (click + New Lesson)</option>
                ) : (
                  courseLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      Day {l.dayNumber}: {l.titleEn}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAdminSampleOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium rounded-lg border transition-colors ${
                adminSampleOpen
                  ? 'bg-[#0D0D0F] text-white border-[#0D0D0F]'
                  : 'bg-[#F9F9FB] text-[#0D0D0F] border-black/15 hover:border-[#0D7A5F]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#0D7A5F]" />
              <span>Sample Guide (Admin Only)</span>
              {adminSampleOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleCreateLesson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium text-[#0D0D0F] border border-black/15 rounded-lg hover:border-black/35 bg-white"
            >
              <Plus className="w-4 h-4" />
              <span>New Lesson</span>
            </button>

            {draft && (
              <>
                <button
                  type="button"
                  onClick={() => setPreviewMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium rounded-lg border ${
                    previewMode
                      ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]'
                      : 'bg-white text-[#0D0D0F] border-black/15 hover:border-black/35'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span>{previewMode ? 'Exit Preview' : 'Learner Preview'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !historyOpen;
                    setHistoryOpen(next);
                    if (next) loadVersions(draft.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium text-[#0D0D0F] border border-black/15 rounded-lg hover:border-black/35 bg-white"
                >
                  <History className="w-4 h-4" />
                  <span>Versions</span>
                </button>

                <button
                  type="button"
                  onClick={() => persistLesson(draft, blocksEn, blocksRw, true)}
                  disabled={saveState === 'saving'}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg hover:bg-[#232329]"
                >
                  <Save className="w-4 h-4" />
                  <span>{saveState === 'saving' ? 'Saving...' : 'Save Lesson'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black/[0.06] text-[15px]">
          <div className="flex items-center gap-3 text-[#5D5D66]">
            {draft && <span className="font-mono text-sm">ID: {draft.id}</span>}
            {saveState === 'dirty' && <span className="text-[#D97706]">Unsaved changes (autosaving...)</span>}
            {saveState === 'saving' && <span className="text-[#0D7A5F]">Saving to Firestore...</span>}
            {statusMessage && <span className="text-[#0D7A5F]">{statusMessage}</span>}
          </div>

          {completeness && (
            <div className="flex items-center gap-2 text-sm font-medium tabular-nums">
              <span className="text-[#5D5D66]">
                EN {completeness.enBlockCount} blocks · RW {completeness.rwBlockCount} blocks
              </span>
              <span
                className={
                  completeness.percentComplete === 100 ? 'text-[#0D7A5F]' : 'text-[#D97706]'
                }
              >
                {completeness.percentComplete}% Bilingual
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Admin-Only Sample Reference Drawer */}
      {adminSampleOpen && (
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-black/[0.06]">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.06em] text-[#0D7A5F]">
                <Lock className="w-3.5 h-3.5" />
                <span>Admin-Only Authoring Reference · Never Visible to Students</span>
              </div>
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] text-[#0D0D0F] font-display">
                Model 16-Section Lesson Example ({sampleGuideLesson.title[adminSampleLang]})
              </h3>
              <p className="text-sm text-[#5D5D66] max-w-2xl">
                Use this reference structure when authoring new lessons so every lesson follows the AER standard. Copy its structure into a hidden draft and replace with your own course content.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-lg">
                <button
                  type="button"
                  onClick={() => setAdminSampleLang('en')}
                  className={`px-2.5 py-1 text-xs font-medium rounded ${
                    adminSampleLang === 'en' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setAdminSampleLang('rw')}
                  className={`px-2.5 py-1 text-xs font-medium rounded ${
                    adminSampleLang === 'rw' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                  }`}
                >
                  RW
                </button>
              </div>
              <button
                type="button"
                onClick={handleCreateDraftFromSampleStructure}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Draft from Sample</span>
              </button>
              {draft && (
                <button
                  type="button"
                  onClick={handleCopySampleBlocksIntoDraft}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0D0D0F] border border-black/15 rounded-lg hover:border-black/35 bg-white"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy Structure to Current Draft</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAdminSampleOpen(false)}
                className="px-3 py-2 text-sm text-[#5D5D66] hover:text-[#0D0D0F]"
              >
                Close
              </button>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto admin-scroll pr-2 border border-black/[0.06] rounded-xl p-5 bg-[#F9F9FB]">
            <LessonBlocksRenderer
              lang={adminSampleLang}
              blocks={sampleGuideBlocks}
              courseId={selectedCourseId}
            />
          </div>
        </div>
      )}

      {/* Workspace Split: Left Outline Rail + Right Lesson Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-black/[0.08] rounded-2xl p-4 space-y-3 lg:sticky lg:top-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
              Outline ({courseLessons.length})
            </h3>
            <button
              type="button"
              onClick={handleCreateLesson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-medium text-white bg-[#0D7A5F] rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-[#5D5D66] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={railSearch}
              onChange={(e) => setRailSearch(e.target.value)}
              placeholder="Jump to day or title..."
              className="w-full pl-9 pr-3 py-2 text-[15px] bg-[#F9F9FB] border border-black/10 rounded-lg focus:outline-none focus:border-[#0D7A5F]"
            />
          </div>
          <div className="space-y-1.5 max-h-[60vh] overflow-y-auto admin-scroll pr-1">
            {filteredRailLessons.length === 0 ? (
              <p className="text-[15px] text-[#5D5D66] py-4 text-center">No matching lessons.</p>
            ) : (
              filteredRailLessons.map((les) => {
                const isSelected = (draft?.id || selectedLessonId) === les.id;
                const enB = parseLessonBlocks(les.blocksEnJson).length;
                const rwB = parseLessonBlocks(les.blocksRwJson).length;
                return (
                  <button
                    key={les.id}
                    type="button"
                    onClick={() => {
                      setSelectedLessonId(les.id);
                      loadDraftFromLesson(les);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors text-[15px] ${
                      isSelected
                        ? 'bg-[#0D0D0F] text-white border-[#0D0D0F]'
                        : 'bg-white text-[#0D0D0F] border-black/[0.06] hover:border-black/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-medium tabular-nums">
                      <span className={isSelected ? 'text-[#34D399]' : 'text-[#0D7A5F]'}>
                        Day {les.dayNumber}
                      </span>
                      <span className={isSelected ? 'text-white/70' : 'text-[#5D5D66]'}>
                        {enB}/{rwB} blk{les.isSample ? ' · Sample' : ''}
                      </span>
                    </div>
                    <p className="font-medium truncate mt-0.5">{les.titleEn}</p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <div className="lg:col-span-8 xl:col-span-9 min-w-0">
          {!draft ? (
            <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-2xl p-8 sm:p-10 space-y-5">
              <div className="max-w-xl mx-auto text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.06em] text-[#5D5D66]">
                  <Lock className="w-3.5 h-3.5 text-[#0D7A5F]" />
                  <span>Course Draft Workspace · No Live Student Lessons Yet</span>
                </div>
                <p className="text-[17px] font-semibold text-[#0D0D0F]">
                  This course does not have any structured lessons yet.
                </p>
                <p className="text-sm text-[#5D5D66]">
                  Every lesson you create starts hidden in Draft mode until you explicitly publish it and its parent module &amp; course. Open the Admin-Only Sample Guide anytime to see a model 16-section lesson.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCreateLesson}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Blank 16-Part Draft Lesson</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminSampleOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0D7A5F] bg-white border border-[#0D7A5F]/35 rounded-lg hover:bg-[#F2FBF8]"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>View Admin-Only Sample Guide</span>
                  </button>
                </div>
              </div>
            </div>
          ) : historyOpen ? (
        /* VERSION HISTORY PANEL */
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
                Version History & Snapshot Restore
              </h3>
              <p className="text-sm text-[#5D5D66]">
                Save immutable checkpoints before major edits or curriculum updates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="px-3 py-1.5 text-sm border border-black/15 rounded-lg"
            >
              Close History
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={versionNote}
              onChange={(e) => setVersionNote(e.target.value)}
              placeholder="Snapshot note (e.g. Updated Rwanda MoMo example)..."
              className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-black/15 rounded-lg"
            />
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg"
            >
              Save Version Snapshot
            </button>
          </div>

          {loadingVersions ? (
            <p className="text-sm text-[#5D5D66]">Loading snapshots...</p>
          ) : versions.length === 0 ? (
            <p className="text-sm text-[#5D5D66]">No snapshots saved for this lesson yet.</p>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {versions.map((ver) => (
                <div key={ver.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-[#0D0D0F]">{ver.note || 'Saved Snapshot'}</p>
                    <p className="font-mono text-[#5D5D66]">
                      {ver.id} · By {ver.savedBy}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreVersion(ver)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-black/15 rounded-lg hover:border-[#0D7A5F] text-[#0D0D0F]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : previewMode ? (
        /* LIVE LEARNER PREVIEW MODE */
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-black/[0.08]">
            <div className="flex items-center gap-2 p-1 bg-[#F4F5F7] rounded-lg">
              <button
                type="button"
                onClick={() => setActiveLang('en')}
                className={`px-3 py-1 text-sm rounded-md font-medium ${
                  activeLang === 'en' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                }`}
              >
                Preview English
              </button>
              <button
                type="button"
                onClick={() => setActiveLang('rw')}
                className={`px-3 py-1 text-sm rounded-md font-medium ${
                  activeLang === 'rw' ? 'bg-white text-[#0D0D0F]' : 'text-[#5D5D66]'
                }`}
              >
                Preview Kinyarwanda
              </button>
            </div>
            <span className="text-sm font-medium text-[#0D7A5F]">
              Live Learner Preview · Day {draft.dayNumber} · {draft.estimatedMinutes || 15} min
            </span>
          </div>

          <header className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0D0D0F]">
              {activeLang === 'en' ? draft.titleEn : draft.titleRw}
            </h2>
            <p className="text-base text-[#5D5D66] leading-relaxed">
              {activeLang === 'en' ? draft.summaryEn : draft.summaryRw}
            </p>
          </header>

          <LessonBlocksRenderer
            lang={activeLang}
            blocks={activeLang === 'en' ? blocksEn : blocksRw}
            courseId={draft.courseId}
          />
        </div>
      ) : (
        /* STRUCTURED 14-BLOCK EDITOR */
        <div className="space-y-6">
          {/* 4-Step Guided Lesson Authoring Progress Bar */}
          {(() => {
            const hasEn = draft.titleEn.trim().length > 0 && blocksEn.length > 0;
            const hasRw = draft.titleRw.trim().length > 0 && blocksRw.length > 0;
            const isEnPublished = draft.enStatus === 'published';
            const isRwPublished = draft.rwStatus === 'published';

            const lessonSteps = [
              { id: 'en', num: '01', label: 'English Content', done: hasEn },
              { id: 'rw', num: '02', label: 'Kinyarwanda', done: hasRw },
              { id: 'preview', num: '03', label: 'Learner Preview', done: previewMode || (hasEn && hasRw) },
              { id: 'publish', num: '04', label: 'Publish Lesson', done: isEnPublished }
            ];

            return (
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {lessonSteps.map((st, idx) => (
                      <React.Fragment key={st.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (st.id === 'en') {
                              setPreviewMode(false);
                              setActiveLang('en');
                            } else if (st.id === 'rw') {
                              setPreviewMode(false);
                              setActiveLang('rw');
                            } else if (st.id === 'preview') {
                              setPreviewMode(true);
                            } else if (st.id === 'publish') {
                              const nextRec: StructuredLessonRecord = {
                                ...draft,
                                enStatus: 'published',
                                rwStatus: hasRw ? 'published' : draft.rwStatus
                              };
                              setDraft(nextRec);
                              persistLesson(nextRec, blocksEn, blocksRw, true);
                            }
                          }}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
                            st.done
                              ? 'border-[#0D7A5F]/35 bg-[#F2FBF8] text-[#0D7A5F]'
                              : 'border-black/10 bg-[#F9F9FB] text-[#5D5D66] hover:border-black/25'
                          }`}
                        >
                          {st.done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0D7A5F]" />
                          ) : (
                            <span className="font-mono text-xs tabular-nums">{st.num}</span>
                          )}
                          <span>{st.label}</span>
                        </button>
                        {idx < lessonSteps.length - 1 && (
                          <ArrowRight className="w-3.5 h-3.5 text-black/25 hidden sm:block" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  <div>
                    {!hasEn ? (
                      <span className="text-xs font-medium text-[#B45309]">
                        Add a title and at least 1 English block to continue
                      </span>
                    ) : !hasRw ? (
                      <button
                        type="button"
                        onClick={handleCopyEnToRwDraft}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
                      >
                        <span>Next: Copy EN to Kinyarwanda</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : !isEnPublished ? (
                      <button
                        type="button"
                        onClick={() => {
                          const nextRec: StructuredLessonRecord = {
                            ...draft,
                            enStatus: 'published',
                            rwStatus: hasRw ? 'published' : draft.rwStatus
                          };
                          setDraft(nextRec);
                          persistLesson(nextRec, blocksEn, blocksRw, true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
                      >
                        <span>Publish Lesson ({hasRw && !isRwPublished ? 'EN + RW' : 'EN'})</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPreviewMode(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0D7A5F] bg-[#F2FBF8] border border-[#0D7A5F]/35 rounded-lg"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Published · Preview Live Lesson</span>
                      </button>
                    )}
                  </div>
                </div>

                {draft.isSample && draft.enStatus !== 'published' && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl border border-[#B45309]/30 bg-[#FFFBEB] text-sm text-[#92400E]">
                    <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    <p>
                      This lesson is flagged as a <strong>Free Sample</strong>, but because <strong>EN Publish State is Draft</strong>, students and public visitors cannot see it yet. Set EN Publish State to <strong>Published</strong> (and publish its parent module &amp; course) when ready.
                    </p>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Lesson Identity & Settings */}
          <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-2xl p-5 grid grid-cols-2 sm:grid-cols-6 gap-3 text-[15px]">
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">Module</label>
              <select
                value={draft.moduleId || ''}
                onChange={(e) => setDraft({ ...draft, moduleId: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg"
              >
                <option value="">Unassigned</option>
                {courseModules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.orderIndex + 1}. {m.titleEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">Day #</label>
              <input
                type="number"
                min={1}
                max={365}
                value={draft.dayNumber}
                onChange={(e) => setDraft({ ...draft, dayNumber: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">Est. Minutes</label>
              <input
                type="number"
                min={1}
                max={600}
                value={draft.estimatedMinutes || 15}
                onChange={(e) => setDraft({ ...draft, estimatedMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">EN Publish State</label>
              <select
                value={draft.enStatus || 'draft'}
                onChange={(e) =>
                  setDraft({ ...draft, enStatus: e.target.value as 'draft' | 'published' })
                }
                className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-[#5D5D66] mb-1">RW Publish State</label>
              <select
                value={draft.rwStatus || 'draft'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rwStatus: e.target.value as 'draft' | 'translation_needed' | 'published'
                  })
                }
                className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg"
              >
                <option value="draft">Draft</option>
                <option value="translation_needed">Translation Needed</option>
                <option value="published">Published</option>
              </select>
            </div>
            <div className="flex flex-col justify-end gap-1.5">
              <label className="inline-flex items-center gap-2 text-[#0D0D0F]">
                <input
                  type="checkbox"
                  checked={draft.isSample}
                  onChange={(e) => setDraft({ ...draft, isSample: e.target.checked })}
                />
                <span>Free Sample</span>
              </label>
              <label className="inline-flex items-center gap-2 text-[#0D0D0F]">
                <input
                  type="checkbox"
                  checked={draft.isRequired !== false}
                  onChange={(e) => setDraft({ ...draft, isRequired: e.target.checked })}
                />
                <span>Required</span>
              </label>
            </div>
          </div>

          {/* Language Switcher + Helpers */}
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setSideBySideMode(false);
                      setActiveLang('en');
                    }}
                    className={`px-3.5 py-2 text-[15px] font-medium rounded-lg ${
                      !sideBySideMode && activeLang === 'en'
                        ? 'bg-white text-[#0D0D0F] shadow-xs'
                        : 'text-[#5D5D66]'
                    }`}
                  >
                    English (EN) · {blocksEn.length} blocks
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSideBySideMode(false);
                      setActiveLang('rw');
                    }}
                    className={`px-3.5 py-2 text-[15px] font-medium rounded-lg ${
                      !sideBySideMode && activeLang === 'rw'
                        ? 'bg-white text-[#0D0D0F] shadow-xs'
                        : 'text-[#5D5D66]'
                    }`}
                  >
                    Kinyarwanda (RW) · {blocksRw.length} blocks
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSideBySideMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium rounded-xl border transition-colors ${
                    sideBySideMode
                      ? 'bg-[#0D7A5F] text-white border-[#0D7A5F]'
                      : 'bg-white text-[#0D0D0F] border-black/15 hover:border-[#0D7A5F]'
                  }`}
                >
                  <Columns2 className="w-4 h-4" />
                  <span>Side-by-Side EN | RW</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyEnToRwDraft}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-[#0D7A5F]"
                >
                  <Languages className="w-4 h-4 text-[#0D7A5F]" />
                  <span>Copy EN Structure → RW Draft</span>
                </button>

                {selectedCourseId === 'challenge-28' && draft.dayNumber <= 28 && (
                  <button
                    type="button"
                    onClick={() => handleLoadStaticBlueprintDay(draft.dayNumber)}
                    className="px-3.5 py-2 text-[15px] font-medium border border-black/15 rounded-lg hover:border-black/35"
                  >
                    Load Day {draft.dayNumber} Static Content
                  </button>
                )}

                {lessons.some((l) => l.id === draft.id) &&
                  (confirmDeleteLesson ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DC2626]/35 bg-[#FEF2F2]">
                      <span className="text-xs font-medium text-[#DC2626]">Delete this lesson?</span>
                      <button
                        type="button"
                        onClick={handleDeleteLesson}
                        className="px-2 py-1 text-xs font-semibold text-white bg-[#DC2626] rounded"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLesson(false)}
                        className="px-2 py-1 text-xs border border-black/15 bg-white rounded"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLesson(true)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-[15px] text-[#DC2626] border border-[#DC2626]/25 rounded-lg hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  ))}
              </div>
            </div>

            {/* Title, Summary & Objectives (Single-Language or Side-by-Side EN | RW) */}
            {sideBySideMode ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Lesson Title (EN)</label>
                    <input
                      type="text"
                      value={draft.titleEn}
                      onChange={(e) => setDraft({ ...draft, titleEn: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Lesson Title (RW)</label>
                    <input
                      type="text"
                      value={draft.titleRw}
                      onChange={(e) => setDraft({ ...draft, titleRw: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Introduction / Summary (EN)</label>
                    <textarea
                      rows={2}
                      value={draft.summaryEn || ''}
                      onChange={(e) => setDraft({ ...draft, summaryEn: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Introduction / Summary (RW)</label>
                    <textarea
                      rows={2}
                      value={draft.summaryRw || ''}
                      onChange={(e) => setDraft({ ...draft, summaryRw: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Expected Deliverable (EN)</label>
                    <input
                      type="text"
                      value={draft.deliverableEn || ''}
                      onChange={(e) => setDraft({ ...draft, deliverableEn: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Expected Deliverable (RW)</label>
                    <input
                      type="text"
                      value={draft.deliverableRw || ''}
                      onChange={(e) => setDraft({ ...draft, deliverableRw: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Objectives (EN, one per line)</label>
                    <textarea
                      rows={2}
                      value={draft.objectivesEn?.join('\n') || ''}
                      onChange={(e) => setDraft({ ...draft, objectivesEn: e.target.value.split('\n') })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Objectives (RW, one per line)</label>
                    <textarea
                      rows={2}
                      value={draft.objectivesRw?.join('\n') || ''}
                      onChange={(e) => setDraft({ ...draft, objectivesRw: e.target.value.split('\n') })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Competency Level Tag</label>
                    <input
                      type="text"
                      value={draft.levelTag || ''}
                      onChange={(e) => setDraft({ ...draft, levelTag: e.target.value })}
                      placeholder="e.g. Level 1 · 3.1"
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Scheduled Release Date (Optional)</label>
                    <input
                      type="date"
                      value={draft.releaseAt || ''}
                      onChange={(e) => setDraft({ ...draft, releaseAt: e.target.value })}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Lesson Title ({activeLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    value={activeLang === 'en' ? draft.titleEn : draft.titleRw}
                    onChange={(e) =>
                      setDraft(
                        activeLang === 'en'
                          ? { ...draft, titleEn: e.target.value }
                          : { ...draft, titleRw: e.target.value }
                      )
                    }
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Scheduled Release Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={draft.releaseAt || ''}
                    onChange={(e) => setDraft({ ...draft, releaseAt: e.target.value })}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Lesson Introduction / Summary ({activeLang.toUpperCase()})
                  </label>
                  <textarea
                    rows={2}
                    value={activeLang === 'en' ? draft.summaryEn || '' : draft.summaryRw || ''}
                    onChange={(e) =>
                      setDraft(
                        activeLang === 'en'
                          ? { ...draft, summaryEn: e.target.value }
                          : { ...draft, summaryRw: e.target.value }
                      )
                    }
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium mb-1">
                      Expected Lesson Deliverable ({activeLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={
                        activeLang === 'en' ? draft.deliverableEn || '' : draft.deliverableRw || ''
                      }
                      onChange={(e) =>
                        setDraft(
                          activeLang === 'en'
                            ? { ...draft, deliverableEn: e.target.value }
                            : { ...draft, deliverableRw: e.target.value }
                        )
                      }
                      placeholder={
                        activeLang === 'en'
                          ? 'e.g. Prompt Quality Checklist & Tested Rewrite'
                          : 'Urugero: Urutonde rwo gusuzuma amabwiriza'
                      }
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Competency Level Tag
                    </label>
                    <input
                      type="text"
                      value={draft.levelTag || ''}
                      onChange={(e) => setDraft({ ...draft, levelTag: e.target.value })}
                      placeholder="e.g. Level 1 · 3.1"
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Learning Objectives ({activeLang.toUpperCase()}, one per line)
                  </label>
                  <textarea
                    rows={2}
                    value={
                      (activeLang === 'en' ? draft.objectivesEn : draft.objectivesRw)?.join('\n') || ''
                    }
                    onChange={(e) => {
                      const lines = e.target.value.split('\n');
                      setDraft(
                        activeLang === 'en'
                          ? { ...draft, objectivesEn: lines }
                          : { ...draft, objectivesRw: lines }
                      );
                    }}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
              </div>
            )}

            {/* Templates & Add Block Toolbar */}
            <div className="bg-[#F9F9FB] border border-black/[0.08] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={newBlockType}
                  onChange={(e) => setNewBlockType(e.target.value as LessonBlockType)}
                  className="px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  {BLOCK_TYPE_META.map((meta) => (
                    <option key={meta.type} value={meta.type}>
                      {meta.label} — {meta.description}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = createDefaultBlock(newBlockType);
                    if (sideBySideMode) {
                      setBlocksEn((prev) => [...prev, fresh]);
                      setBlocksRw((prev) => [...prev, { ...fresh, id: makeBlockId() }]);
                    } else {
                      setActiveBlocks((prev) => [...prev, fresh]);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[15px] font-medium text-white bg-[#0D0D0F] rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  <span>{sideBySideMode ? 'Add Paired Block' : 'Add Block'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const std = LESSON_STARTER_TEMPLATES.find((p) => p.id === 'blueprint_16_part');
                    if (std) {
                      setActiveBlocks((prev) => [...prev, ...std.buildBlocks()]);
                      setStatusMessage(`Inserted 16-Section Lesson Standard blocks into ${activeLang.toUpperCase()}.`);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[15px] font-medium text-[#0D7A5F] bg-white border border-[#0D7A5F]/35 rounded-lg hover:bg-[#F2FBF8]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Apply Blueprint 16-Section Standard</span>
                </button>

                <select
                  defaultValue=""
                  onChange={(e) => {
                    const preset = LESSON_STARTER_TEMPLATES.find((p) => p.id === e.target.value);
                    if (preset) {
                      setActiveBlocks((prev) => [...prev, ...preset.buildBlocks()]);
                      e.target.value = '';
                    }
                  }}
                  className="px-3 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  <option value="" disabled>
                    + Insert Reusable Lesson Template...
                  </option>
                  {LESSON_STARTER_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Blocks Stack: Side-by-Side EN | RW or Single-Language */}
            {sideBySideMode ? (
              <div className="space-y-4">
                {Math.max(blocksEn.length, blocksRw.length) === 0 ? (
                  <div className="p-8 text-center border border-dashed border-black/15 rounded-xl text-[15px] text-[#5D5D66]">
                    No blocks yet. Click &ldquo;Add Paired Block&rdquo; above to begin.
                  </div>
                ) : (
                  Array.from({ length: Math.max(blocksEn.length, blocksRw.length) }).map((_, idx) => {
                    const enB = blocksEn[idx];
                    const rwB = blocksRw[idx];
                    const enMeta = enB ? BLOCK_TYPE_META.find((m) => m.type === enB.type) : null;
                    const rwMeta = rwB ? BLOCK_TYPE_META.find((m) => m.type === rwB.type) : null;
                    return (
                      <div key={`pair_${idx}`} className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                        <div className="border border-black/[0.1] rounded-xl p-4 bg-white space-y-3">
                          {enB ? (
                            <>
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/[0.06]">
                                <div className="flex items-center gap-2 text-[15px]">
                                  <span className="font-mono font-semibold text-[#0D7A5F] tabular-nums">
                                    EN #{idx + 1}
                                  </span>
                                  <span className="font-semibold text-[#0D0D0F]">
                                    {enMeta?.label || enB.type}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => copySingleBlockEnToRw(idx)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0D7A5F] bg-[#F2FBF8] border border-[#0D7A5F]/25 rounded hover:bg-[#E6F7F2]"
                                  >
                                    <Languages className="w-3 h-3" />
                                    <span>Copy EN → RW</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBlocksEn((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="p-1.5 border border-black/10 rounded hover:bg-[#FEF2F2] text-[#DC2626]"
                                    title="Delete EN Block"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              {renderBlockTypeEditor(enB, idx, 'en', (patch) =>
                                updateLangBlock('en', idx, patch)
                              )}
                            </>
                          ) : (
                            <div className="py-6 text-center text-sm text-[#5D5D66]">
                              No English block at position #{idx + 1}.
                            </div>
                          )}
                        </div>

                        <div className="border border-black/[0.1] rounded-xl p-4 bg-white space-y-3">
                          {rwB ? (
                            <>
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/[0.06]">
                                <div className="flex items-center gap-2 text-[15px]">
                                  <span className="font-mono font-semibold text-[#0D7A5F] tabular-nums">
                                    RW #{idx + 1}
                                  </span>
                                  <span className="font-semibold text-[#0D0D0F]">
                                    {rwMeta?.label || rwB.type}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBlocksRw((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-1.5 border border-black/10 rounded hover:bg-[#FEF2F2] text-[#DC2626]"
                                  title="Delete RW Block"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {renderBlockTypeEditor(rwB, idx, 'rw', (patch) =>
                                updateLangBlock('rw', idx, patch)
                              )}
                            </>
                          ) : (
                            <div className="py-8 text-center space-y-3">
                              <p className="text-sm text-[#5D5D66]">
                                Kinyarwanda block #{idx + 1} not translated yet.
                              </p>
                              {enB && (
                                <button
                                  type="button"
                                  onClick={() => copySingleBlockEnToRw(idx)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-[#0D7A5F] bg-[#F2FBF8] border border-[#0D7A5F]/30 rounded-lg"
                                >
                                  <Languages className="w-4 h-4" />
                                  <span>Copy EN Block #{idx + 1} to Translate</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {activeBlocks.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-black/15 rounded-xl text-[15px] text-[#5D5D66]">
                    No blocks in {activeLang.toUpperCase()} yet. Use &ldquo;Add Block&rdquo; or insert a starter template above.
                  </div>
                ) : (
                  activeBlocks.map((block, idx) => {
                    const meta = BLOCK_TYPE_META.find((m) => m.type === block.type);
                    return (
                      <div
                        key={block.id}
                        className="border border-black/[0.1] rounded-xl p-4 bg-white space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/[0.06]">
                          <div className="flex items-center gap-2 text-[15px]">
                            <span className="font-mono font-semibold text-[#0D7A5F] tabular-nums">
                              #{idx + 1}
                            </span>
                            <span className="font-semibold text-[#0D0D0F]">
                              {meta?.label || block.type}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveBlock(idx, -1)}
                              disabled={idx === 0}
                              className="p-1.5 border border-black/10 rounded hover:bg-[#F9F9FB] disabled:opacity-40"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveBlock(idx, 1)}
                              disabled={idx === activeBlocks.length - 1}
                              className="p-1.5 border border-black/10 rounded hover:bg-[#F9F9FB] disabled:opacity-40"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveBlocks((prev) => {
                                  const clone = { ...block, id: makeBlockId() };
                                  const copy = [...prev];
                                  copy.splice(idx + 1, 0, clone);
                                  return copy;
                                })
                              }
                              className="p-1.5 border border-black/10 rounded hover:bg-[#F9F9FB]"
                              title="Duplicate Block"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveBlocks((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1.5 border border-black/10 rounded hover:bg-[#FEF2F2] text-[#DC2626]"
                              title="Delete Block"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {renderBlockTypeEditor(block, idx, activeLang, (patch) =>
                          updateBlock(idx, patch)
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
