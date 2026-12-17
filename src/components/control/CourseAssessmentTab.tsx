import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  HelpCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  Course,
  CourseGradingPolicy,
  CourseModule,
  CourseProjectDef,
  DynamicQuiz,
  QuizQuestionItem,
  ResourceItem,
  RubricConfig,
  RubricCriterionWeight
} from '../../types';
import { FINAL_PROJECT_RUBRIC_7, PRACTICAL_PROJECTS } from '../../data/curriculum';
import {
  parseCourseGradingPolicy,
  parseCourseProjects,
  parseQuizQuestions,
  parseRubricCriteria
} from '../../lib/domain';
import { UPLOAD_RULES, uploadPlatformFile } from '../../lib/uploads';
import type { AuditWriteParams } from './ControlCenterTypes';

interface CourseAssessmentTabProps {
  user: User;
  course: Course;
  modules: CourseModule[];
  quizzes: DynamicQuiz[];
  resources: ResourceItem[];
  rubrics: RubricConfig[];
  buildCoursePayload: (c: Course, overrideStatus?: Course['status']) => Record<string, unknown>;
  onCourseUpdated: (next: Course) => void;
  onWriteAudit: (params: AuditWriteParams) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onRefreshPublic: () => void;
}

type AssessmentSubView = 'grading' | 'projects' | 'rubric' | 'quizzes' | 'resources';

function makeEmptyQuestion(idx: number): QuizQuestionItem {
  return {
    id: `q_${Date.now().toString(36)}_${idx}`,
    type: 'multiple_choice',
    questionEn: '',
    questionRw: '',
    optionsEn: ['Option A', 'Option B', 'Option C', 'Option D'],
    optionsRw: ['Igisubizo A', 'Igisubizo B', 'Igisubizo C', 'Igisubizo D'],
    correctIndex: 0,
    correctText: '',
    marks: 1,
    explanationEn: '',
    explanationRw: ''
  };
}

function makeEmptyProject(idx: number): CourseProjectDef {
  return {
    id: `proj_${Date.now().toString(36)}_${idx}`,
    key: 'custom',
    number: String(idx).padStart(2, '0'),
    titleEn: '',
    titleRw: '',
    summaryEn: '',
    summaryRw: '',
    deliverableEn: '',
    deliverableRw: '',
    tools: ['ChatGPT', 'Google Docs'],
    workflowStepsEn: ['Define target problem and input', 'Build and test prompt/workflow', 'Verify accuracy and safety'],
    workflowStepsRw: ['Sobanura ikibazo n’ibyinjira', 'Kora kandi ugerageze umuyoboro', 'Genzura ukuri n’umutekano'],
    isRequired: true
  };
}

