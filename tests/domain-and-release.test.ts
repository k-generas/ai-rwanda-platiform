import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnalyticsSummary,
  calculateCouponDiscount,
  evaluateCertificateEligibility,
  formatReleaseDateLabel,
  gradeDynamicQuiz,
  isContentReleased,
  parseReleaseAtMs,
  resolveLessonReleaseLock
} from '../src/lib/domain';
import { buildCourseScaffoldPayload, parseLessonBlocks } from '../src/lib/lessonBlocks';
import {
  BLUEPRINT_GRADING_BREAKDOWN,
  FINAL_PROJECT_RUBRIC_7,
  INDUSTRY_LEARNING_PATHS_PRESETS,
  PRACTICAL_PROJECTS,
  PRODUCTION_INVENTORY_SECTIONS
} from '../src/data/curriculum';
import { isProtectedUploadUrl, UPLOAD_RULES, validateFileClient } from '../src/lib/uploads';
import {
  buildCertificateDocumentData,
  buildCertificatePdfFilename,
  formatCertificateIssuedDate,
  isCertificateDownloadable
} from '../src/lib/certificatePdf';
import {
  buildReferralInviteLink,
  buildWhatsAppShareUrl,
  calculateReferralDiscount,
  formatReferralDiscountLabel,
  generatePersonalReferralCode,
  isValidReferralCodeFormat,
  resolveReferralMilestone,
  sanitizeReferralCode,
  summarizeReferralEarnings
} from '../src/lib/referrals';
import {
  buildTrailingWeekDays,
  collectFallbackPracticeDates,
  computeStreakMetrics,
  getKigaliDateKey,
  recordDailyPracticeUpdate,
  shiftKigaliDateKey
} from '../src/lib/streak';
import {
  buildRobotsTxt,
  buildSitemapEntries,
  buildXmlSitemap,
  localizeRoutePath,
  parseAppPathname,
  resolveSeoForRoute
} from '../src/lib/seo';
import { SEO_TOPICS, STARTER_SEO_ARTICLES } from '../src/lib/seoContent';
import type {
  Certificate,
  CouponRecord,
  Course,
  CourseModule,
  Enrollment,
  LearningStreak,
  PaymentRecord,
  ProjectSubmission,
  QuizAttempt,
  QuizQuestionItem,
  ReferralPayoutRequest,
  ReferralProfile,
  ReferralRecord,
  SeoArticle,
  StructuredLessonRecord,
  SupportTicket
} from '../src/types';

test('parseReleaseAtMs parses Kigali midnight for YYYY-MM-DD and full ISO timestamps', () => {
  assert.equal(parseReleaseAtMs(''), null);
  assert.equal(parseReleaseAtMs(null), null);
  assert.equal(parseReleaseAtMs(undefined), null);
  assert.equal(parseReleaseAtMs('not-a-date'), null);

  // 2026-06-01 midnight Kigali (UTC+2) === 2026-05-31T22:00:00.000Z
  const kigaliMs = parseReleaseAtMs('2026-06-01');
  assert.equal(kigaliMs, Date.parse('2026-05-31T22:00:00.000Z'));

  const isoMs = parseReleaseAtMs('2026-06-15T14:30:00Z');
  assert.equal(isoMs, Date.parse('2026-06-15T14:30:00Z'));
});

test('isContentReleased checks releaseAtMs and fallback releaseAt accurately', () => {
  const now = Date.parse('2026-06-10T10:00:00Z');
  assert.equal(isContentReleased(undefined, undefined, now), true);
  assert.equal(isContentReleased('', 0, now), true);
  assert.equal(isContentReleased('2026-06-01', undefined, now), true);
  assert.equal(isContentReleased('2026-06-20', undefined, now), false);
  assert.equal(
    isContentReleased('2026-06-01', Date.parse('2026-06-20T00:00:00Z'), now),
    false
  );
});

