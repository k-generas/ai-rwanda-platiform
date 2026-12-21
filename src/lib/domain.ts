import type {
  Certificate,
  Cohort,
  CouponRecord,
  Course,
  CourseGradingPolicy,
  CourseModule,
  CourseProjectDef,
  DynamicQuiz,
  Enrollment,
  Language,
  PaymentRecord,
  ProjectSubmission,
  QuizAttempt,
  QuizQuestionItem,
  RubricConfig,
  RubricCriterionWeight,
  StructuredLessonRecord,
  SupportTicket
} from '../types';

export const DEFAULT_COURSE_GRADING_POLICY: CourseGradingPolicy = {
  mode: 'weighted',
  quizWeightPct: 20,
  projectWeightPct: 80,
  completionWeightPct: 0,
  minQuizAvg: 70,
  minProjectScore: 70,
  minCombinedScore: 70,
  requireAllLessons: true
};

export function parseCourseGradingPolicy(
  course?: Pick<Course, 'gradingConfigJson'> | null,
  fallbackMinQuiz = 70,
  fallbackMinProject = 70
): CourseGradingPolicy {
  const base: CourseGradingPolicy = {
    ...DEFAULT_COURSE_GRADING_POLICY,
    minQuizAvg: fallbackMinQuiz,
    minProjectScore: fallbackMinProject
  };
  if (!course?.gradingConfigJson) return base;
  try {
    const raw = JSON.parse(course.gradingConfigJson) as Partial<CourseGradingPolicy>;
    if (!raw || typeof raw !== 'object') return base;
    const mode =
      raw.mode === 'weighted' ||
      raw.mode === 'quizzes_only' ||
      raw.mode === 'project_only' ||
      raw.mode === 'completion_only'
        ? raw.mode
        : base.mode;
    return {
      mode,
      quizWeightPct: Math.max(0, Math.min(100, Number(raw.quizWeightPct ?? base.quizWeightPct))),
      projectWeightPct: Math.max(0, Math.min(100, Number(raw.projectWeightPct ?? base.projectWeightPct))),
      completionWeightPct: Math.max(
        0,
        Math.min(100, Number(raw.completionWeightPct ?? base.completionWeightPct))
      ),
      minQuizAvg: Math.max(0, Math.min(100, Number(raw.minQuizAvg ?? base.minQuizAvg))),
      minProjectScore: Math.max(0, Math.min(100, Number(raw.minProjectScore ?? base.minProjectScore))),
      minCombinedScore: Math.max(0, Math.min(100, Number(raw.minCombinedScore ?? base.minCombinedScore))),
      requireAllLessons:
        typeof raw.requireAllLessons === 'boolean' ? raw.requireAllLessons : base.requireAllLessons
    };
  } catch {
    return base;
  }
}

export function parseCourseProjects(course?: Pick<Course, 'practicalProjectsJson'> | null): CourseProjectDef[] {
  if (!course?.practicalProjectsJson) return [];
  try {
    const parsed = JSON.parse(course.practicalProjectsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CourseProjectDef => Boolean(item && typeof item === 'object' && item.id))
      .map((item, index) => ({
        id: String(item.id),
        key: item.key || 'custom',
        number: String(item.number || String(index + 1).padStart(2, '0')),
        titleEn: String(item.titleEn || ''),
        titleRw: String(item.titleRw || item.titleEn || ''),
        summaryEn: String(item.summaryEn || ''),
        summaryRw: String(item.summaryRw || item.summaryEn || ''),
        deliverableEn: String(item.deliverableEn || ''),
        deliverableRw: String(item.deliverableRw || item.deliverableEn || ''),
        tools: Array.isArray(item.tools) ? item.tools.map(String) : [],
        workflowStepsEn: Array.isArray(item.workflowStepsEn) ? item.workflowStepsEn.map(String) : [],
        workflowStepsRw: Array.isArray(item.workflowStepsRw) ? item.workflowStepsRw.map(String) : [],
        isRequired: item.isRequired !== false
      }));
  } catch {
    return [];
  }
}