export function CourseAssessmentTab({
  user,
  course,
  modules,
  quizzes,
  resources,
  rubrics,
  buildCoursePayload,
  onCourseUpdated,
  onWriteAudit,
  onRefreshData,
  onRefreshPublic
}: CourseAssessmentTabProps) {
  const [subView, setSubView] = useState<AssessmentSubView>('grading');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // 1. GRADING POLICY STATE
  const [policy, setPolicy] = useState<CourseGradingPolicy>(() => parseCourseGradingPolicy(course));
  const [certificateEligible, setCertificateEligible] = useState<boolean>(
    course.certificateEligible !== false
  );

  // 2. PRACTICAL PROJECTS STATE
  const [projects, setProjects] = useState<CourseProjectDef[]>(() => parseCourseProjects(course));
  const [allowCustomProject, setAllowCustomProject] = useState<boolean>(
    course.allowCustomProject !== false
  );
  const [editingProjIndex, setEditingProjIndex] = useState<number | null>(null);

  // 3. RUBRIC STATE
  const existingRubric = useMemo(
    () => rubrics.find((r) => r.courseId === course.id) ?? null,
    [rubrics, course.id]
  );
  const [passThreshold, setPassThreshold] = useState<number>(existingRubric?.passThreshold ?? 70);
  const [legacyWeights, setLegacyWeights] = useState({
    problemWeight: existingRubric?.problemWeight ?? 20,
    approachWeight: existingRubric?.approachWeight ?? 20,
    implementationWeight: existingRubric?.implementationWeight ?? 25,
    testingWeight: existingRubric?.testingWeight ?? 20,
    docsWeight: existingRubric?.docsWeight ?? 15
  });
  const [criteria, setCriteria] = useState<RubricCriterionWeight[]>(() =>
    parseRubricCriteria(existingRubric)
  );

  // 4. COURSE QUIZZES STATE
  const courseQuizzes = useMemo(
    () =>
      quizzes
        .filter((q) => q.courseId === course.id)
        .sort((a, b) => a.weekNumber - b.weekNumber || a.titleEn.localeCompare(b.titleEn)),
    [quizzes, course.id]
  );
  const courseModules = useMemo(
    () => modules.filter((m) => m.courseId === course.id).sort((a, b) => a.orderIndex - b.orderIndex),
    [modules, course.id]
  );
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizModuleId, setQuizModuleId] = useState('');
  const [quizWeekNumber, setQuizWeekNumber] = useState(1);
  const [quizTitleEn, setQuizTitleEn] = useState('');
  const [quizTitleRw, setQuizTitleRw] = useState('');
  const [quizDescEn, setQuizDescEn] = useState('');
  const [quizDescRw, setQuizDescRw] = useState('');
  const [quizPassThreshold, setQuizPassThreshold] = useState(70);
  const [quizTimeLimit, setQuizTimeLimit] = useState(15);
  const [quizMaxAttempts, setQuizMaxAttempts] = useState(3);
  const [quizRandomize, setQuizRandomize] = useState(false);
  const [quizPublished, setQuizPublished] = useState(true);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionItem[]>([makeEmptyQuestion(1)]);
  const [confirmDeleteQuizId, setConfirmDeleteQuizId] = useState<string | null>(null);

  // 5. COURSE RESOURCES STATE
  const courseResources = useMemo(
    () => resources.filter((r) => r.courseId === course.id),
    [resources, course.id]
  );
  const globalResourceCount = useMemo(
    () => resources.filter((r) => r.courseId === 'all').length,
    [resources]
  );
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resCategory, setResCategory] = useState<ResourceItem['category']>('prompting');
  const [resTitleEn, setResTitleEn] = useState('');
  const [resTitleRw, setResTitleRw] = useState('');
  const [resDescEn, setResDescEn] = useState('');
  const [resDescRw, setResDescRw] = useState('');
  const [resFilename, setResFilename] = useState('worksheet.md');
  const [resExternalUrl, setResExternalUrl] = useState('');
  const [resContentEn, setResContentEn] = useState('');
  const [resContentRw, setResContentRw] = useState('');
  const [resPublished, setResPublished] = useState(true);
  const [resUploading, setResUploading] = useState(false);
  const [confirmDeleteResId, setConfirmDeleteResId] = useState<string | null>(null);

  // Sync local state whenever selected course changes
  useEffect(() => {
    setPolicy(parseCourseGradingPolicy(course));
    setCertificateEligible(course.certificateEligible !== false);
    setProjects(parseCourseProjects(course));
    setAllowCustomProject(course.allowCustomProject !== false);
    setEditingProjIndex(null);
    setStatusMsg(null);
    setEditingQuizId(null);
    setQuizModuleId('');
    setQuizTitleEn('');
    setQuizTitleRw('');
    setQuizDescEn('');
    setQuizDescRw('');
    setQuizQuestions([makeEmptyQuestion(1)]);
    setConfirmDeleteQuizId(null);
    setEditingResId(null);
    setResTitleEn('');
    setResTitleRw('');
    setResDescEn('');
    setResDescRw('');
    setResExternalUrl('');
    setResContentEn('');
    setResContentRw('');
    setConfirmDeleteResId(null);
  }, [course.id]);

  useEffect(() => {
    setPassThreshold(existingRubric?.passThreshold ?? 70);
    setLegacyWeights({
      problemWeight: existingRubric?.problemWeight ?? 20,
      approachWeight: existingRubric?.approachWeight ?? 20,
      implementationWeight: existingRubric?.implementationWeight ?? 25,
      testingWeight: existingRubric?.testingWeight ?? 20,
      docsWeight: existingRubric?.docsWeight ?? 15
    });
    setCriteria(parseRubricCriteria(existingRubric));
  }, [existingRubric]);

  const gradingWeightSum =
    policy.mode === 'weighted'
      ? Number(policy.quizWeightPct) +
        Number(policy.projectWeightPct) +
        Number(policy.completionWeightPct)
      : 100;

  const rubricCriteriaSum = criteria.reduce((acc, c) => acc + Number(c.weightPct || 0), 0);

  const handleSaveGradingPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    const nextCourse: Course = {
      ...course,
      certificateEligible,
      gradingConfigJson: JSON.stringify(policy)
    };
    try {
      await setDoc(doc(db, 'courses', course.id), buildCoursePayload(nextCourse));
      await onWriteAudit({
        action: 'UPDATE_COURSE_GRADING_POLICY',
        targetCollection: 'courses',
        targetId: course.id,
        newState: `${policy.mode} (Q:${policy.quizWeightPct}% P:${policy.projectWeightPct}% L:${policy.completionWeightPct}%)`,
        summary: `Updated grading & certificate policy for ${course.code}`
      });
      onCourseUpdated(nextCourse);
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg('Grading & certificate policy saved for this course.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${course.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProjects = async (nextList = projects, nextAllowCustom = allowCustomProject) => {
    setBusy(true);
    setStatusMsg(null);
    const sanitized = nextList
      .filter((p) => p.titleEn.trim())
      .map((p, idx) => ({
        ...p,
        id: p.id || `proj_${idx + 1}`,
        number: String(idx + 1).padStart(2, '0'),
        titleEn: p.titleEn.trim(),
        titleRw: (p.titleRw || p.titleEn).trim(),
        summaryEn: p.summaryEn.trim() || 'Practical capstone project',
        summaryRw: (p.summaryRw || p.summaryEn || 'Umushinga ngiro').trim(),
        deliverableEn: p.deliverableEn.trim() || 'Tested prompt/workflow documentation',
        deliverableRw: (p.deliverableRw || p.deliverableEn || 'Inyandiko y’umushinga').trim()
      }));
    const serialized = JSON.stringify(sanitized);
    if (serialized.length > 29500) {
      setBusy(false);
      setStatusMsg('Projects JSON exceeds 30 KB limit. Shorten project descriptions slightly.');
      return;
    }
    const nextCourse: Course = {
      ...course,
      practicalProjectsJson: serialized,
      allowCustomProject: nextAllowCustom
    };
    try {
      await setDoc(doc(db, 'courses', course.id), buildCoursePayload(nextCourse));
      await onWriteAudit({
        action: 'UPDATE_COURSE_PROJECTS',
        targetCollection: 'courses',
        targetId: course.id,
        newState: `${sanitized.length} projects (custom: ${nextAllowCustom})`,
        summary: `Updated ${sanitized.length} practical project definitions for ${course.code}`
      });
      setProjects(sanitized);
      onCourseUpdated(nextCourse);
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg(`Saved ${sanitized.length} practical project(s) for ${course.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `courses/${course.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImportStarterProjects = () => {
    const imported: CourseProjectDef[] = PRACTICAL_PROJECTS.map((p) => ({
      id: `${course.id}_${p.key}`,
      key: p.key,
      number: p.number,
      titleEn: p.title.en,
      titleRw: p.title.rw,
      summaryEn: p.summary.en,
      summaryRw: p.summary.rw,
      deliverableEn: p.deliverable.en,
      deliverableRw: p.deliverable.rw,
      tools: [...p.tools],
      workflowStepsEn: [...p.workflowSteps.en],
      workflowStepsRw: [...p.workflowSteps.rw],
      isRequired: p.key === 'independent_final'
    }));
    setProjects(imported);
    setEditingProjIndex(null);
    setStatusMsg('Loaded 6 starter projects into editor. Click "Save Projects" to persist to Firestore.');
  };

  const handleSaveRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    const rubricId = existingRubric?.id || `rubric_${course.id}`;
    const cleanedCriteria = criteria
      .filter((c) => c.labelEn.trim())
      .map((c, idx) => ({
        id: c.id.trim() || `crit_${idx + 1}`,
        labelEn: c.labelEn.trim(),
        labelRw: (c.labelRw || c.labelEn).trim(),
        ...(c.descriptionEn?.trim() ? { descriptionEn: c.descriptionEn.trim() } : {}),
        ...(c.descriptionRw?.trim() ? { descriptionRw: c.descriptionRw.trim() } : {}),
        weightPct: Math.max(0, Math.min(100, Number(c.weightPct || 0)))
      }));
    try {
      await setDoc(doc(db, 'rubrics', rubricId), {
        id: rubricId,
        courseId: course.id,
        problemWeight: Math.max(0, Math.min(100, Number(legacyWeights.problemWeight))),
        approachWeight: Math.max(0, Math.min(100, Number(legacyWeights.approachWeight))),
        implementationWeight: Math.max(0, Math.min(100, Number(legacyWeights.implementationWeight))),
        testingWeight: Math.max(0, Math.min(100, Number(legacyWeights.testingWeight))),
        docsWeight: Math.max(0, Math.min(100, Number(legacyWeights.docsWeight))),
        passThreshold: Math.max(0, Math.min(100, Number(passThreshold))),
        criteriaJson: JSON.stringify(cleanedCriteria).slice(0, 19800),
        updatedBy: user.email || user.uid,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: 'UPDATE_COURSE_RUBRIC',
        targetCollection: 'rubrics',
        targetId: rubricId,
        newState: `${cleanedCriteria.length} criteria, pass >= ${passThreshold}%`,
        summary: `Saved project grading rubric (${cleanedCriteria.length} criteria) for ${course.code}`
      });
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg(`Saved grading rubric for ${course.code} (${cleanedCriteria.length} criteria).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rubrics/${rubricId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleLoad7CriterionBlueprint = () => {
    setCriteria(
      FINAL_PROJECT_RUBRIC_7.map((c) => ({
        id: c.id,
        labelEn: c.criterion.en,
        labelRw: c.criterion.rw,
        descriptionEn: c.description.en,
        descriptionRw: c.description.rw,
        weightPct: c.weightPct
      }))
    );
    setStatusMsg('Loaded 7-criterion Blueprint rubric. Click "Save Course Rubric" to apply.');
  };

  const handleSaveCourseQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizTitleEn.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    const id = editingQuizId || `quiz_${course.id}_w${quizWeekNumber}_${Date.now().toString(36)}`;
    try {
      await setDoc(doc(db, 'quizzes', id), {
        id,
        courseId: course.id,
        ...(quizModuleId ? { moduleId: quizModuleId } : {}),
        weekNumber: Math.max(0, Math.min(52, Number(quizWeekNumber))),
        titleEn: quizTitleEn.trim().slice(0, 180),
        titleRw: (quizTitleRw.trim() || quizTitleEn.trim()).slice(0, 180),
        ...(quizDescEn.trim() ? { descriptionEn: quizDescEn.trim().slice(0, 800) } : {}),
        ...(quizDescRw.trim()
          ? { descriptionRw: quizDescRw.trim().slice(0, 800) }
          : quizDescEn.trim()
            ? { descriptionRw: quizDescEn.trim().slice(0, 800) }
            : {}),
        passThreshold: Math.max(0, Math.min(100, Number(quizPassThreshold))),
        timeLimitMinutes: Math.max(0, Math.min(300, Number(quizTimeLimit))),
        maxAttempts: Math.max(0, Math.min(100, Number(quizMaxAttempts))),
        randomizeQuestions: quizRandomize,
        isPublished: quizPublished,
        questionsJson: JSON.stringify(quizQuestions),
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: editingQuizId ? 'UPDATE_QUIZ' : 'CREATE_QUIZ',
        targetCollection: 'quizzes',
        targetId: id,
        newState: `${quizTitleEn.trim()} (${quizQuestions.length} Qs)`,
        summary: `${editingQuizId ? 'Updated' : 'Created'} course quiz "${quizTitleEn.trim()}" in ${course.code}`
      });
      setEditingQuizId(null);
      setQuizTitleEn('');
      setQuizTitleRw('');
      setQuizDescEn('');
      setQuizDescRw('');
      setQuizQuestions([makeEmptyQuestion(1)]);
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg(`Saved quiz "${quizTitleEn.trim()}" for ${course.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `quizzes/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCourseResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitleEn.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    const id = editingResId || `res_${course.id}_${Date.now().toString(36)}`;
    const safeDescEn = resDescEn.trim() || resTitleEn.trim();
    const safeDescRw = resDescRw.trim() || safeDescEn;
    const safeContentEn = resContentEn.trim() || safeDescEn;
    const safeContentRw = resContentRw.trim() || safeContentEn;
    try {
      await setDoc(doc(db, 'resources', id), {
        id,
        courseId: course.id,
        category: resCategory,
        titleEn: resTitleEn.trim().slice(0, 180),
        titleRw: (resTitleRw.trim() || resTitleEn.trim()).slice(0, 180),
        descriptionEn: safeDescEn.slice(0, 600),
        descriptionRw: safeDescRw.slice(0, 600),
        filename: (resFilename.trim() || 'worksheet.md').slice(0, 120),
        ...(resExternalUrl.trim() ? { externalUrl: resExternalUrl.trim().slice(0, 400) } : {}),
        contentEn: safeContentEn.slice(0, 20000),
        contentRw: safeContentRw.slice(0, 20000),
        isPublished: resPublished,
        updatedAt: serverTimestamp()
      });
      await onWriteAudit({
        action: editingResId ? 'UPDATE_RESOURCE' : 'CREATE_RESOURCE',
        targetCollection: 'resources',
        targetId: id,
        summary: `${editingResId ? 'Updated' : 'Created'} resource "${resTitleEn.trim()}" for ${course.code}`
      });
      setEditingResId(null);
      setResTitleEn('');
      setResTitleRw('');
      setResDescEn('');
      setResDescRw('');
      setResExternalUrl('');
      setResContentEn('');
      setResContentRw('');
      onRefreshPublic();
      await onRefreshData();
      setStatusMsg(`Saved resource "${resTitleEn.trim()}" to ${course.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `resources/${id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-[15px]">
      {/* Scoped Sub-navigation */}
      <div className="bg-white border border-black/[0.08] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#0D0D0F]">
              Assessments, Projects, Grading &amp; Resources — {course.code}
            </h3>
            <p className="text-sm text-[#5D5D66]">
              Everything learners are graded on or download inside <strong>{course.title.en}</strong> is configured right here.
            </p>
          </div>
          {statusMsg && (
            <span className="text-sm font-medium text-[#0D7A5F] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F4F5F7] rounded-xl">
          {(
            [
              ['grading', 'Grading & Certificate', Award],
              ['projects', `Practical Projects (${projects.length})`, FolderKanban],
              ['rubric', `Rubric Criteria (${criteria.length})`, ClipboardCheck],
              ['quizzes', `Course Quizzes (${courseQuizzes.length})`, HelpCircle],
              ['resources', `Downloads & Resources (${courseResources.length})`, FileText]
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubView(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors ${
                subView === id ? 'bg-white text-[#0D0D0F] shadow-xs' : 'text-[#5D5D66] hover:text-[#0D0D0F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#0D7A5F]" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. GRADING & CERTIFICATE POLICY */}
      {subView === 'grading' && (
        <form
          onSubmit={handleSaveGradingPolicy}
          className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-[#0D0D0F]">Grading Calculation &amp; Certificate Pass Policy</h4>
              <p className="text-sm text-[#5D5D66]">
                Controls how final scores and automatic certificate eligibility are calculated for learners enrolled in {course.code}.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 bg-[#F9F9FB] border border-black/10 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={certificateEligible}
                onChange={(e) => setCertificateEligible(e.target.checked)}
              />
              <span className="font-medium text-[#0D0D0F]">Course Issues Certificates</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block font-medium mb-1">Grading Mode</label>
              <select
                value={policy.mode}
                onChange={(e) =>
                  setPolicy({ ...policy, mode: e.target.value as CourseGradingPolicy['mode'] })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
              >
                <option value="weighted">Weighted (Quizzes + Practical Projects + Lesson Completion)</option>
                <option value="quizzes_only">Quizzes Only (100% Quiz Average)</option>
                <option value="project_only">Practical Project Only (100% Rubric Score)</option>
                <option value="completion_only">Completion Only (100% Lesson Progress)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Min Combined Score (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={policy.minCombinedScore}
                onChange={(e) =>
                  setPolicy({ ...policy, minCombinedScore: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policy.requireAllLessons}
                  onChange={(e) => setPolicy({ ...policy, requireAllLessons: e.target.checked })}
                />
                <span>Require 100% of lessons</span>
              </label>
            </div>
          </div>

          {policy.mode === 'weighted' && (
            <div className="p-4 bg-[#F9F9FB] border border-black/[0.08] rounded-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#0D0D0F]">Component Weights</span>
                <span
                  className={`text-sm font-mono font-semibold ${
                    gradingWeightSum === 100 ? 'text-[#0D7A5F]' : 'text-[#D97706]'
                  }`}
                >
                  Sum: {gradingWeightSum}% {gradingWeightSum !== 100 ? '(Recommended: 100%)' : '✓'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Quizzes Weight (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={policy.quizWeightPct}
                    onChange={(e) =>
                      setPolicy({ ...policy, quizWeightPct: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Projects Weight (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={policy.projectWeightPct}
                    onChange={(e) =>
                      setPolicy({ ...policy, projectWeightPct: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Daily Lesson Completion (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={policy.completionWeightPct}
                    onChange={(e) =>
                      setPolicy({ ...policy, completionWeightPct: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Minimum Quiz Average (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={policy.minQuizAvg}
                onChange={(e) => setPolicy({ ...policy, minQuizAvg: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Minimum Project Score (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={policy.minProjectScore}
                onChange={(e) => setPolicy({ ...policy, minProjectScore: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Saving...' : 'Save Grading & Certificate Policy'}</span>
          </button>
        </form>
      )}

      {/* 2. PRACTICAL PROJECTS BUILDER */}
      {subView === 'projects' && (
        <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-[#0D0D0F]">
                Course Practical Projects ({projects.length})
              </h4>
              <p className="text-sm text-[#5D5D66]">
                Learners enrolled in {course.code} will see and submit these projects in their Projects Hub and Dashboard.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleImportStarterProjects}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-black/15 rounded-lg hover:border-black/35"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0D7A5F]" />
                <span>Import 6 Starter Projects</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = [...projects, makeEmptyProject(projects.length + 1)];
                  setProjects(next);
                  setEditingProjIndex(next.length - 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Project</span>
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 p-3 bg-[#F9F9FB] border border-black/[0.08] rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={allowCustomProject}
              onChange={(e) => setAllowCustomProject(e.target.checked)}
            />
            <span>
              <strong>Allow Custom Learner Proposals</strong> — Students can propose and submit their own workplace/community project outside the preset list.
            </span>
          </label>

          {projects.length === 0 ? (
            <div className="p-6 border border-dashed border-black/15 rounded-xl text-center text-sm text-[#5D5D66]">
              No course-specific practical projects defined yet. Add one above or import the 6 starter projects.
            </div>
          ) : (
            <div className="space-y-3">
              {projects.map((proj, pIdx) => {
                const isEditing = editingProjIndex === pIdx;
                return (
                  <div
                    key={proj.id || pIdx}
                    className="border border-black/[0.08] rounded-xl p-4 bg-[#F9F9FB] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-[#0D7A5F] mr-2">
                          #{proj.number || String(pIdx + 1).padStart(2, '0')} · {proj.key}
                        </span>
                        <strong className="text-[#0D0D0F]">
                          {proj.titleEn || '(Untitled Project)'}
                        </strong>
                        {proj.isRequired !== false && (
                          <span className="ml-2 text-xs text-[#B45309] font-medium">Required</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={pIdx === 0}
                          onClick={() => {
                            const next = [...projects];
                            [next[pIdx - 1], next[pIdx]] = [next[pIdx], next[pIdx - 1]];
                            setProjects(next);
                            setEditingProjIndex(pIdx - 1);
                          }}
                          className="p-1.5 bg-white border border-black/15 rounded-lg disabled:opacity-40"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={pIdx === projects.length - 1}
                          onClick={() => {
                            const next = [...projects];
                            [next[pIdx], next[pIdx + 1]] = [next[pIdx + 1], next[pIdx]];
                            setProjects(next);
                            setEditingProjIndex(pIdx + 1);
                          }}
                          className="p-1.5 bg-white border border-black/15 rounded-lg disabled:opacity-40"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProjIndex(isEditing ? null : pIdx)}
                          className="px-2.5 py-1 text-sm bg-white border border-black/15 rounded-lg"
                        >
                          {isEditing ? 'Collapse' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProjects(projects.filter((_, idx) => idx !== pIdx));
                            if (editingProjIndex === pIdx) setEditingProjIndex(null);
                          }}
                          className="p-1.5 bg-white border border-[#DC2626]/25 text-[#DC2626] rounded-lg"
                          title="Delete Project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="p-4 bg-white border border-black/[0.08] rounded-xl space-y-3 text-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block font-medium mb-1">Project Key</label>
                            <select
                              value={proj.key}
                              onChange={(e) => {
                                const next = [...projects];
                                next[pIdx] = {
                                  ...proj,
                                  key: e.target.value as CourseProjectDef['key']
                                };
                                setProjects(next);
                              }}
                              className="w-full px-2.5 py-2 border border-black/15 rounded-lg bg-white"
                            >
                              <option value="custom">Custom Course Project</option>
                              <option value="independent_final">Independent Final Capstone</option>
                              <option value="study_assistant">Study Assistant</option>
                              <option value="auto_registration">Auto Registration</option>
                              <option value="customer_inquiry">Customer Inquiry</option>
                              <option value="content_planning">Content Planning</option>
                              <option value="research_assistant">Research Assistant</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-medium mb-1">Tools (comma separated)</label>
                            <input
                              type="text"
                              value={proj.tools.join(', ')}
                              onChange={(e) => {
                                const next = [...projects];
                                next[pIdx] = {
                                  ...proj,
                                  tools: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                };
                                setProjects(next);
                              }}
                              className="w-full px-2.5 py-2 border border-black/15 rounded-lg"
                            />
                          </div>
                          <label className="flex items-center gap-2 pt-5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={proj.isRequired !== false}
                              onChange={(e) => {
                                const next = [...projects];
                                next[pIdx] = { ...proj, isRequired: e.target.checked };
                                setProjects(next);
                              }}
                            />
                            <span>Required for graduation</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={proj.titleEn}
                            onChange={(e) => {
                              const next = [...projects];
                              next[pIdx] = { ...proj, titleEn: e.target.value };
                              setProjects(next);
                            }}
                            placeholder="Project Title (EN)"
                            className="px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <input
                            type="text"
                            value={proj.titleRw}
                            onChange={(e) => {
                              const next = [...projects];
                              next[pIdx] = { ...proj, titleRw: e.target.value };
                              setProjects(next);
                            }}
                            placeholder="Project Title (RW)"
                            className="px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <textarea
                            rows={2}
                            value={proj.summaryEn}
                            onChange={(e) => {
                              const next = [...projects];
                              next[pIdx] = { ...proj, summaryEn: e.target.value };
                              setProjects(next);
                            }}
                            placeholder="Brief & Requirements (EN)"
                            className="px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <textarea
                            rows={2}
                            value={proj.summaryRw}
                            onChange={(e) => {
                              const next = [...projects];
                              next[pIdx] = { ...proj, summaryRw: e.target.value };
                              setProjects(next);
                            }}
                            placeholder="Brief & Requirements (RW)"
                            className="px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <input
                            type="text"
                            value={proj.deliverableEn}
                            onChange={(e) => {
                              const next = [...projects];
                              next[pIdx] = { ...proj, deliverableEn: e.target.value };
                              setProjects(next);
                            }}
                            placeholder="Expected Deliverable (EN)"
                            className="px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <input
                            type="text"
                            value={proj.deliverableRw}
                            onChange={(e) => {
                              const next = [...projects];
                              next[pIdx] = { ...proj, deliverableRw: e.target.value };
                              setProjects(next);
                            }}
                            placeholder="Expected Deliverable (RW)"
                            className="px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <div>
                            <label className="block text-xs text-[#5D5D66] mb-1">
                              Workflow Steps (EN, one per line)
                            </label>
                            <textarea
                              rows={3}
                              value={proj.workflowStepsEn.join('\n')}
                              onChange={(e) => {
                                const next = [...projects];
                                next[pIdx] = {
                                  ...proj,
                                  workflowStepsEn: e.target.value.split('\n')
                                };
                                setProjects(next);
                              }}
                              className="w-full px-3 py-2 border border-black/15 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-[#5D5D66] mb-1">
                              Workflow Steps (RW, one per line)
                            </label>
                            <textarea
                              rows={3}
                              value={proj.workflowStepsRw.join('\n')}
                              onChange={(e) => {
                                const next = [...projects];
                                next[pIdx] = {
                                  ...proj,
                                  workflowStepsRw: e.target.value.split('\n')
                                };
                                setProjects(next);
                              }}
                              className="w-full px-3 py-2 border border-black/15 rounded-lg"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => handleSaveProjects()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Saving...' : 'Save Course Practical Projects'}</span>
          </button>
        </div>
      )}

      {/* 3. RUBRIC CONFIGURATOR */}
      {subView === 'rubric' && (
        <form
          onSubmit={handleSaveRubric}
          className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-[#0D0D0F]">
                Project Grading Rubric — {course.code}
              </h4>
              <p className="text-sm text-[#5D5D66]">
                Reviewers score submissions directly against these criteria with automatic weighted calculation.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoad7CriterionBlueprint}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm border border-black/15 rounded-lg hover:border-black/35"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0D7A5F]" />
                <span>Load 7-Criterion Blueprint Rubric</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCriteria((prev) => [
                    ...prev,
                    {
                      id: `crit_${Date.now().toString(36)}`,
                      labelEn: 'New Criterion',
                      labelRw: 'Igipimo Gishya',
                      descriptionEn: '',
                      descriptionRw: '',
                      weightPct: 10
                    }
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Criterion</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-[#F9F9FB] border border-black/[0.08] rounded-xl">
            <label className="inline-flex items-center gap-2">
              <span className="font-medium">Passing Project Threshold (%):</span>
              <input
                type="number"
                min={0}
                max={100}
                value={passThreshold}
                onChange={(e) => setPassThreshold(Number(e.target.value))}
                className="w-20 px-2.5 py-1.5 bg-white border border-black/15 rounded-lg font-mono"
              />
            </label>
            <span
              className={`font-mono font-semibold text-sm ${
                rubricCriteriaSum === 100 ? 'text-[#0D7A5F]' : 'text-[#D97706]'
              }`}
            >
              Criteria Weight Sum: {rubricCriteriaSum}% {rubricCriteriaSum !== 100 ? '(Should equal 100%)' : '✓'}
            </span>
          </div>

          <div className="space-y-3">
            {criteria.map((crit, idx) => (
              <div
                key={crit.id || idx}
                className="p-4 border border-black/[0.08] rounded-xl bg-[#F9F9FB] space-y-2.5 text-sm"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-5">
                    <label className="block text-xs text-[#5D5D66] mb-1">Criterion Label (EN)</label>
                    <input
                      type="text"
                      required
                      value={crit.labelEn}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[idx] = { ...crit, labelEn: e.target.value };
                        setCriteria(next);
                      }}
                      className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs text-[#5D5D66] mb-1">Criterion Label (RW)</label>
                    <input
                      type="text"
                      value={crit.labelRw}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[idx] = { ...crit, labelRw: e.target.value };
                        setCriteria(next);
                      }}
                      className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[#5D5D66] mb-1">Weight (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={crit.weightPct}
                      onChange={(e) => {
                        const next = [...criteria];
                        next[idx] = { ...crit, weightPct: Number(e.target.value) };
                        setCriteria(next);
                      }}
                      className="w-full px-3 py-2 bg-white border border-black/15 rounded-lg font-mono"
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end pt-4">
                    <button
                      type="button"
                      disabled={criteria.length <= 1}
                      onClick={() => setCriteria(criteria.filter((_, i) => i !== idx))}
                      className="p-2 bg-white border border-[#DC2626]/25 text-[#DC2626] rounded-lg disabled:opacity-40"
                      title="Remove Criterion"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={crit.descriptionEn || ''}
                    onChange={(e) => {
                      const next = [...criteria];
                      next[idx] = { ...crit, descriptionEn: e.target.value };
                      setCriteria(next);
                    }}
                    placeholder="What reviewers look for (EN, optional)"
                    className="px-3 py-1.5 bg-white border border-black/15 rounded-lg"
                  />
                  <input
                    type="text"
                    value={crit.descriptionRw || ''}
                    onChange={(e) => {
                      const next = [...criteria];
                      next[idx] = { ...crit, descriptionRw: e.target.value };
                      setCriteria(next);
                    }}
                    placeholder="Ibisabwa kugira ngo ubone amanota (RW, optional)"
                    className="px-3 py-1.5 bg-white border border-black/15 rounded-lg"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'Saving...' : 'Save Course Rubric'}</span>
          </button>
        </form>
      )}

      {/* 4. COURSE-SCOPED QUIZZES */}
      {subView === 'quizzes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-bold text-[#0D0D0F]">
                {editingQuizId ? 'Edit Course Quiz' : `Add Quiz to ${course.code}`}
              </h4>
              {editingQuizId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuizId(null);
                    setQuizTitleEn('');
                    setQuizTitleRw('');
                    setQuizDescEn('');
                    setQuizDescRw('');
                    setQuizQuestions([makeEmptyQuestion(1)]);
                  }}
                  className="text-sm text-[#5D5D66] hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <form onSubmit={handleSaveCourseQuiz} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Week / Assessment #</label>
                  <input
                    type="number"
                    min={0}
                    max={52}
                    value={quizWeekNumber}
                    onChange={(e) => setQuizWeekNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Link to Module (Optional)</label>
                  <select
                    value={quizModuleId}
                    onChange={(e) => setQuizModuleId(e.target.value)}
                    className="w-full px-3 py-2 border border-black/15 rounded-lg bg-white"
                  >
                    <option value="">Course-wide / Week {quizWeekNumber}</option>
                    {courseModules.map((m, idx) => (
                      <option key={m.id} value={m.id}>
                        M{idx + 1}: {m.titleEn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={quizTitleEn}
                  onChange={(e) => setQuizTitleEn(e.target.value)}
                  placeholder="Quiz Title (EN)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
                <input
                  type="text"
                  value={quizTitleRw}
                  onChange={(e) => setQuizTitleRw(e.target.value)}
                  placeholder="Quiz Title (RW)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={quizDescEn}
                  onChange={(e) => setQuizDescEn(e.target.value)}
                  placeholder="Weight / Note (EN)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
                <input
                  type="text"
                  value={quizDescRw}
                  onChange={(e) => setQuizDescRw(e.target.value)}
                  placeholder="Weight / Note (RW)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#5D5D66] mb-1">Pass %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={quizPassThreshold}
                    onChange={(e) => setQuizPassThreshold(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5D5D66] mb-1">Time (min)</label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={quizTimeLimit}
                    onChange={(e) => setQuizTimeLimit(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-black/15 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#5D5D66] mb-1">Max Attempts</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={quizMaxAttempts}
                    onChange={(e) => setQuizMaxAttempts(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-black/15 rounded-lg font-mono"
                  />
                </div>
              </div>

              {/* Questions List */}
              <div className="space-y-3 pt-2 border-t border-black/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0D0D0F]">
                    Questions ({quizQuestions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuizQuestions((prev) => [...prev, makeEmptyQuestion(prev.length + 1)])
                    }
                    className="px-2.5 py-1 bg-[#F4F5F7] border border-black/15 rounded-lg font-medium"
                  >
                    + Add Question
                  </button>
                </div>

                {quizQuestions.map((q, qIdx) => (
                  <div
                    key={q.id || qIdx}
                    className="p-3 bg-[#F9F9FB] border border-black/[0.08] rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#0D7A5F]">Question #{qIdx + 1}</span>
                      <div className="flex items-center gap-2">
                        <select
                          value={q.type}
                          onChange={(e) => {
                            const next = [...quizQuestions];
                            const nextType = e.target.value as QuizQuestionItem['type'];
                            next[qIdx] = {
                              ...q,
                              type: nextType,
                              ...(nextType === 'true_false'
                                ? {
                                    optionsEn: ['True', 'False'],
                                    optionsRw: ['Nibyo', 'Sibyo'],
                                    correctIndex: 0
                                  }
                                : {})
                            };
                            setQuizQuestions(next);
                          }}
                          className="px-2 py-1 bg-white border border-black/15 rounded text-xs"
                        >
                          <option value="multiple_choice">Multiple Choice</option>
                          <option value="true_false">True / False</option>
                          <option value="short_answer">Short Answer</option>
                        </select>
                        {quizQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuizQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                            }
                            className="text-xs text-[#DC2626]"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      value={q.questionEn}
                      onChange={(e) => {
                        const next = [...quizQuestions];
                        next[qIdx] = { ...q, questionEn: e.target.value };
                        setQuizQuestions(next);
                      }}
                      placeholder="Question prompt (EN)"
                      className="w-full px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                    />
                    <input
                      type="text"
                      value={q.questionRw}
                      onChange={(e) => {
                        const next = [...quizQuestions];
                        next[qIdx] = { ...q, questionRw: e.target.value };
                        setQuizQuestions(next);
                      }}
                      placeholder="Question prompt (RW)"
                      className="w-full px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                    />

                    {q.type === 'short_answer' ? (
                      <input
                        type="text"
                        value={q.correctText || ''}
                        onChange={(e) => {
                          const next = [...quizQuestions];
                          next[qIdx] = { ...q, correctText: e.target.value };
                          setQuizQuestions(next);
                        }}
                        placeholder="Expected keyword/phrase"
                        className="w-full px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                      />
                    ) : (
                      <div className="space-y-1.5">
                        {q.optionsEn.map((optEn, oIdx) => (
                          <div key={oIdx} className="grid grid-cols-12 gap-1.5 items-center">
                            <input
                              type="radio"
                              name={`studio_q_${q.id}`}
                              checked={q.correctIndex === oIdx}
                              onChange={() => {
                                const next = [...quizQuestions];
                                next[qIdx] = { ...q, correctIndex: oIdx };
                                setQuizQuestions(next);
                              }}
                              className="col-span-1"
                              title="Correct Answer"
                            />
                            <input
                              type="text"
                              value={optEn}
                              onChange={(e) => {
                                const next = [...quizQuestions];
                                const opts = [...q.optionsEn];
                                opts[oIdx] = e.target.value;
                                next[qIdx] = { ...q, optionsEn: opts };
                                setQuizQuestions(next);
                              }}
                              placeholder={`Option ${oIdx + 1} (EN)`}
                              className="col-span-5 px-2 py-1 bg-white border border-black/15 rounded"
                            />
                            <input
                              type="text"
                              value={q.optionsRw[oIdx] || ''}
                              onChange={(e) => {
                                const next = [...quizQuestions];
                                const opts = [...q.optionsRw];
                                opts[oIdx] = e.target.value;
                                next[qIdx] = { ...q, optionsRw: opts };
                                setQuizQuestions(next);
                              }}
                              placeholder={`Option ${oIdx + 1} (RW)`}
                              className="col-span-6 px-2 py-1 bg-white border border-black/15 rounded"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={q.explanationEn}
                        onChange={(e) => {
                          const next = [...quizQuestions];
                          next[qIdx] = { ...q, explanationEn: e.target.value };
                          setQuizQuestions(next);
                        }}
                        placeholder="Answer Explanation (EN)"
                        className="px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                      />
                      <input
                        type="text"
                        value={q.explanationRw}
                        onChange={(e) => {
                          const next = [...quizQuestions];
                          next[qIdx] = { ...q, explanationRw: e.target.value };
                          setQuizQuestions(next);
                        }}
                        placeholder="Answer Explanation (RW)"
                        className="px-2.5 py-1.5 bg-white border border-black/15 rounded-lg"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={quizRandomize}
                    onChange={(e) => setQuizRandomize(e.target.checked)}
                  />
                  <span>Randomize Order</span>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={quizPublished}
                    onChange={(e) => setQuizPublished(e.target.checked)}
                  />
                  <span>Published</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-[#0D7A5F] rounded-lg"
              >
                <Save className="w-4 h-4" />
                <span>{busy ? 'Saving...' : editingQuizId ? 'Update Quiz' : 'Save Quiz to Course'}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h4 className="text-base font-bold text-[#0D0D0F]">
              Quizzes in {course.code} ({courseQuizzes.length})
            </h4>
            {courseQuizzes.length === 0 ? (
              <p className="text-sm text-[#5D5D66]">
                No quizzes attached to {course.code} yet. Create one on the left.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {courseQuizzes.map((qz) => {
                  const qs = parseQuizQuestions(qz.questionsJson);
                  return (
                    <div key={qz.id} className="py-3 space-y-2 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0D0D0F]">
                            W{qz.weekNumber}: {qz.titleEn}
                          </p>
                          <p className="text-xs text-[#5D5D66]">
                            {qs.length} questions · Pass {qz.passThreshold}% ·{' '}
                            {qz.isPublished ? 'Published' : 'Draft'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuizId(qz.id);
                              setQuizModuleId(qz.moduleId || '');
                              setQuizWeekNumber(qz.weekNumber);
                              setQuizTitleEn(qz.titleEn);
                              setQuizTitleRw(qz.titleRw);
                              setQuizDescEn(qz.descriptionEn || '');
                              setQuizDescRw(qz.descriptionRw || '');
                              setQuizPassThreshold(qz.passThreshold);
                              setQuizTimeLimit(qz.timeLimitMinutes);
                              setQuizMaxAttempts(qz.maxAttempts);
                              setQuizRandomize(qz.randomizeQuestions);
                              setQuizPublished(qz.isPublished);
                              setQuizQuestions(qs.length > 0 ? qs : [makeEmptyQuestion(1)]);
                            }}
                            className="px-2.5 py-1 border border-black/15 rounded-lg"
                          >
                            Edit
                          </button>
                          {confirmDeleteQuizId === qz.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteDoc(doc(db, 'quizzes', qz.id));
                                setConfirmDeleteQuizId(null);
                                await onRefreshData();
                                onRefreshPublic();
                              }}
                              className="px-2.5 py-1 bg-[#DC2626] text-white rounded-lg"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteQuizId(qz.id)}
                              className="p-1.5 border border-[#DC2626]/25 text-[#DC2626] rounded-lg"
                              title="Delete Quiz"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. COURSE-SCOPED RESOURCES */}
      {subView === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-base font-bold text-[#0D0D0F]">
                {editingResId ? 'Edit Course Resource' : `Add Downloadable Resource to ${course.code}`}
              </h4>
              {editingResId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingResId(null);
                    setResTitleEn('');
                    setResTitleRw('');
                    setResDescEn('');
                    setResDescRw('');
                    setResExternalUrl('');
                    setResContentEn('');
                    setResContentRw('');
                  }}
                  className="text-sm text-[#5D5D66] hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <form onSubmit={handleSaveCourseResource} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={resCategory}
                  onChange={(e) => setResCategory(e.target.value as ResourceItem['category'])}
                  className="px-3 py-2 border border-black/15 rounded-lg bg-white"
                >
                  <option value="prompting">Prompting Guide</option>
                  <option value="automation">Automation Template</option>
                  <option value="ai_automation">AI + Automation</option>
                  <option value="project">Project Rubric / Pack</option>
                </select>
                <input
                  type="text"
                  value={resFilename}
                  onChange={(e) => setResFilename(e.target.value)}
                  placeholder="filename.md"
                  className="px-3 py-2 border border-black/15 rounded-lg font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={resTitleEn}
                  onChange={(e) => setResTitleEn(e.target.value)}
                  placeholder="Title (EN)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
                <input
                  type="text"
                  value={resTitleRw}
                  onChange={(e) => setResTitleRw(e.target.value)}
                  placeholder="Title (RW)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={resDescEn}
                  onChange={(e) => setResDescEn(e.target.value)}
                  placeholder="Summary (EN)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
                <input
                  type="text"
                  value={resDescRw}
                  onChange={(e) => setResDescRw(e.target.value)}
                  placeholder="Summary (RW)"
                  className="px-3 py-2 border border-black/15 rounded-lg"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resExternalUrl}
                  onChange={(e) => setResExternalUrl(e.target.value)}
                  placeholder="External or uploaded PDF/ZIP URL (optional)"
                  className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 bg-[#F4F5F7] border border-black/15 rounded-lg cursor-pointer shrink-0 font-medium">
                  <Upload className="w-3.5 h-3.5 text-[#0D7A5F]" />
                  <span>{resUploading ? '...' : 'Upload File'}</span>
                  <input
                    type="file"
                    className="hidden"
                    accept={UPLOAD_RULES.resource.acceptAttr}
                    disabled={resUploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setResUploading(true);
                      try {
                        const up = await uploadPlatformFile(file, 'resource', user);
                        setResExternalUrl(up.url);
                        if (!resFilename || resFilename === 'worksheet.md') {
                          setResFilename(up.filename);
                        }
                        setStatusMsg(`Uploaded ${up.filename}. Save resource to attach to ${course.code}.`);
                      } catch (err) {
                        setStatusMsg(err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setResUploading(false);
                      }
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={3}
                value={resContentEn}
                onChange={(e) => setResContentEn(e.target.value)}
                placeholder="Template / Markdown content (EN)..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono text-xs"
              />
              <textarea
                rows={3}
                value={resContentRw}
                onChange={(e) => setResContentRw(e.target.value)}
                placeholder="Template / Markdown content (RW)..."
                className="w-full px-3 py-2 border border-black/15 rounded-lg font-mono text-xs"
              />
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={resPublished}
                  onChange={(e) => setResPublished(e.target.checked)}
                />
                <span>Published to Enrolled Learners</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 font-medium text-white bg-[#0D7A5F] rounded-lg"
              >
                <Save className="w-4 h-4" />
                <span>{busy ? 'Saving...' : editingResId ? 'Update Resource' : 'Save Course Resource'}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <div>
              <h4 className="text-base font-bold text-[#0D0D0F]">
                Resources Attached to {course.code} ({courseResources.length})
              </h4>
              <p className="text-xs text-[#5D5D66] mt-0.5">
                Plus {globalResourceCount} global platform resource(s) configured for all courses.
              </p>
            </div>
            {courseResources.length === 0 ? (
              <p className="text-sm text-[#5D5D66]">
                No course-specific worksheets or downloads attached to {course.code} yet.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06]">
                {courseResources.map((r) => (
                  <div key={r.id} className="py-3 flex items-start justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0D0D0F] truncate">{r.titleEn}</p>
                      <p className="text-xs text-[#5D5D66]">
                        {r.category} · {r.filename} · {r.isPublished ? 'Published' : 'Draft'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingResId(r.id);
                          setResCategory(r.category);
                          setResTitleEn(r.titleEn);
                          setResTitleRw(r.titleRw);
                          setResDescEn(r.descriptionEn);
                          setResDescRw(r.descriptionRw);
                          setResFilename(r.filename);
                          setResExternalUrl(r.externalUrl || '');
                          setResContentEn(r.contentEn);
                          setResContentRw(r.contentRw);
                          setResPublished(r.isPublished);
                        }}
                        className="px-2.5 py-1 border border-black/15 rounded-lg"
                      >
                        Edit
                      </button>
                      {confirmDeleteResId === r.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'resources', r.id));
                            setConfirmDeleteResId(null);
                            await onRefreshData();
                            onRefreshPublic();
                          }}
                          className="px-2.5 py-1 bg-[#DC2626] text-white rounded-lg"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteResId(r.id)}
                          className="p-1.5 border border-[#DC2626]/25 text-[#DC2626] rounded-lg"
                          title="Delete Resource"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
    </div>
  );
}