test('resolveLessonReleaseLock enforces strictest future release across module and lesson with staff bypass', () => {
  const now = Date.parse('2026-06-10T10:00:00Z');
  const modPast: CourseModule = {
    id: 'm1',
    courseId: 'challenge-28',
    orderIndex: 1,
    titleEn: 'Week 1',
    titleRw: 'Icyumweru 1',
    releaseAt: '2026-06-01',
    releaseAtMs: Date.parse('2026-05-31T22:00:00.000Z'),
    isPublished: true
  };
  const modFuture: CourseModule = {
    ...modPast,
    id: 'm2',
    orderIndex: 2,
    releaseAt: '2026-06-25',
    releaseAtMs: Date.parse('2026-06-24T22:00:00.000Z')
  };
  const lesUnlocked: StructuredLessonRecord = {
    id: 'l1',
    courseId: 'challenge-28',
    moduleId: 'm1',
    dayNumber: 1,
    weekNumber: 1,
    orderIndex: 1,
    titleEn: 'Day 1',
    titleRw: 'Umunsi 1',
    summaryEn: '',
    summaryRw: '',
    estimatedMinutes: 30,
    isSample: true,
    releaseAtMs: 0
  };
  const lesFutureEarlier: StructuredLessonRecord = {
    ...lesUnlocked,
    id: 'l2',
    moduleId: 'm2',
    dayNumber: 2,
    isSample: false,
    releaseAt: '2026-06-15',
    releaseAtMs: Date.parse('2026-06-14T22:00:00.000Z')
  };
  const lesFutureLater: StructuredLessonRecord = {
    ...lesUnlocked,
    id: 'l3',
    moduleId: 'm2',
    dayNumber: 3,
    isSample: false,
    releaseAt: '2026-07-01',
    releaseAtMs: Date.parse('2026-06-30T22:00:00.000Z')
  };

  // Both released
  const r1 = resolveLessonReleaseLock({
    courseModule: modPast,
    lesson: lesUnlocked,
    isStaff: false,
    nowMs: now
  });
  assert.equal(r1.locked, false);

  // Module locked blocks even an unlocked lesson
  const r2 = resolveLessonReleaseLock({
    courseModule: modFuture,
    lesson: lesUnlocked,
    isStaff: false,
    nowMs: now
  });
  assert.equal(r2.locked, true);
  assert.equal(r2.scope, 'module');
  assert.equal(r2.effectiveReleaseAt, '2026-06-25');

  // Strictest date wins between module and lesson
  const r3 = resolveLessonReleaseLock({
    courseModule: modFuture,
    lesson: lesFutureEarlier,
    isStaff: false,
    nowMs: now
  });
  assert.equal(r3.locked, true);
  assert.equal(r3.scope, 'module');

  const r4 = resolveLessonReleaseLock({
    courseModule: modFuture,
    lesson: lesFutureLater,
    isStaff: false,
    nowMs: now
  });
  assert.equal(r4.locked, true);
  assert.equal(r4.scope, 'lesson');
  assert.equal(r4.effectiveReleaseAt, '2026-07-01');

  // Staff bypass unlocks preview
  const rStaff = resolveLessonReleaseLock({
    courseModule: modFuture,
    lesson: lesFutureLater,
    isStaff: true,
    nowMs: now
  });
  assert.equal(rStaff.locked, false);
  assert.equal(rStaff.effectiveReleaseAtMs, lesFutureLater.releaseAtMs);

  const label = formatReleaseDateLabel('2026-07-01', lesFutureLater.releaseAtMs, 'en');
  assert.ok(label.length >= 4);
});

test('validateFileClient enforces file extension, MIME, non-empty, and size bounds per scope', () => {
  const validPdf = { name: 'report.pdf', type: 'application/pdf', size: 1024 } as unknown as File;
  assert.equal(validateFileClient(validPdf, 'submission'), null);

  const validMedia = { name: 'intro.mp4', type: 'video/mp4', size: 12 * 1024 * 1024 } as unknown as File;
  assert.equal(validateFileClient(validMedia, 'course_media'), null);

  const tooBigSubmission = {
    name: 'huge.pdf',
    type: 'application/pdf',
    size: UPLOAD_RULES.submission.maxBytes + 1
  } as unknown as File;
  assert.match(validateFileClient(tooBigSubmission, 'submission') || '', /exceeds/i);

  const badExt = { name: 'payload.html', type: 'text/html', size: 500 } as unknown as File;
  assert.match(validateFileClient(badExt, 'submission') || '', /Unsupported file extension/i);

  const emptyFile = { name: 'empty.pdf', type: 'application/pdf', size: 0 } as unknown as File;
  assert.match(validateFileClient(emptyFile, 'resource') || '', /empty/i);

  assert.equal(isProtectedUploadUrl('/api/files/file_0123456789abcdef0123'), true);
  assert.equal(isProtectedUploadUrl('https://example.com/resource.pdf'), false);
});