export function parseRubricCriteria(rubric?: RubricConfig | null): RubricCriterionWeight[] {
  if (rubric?.criteriaJson) {
    try {
      const parsed = JSON.parse(rubric.criteriaJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter((c): c is RubricCriterionWeight => Boolean(c && typeof c === 'object' && c.labelEn))
          .map((c, idx) => ({
            id: String(c.id || `crit_${idx + 1}`),
            labelEn: String(c.labelEn),
            labelRw: String(c.labelRw || c.labelEn),
            descriptionEn: c.descriptionEn ? String(c.descriptionEn) : undefined,
            descriptionRw: c.descriptionRw ? String(c.descriptionRw) : undefined,
            weightPct: Math.max(0, Math.min(100, Number(c.weightPct ?? 0)))
          }));
      }
    } catch {
      // Fallback to 5-field rubric weights
    }
  }
  const p = rubric?.problemWeight ?? 20;
  const a = rubric?.approachWeight ?? 20;
  const i = rubric?.implementationWeight ?? 25;
  const t = rubric?.testingWeight ?? 20;
  const d = rubric?.docsWeight ?? 15;
  return [
    { id: 'problem', labelEn: 'Problem Definition', labelRw: 'Ikibazo Gikemurwa', weightPct: p },
    { id: 'approach', labelEn: 'Workflow & Approach Design', labelRw: 'Uburyo bw’Imikorere', weightPct: a },
    { id: 'implementation', labelEn: 'Implementation & Functionality', labelRw: 'Ishyirwa mu Bikorwa', weightPct: i },
    { id: 'testing', labelEn: 'Testing & Human Verification', labelRw: 'Isuzuma n’Ubigenzuzi', weightPct: t },
    { id: 'docs', labelEn: 'Documentation & Clarity', labelRw: 'Inyandiko n’Ibisobanuro', weightPct: d }
  ];
}