test('calculateCouponDiscount handles percentage, fixed, expiry, maxUses, and course restriction', () => {
  const pctCoupon: CouponRecord = {
    id: 'c1',
    code: 'KIGALI25',
    discountType: 'percent',
    discountValue: 25,
    courseId: 'challenge-28',
    maxUses: 100,
    usedCount: 5,
    expiresAt: '2026-12-31',
    isActive: true
  };
  const r1 = calculateCouponDiscount(20000, pctCoupon, 'challenge-28', '2026-06-01');
  assert.equal(r1.valid, true);
  assert.equal(r1.discountRwf, 5000);
  assert.equal(r1.netAmountRwf, 15000);

  const expired = calculateCouponDiscount(20000, pctCoupon, 'challenge-28', '2027-01-01');
  assert.equal(expired.valid, false);
  assert.equal(expired.netAmountRwf, 20000);

  const wrongCourse = calculateCouponDiscount(20000, pctCoupon, 'other-course', '2026-06-01');
  assert.equal(wrongCourse.valid, false);

  const maxed: CouponRecord = { ...pctCoupon, maxUses: 5, usedCount: 5 };
  assert.equal(calculateCouponDiscount(20000, maxed, 'challenge-28', '2026-06-01').valid, false);

  const fixedFull: CouponRecord = {
    ...pctCoupon,
    courseId: 'all',
    discountType: 'fixed_rwf',
    discountValue: 50000
  };
  const rFree = calculateCouponDiscount(20000, fixedFull, 'challenge-28', '2026-06-01');
  assert.equal(rFree.valid, true);
  assert.equal(rFree.discountRwf, 20000);
  assert.equal(rFree.netAmountRwf, 0);
});

test('gradeDynamicQuiz, evaluateCertificateEligibility, and buildAnalyticsSummary compute exact totals', () => {
  const questions: QuizQuestionItem[] = [
    {
      id: 'q1',
      type: 'multiple_choice',
      questionEn: 'What is a structured prompt?',
      questionRw: 'Ibwiriza ryiza ni iki?',
      optionsEn: ['Role+Context+Task', 'Random word'],
      optionsRw: ['A', 'B'],
      correctIndex: 0,
      marks: 2,
      explanationEn: 'Structured prompts combine role, context, and task.',
      explanationRw: 'Ibwiriza ryiza rihuza uruhare, imiterere, n’igikorwa.'
    },
    {
      id: 'q2',
      type: 'short_answer',
      questionEn: 'Capital of Rwanda?',
      questionRw: 'Umurwa mukuru w’u Rwanda?',
      optionsEn: [],
      optionsRw: [],
      correctIndex: 0,
      correctText: 'Kigali',
      marks: 2,
      explanationEn: 'Kigali is the capital city of Rwanda.',
      explanationRw: 'Kigali ni umurwa mukuru w’u Rwanda.'
    }
  ];
  const quizRes = gradeDynamicQuiz(questions, { q1: 0, q2: 'kigali' }, 70);
  assert.equal(quizRes.score, 100);
  assert.equal(quizRes.earnedMarks, 4);
  assert.equal(quizRes.passed, true);

  const course: Course = {
    id: 'challenge-28',
    slug: '28-day-practical-ai-challenge',
    code: 'AI-28',
    status: 'active',
    category: 'foundations',
    durationDays: 4,
    priceRwf: 20000,
    levelRange: 'L1-L7',
    title: { en: '28-Day Challenge', rw: 'Iminsi 28' },
    subtitle: { en: 'Practical AI', rw: 'AI ngiro' },
    description: { en: '', rw: '' },
    outcomes: { en: [], rw: [] },
    audience: { en: [], rw: [] },
    deviceNote: { en: 'Phone or Laptop', rw: 'Telefoni cyangwa mudasobwa' }
  };
  const enr: Enrollment = {
    id: 'u1_challenge-28',
    userId: 'u1',
    userName: 'Aline',
    userEmail: 'aline@example.com',
    courseId: 'challenge-28',
    status: 'active',
    amountRwf: 20000,
    currentDay: 4,
    completedDays: [1, 2, 3, 4],
    paymentRef: 'MOMO-123'
  };
  const attempts: QuizAttempt[] = [
    {
      id: 'qa1',
      userId: 'u1',
      courseId: 'challenge-28',
      weekNumber: 1,
      score: 80,
      totalQuestions: 2,
      correctCount: 2
    }
  ];
  const submissions: ProjectSubmission[] = [
    {
      id: 's1',
      userId: 'u1',
      userName: 'Aline',
      userEmail: 'aline@example.com',
      courseId: 'challenge-28',
      projectKey: 'study_assistant',
      title: 'Capstone',
      problemStatement: 'Automated study plan generator',
      toolsUsed: ['Gemini'],
      artifactUrl: '/api/files/file_0123456789abcdef0123',
      documentationSummary: 'Done',
      status: 'approved',
      score: 90
    }
  ];
  const certs: Certificate[] = [];

  const elig = evaluateCertificateEligibility({
    enrollment: enr,
    course,
    quizAttempts: attempts,
    submissions,
    existingCerts: certs
  });
  assert.equal(elig.eligible, true);
  assert.equal(elig.completionPct, 100);
  assert.equal(elig.weightedFinalScore, 88);

  const payments: PaymentRecord[] = [
    {
      id: 'pay1',
      userId: 'u1',
      courseId: 'challenge-28',
      provider: 'mtn_momo',
      phoneMasked: '+250 788 *** 56',
      amountRwf: 20000,
      transactionRef: 'MOMO-1',
      status: 'verified'
    },
    {
      id: 'pay2',
      userId: 'u2',
      courseId: 'challenge-28',
      provider: 'airtel_money',
      phoneMasked: '+250 738 *** 56',
      amountRwf: 5000,
      transactionRef: 'AIRTEL-2',
      status: 'refunded'
    }
  ];
  const tickets: SupportTicket[] = [
    {
      id: 't1',
      userId: 'u1',
      userEmail: 'aline@example.com',
      userName: 'Aline',
      subject: 'Help',
      description: 'Need syllabus unlock info',
      category: 'access',
      priority: 'normal',
      status: 'open'
    }
  ];

  const summary = buildAnalyticsSummary({
    enrollments: [enr],
    courses: [course],
    payments,
    quizAttempts: attempts,
    supportTickets: tickets
  });
  assert.equal(summary.grossVerifiedRwf, 20000);
  assert.equal(summary.refundedRwf, 5000);
  assert.equal(summary.netRevenueRwf, 15000);
  assert.equal(summary.completedLearners, 1);
  assert.equal(summary.openTicketsCount, 1);
});

test('Blueprint v1.0 curriculum constants and universal buildCourseScaffoldPayload work consistently', () => {
  assert.equal(PRACTICAL_PROJECTS.length, 6);
  assert.ok(PRACTICAL_PROJECTS.some((p) => p.key === 'independent_final'));

  const weightTotal = BLUEPRINT_GRADING_BREAKDOWN.reduce((acc, w) => acc + w.weightPct, 0);
  assert.equal(weightTotal, 100);

  const rubricTotal = FINAL_PROJECT_RUBRIC_7.reduce((acc, c) => acc + c.weightPct, 0);
  assert.equal(rubricTotal, 100);

  assert.equal(INDUSTRY_LEARNING_PATHS_PRESETS.length, 8);
  const inventoryTotal = PRODUCTION_INVENTORY_SECTIONS.reduce((acc, s) => acc + s.items.length, 0);
  assert.equal(inventoryTotal, 62);

  const scaffold = buildCourseScaffoldPayload({
    courseId: 'ai-sme-202',
    courseTitleEn: 'AI for Rwandan SMEs',
    courseTitleRw: 'AI ku Bigabanya Umurimo',
    weekCount: 3,
    daysCount: 15,
    levelTag: 'Level 3'
  });

  assert.equal(scaffold.modules.length, 3);
  assert.equal(scaffold.lessons.length, 15);
  assert.equal(scaffold.lessons[0].isSample, true);
  assert.equal(scaffold.lessons[0].moduleId, 'ai-sme-202_mod_w1');
  assert.equal(scaffold.lessons[14].weekNumber, 3);
  assert.ok(parseLessonBlocks(scaffold.lessons[0].blocksEnJson).length >= 12);
  assert.ok(parseLessonBlocks(scaffold.lessons[0].blocksRwJson).length >= 12);
});