export function mapFirestoreCourseRecord(
  raw: Record<string, unknown>,
  seededCatalog: Course[]
): Course {
  const exactSeed = seededCatalog.find((c) => c.id === raw.id);
  const emptyFallback: Course = {
    id: String(raw.id || ''),
    slug: String(raw.slug || raw.id || ''),
    code: String(raw.code || 'COURSE'),
    status: 'draft',
    category: 'foundations',
    visibility: 'public',
    isFree: false,
    priceRwf: 0,
    durationDays: 14,
    capacity: 0,
    certificateEligible: true,
    levelRange: 'Beginner – Practical',
    title: { en: '', rw: '' },
    subtitle: { en: '', rw: '' },
    description: { en: '', rw: '' },
    outcomes: { en: [], rw: [] },
    audience: { en: [], rw: [] },
    deviceNote: {
      en: 'Works on smartphone or laptop',
      rw: 'Bikora kuri telefone cyangwa mudasobwa'
    }
  };
  const fallback = exactSeed ?? emptyFallback;

  return {
    ...fallback,
    id: String(raw.id || fallback.id),
    slug: String(raw.slug || fallback.slug),
    code: String(raw.code || fallback.code),
    status: (raw.status as Course['status']) || fallback.status,
    category: (raw.category as Course['category']) || fallback.category,
    visibility: (raw.visibility as Course['visibility']) || 'public',
    isFree: Boolean(raw.isFree),
    priceRwf: Number(raw.priceRwf ?? fallback.priceRwf),
    durationDays: Number(raw.durationDays ?? fallback.durationDays),
    capacity: raw.capacity !== undefined ? Number(raw.capacity) : 0,
    enrolledCount: raw.enrolledCount !== undefined ? Number(raw.enrolledCount) : undefined,
    certificateEligible: raw.certificateEligible !== false,
    levelRange: String(raw.levelRange || fallback.levelRange),
    ownerUid: raw.ownerUid ? String(raw.ownerUid) : undefined,
    startDate: raw.startDate ? String(raw.startDate) : undefined,
    endDate: raw.endDate ? String(raw.endDate) : undefined,
    coverImageUrl: raw.coverImageUrl ? String(raw.coverImageUrl) : undefined,
    promoVideoUrl: raw.promoVideoUrl ? String(raw.promoVideoUrl) : undefined,
    promoVideoAssetId: raw.promoVideoAssetId ? String(raw.promoVideoAssetId) : undefined,
    prerequisitesText: raw.prerequisitesText ? String(raw.prerequisitesText) : undefined,
    prerequisitesRw: raw.prerequisitesRw ? String(raw.prerequisitesRw) : undefined,
    gradingConfigJson: raw.gradingConfigJson ? String(raw.gradingConfigJson) : undefined,
    practicalProjectsJson: raw.practicalProjectsJson ? String(raw.practicalProjectsJson) : undefined,
    allowCustomProject:
      typeof raw.allowCustomProject === 'boolean' ? raw.allowCustomProject : undefined,
    seoTitle: raw.seoTitle ? String(raw.seoTitle) : undefined,
    seoDescription: raw.seoDescription ? String(raw.seoDescription) : undefined,
    ogTitle: raw.ogTitle ? String(raw.ogTitle) : undefined,
    ogDescription: raw.ogDescription ? String(raw.ogDescription) : undefined,
    ogImageUrl: raw.ogImageUrl ? String(raw.ogImageUrl) : undefined,
    seoKeywords: raw.seoKeywords ? String(raw.seoKeywords) : undefined,
    noIndex: typeof raw.noIndex === 'boolean' ? raw.noIndex : undefined,
    updatedAt: raw.updatedAt,
    title: {
      en: String(raw.titleEn || fallback.title.en),
      rw: String(raw.titleRw || fallback.title.rw)
    },
    subtitle: {
      en: String(raw.subtitleEn ?? fallback.subtitle.en),
      rw: String(raw.subtitleRw ?? fallback.subtitle.rw)
    },
    description: {
      en: String(raw.descriptionEn ?? fallback.description.en),
      rw: String(raw.descriptionRw ?? fallback.description.rw)
    },
    outcomes: {
      en: Array.isArray(raw.outcomesEn) ? (raw.outcomesEn as string[]) : fallback.outcomes.en,
      rw: Array.isArray(raw.outcomesRw) ? (raw.outcomesRw as string[]) : fallback.outcomes.rw
    },
    audience: {
      en: Array.isArray(raw.audienceEn) ? (raw.audienceEn as string[]) : fallback.audience.en,
      rw: Array.isArray(raw.audienceRw) ? (raw.audienceRw as string[]) : fallback.audience.rw
    },
    deviceNote: {
      en:
        typeof raw.deviceNoteEn === 'string' && raw.deviceNoteEn.trim()
          ? raw.deviceNoteEn
          : fallback.deviceNote.en,
      rw:
        typeof raw.deviceNoteRw === 'string' && raw.deviceNoteRw.trim()
          ? raw.deviceNoteRw
          : fallback.deviceNote.rw
    }
  };
}

export interface CouponValidationResult {
  valid: boolean;
  discountRwf: number;
  netAmountRwf: number;
  reason?: string;
}

export function calculateCouponDiscount(
  priceRwf: number,
  coupon: CouponRecord | null,
  courseId: string,
  todayIso = new Date().toISOString().slice(0, 10)
): CouponValidationResult {
  const basePrice = Math.max(0, Math.round(priceRwf));
  if (!coupon) {
    return { valid: false, discountRwf: 0, netAmountRwf: basePrice, reason: 'Coupon code not found.' };
  }
  if (!coupon.isActive) {
    return { valid: false, discountRwf: 0, netAmountRwf: basePrice, reason: 'This coupon is currently inactive.' };
  }
  if (coupon.courseId !== 'all' && coupon.courseId !== courseId) {
    return { valid: false, discountRwf: 0, netAmountRwf: basePrice, reason: 'Coupon does not apply to this course.' };
  }
  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discountRwf: 0, netAmountRwf: basePrice, reason: 'Coupon usage limit has been reached.' };
  }
  if (coupon.expiresAt && coupon.expiresAt < todayIso) {
    return { valid: false, discountRwf: 0, netAmountRwf: basePrice, reason: 'This coupon has expired.' };
  }

  let discount = 0;
  if (coupon.discountType === 'percent') {
    const pct = Math.max(0, Math.min(100, coupon.discountValue));
    discount = Math.round((basePrice * pct) / 100);
  } else {
    discount = Math.round(Math.max(0, coupon.discountValue));
  }
  discount = Math.min(basePrice, discount);
  const net = Math.max(0, basePrice - discount);

  return {
    valid: true,
    discountRwf: discount,
    netAmountRwf: net
  };
}