test('certificatePdf helpers validate status, build safe filenames, and format verified metadata', () => {
  const validCert: Certificate = {
    id: 'RW-AI-2026-0042',
    userId: 'user_1',
    learnerName: 'Claudine Mukamana',
    courseId: 'challenge-28',
    courseTitle: '28-Day Practical AI Challenge',
    finalScore: 91.6,
    status: 'valid',
    issuedAt: '2026-10-15T10:00:00Z',
    issuedBy: 'Academic Board'
  };
  const revokedCert: Certificate = { ...validCert, id: 'RW-AI-2026-0099', status: 'revoked' };

  assert.equal(isCertificateDownloadable(validCert), true);
  assert.equal(isCertificateDownloadable(revokedCert), false);
  assert.equal(isCertificateDownloadable(null), false);

  assert.equal(
    buildCertificatePdfFilename(validCert),
    'AI-Education-Rwanda-Certificate-RW-AI-2026-0042.pdf'
  );
  assert.equal(
    buildCertificatePdfFilename({ ...validCert, id: '../bad id?' }),
    'AI-Education-Rwanda-Certificate-bad-id.pdf'
  );

  const dateLabel = formatCertificateIssuedDate(validCert.issuedAt, 'en');
  assert.match(dateLabel, /2026/);
  assert.equal(formatCertificateIssuedDate(undefined, 'en'), 'Official Verified Record');

  const docData = buildCertificateDocumentData(
    validCert,
    {
      id: 'public',
      platformName: 'AI Education Rwanda',
      defaultLanguage: 'en',
      allowSelfRegistration: true,
      maintenanceMode: false,
      momoIntegrationActive: false,
      airtelIntegrationActive: false,
      emailProviderActive: false,
      smsProviderActive: false,
      certificateOrgName: 'AI Education Rwanda Institute',
      certificateSignatoryName: 'Genera Kagiraneza',
      certificateSignatoryTitle: 'Founder & Director',
      updatedBy: 'founder'
    },
    'https://aieducation.rw',
    'en'
  );
  assert.equal(docData.finalScore, 92);
  assert.equal(docData.orgName, 'AI Education Rwanda Institute');
  assert.equal(docData.signatoryName, 'Genera Kagiraneza');
  assert.equal(docData.verifyUrl, 'https://aieducation.rw/?verify=RW-AI-2026-0042');
});

test('referral helpers sanitize codes, block self-referrals, compute discounts, earnings, and milestones', () => {
  assert.equal(sanitizeReferralCode('  kigali 10!@# '), 'KIGALI10');
  assert.equal(isValidReferralCodeFormat('KIGALI-10'), true);
  assert.equal(isValidReferralCodeFormat('AB'), false);

  const personal = generatePersonalReferralCode('Aline Uwase', 'uid_9912_rw_abc');
  assert.equal(isValidReferralCodeFormat(personal), true);
  assert.match(personal, /^ALINEU-/);

  const inviteUrl = buildReferralInviteLink('https://aieducation.rw/', personal);
  assert.equal(inviteUrl, `https://aieducation.rw/?ref=${encodeURIComponent(personal)}`);

  const waUrl = buildWhatsAppShareUrl({
    code: personal,
    inviteUrl,
    lang: 'rw',
    discountLabel: '10%',
    context: 'day1'
  });
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(waUrl).includes(personal));

  const prof: ReferralProfile = {
    code: 'ALINE-10',
    ownerUid: 'uid_referrer',
    referrerName: 'Aline',
    tier: 'learner',
    discountType: 'percent',
    discountValue: 10,
    rewardRwfPerReferral: 250,
    isActive: true,
    totalSignups: 4,
    verifiedReferrals: 3,
    earnedRwf: 750,
    redeemedRwf: 250
  };
  assert.equal(formatReferralDiscountLabel(prof), '10%');

  const okDiscount = calculateReferralDiscount({
    priceRwf: 1000,
    profile: prof,
    currentUserUid: 'uid_friend',
    enableReferrals: true
  });
  assert.equal(okDiscount.valid, true);
  assert.equal(okDiscount.discountRwf, 100);
  assert.equal(okDiscount.netAmountRwf, 900);

  const selfDiscount = calculateReferralDiscount({
    priceRwf: 1000,
    profile: prof,
    currentUserUid: 'uid_referrer',
    enableReferrals: true
  });
  assert.equal(selfDiscount.valid, false);
  assert.equal(selfDiscount.reason, 'self_referral');
  assert.equal(selfDiscount.netAmountRwf, 1000);

  const disabledDiscount = calculateReferralDiscount({
    priceRwf: 1000,
    profile: prof,
    currentUserUid: 'uid_friend',
    enableReferrals: false
  });
  assert.equal(disabledDiscount.valid, false);
  assert.equal(disabledDiscount.reason, 'disabled');

  const records: ReferralRecord[] = [
    {
      id: 'f1',
      referralCode: 'ALINE-10',
      referrerUid: 'uid_referrer',
      referrerName: 'Aline',
      referredUid: 'f1',
      referredName: 'Jean',
      discountRwf: 100,
      rewardRwf: 250,
      status: 'verified'
    },
    {
      id: 'f2',
      referralCode: 'ALINE-10',
      referrerUid: 'uid_referrer',
      referrerName: 'Aline',
      referredUid: 'f2',
      referredName: 'Grace',
      discountRwf: 100,
      rewardRwf: 250,
      status: 'verified'
    },
    {
      id: 'f3',
      referralCode: 'ALINE-10',
      referrerUid: 'uid_referrer',
      referrerName: 'Aline',
      referredUid: 'f3',
      referredName: 'Eric',
      discountRwf: 100,
      rewardRwf: 250,
      status: 'payment_pending'
    },
    {
      id: 'f4',
      referralCode: 'ALINE-10',
      referrerUid: 'uid_referrer',
      referrerName: 'Aline',
      referredUid: 'f4',
      referredName: 'Diane',
      discountRwf: 0,
      rewardRwf: 250,
      status: 'signed_up'
    }
  ];
  const payouts: ReferralPayoutRequest[] = [
    {
      id: 'po1',
      userId: 'uid_referrer',
      userName: 'Aline',
      referralCode: 'ALINE-10',
      payoutType: 'momo_payout',
      provider: 'mtn_momo',
      phoneMasked: '078***456',
      amountRwf: 250,
      status: 'approved'
    }
  ];

  const earnings = summarizeReferralEarnings(records, payouts);
  assert.equal(earnings.totalSignups, 4);
  assert.equal(earnings.verifiedCount, 2);
  assert.equal(earnings.pendingCount, 1);
  assert.equal(earnings.earnedRwf, 500);
  assert.equal(earnings.pendingRwf, 250);
  assert.equal(earnings.approvedPayoutRwf, 250);
  assert.equal(earnings.availableRwf, 250);

  assert.equal(resolveReferralMilestone(1, 'learner').key, 'starter');
  assert.equal(resolveReferralMilestone(3, 'learner').key, 'builder');
  assert.equal(resolveReferralMilestone(5, 'learner').key, 'ambassador');
  assert.equal(resolveReferralMilestone(0, 'ambassador').isAmbassador, true);
});