export function parseQuizQuestions(questionsJson?: string): QuizQuestionItem[] {
  if (!questionsJson) return [];
  try {
    const parsed = JSON.parse(questionsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (q): q is QuizQuestionItem =>
        Boolean(q && typeof q === 'object' && typeof q.id === 'string' && typeof q.questionEn === 'string')
    );
  } catch {
    return [];
  }
}

export interface QuizGradeResult {
  score: number;
  earnedMarks: number;
  totalMarks: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
}

export interface CodingCheckResult {
  passed: boolean;
  matchedPatterns: string[];
  missingPatterns: string[];
  outputMatched: boolean;
}

export function evaluateCodingTest(
  question: QuizQuestionItem,
  submittedCode: string
): CodingCheckResult {
  const normalize = (val: string) =>
    val.toLowerCase().replace(/\s+/g, ' ').trim();
  const normalizedCode = normalize(submittedCode || '');
  const patterns = (question.requiredPatterns ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  const expected = (question.expectedOutput || question.correctText || '').trim();

  if (!normalizedCode) {
    return {
      passed: false,
      matchedPatterns: [],
      missingPatterns: patterns,
      outputMatched: false
    };
  }

  const matchedPatterns: string[] = [];
  const missingPatterns: string[] = [];
  for (const pat of patterns) {
    if (normalizedCode.includes(normalize(pat))) {
      matchedPatterns.push(pat);
    } else {
      missingPatterns.push(pat);
    }
  }

  const expectedNorm = normalize(expected);
  const outputMatched = expectedNorm
    ? normalizedCode.includes(expectedNorm)
    : true;

  const hasCriteria = patterns.length > 0 || Boolean(expectedNorm);
  const passed = hasCriteria
    ? missingPatterns.length === 0 && outputMatched
    : normalizedCode.length >= 6;

  return {
    passed,
    matchedPatterns,
    missingPatterns,
    outputMatched
  };
}

export function gradeDynamicQuiz(
  questions: QuizQuestionItem[],
  answers: Record<string, string | number>,
  passThreshold = 70
): QuizGradeResult {
  if (questions.length === 0) {
    return {
      score: 0,
      earnedMarks: 0,
      totalMarks: 0,
      correctCount: 0,
      totalQuestions: 0,
      passed: false
    };
  }

  let totalMarks = 0;
  let earnedMarks = 0;
  let correctCount = 0;

  for (const q of questions) {
    const marks = Math.max(1, Number(q.marks || 1));
    totalMarks += marks;
    const given = answers[q.id];

    if (q.type === 'short_answer') {
      const expected = (q.correctText || '').trim().toLowerCase();
      const actual = typeof given === 'string' ? given.trim().toLowerCase() : '';
      if (expected && actual && (actual === expected || actual.includes(expected))) {
        earnedMarks += marks;
        correctCount += 1;
      }
    } else if (q.type === 'coding') {
      const code = typeof given === 'string' ? given : '';
      const check = evaluateCodingTest(q, code);
      if (check.passed) {
        earnedMarks += marks;
        correctCount += 1;
      }
    } else {
      if (typeof given === 'number' && given === q.correctIndex) {
        earnedMarks += marks;
        correctCount += 1;
      }
    }
  }

  const score = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0;
  return {
    score,
    earnedMarks,
    totalMarks,
    correctCount,
    totalQuestions: questions.length,
    passed: score >= passThreshold
  };
}

export interface CertificateEligibilityResult {
  eligible: boolean;
  alreadyIssued: boolean;
  completionPct: number;
  quizAvg: number;
  projectScore: number;
  weightedFinalScore: number;
  reasons: string[];
}

export function evaluateCertificateEligibility(params: {
  enrollment: Enrollment;
  course?: Course;
  quizAttempts: QuizAttempt[];
  submissions: ProjectSubmission[];
  existingCerts: Certificate[];
  minQuizAvg?: number;
  minProjectScore?: number;
  publishedLessonIds?: string[];
}): CertificateEligibilityResult {
  const {
    enrollment,
    course,
    quizAttempts,
    submissions,
    existingCerts,
    minQuizAvg = 70,
    minProjectScore = 70,
    publishedLessonIds
  } = params;

  const policy = parseCourseGradingPolicy(course, minQuizAvg, minProjectScore);

  const durationDays = Math.max(1, course?.durationDays ?? 28);
  const completedCount =
    publishedLessonIds && publishedLessonIds.length > 0 && Array.isArray(enrollment.completedLessonIds)
      ? enrollment.completedLessonIds.filter((id) => publishedLessonIds.includes(id)).length
      : enrollment.completedDays.length;
  const totalRequired =
    publishedLessonIds && publishedLessonIds.length > 0 ? publishedLessonIds.length : durationDays;
  const completionPct = Math.min(100, Math.round((completedCount / Math.max(1, totalRequired)) * 100));

  const userQuizzes = quizAttempts.filter(
    (q) => q.userId === enrollment.userId && q.courseId === enrollment.courseId
  );
  const bestByBucket = new Map<string, number>();
  for (const qa of userQuizzes) {
    const key = qa.quizId || `week_${qa.weekNumber}`;
    const prev = bestByBucket.get(key) ?? 0;
    if (qa.score > prev) bestByBucket.set(key, qa.score);
  }
  const scores = Array.from(bestByBucket.values());
  const quizAvg =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const userSubs = submissions.filter(
    (s) =>
      s.userId === enrollment.userId &&
      s.courseId === enrollment.courseId &&
      s.status === 'approved' &&
      typeof s.score === 'number'
  );
  const projectScore =
    userSubs.length > 0 ? Math.max(...userSubs.map((s) => Number(s.score ?? 0))) : 0;

  let weightedFinalScore = 0;
  if (policy.mode === 'quizzes_only') {
    weightedFinalScore = quizAvg;
  } else if (policy.mode === 'project_only') {
    weightedFinalScore = projectScore;
  } else if (policy.mode === 'completion_only') {
    weightedFinalScore = completionPct;
  } else {
    const wSum = policy.quizWeightPct + policy.projectWeightPct + policy.completionWeightPct;
    if (wSum > 0) {
      weightedFinalScore = Math.round(
        (quizAvg * policy.quizWeightPct +
          projectScore * policy.projectWeightPct +
          completionPct * policy.completionWeightPct) /
          wSum
      );
    } else {
      weightedFinalScore = Math.round(quizAvg * 0.2 + projectScore * 0.8);
    }
  }

  const alreadyIssued = existingCerts.some(
    (c) =>
      c.userId === enrollment.userId &&
      c.courseId === enrollment.courseId &&
      c.status === 'valid'
  );

  const reasons: string[] = [];
  if (course?.certificateEligible === false) {
    reasons.push('Certificates disabled for this course');
  }
  if (enrollment.status !== 'active') reasons.push('Enrollment is not active');
  if (policy.requireAllLessons && completionPct < 100) {
    reasons.push(`Lessons ${completionPct}% / 100%`);
  }
  if ((policy.mode === 'weighted' || policy.mode === 'quizzes_only') && policy.quizWeightPct > 0) {
    if (quizAvg < policy.minQuizAvg) reasons.push(`Quiz avg ${quizAvg}% < ${policy.minQuizAvg}%`);
  } else if (policy.mode === 'quizzes_only' && quizAvg < policy.minQuizAvg) {
    reasons.push(`Quiz avg ${quizAvg}% < ${policy.minQuizAvg}%`);
  }
  if ((policy.mode === 'weighted' || policy.mode === 'project_only') && policy.projectWeightPct > 0) {
    if (projectScore < policy.minProjectScore) {
      reasons.push(`Project ${projectScore}% < ${policy.minProjectScore}%`);
    }
  } else if (policy.mode === 'project_only' && projectScore < policy.minProjectScore) {
    reasons.push(`Project ${projectScore}% < ${policy.minProjectScore}%`);
  }
  if (weightedFinalScore < policy.minCombinedScore) {
    reasons.push(`Overall ${weightedFinalScore}% < ${policy.minCombinedScore}%`);
  }

  return {
    eligible: reasons.length === 0 && !alreadyIssued,
    alreadyIssued,
    completionPct,
    quizAvg,
    projectScore,
    weightedFinalScore,
    reasons
  };
}

export interface AnalyticsSummary {
  totalEnrollments: number;
  activeEnrollments: number;
  startedLearners: number;
  completedLearners: number;
  completionRatePct: number;
  progressBuckets: Array<{ label: string; count: number }>;
  grossVerifiedRwf: number;
  totalDiscountsRwf: number;
  refundedRwf: number;
  netRevenueRwf: number;
  quizAttemptsCount: number;
  quizAvgScore: number;
  quizPassRatePct: number;
  openTicketsCount: number;
  resolvedTicketsCount: number;
}

export function buildAnalyticsSummary(params: {
  enrollments: Enrollment[];
  courses: Course[];
  payments: PaymentRecord[];
  quizAttempts: QuizAttempt[];
  supportTickets: SupportTicket[];
  cohorts?: Cohort[];
  quizzes?: DynamicQuiz[];
}): AnalyticsSummary {
  const { enrollments, courses, payments, quizAttempts, supportTickets } = params;
  const activeEnrs = enrollments.filter((e) => e.status === 'active');
  const startedLearners = activeEnrs.filter((e) => e.completedDays.length > 0).length;

  let completedLearners = 0;
  const buckets = {
    notStarted: 0,
    early: 0,
    mid: 0,
    almost: 0,
    completed: 0
  };

  for (const enr of activeEnrs) {
    const course = courses.find((c) => c.id === enr.courseId);
    const totalDays = Math.max(1, course?.durationDays ?? 28);
    const pct = Math.min(100, Math.round((enr.completedDays.length / totalDays) * 100));
    if (pct === 0) buckets.notStarted += 1;
    else if (pct <= 25) buckets.early += 1;
    else if (pct <= 75) buckets.mid += 1;
    else if (pct < 100) buckets.almost += 1;
    else {
      buckets.completed += 1;
      completedLearners += 1;
    }
  }

  const verifiedPays = payments.filter((p) => p.status === 'verified');
  const refundedPays = payments.filter((p) => p.status === 'refunded');
  const grossVerifiedRwf = verifiedPays.reduce((acc, p) => acc + Number(p.amountRwf || 0), 0);
  const totalDiscountsRwf = verifiedPays.reduce((acc, p) => acc + Number(p.discountRwf || 0), 0);
  const refundedRwf = refundedPays.reduce((acc, p) => acc + Number(p.amountRwf || 0), 0);

  const quizAvgScore =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((acc, q) => acc + q.score, 0) / quizAttempts.length)
      : 0;
  const quizPassRatePct =
    quizAttempts.length > 0
      ? Math.round(
          (quizAttempts.filter((q) => (typeof q.passed === 'boolean' ? q.passed : q.score >= 70)).length /
            quizAttempts.length) *
            100
        )
      : 0;

  return {
    totalEnrollments: enrollments.length,
    activeEnrollments: activeEnrs.length,
    startedLearners,
    completedLearners,
    completionRatePct:
      activeEnrs.length > 0 ? Math.round((completedLearners / activeEnrs.length) * 100) : 0,
    progressBuckets: [
      { label: '0% (Not Started)', count: buckets.notStarted },
      { label: '1% – 25%', count: buckets.early },
      { label: '26% – 75%', count: buckets.mid },
      { label: '76% – 99%', count: buckets.almost },
      { label: '100% Completed', count: buckets.completed }
    ],
    grossVerifiedRwf,
    totalDiscountsRwf,
    refundedRwf,
    netRevenueRwf: Math.max(0, grossVerifiedRwf - refundedRwf),
    quizAttemptsCount: quizAttempts.length,
    quizAvgScore,
    quizPassRatePct,
    openTicketsCount: supportTickets.filter(
      (t) => t.status === 'open' || t.status === 'in_progress'
    ).length,
    resolvedTicketsCount: supportTickets.filter(
      (t) => t.status === 'resolved' || t.status === 'closed'
    ).length
  };
}