test('daily learning streak computes active, at-risk, reset, idempotent same-day updates, and 7-day Kigali history', () => {
  // 2026-06-15T22:30:00Z is 2026-06-16 00:30 AM in Africa/Kigali (UTC+2)
  assert.equal(getKigaliDateKey(Date.parse('2026-06-15T22:30:00Z')), '2026-06-16');
  assert.equal(shiftKigaliDateKey('2026-03-01', -1), '2026-02-28');

  const today = '2026-06-16';

  // Fresh learner starting today
  const firstUpdate = recordDailyPracticeUpdate(null, 'uid_1', [], today);
  assert.equal(firstUpdate.changed, true);
  assert.equal(firstUpdate.payload.currentStreak, 1);
  assert.equal(firstUpdate.payload.longestStreak, 1);
  assert.equal(firstUpdate.payload.totalPracticeDays, 1);
  assert.equal(firstUpdate.payload.lastPracticeDate, today);
  assert.deepEqual(firstUpdate.payload.recentActiveDates, [today]);

  // Same-day repeat call is idempotent
  const repeatUpdate = recordDailyPracticeUpdate(firstUpdate.payload, 'uid_1', [], today);
  assert.equal(repeatUpdate.changed, false);

  // Consecutive streak active state
  const fourDayStreak: LearningStreak = {
    userId: 'uid_1',
    currentStreak: 4,
    longestStreak: 6,
    lastPracticeDate: '2026-06-15',
    totalPracticeDays: 10,
    recentActiveDates: ['2026-06-12', '2026-06-13', '2026-06-14', '2026-06-15']
  };
  const atRiskState = computeStreakMetrics(fourDayStreak, [], today);
  assert.equal(atRiskState.status, 'at_risk');
  assert.equal(atRiskState.isAtRisk, true);
  assert.equal(atRiskState.practicedToday, false);
  assert.equal(atRiskState.currentStreak, 4);
  assert.equal(atRiskState.longestStreak, 6);

  // Practicing today increments consecutive run
  const fifthUpdate = recordDailyPracticeUpdate(fourDayStreak, 'uid_1', [], today);
  assert.equal(fifthUpdate.changed, true);
  assert.equal(fifthUpdate.payload.currentStreak, 5);
  assert.equal(fifthUpdate.payload.longestStreak, 6);
  assert.equal(fifthUpdate.payload.totalPracticeDays, 11);

  // Missed yesterday + today resets currentStreak to 0 while keeping best & total
  const brokenState = computeStreakMetrics(fourDayStreak, [], '2026-06-17');
  assert.equal(brokenState.status, 'idle');
  assert.equal(brokenState.currentStreak, 0);
  assert.equal(brokenState.longestStreak, 6);
  assert.equal(brokenState.totalPracticeDays, 10);

  // Fallback extraction from historical learner activity timestamps
  const fallbackDates = collectFallbackPracticeDates({
    quizAttempts: [
      {
        id: 'qa1',
        userId: 'uid_1',
        courseId: 'challenge-28',
        weekNumber: 1,
        score: 80,
        totalQuestions: 5,
        correctCount: 4,
        createdAt: '2026-06-15T12:00:00Z'
      }
    ]
  });
  assert.deepEqual(fallbackDates, ['2026-06-15']);

  // 7-day strip ending on today
  const weekStrip = buildTrailingWeekDays(fifthUpdate.payload.recentActiveDates, 'en', today);
  assert.equal(weekStrip.length, 7);
  assert.equal(weekStrip[6].dateKey, today);
  assert.equal(weekStrip[6].isToday, true);
  assert.equal(weekStrip[6].completed, true);
  assert.equal(weekStrip[0].completed, false);
});