export function parseReleaseAtMs(releaseAt?: string | null): number | null {
  if (!releaseAt || typeof releaseAt !== 'string') return null;
  const trimmed = releaseAt.trim();
  if (!trimmed) return null;
  // Date-only strings (YYYY-MM-DD) release at midnight Kigali time (UTC+2)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00+02:00`);
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function isContentReleased(
  releaseAt?: string | null,
  releaseAtMs?: number | null,
  nowMs = Date.now()
): boolean {
  const effectiveMs =
    typeof releaseAtMs === 'number' && Number.isFinite(releaseAtMs) && releaseAtMs > 0
      ? releaseAtMs
      : parseReleaseAtMs(releaseAt);
  if (effectiveMs === null) return true;
  return nowMs >= effectiveMs;
}

export interface LessonReleaseLockResult {
  locked: boolean;
  scope: 'module' | 'lesson' | null;
  effectiveReleaseAt?: string;
  effectiveReleaseAtMs: number | null;
}

export function resolveLessonReleaseLock(params: {
  courseModule?: CourseModule | null;
  lesson?: StructuredLessonRecord | null;
  isStaff?: boolean;
  nowMs?: number;
}): LessonReleaseLockResult {
  const { courseModule, lesson, isStaff = false, nowMs = Date.now() } = params;

  const modMs =
    typeof courseModule?.releaseAtMs === 'number' && Number.isFinite(courseModule.releaseAtMs)
      ? courseModule.releaseAtMs
      : parseReleaseAtMs(courseModule?.releaseAt);

  const lesMs =
    typeof lesson?.releaseAtMs === 'number' && Number.isFinite(lesson.releaseAtMs)
      ? lesson.releaseAtMs
      : parseReleaseAtMs(lesson?.releaseAt);

  let effectiveMs: number | null = null;
  let effectiveReleaseAt: string | undefined;
  let scope: 'module' | 'lesson' | null = null;

  if (modMs !== null && (lesMs === null || modMs >= lesMs)) {
    effectiveMs = modMs;
    effectiveReleaseAt = courseModule?.releaseAt;
    scope = 'module';
  } else if (lesMs !== null) {
    effectiveMs = lesMs;
    effectiveReleaseAt = lesson?.releaseAt;
    scope = 'lesson';
  }

  if (effectiveMs === null) {
    return { locked: false, scope: null, effectiveReleaseAtMs: null };
  }

  const isFuture = nowMs < effectiveMs;
  if (isStaff || !isFuture) {
    return {
      locked: false,
      scope: isFuture ? scope : null,
      effectiveReleaseAt,
      effectiveReleaseAtMs: effectiveMs
    };
  }

  return {
    locked: true,
    scope,
    effectiveReleaseAt,
    effectiveReleaseAtMs: effectiveMs
  };
}

export function formatReleaseDateLabel(
  releaseAt?: string | null,
  releaseAtMs?: number | null,
  lang: Language = 'en'
): string {
  const ms =
    typeof releaseAtMs === 'number' && Number.isFinite(releaseAtMs)
      ? releaseAtMs
      : parseReleaseAtMs(releaseAt);
  if (ms === null) return releaseAt || '';
  try {
    const locale = lang === 'rw' ? 'rw-RW' : 'en-RW';
    const hasTime = Boolean(releaseAt && /T\d{2}:\d{2}/.test(releaseAt));
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      ...(hasTime ? { timeStyle: 'short' } : {}),
      timeZone: 'Africa/Kigali'
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