test('SEO URL parser, bilingual path localizer, XML sitemap, robots.txt, and JSON-LD resolver work cleanly', () => {
  // 1. URL parsing across clean English, Kinyarwanda, verify ID, and 404 routes
  const rwCourse = parseAppPathname('/rw/courses/28-day-practical-ai-challenge');
  assert.equal(rwCourse.route, 'course-detail');
  assert.equal(rwCourse.langPrefix, 'rw');
  assert.equal(rwCourse.courseSlug, '28-day-practical-ai-challenge');

  const guideRoute = parseAppPathname('/guides/how-to-learn-practical-ai-in-rwanda-step-by-step');
  assert.equal(guideRoute.route, 'guide-detail');
  assert.equal(guideRoute.langPrefix, null);
  assert.equal(guideRoute.guideSlug, 'how-to-learn-practical-ai-in-rwanda-step-by-step');

  const verifyRoute = parseAppPathname('/verify/AER-2026-0012');
  assert.equal(verifyRoute.route, 'verify');
  assert.equal(verifyRoute.verifyId, 'AER-2026-0012');

  const unknownRoute = parseAppPathname('/does-not-exist-anywhere');
  assert.equal(unknownRoute.route, 'not-found');

  // 2. Bilingual path localizer preserves clean URLs without ?lang=
  assert.equal(localizeRoutePath('/', 'en'), '/');
  assert.equal(localizeRoutePath('/', 'rw'), '/rw');
  assert.equal(localizeRoutePath('/courses', 'rw'), '/rw/courses');
  assert.equal(localizeRoutePath('/guides/test-slug', 'en'), '/guides/test-slug');

  // 3. XML Sitemap rules: excludes draft/noIndex guides & private paths; no ?lang= query params; reciprocal hreflang ONLY for paired articles
  const unpairedGuide: SeoArticle = {
    ...STARTER_SEO_ARTICLES[0],
    id: 'art-unpaired',
    slug: 'unpaired-rwanda-guide',
    language: 'en',
    pairedSlug: undefined,
    status: 'published',
    noIndex: false
  };
  const draftGuide: SeoArticle = {
    ...STARTER_SEO_ARTICLES[0],
    id: 'art-draft',
    slug: 'secret-draft-guide',
    language: 'en',
    pairedSlug: undefined,
    status: 'draft',
    noIndex: false
  };
  const entries = buildSitemapEntries({
    baseUrl: 'https://aieducation.rw',
    articles: [...STARTER_SEO_ARTICLES, unpairedGuide, draftGuide]
  });

  assert.equal(entries.some((e) => e.loc.includes('secret-draft-guide')), false);
  assert.equal(entries.some((e) => e.loc.includes('/admin') || e.loc.includes('/dashboard')), false);
  assert.equal(entries.some((e) => e.loc.includes('?lang=')), false);

  const unpairedEntry = entries.find((e) => e.loc.endsWith('/guides/unpaired-rwanda-guide'));
  assert.ok(unpairedEntry);
  assert.equal(unpairedEntry.alternates, undefined);

  const pairedEnEntry = entries.find((e) =>
    e.loc.endsWith('/guides/how-to-learn-practical-ai-in-rwanda-step-by-step')
  );
  assert.ok(pairedEnEntry?.alternates && pairedEnEntry.alternates.length >= 2);
  assert.equal(
    pairedEnEntry.alternates.some((alt) => alt.hreflang === 'rw-RW' && alt.href.includes('/rw/guides/')),
    true
  );

  const xml = buildXmlSitemap({
    baseUrl: 'https://aieducation.rw',
    articles: [...STARTER_SEO_ARTICLES, unpairedGuide, draftGuide]
  });
  assert.equal(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'), true);
  assert.equal(xml.includes('secret-draft-guide'), false);

  // 4. robots.txt protects private/admin paths and declares Sitemap
  const robots = buildRobotsTxt({ baseUrl: 'https://aieducation.rw' });
  assert.equal(robots.includes('Disallow: /admin'), true);
  assert.equal(robots.includes('Disallow: /dashboard'), true);
  assert.equal(robots.includes('Disallow: /api/'), true);
  assert.equal(robots.includes('Sitemap: https://aieducation.rw/sitemap.xml'), true);

  // 5. Metadata & JSON-LD resolver handles public courses, paired guides, private admin, and 404 properly
  const homeMeta = resolveSeoForRoute({
    route: 'home',
    lang: 'en',
    baseUrl: 'https://aieducation.rw'
  });
  assert.equal(homeMeta.noIndex, false);
  assert.equal(homeMeta.canonicalUrl, 'https://aieducation.rw/');
  assert.equal(JSON.stringify(homeMeta.jsonLd).includes('EducationalOrganization'), true);

  const guideMeta = resolveSeoForRoute({
    route: 'guide-detail',
    lang: 'en',
    baseUrl: 'https://aieducation.rw',
    selectedArticle: STARTER_SEO_ARTICLES[0],
    pairedArticle: STARTER_SEO_ARTICLES[1]
  });
  assert.equal(guideMeta.ogType, 'article');
  assert.equal(guideMeta.noIndex, false);
  assert.ok(guideMeta.alternateRwUrl?.includes('/rw/guides/'));
  assert.equal(JSON.stringify(guideMeta.jsonLd).includes('"@type":"Article"'), true);

  const topicMeta = resolveSeoForRoute({
    route: 'topic-detail',
    lang: 'rw',
    baseUrl: 'https://aieducation.rw',
    selectedTopic: SEO_TOPICS[0]
  });
  assert.equal(topicMeta.canonicalUrl, 'https://aieducation.rw/rw/topics/ai-for-education-rwanda');

  const adminMeta = resolveSeoForRoute({
    route: 'admin',
    lang: 'en',
    baseUrl: 'https://aieducation.rw'
  });
  assert.equal(adminMeta.noIndex, true);

  const notFoundMeta = resolveSeoForRoute({
    route: 'not-found',
    lang: 'en',
    baseUrl: 'https://aieducation.rw'
  });
  assert.equal(notFoundMeta.isNotFound, true);
  assert.equal(notFoundMeta.noIndex, true);
});



