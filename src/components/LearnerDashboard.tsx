import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  Gift,
  ListChecks,
  MessageSquare,
  Printer,
  Share2,
  ShieldCheck,
  Upload,
  X
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_ACCESS } from '../lib/permissions';
import {
  acknowledgeAllNotifications,
  acknowledgeNotificationItem,
  buildNotificationFeed,
  readNotificationAckState,
  type NotificationAckState,
  type NotificationFeedItem,
  type NotificationSectionId
} from '../lib/notificationFeed';
import { EmptyInboxIllustration } from './NotificationCenterPopover';
import { AnimatedCheckmark, CompletionRing } from './ProgressVisuals';
import type {
  Announcement,
  Certificate,
  Cohort,
  Course,
  CourseModule,
  CourseProjectDef,
  DynamicQuiz,
  Enrollment,
  EventRegistration,
  Language,
  LearnerNote,
  LearningStreak,
  NotificationRecord,
  PageRoute,
  PlatformSettings,
  ProjectSubmission,
  QuizAttempt,
  QuizQuestionItem,
  ReferralPayoutRequest,
  ReferralProfile,
  ReferralRecord,
  RubricConfig,
  StructuredLessonRecord,
  SupportTicket,
  TicketMessage,
  UserProfile
} from '../types';
import {
  BLUEPRINT_GRADING_BREAKDOWN,
  COURSES,
  FINAL_PROJECT_RUBRIC_7,
  PRACTICAL_PROJECTS
} from '../data/curriculum';
import { WEEKLY_ASSESSMENTS } from '../data/lessons28';
import {
  evaluateCertificateEligibility,
  formatReleaseDateLabel,
  gradeDynamicQuiz,
  parseCourseGradingPolicy,
  parseCourseProjects,
  parseQuizQuestions,
  parseRubricCriteria,
  resolveLessonReleaseLock,
  type QuizGradeResult
} from '../lib/domain';
import {
  isProtectedUploadUrl,
  openProtectedFile,
  UPLOAD_RULES,
  uploadPlatformFile
} from '../lib/uploads';
import {
  downloadCertificatePdf,
  formatCertificateIssuedDate,
  isCertificateDownloadable
} from '../lib/certificatePdf';
import {
  buildReferralInviteLink,
  buildWhatsAppShareUrl,
  formatReferralDiscountLabel,
  generatePersonalReferralCode,
  resolveReferralMilestone,
  sanitizeReferralCode,
  summarizeReferralEarnings
} from '../lib/referrals';
import { collectFallbackPracticeDates } from '../lib/streak';
import { syncLearnerDailyPractice } from '../lib/streakSync';
import { BrandLogoMark, CertificateQrCode } from './BrandVisuals';
import { LearnerStreakTracker } from './LearnerStreakTracker';

interface LearnerDashboardProps {
  lang: Language;
  user: User;
  profile: UserProfile | null;
  courses?: Course[];
  modules?: CourseModule[];
  structuredLessons?: StructuredLessonRecord[];
  cohorts?: Cohort[];
  quizzes?: DynamicQuiz[];
  rubrics?: RubricConfig[];
  learnerNotes?: LearnerNote[];
  learningStreak?: LearningStreak | null;
  ticketMessages?: TicketMessage[];
  platformSettings?: PlatformSettings | null;
  enrollments: Enrollment[];
  quizAttempts: QuizAttempt[];
  submissions: ProjectSubmission[];
  certificates: Certificate[];
  eventRegistrations: EventRegistration[];
  notifications: NotificationRecord[];
  announcements: Announcement[];
  supportTickets: SupportTicket[];
  myReferralProfile?: ReferralProfile | null;
  myReferralAttribution?: ReferralRecord | null;
  referredFriends?: ReferralRecord[];
  referralPayouts?: ReferralPayoutRequest[];
  activeTab?: 'courses' | 'quizzes' | 'projects' | 'certificates' | 'referrals' | 'notifications' | 'support' | 'settings';
  onTabChange?: (
    tab: 'courses' | 'quizzes' | 'projects' | 'certificates' | 'referrals' | 'notifications' | 'support' | 'settings'
  ) => void;
  onChangeLang: (lang: Language) => void;
  onOpenLesson: (courseId: string, day: number) => void;
  onNavigate: (route: PageRoute) => void;
  onRefreshData: () => void;
}

function getTimeMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function LearnerDashboard({
  lang,
  user,
  profile,
  courses = COURSES,
  modules = [],
  structuredLessons = [],
  cohorts = [],
  quizzes = [],
  rubrics = [],
  learnerNotes = [],
  learningStreak = null,
  ticketMessages = [],
  platformSettings,
  enrollments,
  quizAttempts,
  submissions,
  certificates,
  eventRegistrations,
  notifications,
  announcements,
  supportTickets,
  myReferralProfile = null,
  myReferralAttribution = null,
  referredFriends = [],
  referralPayouts = [],
  activeTab,
  onTabChange,
  onChangeLang,
  onOpenLesson,
  onNavigate,
  onRefreshData
}: LearnerDashboardProps) {
  const [internalTab, setInternalTab] = useState<
    'courses' | 'quizzes' | 'projects' | 'certificates' | 'referrals' | 'notifications' | 'support' | 'settings'
  >(activeTab || 'courses');

  useEffect(() => {
    if (activeTab) {
      setInternalTab(activeTab);
    }
  }, [activeTab]);

  const tab = activeTab ?? internalTab;
  const setTab = (
    nextTab:
      | 'courses'
      | 'quizzes'
      | 'projects'
      | 'certificates'
      | 'referrals'
      | 'notifications'
      | 'support'
      | 'settings'
  ) => {
    setInternalTab(nextTab);
    onTabChange?.(nextTab);
  };

  const catalog = courses.length > 0 ? courses : COURSES;

  // Dynamic quiz runner state
  const [activeQuiz, setActiveQuiz] = useState<DynamicQuiz | null>(null);
  const [runQuestions, setRunQuestions] = useState<QuizQuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [quizSaving, setQuizSaving] = useState(false);
  const [lastQuizReview, setLastQuizReview] = useState<{
    quiz: DynamicQuiz;
    questions: QuizQuestionItem[];
    answers: Record<string, string | number>;
    result: QuizGradeResult;
  } | null>(null);

  // Project submission & revision state
  const activeEnrollments = enrollments.filter((e) => e.status === 'active');
  const pendingEnrollments = enrollments.filter((e) => e.status === 'pending');

  const [projCourseId, setProjCourseId] = useState<string>(
    activeEnrollments[0]?.courseId || catalog[0]?.id || 'challenge-28'
  );
  const [projKey, setProjKey] = useState<ProjectSubmission['projectKey']>('study_assistant');
  const [projTrackId, setProjTrackId] = useState<string>('study_assistant');
  const [customProjTitle, setCustomProjTitle] = useState('');
  const [projTitle, setProjTitle] = useState('');
  const [projProblem, setProjProblem] = useState('');
  const [projTools, setProjTools] = useState('ChatGPT, Google Gemini');
  const [projUrl, setProjUrl] = useState('');
  const [projSummary, setProjSummary] = useState('');
  const [projSaving, setProjSaving] = useState(false);
  const [projUploading, setProjUploading] = useState(false);
  const [projMsg, setProjMsg] = useState<string | null>(null);

  // Inline project edit/resubmit state
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editProblem, setEditProblem] = useState('');
  const [editTools, setEditTools] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editUploading, setEditUploading] = useState(false);

  // Printable & PDF certificate state
  const [printCert, setPrintCert] = useState<Certificate | null>(null);
  const [pdfDownloadingId, setPdfDownloadingId] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleDownloadCertificatePdf = async (cert: Certificate) => {
    setPdfDownloadingId(cert.id);
    setPdfNotice(null);
    try {
      const filename = await downloadCertificatePdf(cert, {
        settings: platformSettings,
        lang
      });
      setPdfNotice({
        type: 'ok',
        text:
          lang === 'en'
            ? `Downloaded ${filename}`
            : `Impamyabumenyi yabitswe nka ${filename}`
      });
    } catch (err) {
      setPdfNotice({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Could not generate certificate PDF.'
              : 'Ntibishobotse gukora PDF y’impamyabumenyi.'
      });
    } finally {
      setPdfDownloadingId(null);
    }
  };

  // Support ticket form & reply state
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('access');
  const [ticketPriority, setTicketPriority] = useState<SupportTicket['priority']>('normal');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketSaving, setTicketSaving] = useState(false);
  const [ticketMsg, setTicketMsg] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  // Account settings state
  const [displayName, setDisplayName] = useState(profile?.displayName || user.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(profile?.phoneNumber || '');
  const [notifyEmail, setNotifyEmail] = useState<boolean>(profile?.notifyEmail !== false);
  const [notifySms, setNotifySms] = useState<boolean>(profile?.notifySms !== false);
  const [marketingOptIn, setMarketingOptIn] = useState<boolean>(Boolean(profile?.marketingOptIn));
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(
    Boolean(profile?.privacyConsentAcceptedAt)
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Referrals & Payout state
  const [refActivating, setRefActivating] = useState(false);
  const [refCopied, setRefCopied] = useState(false);
  const [refMsg, setRefMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [payoutType, setPayoutType] = useState<'momo_payout' | 'course_credit'>('momo_payout');
  const [payoutProvider, setPayoutProvider] = useState<'mtn_momo' | 'airtel_money'>('mtn_momo');
  const [payoutPhone, setPayoutPhone] = useState('');
  const [payoutCourseId, setPayoutCourseId] = useState<string>(
    () => catalog.find((c) => !c.isFree && c.priceRwf > 0)?.id || 'adv-prompting'
  );
  const [payoutAmount, setPayoutAmount] = useState<string>('250');
  const [payoutSaving, setPayoutSaving] = useState(false);

  const referralSummary = useMemo(
    () => summarizeReferralEarnings(referredFriends, referralPayouts),
    [referredFriends, referralPayouts]
  );
  const referralMilestone = useMemo(
    () => resolveReferralMilestone(referralSummary.verifiedCount, myReferralProfile?.tier || 'learner'),
    [referralSummary.verifiedCount, myReferralProfile?.tier]
  );

  const handleActivateReferralProfile = async () => {
    if (refActivating) return;
    setRefActivating(true);
    setRefMsg(null);
    const learnerName = (profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Learner')
      .trim()
      .slice(0, 120);
    const baseCode = generatePersonalReferralCode(learnerName, user.uid);
    let chosenCode = baseCode;
    try {
      const existingSnap = await getDoc(doc(db, 'referralProfiles', baseCode));
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as ReferralProfile;
        if (existingData.ownerUid === user.uid) {
          onRefreshData();
          return;
        }
        chosenCode = sanitizeReferralCode(`${baseCode}${Math.floor(10 + Math.random() * 89)}`);
      }

      const defaultDiscount = platformSettings?.referralDiscountPercent ?? 10;
      const defaultReward = platformSettings?.referralRewardRwf ?? 250;

      await setDoc(doc(db, 'referralProfiles', chosenCode), {
        code: chosenCode,
        ownerUid: user.uid,
        referrerName: learnerName || 'Learner',
        tier: 'learner',
        discountType: 'percent',
        discountValue: defaultDiscount,
        rewardRwfPerReferral: defaultReward,
        isActive: true,
        totalSignups: 0,
        verifiedReferrals: 0,
        earnedRwf: 0,
        redeemedRwf: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setRefMsg({
        type: 'ok',
        text:
          lang === 'en'
            ? `Your referral code ${chosenCode} is now active!`
            : `Kode yawe yo gutumira ${chosenCode} irakora ubu!`
      });
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `referralProfiles/${chosenCode}`);
    } finally {
      setRefActivating(false);
    }
  };

  const handleCopyInviteLink = async (code: string) => {
    const link = buildReferralInviteLink(window.location.origin, code);
    try {
      await navigator.clipboard.writeText(link);
      setRefCopied(true);
      setTimeout(() => setRefCopied(false), 2000);
    } catch {
      setRefMsg({ type: 'ok', text: link });
    }
  };

  const handleNativeShareInvite = async (profileObj: ReferralProfile) => {
    const link = buildReferralInviteLink(window.location.origin, profileObj.code);
    const discountLabel = formatReferralDiscountLabel(profileObj);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'AI Education Rwanda',
          text:
            lang === 'en'
              ? `Learn practical AI in English & Kinyarwanda! Get ${discountLabel} off with my code ${profileObj.code}.`
              : `Wige AI mu Cyongereza no mu Kinyarwanda! Bona ${discountLabel} y'igabanyirizwa ukoresheje kode ${profileObj.code}.`,
          url: link
        });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed share sheet
      }
    }
    await handleCopyInviteLink(profileObj.code);
  };

  const handleSubmitPayoutRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myReferralProfile || payoutSaving) return;
    setRefMsg(null);
    const requestedRwf = Math.round(Number(payoutAmount));
    if (!Number.isFinite(requestedRwf) || requestedRwf < 250) {
      setRefMsg({
        type: 'err',
        text:
          lang === 'en'
            ? 'Minimum redemption amount is 250 RWF.'
            : 'Amafaranga make ashobora kubikuzwa ni 250 RWF.'
      });
      return;
    }
    if (requestedRwf > referralSummary.availableRwf) {
      setRefMsg({
        type: 'err',
        text:
          lang === 'en'
            ? `Requested amount exceeds your available verified balance (${referralSummary.availableRwf.toLocaleString()} RWF).`
            : `Amafaranga wasabye arenze ayo ufite (${referralSummary.availableRwf.toLocaleString()} RWF).`
      });
      return;
    }

    let phoneMaskedValue = '';
    if (payoutType === 'momo_payout') {
      const digits = payoutPhone.replace(/\D/g, '');
      const local9 = digits.startsWith('250') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits;
      if (!/^7[2389]\d{7}$/.test(local9)) {
        setRefMsg({
          type: 'err',
          text:
            lang === 'en'
              ? 'Enter a valid Rwanda MTN MoMo or Airtel Money number (e.g. 0788 123 456).'
              : 'Shyiramo nimero ya MTN MoMo cyangwa Airtel Money ikora mu Rwanda.'
        });
        return;
      }
      phoneMaskedValue = `0${local9.slice(0, 2)}***${local9.slice(-3)}`;
    }

    setPayoutSaving(true);
    const payoutId = `rp_${user.uid.slice(0, 8)}_${Date.now()}`;
    try {
      await setDoc(doc(db, 'referralPayouts', payoutId), {
        id: payoutId,
        userId: user.uid,
        userName: (profile?.displayName || user.displayName || 'Learner').slice(0, 120),
        referralCode: myReferralProfile.code,
        payoutType,
        provider: payoutType === 'course_credit' ? 'course_credit' : payoutProvider,
        ...(payoutType === 'momo_payout'
          ? { phoneMasked: phoneMaskedValue }
          : { targetCourseId: payoutCourseId }),
        amountRwf: requestedRwf,
        status: 'requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setPayoutPhone('');
      setRefMsg({
        type: 'ok',
        text:
          lang === 'en'
            ? `Redemption request (${requestedRwf.toLocaleString()} RWF) submitted for admin approval.`
            : `Ubusabe bwo guhabwa ${requestedRwf.toLocaleString()} RWF bwoherejwe kwemezwa.`
      });
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `referralPayouts/${payoutId}`);
    } finally {
      setPayoutSaving(false);
    }
  };

  useEffect(() => {
    setDisplayName(profile?.displayName || user.displayName || '');
    setPhoneNumber(profile?.phoneNumber || '');
    setNotifyEmail(profile?.notifyEmail !== false);
    setNotifySms(profile?.notifySms !== false);
    setMarketingOptIn(Boolean(profile?.marketingOptIn));
    setPrivacyAccepted(Boolean(profile?.privacyConsentAcceptedAt));
  }, [profile, user.displayName]);

  const [notifSection, setNotifSection] = useState<NotificationSectionId>('all');
  const [markingAllNotifs, setMarkingAllNotifs] = useState(false);
  const [ackState, setAckState] = useState<NotificationAckState>(() =>
    readNotificationAckState(user.uid)
  );

  useEffect(() => {
    setAckState(readNotificationAckState(user.uid));
  }, [user.uid]);

  const learnerFeed = useMemo(
    () =>
      buildNotificationFeed({
        lang,
        user,
        access: DEFAULT_ACCESS,
        notifications,
        announcements,
        courses,
        cohorts,
        enrollments,
        submissions,
        certificates,
        supportTickets,
        ticketMessages,
        ackState
      }),
    [
      lang,
      user,
      notifications,
      announcements,
      courses,
      cohorts,
      enrollments,
      submissions,
      certificates,
      supportTickets,
      ticketMessages,
      ackState
    ]
  );

  const unreadCount = learnerFeed.totalUnread;
  const publishedAnnouncements = announcements.filter(
    (a) => a.isPublished && (a.audience === 'all' || a.audience === 'learners')
  );

  // Unified quizzes list: combine published Firestore quizzes + any uncovered starter weekly assessments
  const availableQuizzes: DynamicQuiz[] = useMemo(() => {
    const published = quizzes.filter((q) => q.isPublished);
    const coveredChallengeWeeks = new Set(
      published.filter((q) => q.courseId === 'challenge-28').map((q) => q.weekNumber)
    );
    const starterFallbacks: DynamicQuiz[] = WEEKLY_ASSESSMENTS.filter(
      (wa) => !coveredChallengeWeeks.has(wa.weekNumber)
    ).map((wa) => {
      const mapped: QuizQuestionItem[] = wa.questions.map((q, idx) => ({
        id: `starter_w${wa.weekNumber}_q${idx + 1}`,
        type: 'multiple_choice',
        questionEn: q.question.en,
        questionRw: q.question.rw,
        optionsEn: q.options.en,
        optionsRw: q.options.rw,
        correctIndex: q.correctIndex,
        marks: 1,
        explanationEn: q.explanation.en,
        explanationRw: q.explanation.rw
      }));
      return {
        id: `starter_challenge28_w${wa.weekNumber}`,
        courseId: 'challenge-28',
        weekNumber: wa.weekNumber,
        titleEn: wa.title.en,
        titleRw: wa.title.rw,
        descriptionEn: wa.weightLabel,
        descriptionRw: wa.weightLabel,
        passThreshold: platformSettings?.certificateMinQuizAvg ?? 70,
        timeLimitMinutes: 0,
        maxAttempts: 0,
        randomizeQuestions: false,
        isPublished: true,
        questionsJson: JSON.stringify(mapped)
      };
    });

    return [...published, ...starterFallbacks].sort((a, b) => a.weekNumber - b.weekNumber);
  }, [quizzes, platformSettings?.certificateMinQuizAvg]);

  // Persist active quiz answers whenever updated
  useEffect(() => {
    if (!activeQuiz || typeof window === 'undefined') return;
    const storageKey = `aer_quiz_${user.uid}_${activeQuiz.id}`;
    try {
      const existingRaw = window.localStorage.getItem(storageKey);
      const parsed = existingRaw ? (JSON.parse(existingRaw) as { startedAt?: number; questionIds?: string[] }) : {};
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          quizId: activeQuiz.id,
          startedAt: parsed.startedAt || Date.now(),
          questionIds: parsed.questionIds || runQuestions.map((q) => q.id),
          answers
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activeQuiz, answers, runQuestions, user.uid]);

  // Quiz countdown timer with auto-submit on expiry
  useEffect(() => {
    if (!activeQuiz || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      void submitActiveQuiz();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuiz, secondsLeft]);

  const getPublishedLessonIds = (courseId: string) =>
    structuredLessons
      .filter((l) => l.courseId === courseId && l.enStatus === 'published')
      .map((l) => l.id);

  const primaryEnrollment =
    activeEnrollments.find((e) => e.courseId === 'challenge-28') || activeEnrollments[0];
  const primaryCourse = catalog.find(
    (c) => c.id === (primaryEnrollment?.courseId || 'challenge-28')
  );
  const primaryEligibility = primaryEnrollment
    ? evaluateCertificateEligibility({
        enrollment: primaryEnrollment,
        course: primaryCourse,
        quizAttempts,
        submissions,
        existingCerts: certificates,
        minQuizAvg: platformSettings?.certificateMinQuizAvg ?? 70,
        minProjectScore: platformSettings?.certificateMinProjectScore ?? 70,
        publishedLessonIds: getPublishedLessonIds(primaryEnrollment.courseId)
      })
    : null;

  const totalCompletedLessons = activeEnrollments.reduce((acc, enr) => {
    const pubIds = getPublishedLessonIds(enr.courseId);
    const done =
      pubIds.length > 0 && Array.isArray(enr.completedLessonIds)
        ? enr.completedLessonIds.filter((id) => pubIds.includes(id)).length
        : enr.completedDays.length;
    return acc + done;
  }, 0);
  const totalEnrolledDays = activeEnrollments.reduce((acc, enr) => {
    const pubIds = getPublishedLessonIds(enr.courseId);
    const c = catalog.find((item) => item.id === enr.courseId);
    return acc + (pubIds.length > 0 ? pubIds.length : c?.durationDays || 28);
  }, 0);

  const passedQuizBuckets = new Set(
    quizAttempts
      .filter((a) => (typeof a.passed === 'boolean' ? a.passed : a.score >= 70))
      .map((a) => a.quizId || `${a.courseId}_w${a.weekNumber}`)
  ).size;

  const savedNotes = useMemo(
    () =>
      learnerNotes
        .filter((n) => n.bookmarked || n.noteText.trim().length > 0)
        .sort((a, b) => a.dayNumber - b.dayNumber),
    [learnerNotes]
  );

  const [localStreak, setLocalStreak] = useState<LearningStreak | null>(learningStreak);
  const [streakBusy, setStreakBusy] = useState(false);

  useEffect(() => {
    setLocalStreak(learningStreak);
  }, [learningStreak]);

  const fallbackPracticeDates = useMemo(
    () =>
      collectFallbackPracticeDates({
        enrollments,
        quizAttempts,
        submissions,
        learnerNotes
      }),
    [enrollments, quizAttempts, submissions, learnerNotes]
  );

  const triggerDailyPracticeSync = async () => {
    try {
      const updated = await syncLearnerDailyPractice(user.uid, fallbackPracticeDates);
      if (updated) {
        setLocalStreak(updated);
      }
    } catch {
      // Non-blocking streak background sync
    }
  };

  const handleLogPracticeToday = async () => {
    if (streakBusy) return;
    setStreakBusy(true);
    try {
      const updated = await syncLearnerDailyPractice(user.uid, fallbackPracticeDates);
      if (updated) {
        setLocalStreak(updated);
      }
      onRefreshData();
    } finally {
      setStreakBusy(false);
    }
  };

  const startQuiz = (quiz: DynamicQuiz) => {
    const parsed = parseQuizQuestions(quiz.questionsJson);
    const storageKey = `aer_quiz_${user.uid}_${quiz.id}`;
    let restored: {
      startedAt?: number;
      questionIds?: string[];
      answers?: Record<string, string | number>;
    } | null = null;

    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) restored = JSON.parse(raw);
      } catch {
        restored = null;
      }
    }

    let prepared = [...parsed];
    if (restored?.questionIds && restored.questionIds.length === parsed.length) {
      const byId = new Map(parsed.map((q) => [q.id, q]));
      const ordered = restored.questionIds
        .map((id) => byId.get(id))
        .filter((x): x is QuizQuestionItem => Boolean(x));
      if (ordered.length === parsed.length) {
        prepared = ordered;
      }
    } else if (quiz.randomizeQuestions) {
      for (let i = prepared.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [prepared[i], prepared[j]] = [prepared[j], prepared[i]];
      }
    }

    const totalSec = quiz.timeLimitMinutes > 0 ? quiz.timeLimitMinutes * 60 : null;
    let initialSecondsLeft = totalSec;
    if (totalSec !== null && restored?.startedAt) {
      const elapsedSec = Math.floor((Date.now() - restored.startedAt) / 1000);
      initialSecondsLeft = Math.max(5, totalSec - elapsedSec);
    }

    if (typeof window !== 'undefined' && !restored?.startedAt) {
      try {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify({
            quizId: quiz.id,
            startedAt: Date.now(),
            questionIds: prepared.map((q) => q.id),
            answers: {}
          })
        );
      } catch {
        // Ignore storage error
      }
    }

    setLastQuizReview(null);
    setRunQuestions(prepared);
    setAnswers(restored?.answers || {});
    setSecondsLeft(initialSecondsLeft);
    setActiveQuiz(quiz);
  };

  const submitActiveQuiz = async () => {
    if (!activeQuiz || quizSaving) return;
    setQuizSaving(true);
    const quizToGrade = activeQuiz;
    const questionsToGrade = runQuestions;
    const givenAnswers = { ...answers };
    const result = gradeDynamicQuiz(
      questionsToGrade,
      givenAnswers,
      quizToGrade.passThreshold || 70
    );

    const attemptId = `qa_${user.uid}_w${quizToGrade.weekNumber}_${Date.now()}`;
    const path = `quizAttempts/${attemptId}`;

    try {
      await setDoc(doc(db, 'quizAttempts', attemptId), {
        id: attemptId,
        userId: user.uid,
        courseId: quizToGrade.courseId,
        quizId: quizToGrade.id,
        quizTitle: (lang === 'en' ? quizToGrade.titleEn : quizToGrade.titleRw).slice(0, 180),
        weekNumber: quizToGrade.weekNumber,
        score: result.score,
        passed: result.passed,
        totalQuestions: Math.max(1, result.totalQuestions),
        correctCount: result.correctCount,
        createdAt: serverTimestamp()
      });
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(`aer_quiz_${user.uid}_${quizToGrade.id}`);
        } catch {
          // Ignore
        }
      }
      setLastQuizReview({
        quiz: quizToGrade,
        questions: questionsToGrade,
        answers: givenAnswers,
        result
      });
      setActiveQuiz(null);
      setSecondsLeft(null);
      setAnswers({});
      await triggerDailyPracticeSync();
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setQuizSaving(false);
    }
  };

  const selectedProjCourse = useMemo(
    () => catalog.find((c) => c.id === projCourseId) ?? catalog[0] ?? COURSES[0],
    [catalog, projCourseId]
  );

  const courseProjectTracks: CourseProjectDef[] = useMemo(() => {
    const parsed = parseCourseProjects(selectedProjCourse);
    if (parsed.length > 0) return parsed;
    if (selectedProjCourse?.id === 'challenge-28') {
      return PRACTICAL_PROJECTS.map((p) => ({
        id: p.key,
        key: p.key,
        number: p.number,
        titleEn: p.title.en,
        titleRw: p.title.rw,
        summaryEn: p.summary.en,
        summaryRw: p.summary.rw,
        deliverableEn: p.deliverable.en,
        deliverableRw: p.deliverable.rw,
        tools: p.tools,
        workflowStepsEn: p.workflowSteps.en,
        workflowStepsRw: p.workflowSteps.rw,
        isRequired: true
      }));
    }
    return [];
  }, [selectedProjCourse]);

  useEffect(() => {
    if (courseProjectTracks.length === 0) {
      setProjTrackId('custom');
      setProjKey('custom');
    } else if (!courseProjectTracks.some((p) => p.id === projTrackId)) {
      if (projTrackId !== 'custom' || selectedProjCourse?.allowCustomProject === false) {
        setProjTrackId(courseProjectTracks[0].id);
        setProjKey(courseProjectTracks[0].key);
      }
    }
  }, [courseProjectTracks, projTrackId, selectedProjCourse?.allowCustomProject]);

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjSaving(true);
    setProjMsg(null);
    const subId = `sub_${Date.now()}`;
    const path = `projectSubmissions/${subId}`;
    const toolsList = projTools
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    const matchedTrack = courseProjectTracks.find((p) => p.id === projTrackId) ?? null;
    const effectiveKey: ProjectSubmission['projectKey'] = matchedTrack
      ? matchedTrack.key
      : projTrackId === 'custom'
        ? 'custom'
        : projKey;
    const effectiveTrackTitle = matchedTrack
      ? lang === 'en'
        ? matchedTrack.titleEn
        : matchedTrack.titleRw || matchedTrack.titleEn
      : customProjTitle.trim();

    try {
      await setDoc(doc(db, 'projectSubmissions', subId), {
        id: subId,
        userId: user.uid,
        userName: profile?.displayName || user.displayName || 'Learner',
        userEmail: user.email || '',
        courseId: projCourseId || 'challenge-28',
        projectKey: effectiveKey,
        ...(matchedTrack?.id ? { customProjectId: matchedTrack.id.slice(0, 128) } : {}),
        ...(effectiveTrackTitle ? { customProjectTitle: effectiveTrackTitle.slice(0, 180) } : {}),
        title: projTitle.trim(),
        problemStatement: projProblem.trim(),
        toolsUsed: toolsList.length > 0 ? toolsList : ['ChatGPT'],
        ...(projUrl.trim() ? { artifactUrl: projUrl.trim() } : {}),
        documentationSummary: projSummary.trim(),
        status: 'submitted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setProjTitle('');
      setCustomProjTitle('');
      setProjProblem('');
      setProjUrl('');
      setProjSummary('');
      setProjMsg(
        lang === 'en'
          ? 'Project submitted for instructor rubric review.'
          : 'Umushinga wawe woherejwe kugira ngo usuzumwe.'
      );
      await triggerDailyPracticeSync();
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setProjSaving(false);
    }
  };

  const handleSaveSubmissionRevision = async (sub: ProjectSubmission) => {
    setEditSaving(true);
    const path = `projectSubmissions/${sub.id}`;
    const toolsList = editTools
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    try {
      const payload: Record<string, unknown> = {
        title: editTitle.trim(),
        problemStatement: editProblem.trim(),
        toolsUsed: toolsList.length > 0 ? toolsList : sub.toolsUsed,
        documentationSummary: editSummary.trim(),
        status: 'submitted',
        updatedAt: serverTimestamp()
      };
      if (editUrl.trim() || sub.artifactUrl !== undefined) {
        payload.artifactUrl = editUrl.trim();
      }
      await updateDoc(doc(db, 'projectSubmissions', sub.id), payload);
      setEditingSubId(null);
      setProjMsg(
        lang === 'en'
          ? 'Project updated and resubmitted for review.'
          : 'Umushinga wavuguruwe kandi wongeye koherezwa.'
      );
      await triggerDailyPracticeSync();
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setEditSaving(false);
    }
  };

  const handleMarkFeedItemRead = async (item: NotificationFeedItem) => {
    if (item.firestoreNotifId) {
      try {
        await updateDoc(doc(db, 'notifications', item.firestoreNotifId), { isRead: true });
        onRefreshData();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${item.firestoreNotifId}`);
      }
      return;
    }
    setAckState(acknowledgeNotificationItem(user.uid, item.id));
  };

  const handleMarkAllFeedRead = async () => {
    setMarkingAllNotifs(true);
    try {
      const unreadIds = learnerFeed.unreadFirestoreIds;
      if (unreadIds.length > 0) {
        for (let i = 0; i < unreadIds.length; i += 400) {
          const batch = writeBatch(db);
          unreadIds.slice(i, i + 400).forEach((id) => {
            batch.update(doc(db, 'notifications', id), { isRead: true });
          });
          await batch.commit();
        }
        onRefreshData();
      }
      setAckState(acknowledgeAllNotifications(user.uid, Date.now()));
    } catch {
      setAckState(acknowledgeAllNotifications(user.uid, Date.now()));
    } finally {
      setMarkingAllNotifs(false);
    }
  };

  const handleSubmitSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (platformSettings?.enableSupportTickets === false) return;
    setTicketSaving(true);
    setTicketMsg(null);
    const ticketId = `tkt_${Date.now()}`;
    try {
      await setDoc(doc(db, 'supportTickets', ticketId), {
        id: ticketId,
        userId: user.uid,
        userEmail: user.email || '',
        userName: profile?.displayName || user.displayName || 'Learner',
        category: ticketCategory,
        priority: ticketPriority,
        status: 'open',
        subject: ticketSubject.trim(),
        description: ticketDesc.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      setTicketSubject('');
      setTicketDesc('');
      setTicketMsg(
        lang === 'en'
          ? 'Support request submitted. Our team will respond in this ticket.'
          : 'Ikibazo cyawe cyoherejwe. Ubufasha burasubiza vuba.'
      );
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `supportTickets/${ticketId}`);
    } finally {
      setTicketSaving(false);
    }
  };

  const handleSendTicketReply = async (tkt: SupportTicket) => {
    const text = (replyDrafts[tkt.id] || '').trim();
    if (!text) return;
    setReplyBusyId(tkt.id);
    const msgId = `tm_${Date.now()}`;
    try {
      await setDoc(doc(db, 'ticketMessages', msgId), {
        id: msgId,
        ticketId: tkt.id,
        ticketOwnerUid: user.uid,
        senderUid: user.uid,
        senderName: (profile?.displayName || user.displayName || 'Learner').slice(0, 120),
        senderRole: 'learner',
        message: text.slice(0, 2000),
        createdAt: serverTimestamp()
      });
      setReplyDrafts((prev) => ({ ...prev, [tkt.id]: '' }));
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `ticketMessages/${msgId}`);
    } finally {
      setReplyBusyId(null);
    }
  };

  const handleCloseTicket = async (tkt: SupportTicket) => {
    setReplyBusyId(tkt.id);
    try {
      await updateDoc(doc(db, 'supportTickets', tkt.id), {
        status: 'closed',
        updatedAt: serverTimestamp()
      });
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${tkt.id}`);
    } finally {
      setReplyBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    const path = `users/${user.uid}`;
    try {
      const payload: Record<string, unknown> = {
        displayName: displayName.trim() || user.displayName || 'Learner',
        phoneNumber: phoneNumber.trim().slice(0, 32),
        notifyEmail,
        notifySms,
        preferredLanguage: lang,
        marketingOptIn,
        updatedAt: serverTimestamp()
      };
      if (privacyAccepted) {
        payload.privacyConsentAcceptedAt =
          profile?.privacyConsentAcceptedAt || new Date().toISOString();
      }
      await updateDoc(doc(db, 'users', user.uid), payload);
      setSettingsSaved(true);
      onRefreshData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setSavingSettings(false);
    }
  };

  const activeRubric =
    rubrics.find((r) => r.courseId === projCourseId) ||
    rubrics.find((r) => r.courseId === 'challenge-28') ||
    null;

  if (profile?.accountStatus === 'suspended') {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-[#FEF2F2] border border-[#DC2626]/25 rounded-2xl p-8 space-y-3">
          <p className="text-sm font-mono text-[#DC2626] uppercase">Account Suspended</p>
          <h1 className="text-[30px] sm:text-[40px] font-display font-bold tracking-[-0.025em] leading-[1.1] text-[#14191F]">
            {lang === 'en'
              ? 'Your learner workspace access is currently paused'
              : 'Konti yawe yabaye ihagaritswe'}
          </h1>
          <p className="text-[15px] text-[#5D5D66]">
            {profile.suspensionReason ||
              (lang === 'en'
                ? 'Please contact AI Education Rwanda support for account reactivation review.'
                : 'Nyamuneka andikira ubuyobozi bwa AI Education Rwanda.')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <header className="space-y-5 pb-8 border-b border-black/[0.08] mb-8">
        <div className="flex flex-wrap items-start sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#007A38] mb-1">
              {lang === 'en' ? 'Learner Portal' : 'Ibikorwa by’Umunyeshuri'}
            </p>
            <h1 className="text-[32px] sm:text-[42px] font-display font-bold tracking-[-0.025em] leading-[1.1] text-[#14191F] truncate">
              {profile?.displayName || user.displayName || user.email}
            </h1>
          </div>

          <LearnerStreakTracker
            lang={lang}
            streak={localStreak}
            fallbackDates={fallbackPracticeDates}
            primaryCourseId={primaryEnrollment?.courseId ?? null}
            primaryNextDay={primaryEnrollment ? primaryEnrollment.currentDay || 1 : null}
            busy={streakBusy}
            onLogPracticeToday={handleLogPracticeToday}
            onOpenLesson={onOpenLesson}
            onBrowseCourses={() => onNavigate('courses')}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EEF2F6] rounded-xl">
          {[
            { key: 'courses', label: lang === 'en' ? 'My Courses' : 'Amasomo' },
            { key: 'quizzes', label: lang === 'en' ? 'Assessments' : 'Amasuzuma' },
            { key: 'projects', label: lang === 'en' ? 'Projects' : 'Imishinga' },
            { key: 'certificates', label: lang === 'en' ? 'Certificates' : 'Impamyabumenyi' },
            ...(platformSettings?.enableReferrals !== false
              ? [
                  {
                    key: 'referrals',
                    label:
                      referralSummary.availableRwf > 0
                        ? `${lang === 'en' ? 'Refer & Earn' : 'Tumira Inshuti'} (${referralSummary.availableRwf.toLocaleString()} RWF)`
                        : lang === 'en'
                          ? 'Refer & Earn'
                          : 'Tumira Inshuti'
                  }
                ]
              : []),
            {
              key: 'notifications',
              label:
                unreadCount > 0
                  ? `${lang === 'en' ? 'Updates' : 'Amakuru'} (${unreadCount})`
                  : lang === 'en'
                    ? 'Updates'
                    : 'Amakuru'
            },
            { key: 'support', label: lang === 'en' ? 'Support' : 'Ubufasha' },
            { key: 'settings', label: lang === 'en' ? 'Profile' : 'Konti' }
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`px-3.5 py-2 text-[15px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === item.key
                  ? 'bg-white text-[#14191F] shadow-xs font-semibold'
                  : 'text-[#5D5D66] hover:text-[#14191F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* TAB 1: MY COURSES */}
      {tab === 'courses' && (
        <div className="space-y-8">
          {publishedAnnouncements.length > 0 && (
            <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm">
                <span className="font-semibold text-[#007A38]">
                  {publishedAnnouncements[0][lang === 'en' ? 'titleEn' : 'titleRw']}
                </span>
                <span className="text-[#5D5D66] ml-2">
                  {publishedAnnouncements[0][lang === 'en' ? 'bodyEn' : 'bodyRw']}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('notifications')}
                className="text-sm font-medium text-[#14191F] underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                {lang === 'en' ? 'View all updates' : 'Reba amakuru yose'}
              </button>
            </div>
          )}

          {(() => {
            const activeCohortIds = new Set(
              activeEnrollments.map((e) => e.cohortId).filter((id): id is string => Boolean(id))
            );
            const enrolledCourseIds = new Set(activeEnrollments.map((e) => e.courseId));
            const upcomingCohorts = cohorts.filter(
              (ch) =>
                (activeCohortIds.has(ch.id) || enrolledCourseIds.has(ch.courseId)) &&
                (ch.status === 'active' || ch.status === 'enrolling' || ch.status === 'planned')
            );
            const activeRegs = eventRegistrations.filter((r) => r.status === 'registered');
            const missingPhoneForSms = !profile?.phoneNumber?.trim();

            if (upcomingCohorts.length === 0 && activeRegs.length === 0 && !missingPhoneForSms) {
              return null;
            }

            return (
              <div className="bg-[#ECF9F2] border border-[#007A38]/20 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#007A38] shrink-0" />
                    <h2 className="text-base font-display font-bold text-[#14191F]">
                      {lang === 'en'
                        ? 'Upcoming Course, Cohort & Event Schedule'
                        : 'Gahunda y’Amasomo, Ibyiciro n’Amahugurwa'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('settings')}
                    className="text-sm font-semibold text-[#007A38] hover:underline"
                  >
                    {missingPhoneForSms
                      ? lang === 'en'
                        ? 'Add phone for SMS reminders ->'
                        : 'Ongeramo telefoni kuri SMS ->'
                      : lang === 'en'
                        ? 'Email & SMS Alerts Active'
                        : 'Imeli na SMS birakora'}
                  </button>
                </div>

                {(upcomingCohorts.length > 0 || activeRegs.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    {upcomingCohorts.map((ch) => {
                      const courseTitle =
                        catalog.find((c) => c.id === ch.courseId)?.title[lang] || ch.courseId;
                      return (
                        <div
                          key={ch.id}
                          className="bg-white border border-black/[0.08] rounded-xl px-4 py-3"
                        >
                          <p className="font-semibold text-[#14191F]">{ch.name}</p>
                          <p className="text-[#5D5D66] mt-0.5">
                            {courseTitle} · {ch.startDate} → {ch.endDate}
                          </p>
                          {ch.instructorName && (
                            <p className="text-[#007A38] mt-0.5">
                              {lang === 'en' ? 'Facilitator: ' : 'Umwalimu: '}
                              {ch.instructorName}
                            </p>
                          )}
                        </div>
                      );
                    })}
                    {activeRegs.map((reg) => (
                      <div
                        key={reg.id}
                        className="bg-white border border-black/[0.08] rounded-xl px-4 py-3"
                      >
                        <p className="font-semibold text-[#14191F]">{reg.eventTitle}</p>
                        <p className="text-[#5D5D66] mt-0.5">
                          {lang === 'en' ? 'Registered RSVP' : 'Wariyandikishije'} ·{' '}
                          {reg.attendanceMode === 'kigali_in_person'
                            ? lang === 'en'
                              ? 'Kigali In-Person'
                              : 'I Kigali'
                            : lang === 'en'
                              ? 'Online Live'
                              : 'Online Live'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {activeEnrollments.length > 0 ? (
            <div className="space-y-4">
              {activeEnrollments.map((enr) => {
                const course = catalog.find((c) => c.id === enr.courseId) || COURSES[0];
                const pubIds = getPublishedLessonIds(enr.courseId);
                const totalDays = Math.max(
                  1,
                  pubIds.length > 0 ? pubIds.length : course.durationDays || 28
                );
                const doneDays =
                  pubIds.length > 0 && Array.isArray(enr.completedLessonIds)
                    ? enr.completedLessonIds.filter((id) => pubIds.includes(id)).length
                    : enr.completedDays.length;
                const pct = Math.min(100, Math.round((doneDays / totalDays) * 100));
                const cohort = enr.cohortId ? cohorts.find((ch) => ch.id === enr.cohortId) : undefined;
                const nextStructuredLesson = structuredLessons.find(
                  (l) => l.courseId === enr.courseId && l.dayNumber === enr.currentDay
                );
                const nextModule = nextStructuredLesson?.moduleId
                  ? modules.find((m) => m.id === nextStructuredLesson.moduleId)
                  : undefined;
                const nextReleaseLock = resolveLessonReleaseLock({
                  courseModule: nextModule,
                  lesson: nextStructuredLesson,
                  isStaff: false
                });
                const elig = evaluateCertificateEligibility({
                  enrollment: enr,
                  course,
                  quizAttempts,
                  submissions,
                  existingCerts: certificates,
                  minQuizAvg: platformSettings?.certificateMinQuizAvg ?? 70,
                  minProjectScore: platformSettings?.certificateMinProjectScore ?? 70,
                  publishedLessonIds: pubIds
                });

                return (
                  <div
                    key={enr.id}
                    className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                  >
                    <div className="flex items-start gap-5 max-w-xl flex-1">
                      <CompletionRing
                        value={pct}
                        size={72}
                        strokeWidth={6}
                        tone={pct >= 100 ? 'green' : 'blue'}
                        ariaLabel={`${pct}% completed in ${course.title[lang]}`}
                        className="hidden sm:inline-flex mt-1"
                      />
                      <div className="min-w-0 flex-1">
                      <p className="text-sm font-mono text-[#007A38] mb-1">
                        {course.code} · {lang === 'en' ? 'Active Enrollment' : 'Wariyandikishije'}
                        {enr.accessType && enr.accessType !== 'paid'
                          ? ` · ${enr.accessType.replace('_', ' ')}`
                          : ''}
                        {enr.cohortName || cohort?.name
                          ? ` · ${enr.cohortName || cohort?.name}`
                          : ''}
                      </p>
                      <h2 className="text-[24px] sm:text-[28px] tracking-[-0.02em] leading-[1.2] font-display font-bold text-[#14191F] mb-2">
                        {course.title[lang]}
                      </h2>
                      <p className="text-[15px] text-[#5D5D66] mb-3">
                        {lang === 'en'
                          ? `Progress: ${doneDays} of ${totalDays} lessons completed (${pct}%). Next lesson: Day ${enr.currentDay}.`
                          : `Aho ugeze: Amasomo ${doneDays} kuri ${totalDays} (${pct}%). Isomo rikurikira: Umunsi wa ${enr.currentDay}.`}
                      </p>
                      {nextReleaseLock.locked && (
                        <p className="text-sm text-[#B45309] font-medium mb-3 inline-flex items-center gap-1.5 bg-[#FFFBEB] border border-[#D97706]/30 rounded-lg px-2.5 py-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {lang === 'en'
                              ? `Day ${enr.currentDay} unlocks on ${formatReleaseDateLabel(nextReleaseLock.effectiveReleaseAt, nextReleaseLock.effectiveReleaseAtMs, 'en')}`
                              : `Umunsi wa ${enr.currentDay} uzafunguka ku wa ${formatReleaseDateLabel(nextReleaseLock.effectiveReleaseAt, nextReleaseLock.effectiveReleaseAtMs, 'rw')}`}
                          </span>
                        </p>
                      )}
                      <div className="w-full h-2 bg-[#ECEEF2] rounded-full overflow-hidden mb-3">
                        <div
                          className="h-full bg-[#007A38] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {course.certificateEligible !== false && (
                        <p className="text-sm text-[#5D5D66]">
                          {elig.alreadyIssued ? (
                            <button
                              type="button"
                              onClick={() => setTab('certificates')}
                              className="text-[#007A38] font-semibold hover:underline"
                            >
                              {lang === 'en'
                                ? 'Certificate issued — download PDF in Profile or Certificates tab ->'
                                : 'Impamyabumenyi yasohotse — ikureho PDF mu gice cy’Impamyabumenyi ->'}
                            </button>
                          ) : elig.eligible ? (
                            <span className="inline-flex items-center gap-1.5 text-[#007A38] font-medium">
                              <AnimatedCheckmark checked size={18} tone="green" />
                              <span>
                                {lang === 'en'
                                  ? `Certificate criteria met (${elig.weightedFinalScore}% weighted). Pending staff issuance.`
                                  : `Wujuje ibisabwa by’impamyabumenyi (${elig.weightedFinalScore}%).`}
                              </span>
                            </span>
                          ) : (
                            <span>
                              {lang === 'en' ? 'Certificate checklist: ' : 'Ibisabwa: '}
                              {elig.reasons.join(' · ')}
                            </span>
                          )}
                        </p>
                      )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenLesson(enr.courseId, enr.currentDay)}
                        className="inline-flex items-center gap-2 px-5 py-3 text-[15px] font-medium text-white bg-[#14191F] rounded-lg hover:bg-[#232329]"
                      >
                        <span>
                          {nextReleaseLock.locked
                            ? lang === 'en'
                              ? `View Schedule (Day ${enr.currentDay})`
                              : `Reba Gahunda (Umunsi wa ${enr.currentDay})`
                            : lang === 'en'
                              ? `Continue Day ${enr.currentDay}`
                              : `Komeza Umunsi wa ${enr.currentDay}`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {pendingEnrollments.length > 0 && (
            <div className="space-y-4">
              {pendingEnrollments.map((enr) => {
                const course = catalog.find((c) => c.id === enr.courseId) || COURSES[0];
                return (
                  <div
                    key={enr.id}
                    className="bg-[#FFFBEB] border border-[#D97706]/30 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
                  >
                    <div>
                      <p className="text-sm font-mono text-[#B45309] mb-1">
                        {lang === 'en' ? 'Payment Pending Verification' : 'Ubwishyu Butegereje Kwemezwa'}
                      </p>
                      <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-2">
                        {course.title[lang]}
                      </h2>
                      <p className="text-[15px] text-[#5D5D66] max-w-xl">
                        {lang === 'en'
                          ? `Reference ${enr.paymentRef} is awaiting staff confirmation. While verification completes, you can read all free sample lessons.`
                          : `Nimero yawe ${enr.paymentRef} itegereje kwemezwa. Ushobora gusoma amasomo y’ubuntu ubu.`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(enr.courseId, 1)}
                      className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#14191F] rounded-lg whitespace-nowrap shrink-0"
                    >
                      {lang === 'en' ? 'Open Day 1 Sample' : 'Soma Umunsi wa 1'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeEnrollments.length === 0 && pendingEnrollments.length === 0 && (
            <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-2">
                  {lang === 'en'
                    ? 'You are not enrolled in an active course yet'
                    : 'Nturiyandikisha mu isomo na rimwe'}
                </h2>
                <p className="text-[15px] text-[#5D5D66] max-w-xl">
                  {lang === 'en'
                    ? 'Browse the course catalog to enroll in a free or paid course via MTN MoMo / Airtel Money, or start reading free sample lessons.'
                    : 'Reba amasomo ahari cyangwa usome amasomo y’igerageza ku buntu.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#14191F] rounded-lg whitespace-nowrap shrink-0"
              >
                {lang === 'en' ? 'Browse Courses' : 'Reba Amasomo'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5">
              <p className="text-sm text-[#5D5D66] mb-1">
                {lang === 'en' ? 'Lessons Completed' : 'Amasomo Yarangiye'}
              </p>
              <p className="text-2xl font-display font-semibold tabular-nums text-[#14191F]">
                {totalCompletedLessons} / {totalEnrolledDays || 28}
              </p>
            </div>
            <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5">
              <p className="text-sm text-[#5D5D66] mb-1">
                {lang === 'en' ? 'Assessments Passed' : 'Amasuzuma Yatsinzwe'}
              </p>
              <p className="text-2xl font-display font-semibold tabular-nums text-[#14191F]">
                {passedQuizBuckets} / {Math.max(4, availableQuizzes.length)}
              </p>
            </div>
            <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5">
              <p className="text-sm text-[#5D5D66] mb-1">
                {lang === 'en' ? 'Estimated Weighted Score' : 'Amanota Muri Rusange'}
              </p>
              <p className="text-2xl font-display font-semibold tabular-nums text-[#14191F]">
                {primaryEligibility?.weightedFinalScore ?? 0}%
              </p>
            </div>
          </div>

          {/* Bookmarked Lessons & Study Notes */}
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#007A38]" />
                <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                  {lang === 'en'
                    ? 'Bookmarked Lessons & Study Notes'
                    : 'Amasomo Wabitse & Inyandiko Zawe'}
                </h2>
              </div>
              <span className="text-sm font-mono text-[#5D5D66]">{savedNotes.length} saved</span>
            </div>

            {savedNotes.length === 0 ? (
              <p className="text-sm text-[#5D5D66]">
                {lang === 'en'
                  ? 'Bookmark any lesson or save personal study notes while reading to find them quickly here.'
                  : 'Bika isomo cyangwa wandike iby’ingenzi igihe usoma kugira ngo ubibone hano.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedNotes.map((note) => {
                  const noteCourse = catalog.find((c) => c.id === note.courseId);
                  return (
                    <div
                      key={note.id}
                      className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-sm mb-1">
                          <span className="font-mono text-[#007A38] font-semibold">
                            {noteCourse?.code || note.courseId} · Day {note.dayNumber}
                          </span>
                          {note.bookmarked && (
                            <span className="text-[15px] font-mono text-[#14191F]">
                              Bookmarked
                            </span>
                          )}
                        </div>
                        {note.noteText ? (
                          <p className="text-sm text-[#14191F] whitespace-pre-line line-clamp-3">
                            {note.noteText}
                          </p>
                        ) : (
                          <p className="text-sm text-[#5D5D66] italic">
                            {lang === 'en' ? 'Bookmarked lesson' : 'Isomo ryabitswe'}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenLesson(note.courseId, note.dayNumber)}
                        className="self-start text-sm font-medium text-[#007A38] hover:underline"
                      >
                        {lang === 'en' ? 'Open Lesson ->' : 'Fungura Isomo ->'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ASSESSMENTS & DYNAMIC QUIZZES */}
      {tab === 'quizzes' && (() => {
        const assessCourse = primaryCourse || catalog[0] || COURSES[0];
        const assessPolicy = parseCourseGradingPolicy(
          assessCourse,
          platformSettings?.certificateMinQuizAvg ?? 70,
          platformSettings?.certificateMinProjectScore ?? 70
        );
        const assessRubric =
          rubrics.find((r) => r.courseId === assessCourse?.id) || activeRubric;
        const rubricCriteriaDisplay =
          assessRubric || assessCourse?.id !== 'challenge-28'
            ? parseRubricCriteria(assessRubric).map((c) => ({
                name: lang === 'en' ? c.labelEn : c.labelRw || c.labelEn,
                weight: `${c.weightPct}%`
              }))
            : FINAL_PROJECT_RUBRIC_7.map((c) => ({
                name: c.criterion[lang],
                weight: `${c.weightPct}%`
              }));
        const useChallengeBlueprintBreakdown =
          assessCourse?.id === 'challenge-28' && !assessCourse?.gradingConfigJson;

        return (
        <div className="space-y-8">
          <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-1">
                {lang === 'en'
                  ? `${assessCourse?.code || 'Course'} Assessment Weighting (${assessPolicy.minCombinedScore}% Minimum Pass Threshold)`
                  : `Imiterere y’Amasuzuma (${assessPolicy.minCombinedScore}% Fatizo)`}
              </h2>
              <p className="text-sm text-[#5D5D66]">
                {lang === 'en'
                  ? `Mode: ${assessPolicy.mode.replace('_', ' ')} · Quizzes ${assessPolicy.quizWeightPct}% · Projects ${assessPolicy.projectWeightPct}% · Lessons ${assessPolicy.completionWeightPct}%`
                  : `Uburyo: ${assessPolicy.mode.replace('_', ' ')} · Amasuzuma ${assessPolicy.quizWeightPct}% · Imishinga ${assessPolicy.projectWeightPct}%`}
              </p>
            </div>
            {useChallengeBlueprintBreakdown ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
                {BLUEPRINT_GRADING_BREAKDOWN.map((w) => (
                  <div key={w.id} className="bg-white border border-black/[0.06] rounded-xl p-3">
                    <p className="text-[#5D5D66] leading-snug">{w.label[lang]}</p>
                    <p className="font-mono font-semibold text-[#007A38] tabular-nums mt-1.5">
                      {w.weightPct}%
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="bg-white border border-black/[0.06] rounded-xl p-3">
                  <p className="text-[#5D5D66]">{lang === 'en' ? 'Quizzes & Tests' : 'Amasuzuma'}</p>
                  <p className="font-mono font-semibold text-[#007A38] tabular-nums mt-1">
                    {assessPolicy.quizWeightPct}% (min {assessPolicy.minQuizAvg}%)
                  </p>
                </div>
                <div className="bg-white border border-black/[0.06] rounded-xl p-3">
                  <p className="text-[#5D5D66]">{lang === 'en' ? 'Practical Projects' : 'Imishinga'}</p>
                  <p className="font-mono font-semibold text-[#007A38] tabular-nums mt-1">
                    {assessPolicy.projectWeightPct}% (min {assessPolicy.minProjectScore}%)
                  </p>
                </div>
                <div className="bg-white border border-black/[0.06] rounded-xl p-3">
                  <p className="text-[#5D5D66]">{lang === 'en' ? 'Lesson Completion' : 'Amasomo'}</p>
                  <p className="font-mono font-semibold text-[#007A38] tabular-nums mt-1">
                    {assessPolicy.completionWeightPct}%{' '}
                    {assessPolicy.requireAllLessons ? '(100% req.)' : ''}
                  </p>
                </div>
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-[#14191F] mb-2">
                {lang === 'en'
                  ? `Project Evaluation Rubric (${rubricCriteriaDisplay.length} Criteria · Pass ≥${assessRubric?.passThreshold ?? 70}%)`
                  : `Ibipimo by’Umushinga (${rubricCriteriaDisplay.length} · Fatizo ≥${assessRubric?.passThreshold ?? 70}%)`}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[15px]">
                {rubricCriteriaDisplay.map((item) => (
                  <div key={item.name} className="bg-white border border-black/[0.06] rounded-lg p-2.5">
                    <p className="text-[#5D5D66] leading-tight">{item.name}</p>
                    <p className="font-mono font-semibold text-[#14191F] tabular-nums mt-1">
                      {item.weight}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {lastQuizReview && (
            <div className="bg-white border border-black/15 rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] pb-4">
                <div>
                  <p
                    className={`text-sm font-mono font-semibold uppercase ${
                      lastQuizReview.result.passed ? 'text-[#007A38]' : 'text-[#DC2626]'
                    }`}
                  >
                    {lastQuizReview.result.passed
                      ? lang === 'en'
                        ? 'Assessment Passed'
                        : 'Watsinze Isuzuma'
                      : lang === 'en'
                        ? 'Review & Retry Recommended'
                        : 'Subiramo Witegure Neza'}
                  </p>
                  <h3 className="text-xl font-display font-bold text-[#14191F]">
                    {lang === 'en' ? lastQuizReview.quiz.titleEn : lastQuizReview.quiz.titleRw}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-display font-semibold tabular-nums text-[#14191F]">
                    {lastQuizReview.result.score}%
                  </p>
                  <p className="text-sm font-mono text-[#5D5D66]">
                    {lastQuizReview.result.correctCount}/{lastQuizReview.result.totalQuestions} correct (
                    {lastQuizReview.result.earnedMarks}/{lastQuizReview.result.totalMarks} pts)
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {lastQuizReview.questions.map((q, idx) => {
                  const given = lastQuizReview.answers[q.id];
                  const isCorrect =
                    q.type === 'short_answer'
                      ? typeof given === 'string' &&
                        Boolean(q.correctText) &&
                        given.trim().toLowerCase().includes((q.correctText || '').trim().toLowerCase())
                      : given === q.correctIndex;
                  const explanation = lang === 'en' ? q.explanationEn : q.explanationRw || q.explanationEn;

                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-4 text-sm space-y-1.5 ${
                        isCorrect
                          ? 'bg-[#ECF9F2] border-[#007A38]/25'
                          : 'bg-[#FEF2F2] border-[#DC2626]/20'
                      }`}
                    >
                      <p className="font-semibold text-[#14191F]">
                        {idx + 1}. {lang === 'en' ? q.questionEn : q.questionRw || q.questionEn}{' '}
                        <span className="font-mono">({isCorrect ? 'Correct' : 'Incorrect'})</span>
                      </p>
                      {explanation && <p className="text-[#5D5D66] leading-relaxed">{explanation}</p>}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setLastQuizReview(null)}
                className="px-4 py-2 text-sm font-medium text-white bg-[#14191F] rounded-lg"
              >
                {lang === 'en' ? 'Back to Assessments' : 'Subira ku Masuzuma'}
              </button>
            </div>
          )}

          {activeQuiz ? (
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] pb-4">
                <div>
                  <p className="text-sm font-mono text-[#007A38]">
                    Week {activeQuiz.weekNumber} · Pass ≥{activeQuiz.passThreshold}%
                  </p>
                  <h3 className="text-xl font-display font-bold text-[#14191F]">
                    {lang === 'en' ? activeQuiz.titleEn : activeQuiz.titleRw || activeQuiz.titleEn}
                  </h3>
                </div>
                <div className="flex items-center gap-4">
                  {secondsLeft !== null && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF2F6] font-mono text-sm font-semibold text-[#14191F]">
                      <Clock className="w-3.5 h-3.5 text-[#007A38]" />
                      {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:
                      {String(secondsLeft % 60).padStart(2, '0')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (activeQuiz && typeof window !== 'undefined') {
                        try {
                          window.localStorage.removeItem(`aer_quiz_${user.uid}_${activeQuiz.id}`);
                        } catch {
                          // Ignore
                        }
                      }
                      setActiveQuiz(null);
                      setSecondsLeft(null);
                      setAnswers({});
                    }}
                    className="text-sm font-medium text-[#5D5D66]"
                  >
                    {lang === 'en' ? 'Cancel' : 'Hagarika'}
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {runQuestions.map((q, qIdx) => {
                  const promptText =
                    lang === 'en' ? q.questionEn : q.questionRw || q.questionEn;
                  const opts =
                    lang === 'en'
                      ? q.optionsEn
                      : q.optionsRw.length > 0 && q.optionsRw.some(Boolean)
                        ? q.optionsRw
                        : q.optionsEn;

                  return (
                    <div key={q.id} className="space-y-2.5">
                      <p className="text-[15px] font-medium text-[#14191F]">
                        {qIdx + 1}. {promptText}{' '}
                        <span className="text-sm font-mono text-[#5D5D66]">
                          ({q.marks} {q.marks === 1 ? 'pt' : 'pts'})
                        </span>
                      </p>
                      {q.type === 'short_answer' ? (
                        <input
                          type="text"
                          value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder={
                            lang === 'en' ? 'Type your short answer...' : 'Andika igisubizo...'
                          }
                          className="w-full px-4 py-2.5 text-[15px] border border-black/15 rounded-xl"
                        />
                      ) : (
                        <div className="space-y-2">
                          {opts.map((opt, oIdx) => (
                            <button
                              key={`${q.id}_${oIdx}`}
                              type="button"
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                              className={`w-full text-left px-4 py-2.5 rounded-xl border text-[15px] sm:text-[15px] transition-colors ${
                                answers[q.id] === oIdx
                                  ? 'bg-[#14191F] text-white border-[#14191F]'
                                  : 'bg-[#F4F7FA] text-[#14191F] border-black/[0.08] hover:border-black/25'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={quizSaving}
                onClick={submitActiveQuiz}
                className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#007A38] rounded-lg hover:bg-[#00662F]"
              >
                {quizSaving
                  ? lang === 'en'
                    ? 'Grading...'
                    : 'Birakorwa...'
                  : lang === 'en'
                    ? 'Submit Assessment'
                    : 'Ohereza Isuzuma'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {availableQuizzes.map((quiz) => {
                const qList = parseQuizQuestions(quiz.questionsJson);
                const matchingAttempts = quizAttempts.filter(
                  (a) =>
                    a.quizId === quiz.id ||
                    (!a.quizId && a.courseId === quiz.courseId && a.weekNumber === quiz.weekNumber)
                );
                const best =
                  matchingAttempts.length > 0
                    ? Math.max(...matchingAttempts.map((a) => a.score))
                    : null;
                const limitReached =
                  quiz.maxAttempts > 0 && matchingAttempts.length >= quiz.maxAttempts;
                const course = catalog.find((c) => c.id === quiz.courseId);

                return (
                  <div
                    key={quiz.id}
                    className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-mono text-[#007A38] mb-1">
                        {course?.code || quiz.courseId} · Week {quiz.weekNumber} · {qList.length} Qs
                        {quiz.timeLimitMinutes > 0 ? ` · ${quiz.timeLimitMinutes} min` : ''}
                      </p>
                      <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F] mb-1">
                        {lang === 'en' ? quiz.titleEn : quiz.titleRw || quiz.titleEn}
                      </h3>
                      <p className="text-sm text-[#5D5D66]">
                        {best !== null
                          ? lang === 'en'
                            ? `Best score: ${best}% (${matchingAttempts.length}${
                                quiz.maxAttempts > 0 ? `/${quiz.maxAttempts}` : ''
                              } attempt${matchingAttempts.length > 1 ? 's' : ''})`
                            : `Amanota meza: ${best}%`
                          : lang === 'en'
                            ? `Pass threshold: ${quiz.passThreshold}%`
                            : `Fatizo: ${quiz.passThreshold}%`}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={limitReached || qList.length === 0}
                      onClick={() => startQuiz(quiz)}
                      className="self-start px-4 py-2 text-sm font-medium text-white bg-[#14191F] rounded-lg disabled:opacity-50"
                    >
                      {limitReached
                        ? lang === 'en'
                          ? 'Max Attempts Reached'
                          : 'Umubare w’igerageza wuzuye'
                        : best !== null
                          ? lang === 'en'
                            ? 'Retake quiz'
                            : 'Ongera ugerageze'
                          : lang === 'en'
                            ? 'Start quiz'
                            : 'Tangira isuzuma'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        );
      })()}

      {/* TAB 3: PROJECT SUBMISSIONS */}
      {tab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-2">
              {lang === 'en' ? 'Submit Practical Project' : 'Tanga Umushinga Ngiro'}
            </h2>
            <p className="text-sm text-[#5D5D66] mb-5">
              {courseProjectTracks.length > 0
                ? lang === 'en'
                  ? `Choose one of the ${courseProjectTracks.length} practical tracks for ${selectedProjCourse?.code}${selectedProjCourse?.allowCustomProject !== false ? ', or propose a custom AI workflow solving a real local problem.' : '.'}`
                  : `Hitamo umwe mu mishinga ${courseProjectTracks.length} y’isomo rya ${selectedProjCourse?.code}.`
                : lang === 'en'
                  ? 'Propose and submit a practical AI project solving a real workflow problem for this course.'
                  : 'Tanga umushinga wihariye ukemura ikibazo cya nyawo muri iri somo.'}
            </p>

            <form onSubmit={handleSubmitProject} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#14191F] mb-1">
                  {lang === 'en' ? 'Course' : 'Isomo'}
                </label>
                <select
                  value={projCourseId}
                  onChange={(e) => setProjCourseId(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.title[lang]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#14191F] mb-1">
                  {lang === 'en' ? 'Project Track' : 'Icyiciro cy’umushinga'}
                </label>
                <select
                  value={projTrackId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setProjTrackId(nextId);
                    const matched = courseProjectTracks.find((p) => p.id === nextId);
                    setProjKey(matched ? matched.key : 'custom');
                  }}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                >
                  {courseProjectTracks.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.number}. {lang === 'en' ? p.titleEn : p.titleRw || p.titleEn}
                    </option>
                  ))}
                  {(selectedProjCourse?.allowCustomProject !== false ||
                    courseProjectTracks.length === 0) && (
                    <option value="custom">
                      {lang === 'en' ? 'Custom Problem Proposal' : 'Umushinga wihariye'}
                    </option>
                  )}
                </select>
              </div>

              {projTrackId === 'custom' && (
                <div>
                  <label className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'en'
                      ? 'Custom Track Focus / Category (optional)'
                      : 'Icyiciro cy’umushinga wihariye'}
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={customProjTitle}
                    onChange={(e) => setCustomProjTitle(e.target.value)}
                    placeholder="e.g. Healthcare Intake Workflow"
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#14191F] mb-1">
                  {lang === 'en' ? 'Project Title' : 'Izina ry’umushinga'}
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                  placeholder="e.g. Kigali Bakery Inquiry Triage Assistant"
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#14191F] mb-1">
                  {lang === 'en' ? 'Problem Statement' : 'Ikibazo ukemura'}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={projProblem}
                  onChange={(e) => setProjProblem(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#14191F] mb-1">
                  {lang === 'en' ? 'Tools Used (comma-separated)' : 'Porogaramu zakoreshejwe'}
                </label>
                <input
                  type="text"
                  required
                  value={projTools}
                  onChange={(e) => setProjTools(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#14191F] mb-1">
                  {lang === 'en'
                    ? 'Documentation & Human Oversight Summary'
                    : 'Ibisobanuro n’uko umuntu agenzura'}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={projSummary}
                  onChange={(e) => setProjSummary(e.target.value)}
                  className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-[#14191F]">
                  {lang === 'en'
                    ? 'Demo Link or Uploaded File (PDF, DOCX, ZIP, PNG/JPG, MD — max 10 MB)'
                    : 'Link cyangwa Dosiye y’umushinga (PDF, DOCX, ZIP, PNG/JPG — max 10 MB)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={projUrl}
                    onChange={(e) => setProjUrl(e.target.value)}
                    placeholder="https://docs.google.com/... or /api/files/..."
                    className="flex-1 min-w-0 px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-[#EEF2F6] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#007A38]" />
                    <span>{projUploading ? 'Uploading...' : 'Upload File'}</span>
                    <input
                      type="file"
                      className="hidden"
                      accept={UPLOAD_RULES.submission.acceptAttr}
                      disabled={projUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setProjUploading(true);
                        setProjMsg(null);
                        try {
                          const uploaded = await uploadPlatformFile(file, 'submission', user);
                          setProjUrl(uploaded.url);
                          setProjMsg(`Attached file: ${uploaded.filename}`);
                        } catch (err) {
                          setProjMsg(err instanceof Error ? err.message : 'File upload failed.');
                        } finally {
                          setProjUploading(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {projMsg && (
                <p className="text-sm text-[#007A38] bg-[#ECFDF5] border border-[#007A38]/20 rounded-lg px-3 py-2">
                  {projMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={projSaving}
                className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#14191F] rounded-lg"
              >
                {projSaving
                  ? lang === 'en'
                    ? 'Submitting...'
                    : 'Birimo koherezwa...'
                  : lang === 'en'
                    ? 'Submit Project'
                    : 'Ohereza Umushinga'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              {lang === 'en' ? 'Your Submissions & Feedback' : 'Imishinga Watanze'}
            </h2>
            {submissions.length === 0 ? (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 text-[15px] text-[#5D5D66]">
                {lang === 'en'
                  ? 'No project submissions yet. Download the rubric in Projects & Tools before submitting.'
                  : 'Nta mushinga uratanga.'}
              </div>
            ) : (
              submissions.map((sub) => {
                const canEdit = sub.status === 'submitted' || sub.status === 'needs_revision';
                const isEditing = editingSubId === sub.id;
                const subRubric =
                  rubrics.find((r) => r.courseId === sub.courseId) ||
                  rubrics.find((r) => r.courseId === 'challenge-28') ||
                  null;
                const subCriteria = parseRubricCriteria(subRubric);
                let savedCritMap: Record<string, number> = {};
                if (sub.criterionScoresJson) {
                  try {
                    const raw = JSON.parse(sub.criterionScoresJson) as Record<string, number>;
                    if (raw && typeof raw === 'object') savedCritMap = raw;
                  } catch {
                    savedCritMap = {};
                  }
                }

                return (
                  <div
                    key={sub.id}
                    className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-[#007A38]">
                          {sub.courseId} · {sub.customProjectTitle || sub.projectKey.replace(/_/g, ' ')}
                        </p>
                        <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">
                          {sub.title}
                        </h3>
                      </div>
                      <span
                        className={`text-sm font-mono uppercase ${
                          sub.status === 'needs_revision'
                            ? 'text-[#B45309]'
                            : sub.status === 'approved'
                              ? 'text-[#007A38]'
                              : 'text-[#5D5D66]'
                        }`}
                      >
                        {sub.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-[#5D5D66]">{sub.problemStatement}</p>
                    {sub.artifactUrl && (
                      isProtectedUploadUrl(sub.artifactUrl) ? (
                        <button
                          type="button"
                          onClick={() => openProtectedFile(sub.artifactUrl!, user)}
                          className="text-sm font-mono text-[#007A38] underline hover:text-[#00662F]"
                        >
                          {lang === 'en' ? 'Open Attached File' : 'Fungura Dosiye'} ({sub.artifactUrl})
                        </button>
                      ) : (
                        <a
                          href={sub.artifactUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-sm font-mono text-[#007A38] underline truncate"
                        >
                          {sub.artifactUrl}
                        </a>
                      )
                    )}
                    {typeof sub.score === 'number' && (
                      <p className="text-sm font-mono font-semibold text-[#14191F] tabular-nums">
                        Score: {sub.score}/100
                      </p>
                    )}
                    {Object.keys(savedCritMap).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {subCriteria.map((c) =>
                          typeof savedCritMap[c.id] === 'number' ? (
                            <span
                              key={c.id}
                              className="text-xs font-mono bg-[#EEF2F6] border border-black/[0.06] rounded-md px-2 py-1 text-[#14191F]"
                            >
                              {lang === 'en' ? c.labelEn : c.labelRw || c.labelEn}:{' '}
                              {savedCritMap[c.id]}/100 ({c.weightPct}%)
                            </span>
                          ) : null
                        )}
                      </div>
                    )}
                    {sub.reviewerFeedback && (
                      <p className="text-sm bg-[#F4F7FA] border border-black/[0.06] rounded-lg p-3 text-[#14191F]">
                        <strong>Feedback:</strong> {sub.reviewerFeedback}
                      </p>
                    )}

                    {canEdit && !isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubId(sub.id);
                          setEditTitle(sub.title);
                          setEditProblem(sub.problemStatement);
                          setEditTools(sub.toolsUsed.join(', '));
                          setEditUrl(sub.artifactUrl || '');
                          setEditSummary(sub.documentationSummary);
                        }}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14191F] border border-black/15 rounded-lg px-3 py-1.5 hover:border-black/35"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>
                          {sub.status === 'needs_revision'
                            ? lang === 'en'
                              ? 'Revise & Resubmit'
                              : 'Vugurura Wongere Wohereze'
                            : lang === 'en'
                              ? 'Edit Submission'
                              : 'Hindura Umushinga'}
                        </span>
                      </button>
                    )}

                    {isEditing && (
                      <div className="pt-3 border-t border-black/[0.08] space-y-2.5 text-sm">
                        <input
                          type="text"
                          required
                          minLength={3}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title"
                          className="w-full px-3 py-2 border border-black/15 rounded-lg"
                        />
                        <textarea
                          rows={2}
                          required
                          minLength={10}
                          value={editProblem}
                          onChange={(e) => setEditProblem(e.target.value)}
                          placeholder="Problem statement"
                          className="w-full px-3 py-2 border border-black/15 rounded-lg"
                        />
                        <input
                          type="text"
                          required
                          value={editTools}
                          onChange={(e) => setEditTools(e.target.value)}
                          placeholder="Tools (comma-separated)"
                          className="w-full px-3 py-2 border border-black/15 rounded-lg"
                        />
                        <textarea
                          rows={2}
                          required
                          minLength={10}
                          value={editSummary}
                          onChange={(e) => setEditSummary(e.target.value)}
                          placeholder="Documentation & oversight summary"
                          className="w-full px-3 py-2 border border-black/15 rounded-lg"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editUrl}
                            onChange={(e) => setEditUrl(e.target.value)}
                            placeholder="Demo URL or /api/files/..."
                            className="flex-1 min-w-0 px-3 py-2 border border-black/15 rounded-lg"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-[#EEF2F6] border border-black/15 rounded-lg cursor-pointer hover:bg-[#ECEEF2] shrink-0 font-medium">
                            <Upload className="w-3.5 h-3.5 text-[#007A38]" />
                            <span>{editUploading ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              className="hidden"
                              accept={UPLOAD_RULES.submission.acceptAttr}
                              disabled={editUploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                setEditUploading(true);
                                try {
                                  const uploaded = await uploadPlatformFile(file, 'submission', user);
                                  setEditUrl(uploaded.url);
                                } catch (err) {
                                  setProjMsg(err instanceof Error ? err.message : 'File upload failed.');
                                } finally {
                                  setEditUploading(false);
                                }
                              }}
                            />
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={editSaving}
                            onClick={() => handleSaveSubmissionRevision(sub)}
                            className="px-3.5 py-1.5 font-medium text-white bg-[#007A38] rounded-lg"
                          >
                            {editSaving
                              ? 'Saving...'
                              : lang === 'en'
                                ? 'Resubmit Project'
                                : 'Ongera Wohereze'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubId(null)}
                            className="px-3 py-1.5 border border-black/15 rounded-lg"
                          >
                            {lang === 'en' ? 'Cancel' : 'Hagarika'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CERTIFICATES & EVENTS */}
      {tab === 'certificates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              {lang === 'en' ? 'Earned Certificates' : 'Impamyabumenyi Zawe'}
            </h2>
            {certificates.length === 0 ? (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 space-y-3">
                <FileText className="w-6 h-6 text-[#5D5D66]" />
                <p className="text-[15px] font-medium text-[#14191F]">
                  {lang === 'en'
                    ? 'Certificate issued upon completion'
                    : 'Impamyabumenyi itangwa iyo urangije'}
                </p>
                <p className="text-sm text-[#5D5D66] leading-relaxed">
                  {lang === 'en'
                    ? `Complete your course lessons, achieve at least ${
                        platformSettings?.certificateMinQuizAvg ?? 70
                      }% on assessments and ${
                        platformSettings?.certificateMinProjectScore ?? 70
                      }% on your final project to receive your QR-verified Certificate of Completion from ${
                        platformSettings?.certificateOrgName || 'AI Education Rwanda'
                      }.`
                    : 'Rangiza amasomo n’amasuzuma, ugire nibura 70% kandi umushinga wawe wemezwe kugira ngo uhabwe impamyabumenyi.'}
                </p>
                {platformSettings?.enablePublicVerify !== false && (
                  <button
                    type="button"
                    onClick={() => onNavigate('verify')}
                    className="text-sm font-medium text-[#007A38] hover:underline"
                  >
                    {lang === 'en'
                      ? 'Preview public verifier (RW-AI-2026-0042) ->'
                      : 'Reba uko igenzura rikora ->'}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {pdfNotice && (
                  <div
                    className={`rounded-xl px-4 py-3 text-sm border ${
                      pdfNotice.type === 'ok'
                        ? 'bg-[#ECFDF5] border-[#007A38]/25 text-[#007A38]'
                        : 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#DC2626]'
                    }`}
                  >
                    {pdfNotice.text}
                  </div>
                )}
                {certificates.map((cert) => {
                  const canDownload = isCertificateDownloadable(cert);
                  return (
                    <div
                      key={cert.id}
                      className="bg-white border border-black/15 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#007A38]">
                          <ShieldCheck className="w-4 h-4" />
                          <span>{cert.status === 'valid' ? 'VERIFIED · VALID' : cert.status.toUpperCase()}</span>
                        </div>
                        <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">{cert.courseTitle}</h3>
                        <p className="text-sm text-[#5D5D66]">
                          {platformSettings?.certificateOrgName || 'AI Education Rwanda'} ·{' '}
                          {platformSettings?.certificateSignatoryName || 'Academic Director'}
                        </p>
                        <p className="text-sm text-[#5D5D66] font-mono">
                          ID: {cert.id} · Score: {cert.finalScore}% · {formatCertificateIssuedDate(cert.issuedAt, lang)}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={!canDownload || pdfDownloadingId === cert.id}
                            onClick={() => handleDownloadCertificatePdf(cert)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg disabled:opacity-50"
                          >
                            <Download className="w-4 h-4" />
                            <span>
                              {pdfDownloadingId === cert.id
                                ? lang === 'en'
                                  ? 'Preparing PDF...'
                                  : 'Birategurwa...'
                                : canDownload
                                  ? lang === 'en'
                                    ? 'Download Verified PDF'
                                    : 'Kuraho PDF Yemewe'
                                  : lang === 'en'
                                    ? 'Revoked — Unavailable'
                                    : 'Yahagaritswe'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintCert(cert)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? 'Preview' : 'Reba mbere'}</span>
                          </button>
                          {myReferralProfile && platformSettings?.enableReferrals !== false && (
                            <a
                              href={buildWhatsAppShareUrl({
                                code: myReferralProfile.code,
                                inviteUrl: buildReferralInviteLink(
                                  window.location.origin,
                                  myReferralProfile.code
                                ),
                                lang,
                                discountLabel: formatReferralDiscountLabel(myReferralProfile),
                                context: 'certificate'
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#007A38] border border-[#007A38]/25 bg-[#ECF9F2] rounded-lg hover:border-[#007A38]"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>{lang === 'en' ? 'Share & Invite' : 'Sangiza'}</span>
                            </a>
                          )}
                        </div>
                      </div>
                      <CertificateQrCode value={`${window.location.origin}/?verify=${cert.id}`} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              {lang === 'en' ? 'Your Event Registrations' : 'Ibiganiro Wiyandikishijemo'}
            </h2>
            {eventRegistrations.length === 0 ? (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 text-sm text-[#5D5D66]">
                {lang === 'en' ? 'No workshop RSVPs yet.' : 'Nta kiganiro uriyandikishamo.'}
              </div>
            ) : (
              eventRegistrations.map((reg) => (
                <div
                  key={reg.id}
                  className="bg-white border border-black/[0.08] rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[15px] font-medium text-[#14191F]">{reg.eventTitle}</p>
                    <p className="text-sm text-[#5D5D66] font-mono">
                      {reg.attendanceMode === 'kigali_in_person' ? 'Kigali In-Person' : 'Online'}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-[#007A38] shrink-0" />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4B: REFER & EARN REWARDS HUB */}
      {tab === 'referrals' && (
        <div className="space-y-8">
          {platformSettings?.enableReferrals === false ? (
            <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-8 text-center">
              <p className="text-[15px] text-[#5D5D66]">
                {lang === 'en'
                  ? 'The referral programme is currently paused by platform administration.'
                  : 'Gahunda yo gutumira inshuti yabaye ihagaritswe n’ubuyobozi.'}
              </p>
            </div>
          ) : (
            <>
              <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="max-w-2xl space-y-2">
                  <div className="inline-flex items-center gap-2 text-sm font-mono uppercase text-[#007A38]">
                    <Gift className="w-4 h-4" />
                    <span>
                      {myReferralProfile?.tier === 'ambassador'
                        ? lang === 'en'
                          ? 'AI Campus Ambassador'
                          : 'Ambasaderi wa AI'
                        : lang === 'en'
                          ? 'Learner Referral Program'
                          : 'Gahunda yo Gutumira Inshuti'}
                    </span>
                  </div>
                  <h2 className="text-[24px] sm:text-[30px] font-display font-bold tracking-[-0.02em] text-[#14191F]">
                    {lang === 'en'
                      ? `Give friends ${myReferralProfile ? formatReferralDiscountLabel(myReferralProfile) : `${platformSettings?.referralDiscountPercent ?? 10}%`} off — earn ${(myReferralProfile?.rewardRwfPerReferral ?? platformSettings?.referralRewardRwf ?? 250).toLocaleString()} RWF per enrollment`
                      : `Ha inshuti zawe ${myReferralProfile ? formatReferralDiscountLabel(myReferralProfile) : `${platformSettings?.referralDiscountPercent ?? 10}%`} y’igabanyirizwa — winjize ${(myReferralProfile?.rewardRwfPerReferral ?? platformSettings?.referralRewardRwf ?? 250).toLocaleString()} RWF`}
                  </h2>
                  <p className="text-[15px] text-[#5D5D66] leading-relaxed">
                    {lang === 'en'
                      ? 'Share your personal invite link with classmates, colleagues, or WhatsApp groups. Rewards unlock automatically as soon as your friend’s Mobile Money payment is verified and can be cashed out via MoMo or applied to unlock more courses.'
                      : 'Sangiza link yawe kuri WhatsApp cyangwa ku banyeshuri bagenzi bawe. Igihembo cyawe cyemezwa ubwishyu bw’inshuti bumaze kwemezwa, ukaba wabikura kuri MoMo cyangwa ukagura irindi somo.'}
                  </p>
                </div>

                {!myReferralProfile ? (
                  <button
                    type="button"
                    disabled={refActivating}
                    onClick={handleActivateReferralProfile}
                    className="min-h-[48px] px-6 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-xl shrink-0"
                  >
                    {refActivating
                      ? lang === 'en'
                        ? 'Activating...'
                        : 'Birafungurwa...'
                      : lang === 'en'
                        ? 'Activate My Referral Link'
                        : 'Fungura Link Yo Gutumira'}
                  </button>
                ) : (
                  <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-4 sm:min-w-[330px] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase text-[#5D5D66]">
                        {lang === 'en' ? 'Your Code' : 'Kode Yawe'}
                      </span>
                      <span className="text-base font-mono font-bold text-[#007A38]">
                        {myReferralProfile.code}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#5D5D66] bg-white border border-black/10 rounded-lg px-3 py-2 truncate">
                      {buildReferralInviteLink(window.location.origin, myReferralProfile.code)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyInviteLink(myReferralProfile.code)}
                        className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold bg-white border border-black/15 rounded-lg hover:border-black/30"
                      >
                        {refCopied ? <Check className="w-4 h-4 text-[#007A38]" /> : <Copy className="w-4 h-4" />}
                        <span>{refCopied ? (lang === 'en' ? 'Copied' : 'Byakoporowe') : lang === 'en' ? 'Copy Link' : 'Kopora'}</span>
                      </button>
                      <a
                        href={buildWhatsAppShareUrl({
                          code: myReferralProfile.code,
                          inviteUrl: buildReferralInviteLink(window.location.origin, myReferralProfile.code),
                          lang,
                          discountLabel: formatReferralDiscountLabel(myReferralProfile)
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
                      >
                        <Share2 className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleNativeShareInvite(myReferralProfile)}
                        className="min-h-[40px] px-3 py-2 text-sm font-medium bg-white border border-black/15 rounded-lg hover:border-black/30"
                      >
                        {lang === 'en' ? 'Share' : 'Sangiza'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {refMsg && (
                <div
                  className={`rounded-xl px-4 py-3 text-sm border ${
                    refMsg.type === 'ok'
                      ? 'bg-[#ECFDF5] border-[#007A38]/25 text-[#007A38]'
                      : 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#DC2626]'
                  }`}
                >
                  {refMsg.text}
                </div>
              )}

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5">
                  <p className="text-sm text-[#5D5D66] mb-1">
                    {lang === 'en' ? 'Friends Invited' : 'Inshuti Zatumiwe'}
                  </p>
                  <p className="text-2xl font-display font-semibold tabular-nums text-[#14191F]">
                    {referralSummary.totalSignups}
                  </p>
                </div>
                <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5">
                  <p className="text-sm text-[#5D5D66] mb-1">
                    {lang === 'en' ? 'Verified Conversions' : 'Abishyuye Byemewe'}
                  </p>
                  <p className="text-2xl font-display font-semibold tabular-nums text-[#007A38]">
                    {referralSummary.verifiedCount}
                  </p>
                </div>
                <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5">
                  <p className="text-sm text-[#5D5D66] mb-1">
                    {lang === 'en' ? 'Earned Rewards' : 'Ibihembo Byose'}
                  </p>
                  <p className="text-2xl font-display font-semibold tabular-nums text-[#14191F]">
                    {referralSummary.earnedRwf.toLocaleString()} RWF
                  </p>
                </div>
                <div className="bg-[#ECF9F2] border border-[#007A38]/20 rounded-xl p-5">
                  <p className="text-sm text-[#007A38] mb-1">
                    {lang === 'en' ? 'Available to Redeem' : 'Asigaye yo Gukoresha'}
                  </p>
                  <p className="text-2xl font-display font-semibold tabular-nums text-[#007A38]">
                    {referralSummary.availableRwf.toLocaleString()} RWF
                  </p>
                </div>
              </div>

              {/* Milestone Progress Bar */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-mono text-[#007A38] uppercase">
                      {lang === 'en' ? 'Ambassador Milestone' : 'Icyiciro cy’Ubutumire'}
                    </p>
                    <h3 className="text-lg font-display font-bold text-[#14191F]">
                      {lang === 'en' ? referralMilestone.labelEn : referralMilestone.labelRw}
                    </h3>
                  </div>
                  <span className="text-sm font-mono text-[#5D5D66] tabular-nums">
                    {referralMilestone.nextTarget
                      ? `${referralSummary.verifiedCount} / ${referralMilestone.nextTarget} ${
                          lang === 'en' ? 'verified enrollments' : 'abishyuye'
                        }`
                      : lang === 'en'
                        ? 'Top Ambassador Tier Unlocked'
                        : 'Wabonye Icyiciro cya Ambasaderi'}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#ECEEF2] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#007A38] transition-all"
                    style={{ width: `${referralMilestone.progressPct}%` }}
                  />
                </div>
                <p className="text-sm text-[#5D5D66]">
                  {lang === 'en'
                    ? 'Reach 3 verified enrollments to unlock Community Builder status, and 5 verified enrollments for AI Campus Ambassador recognition.'
                    : 'Gera ku nshuti 3 zishyuye ubone Community Builder, cyangwa 5 ube Ambasaderi wa AI mu Rwanda.'}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Redeem Balance Form */}
                <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
                  <h3 className="text-[20px] font-display font-bold text-[#14191F]">
                    {lang === 'en' ? 'Redeem Rewards' : 'Koresha Ibihembo Byawe'}
                  </h3>
                  <p className="text-sm text-[#5D5D66]">
                    {lang === 'en'
                      ? 'Withdraw to MTN MoMo / Airtel Money (min. 250 RWF) or apply verified balance toward another course.'
                      : 'Bikura kuri MTN MoMo / Airtel Money (nibura 250 RWF) cyangwa ukoreshe ayo mafaranga mu rindi somo.'}
                  </p>

                  {!myReferralProfile || referralSummary.availableRwf < 250 ? (
                    <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-4 text-sm text-[#5D5D66]">
                      {!myReferralProfile
                        ? lang === 'en'
                          ? 'Activate your referral link above first to start earning.'
                          : 'Banza ufungure link yawe haruguru.'
                        : lang === 'en'
                          ? `Earn at least 250 RWF in verified rewards to request a payout or course credit. Current available balance: ${referralSummary.availableRwf.toLocaleString()} RWF.`
                          : `Ugomba kugira nibura 250 RWF zemewe kugira ngo ubikuze. Ubu ufite ${referralSummary.availableRwf.toLocaleString()} RWF.`}
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitPayoutRequest} className="space-y-4">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPayoutType('momo_payout')}
                          className={`px-3 py-2 text-sm font-medium rounded-lg border ${
                            payoutType === 'momo_payout'
                              ? 'bg-[#007A38] text-white border-[#007A38]'
                              : 'bg-white text-[#14191F] border-black/15'
                          }`}
                        >
                          {lang === 'en' ? 'Mobile Money' : 'MoMo / Airtel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayoutType('course_credit')}
                          className={`px-3 py-2 text-sm font-medium rounded-lg border ${
                            payoutType === 'course_credit'
                              ? 'bg-[#007A38] text-white border-[#007A38]'
                              : 'bg-white text-[#14191F] border-black/15'
                          }`}
                        >
                          {lang === 'en' ? 'Course Credit' : 'Kugura Isomo'}
                        </button>
                      </div>

                      {payoutType === 'momo_payout' ? (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setPayoutProvider('mtn_momo')}
                              className={`px-3 py-2 text-sm font-medium rounded-lg border ${
                                payoutProvider === 'mtn_momo'
                                  ? 'bg-[#14191F] text-white border-[#14191F]'
                                  : 'bg-white text-[#14191F] border-black/15'
                              }`}
                            >
                              MTN MoMo
                            </button>
                            <button
                              type="button"
                              onClick={() => setPayoutProvider('airtel_money')}
                              className={`px-3 py-2 text-sm font-medium rounded-lg border ${
                                payoutProvider === 'airtel_money'
                                  ? 'bg-[#14191F] text-white border-[#14191F]'
                                  : 'bg-white text-[#14191F] border-black/15'
                              }`}
                            >
                              Airtel Money
                            </button>
                          </div>
                          <div>
                            <label className="block text-sm font-medium mb-1">
                              {lang === 'en' ? 'MoMo / Airtel Phone Number' : 'Nimero ya Telefoni'}
                            </label>
                            <input
                              type="tel"
                              required
                              value={payoutPhone}
                              onChange={(e) => setPayoutPhone(e.target.value)}
                              placeholder={payoutProvider === 'mtn_momo' ? '0788 123 456' : '0738 123 456'}
                              className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                            />
                          </div>
                        </>
                      ) : (
                        <div>
                          <label className="block text-sm font-medium mb-1">
                            {lang === 'en' ? 'Target Course to Unlock' : 'Isomo Ushaka Gufungura'}
                          </label>
                          <select
                            value={payoutCourseId}
                            onChange={(e) => setPayoutCourseId(e.target.value)}
                            className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg bg-white"
                          >
                            {catalog
                              .filter((c) => !c.isFree && c.priceRwf > 0)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.code} · {c.title[lang]} ({c.priceRwf.toLocaleString()} RWF)
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-sm font-medium mb-1">
                          {lang === 'en'
                            ? `Amount RWF (max ${referralSummary.availableRwf.toLocaleString()})`
                            : `Amafaranga RWF (max ${referralSummary.availableRwf.toLocaleString()})`}
                        </label>
                        <input
                          type="number"
                          min={250}
                          max={referralSummary.availableRwf}
                          required
                          value={payoutAmount}
                          onChange={(e) => setPayoutAmount(e.target.value)}
                          className="w-full px-3.5 py-2 text-[15px] font-mono border border-black/15 rounded-lg"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={payoutSaving}
                        className="w-full min-h-[44px] px-4 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg disabled:opacity-60"
                      >
                        {payoutSaving
                          ? lang === 'en'
                            ? 'Submitting...'
                            : 'Biroherezwa...'
                          : lang === 'en'
                            ? 'Submit Redemption Request'
                            : 'Ohereza Ubusabe'}
                      </button>
                    </form>
                  )}

                  {referralPayouts.length > 0 && (
                    <div className="pt-4 border-t border-black/[0.08] space-y-2.5">
                      <p className="text-sm font-semibold text-[#14191F]">
                        {lang === 'en' ? 'Payout History' : 'Amateka yo Kubikuza'}
                      </p>
                      {referralPayouts.map((po) => (
                        <div
                          key={po.id}
                          className="bg-[#F4F7FA] border border-black/[0.06] rounded-xl p-3 flex items-center justify-between gap-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-[#14191F] tabular-nums">
                              {po.amountRwf.toLocaleString()} RWF ·{' '}
                              {po.payoutType === 'course_credit'
                                ? lang === 'en'
                                  ? 'Course Credit'
                                  : 'Isomo'
                                : po.provider.replace('_', ' ').toUpperCase()}
                            </p>
                            <p className="text-xs font-mono text-[#5D5D66]">
                              {po.phoneMasked || po.targetCourseId || ''}
                              {po.adminNote ? ` · ${po.adminNote}` : ''}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-mono uppercase font-semibold ${
                              po.status === 'approved'
                                ? 'text-[#007A38]'
                                : po.status === 'rejected'
                                  ? 'text-[#DC2626]'
                                  : 'text-[#B45309]'
                            }`}
                          >
                            {po.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Invited Friends Ledger */}
                <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[20px] font-display font-bold text-[#14191F]">
                      {lang === 'en' ? 'Invited Friends & Status' : 'Inshuti Watumiye'}
                    </h3>
                    <span className="text-sm font-mono text-[#5D5D66] tabular-nums">
                      {referredFriends.length} total
                    </span>
                  </div>

                  {referredFriends.length === 0 ? (
                    <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-6 text-sm text-[#5D5D66]">
                      {lang === 'en'
                        ? 'No invited learners yet. Share your link in WhatsApp study groups or with friends who want practical AI skills.'
                        : 'Nta nshuti iriyandikisha ikoresheje link yawe. Sangiza link yawe kuri WhatsApp.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-black/[0.06]">
                      {referredFriends.map((rec) => (
                        <div
                          key={rec.id}
                          className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-[#14191F]">{rec.referredName}</p>
                            <p className="text-xs font-mono text-[#5D5D66]">
                              Code: {rec.referralCode}
                              {rec.courseId ? ` · ${rec.courseId}` : ''}
                            </p>
                          </div>
                          <div className="text-right">
                            <span
                              className={`inline-block text-xs font-mono uppercase font-semibold ${
                                rec.status === 'verified'
                                  ? 'text-[#007A38]'
                                  : rec.status === 'payment_pending'
                                    ? 'text-[#B45309]'
                                    : rec.status === 'rejected'
                                      ? 'text-[#DC2626]'
                                      : 'text-[#5D5D66]'
                              }`}
                            >
                              {rec.status.replace('_', ' ')}
                            </span>
                            <p className="text-xs font-mono text-[#14191F] tabular-nums mt-0.5">
                              +{rec.rewardRwf.toLocaleString()} RWF
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {myReferralAttribution && (
                    <div className="pt-4 border-t border-black/[0.06] text-xs font-mono text-[#5D5D66]">
                      {lang === 'en'
                        ? `You joined via referral code ${myReferralAttribution.referralCode} (${myReferralAttribution.referrerName}) · Status: ${myReferralAttribution.status.replace('_', ' ')}`
                        : `Winjiye ukoresheje kode ${myReferralAttribution.referralCode} (${myReferralAttribution.referrerName})`}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 5: NOTIFICATIONS & FEATURE UPDATES */}
      {tab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 bg-white border border-black/[0.08] rounded-2xl overflow-hidden">
            <div className="px-6 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                  {lang === 'en' ? 'Notifications' : 'Imenyesha'}
                </h2>
                <p className="text-sm text-[#5D5D66] mt-0.5">
                  {lang === 'en'
                    ? 'Organized by courses, project feedback, payments, support replies, and announcements.'
                    : 'Bishingiye ku masomo, isuzuma, ubwishyu, ubufasha, n’amatangazo.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleMarkAllFeedRead}
                disabled={markingAllNotifs || unreadCount === 0}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-black/15 rounded-lg bg-white hover:bg-[#F4F7FA] text-[#14191F] disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
              >
                <ListChecks className="w-4 h-4 text-[#007A38]" />
                <span>{lang === 'en' ? 'Mark all read' : 'Byose byasomwe'}</span>
              </button>
            </div>

            <div
              role="tablist"
              aria-label={lang === 'en' ? 'Notification categories' : 'Ibyiciro by’imenyesha'}
              className="px-6 border-b border-black/[0.08] flex items-center gap-6 overflow-x-auto no-scrollbar"
            >
              {learnerFeed.tabs.map((sectionTab) => {
                const isSelected = notifSection === sectionTab.id;
                return (
                  <button
                    key={sectionTab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setNotifSection(sectionTab.id)}
                    className={`py-3 text-[14px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                      isSelected
                        ? 'border-[#007A38] text-[#14191F] font-semibold'
                        : 'border-transparent text-[#5D5D66] hover:text-[#14191F] font-medium'
                    }`}
                  >
                    <span>{sectionTab.label}</span>
                    {sectionTab.unreadCount > 0 && (
                      <span className="ml-1.5 text-[12px] font-semibold tabular-nums text-[#007A38]">
                        {sectionTab.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {(() => {
              const filteredItems =
                notifSection === 'all'
                  ? learnerFeed.items
                  : learnerFeed.items.filter((item) => item.tab === notifSection);
              const activeSectionMeta =
                learnerFeed.tabs.find((t) => t.id === notifSection) ?? learnerFeed.tabs[0];

              if (filteredItems.length === 0) {
                return (
                  <div className="py-12 px-6 flex flex-col items-center text-center">
                    <EmptyInboxIllustration className="w-32 h-24 mb-3" />
                    <p className="text-[16px] font-semibold text-[#14191F]">
                      {activeSectionMeta?.emptyHeadline}
                    </p>
                    <p className="text-sm text-[#5D5D66] mt-1 max-w-md leading-relaxed">
                      {activeSectionMeta?.emptyHint}
                    </p>
                  </div>
                );
              }

              return (
                <div className="divide-y divide-black/[0.06]">
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!item.isRead) {
                          void handleMarkFeedItemRead(item);
                        }
                        if (item.target.kind === 'learner_tab' && item.target.tab !== 'notifications') {
                          setTab(item.target.tab);
                        } else if (item.target.kind === 'course') {
                          onOpenLesson(item.target.courseId, 1);
                        } else if (item.target.kind === 'route') {
                          onNavigate(item.target.route);
                        }
                      }}
                      className={`p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors hover:bg-[#F4F7FA] ${
                        item.isRead ? 'bg-white' : 'bg-[#ECF9F2]/75'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#5D5D66]">
                          {!item.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#007A38] shrink-0" aria-hidden="true" />
                          )}
                          <span className="font-semibold text-[#007A38]">{item.categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.timeLabel}</span>
                        </div>
                        <h3 className="text-[17px] sm:text-[18px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F] mt-1">
                          {item.title}
                        </h3>
                        <p className="text-sm text-[#5D5D66] mt-1 leading-relaxed">{item.message}</p>
                        <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#007A38] mt-2">
                          <span>{item.actionLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </p>
                      </div>
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleMarkFeedItemRead(item);
                          }}
                          className="px-3 py-1.5 text-sm font-medium border border-black/15 rounded-lg bg-white hover:border-black/30 shrink-0"
                        >
                          {lang === 'en' ? 'Mark read' : 'Byasomwe'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              {lang === 'en' ? 'Platform Announcements' : 'Amatangazo Rusange'}
            </h2>
            {publishedAnnouncements.length === 0 ? (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 text-sm text-[#5D5D66]">
                {lang === 'en' ? 'No active announcements.' : 'Nta matangazo ahari ubu.'}
              </div>
            ) : (
              publishedAnnouncements.map((ann) => (
                <div key={ann.id} className="bg-white border border-black/[0.08] rounded-2xl p-5">
                  <h3 className="text-[17px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">
                    {lang === 'en' ? ann.titleEn : ann.titleRw}
                  </h3>
                  <p className="text-sm text-[#5D5D66] mt-1.5 leading-relaxed">
                    {lang === 'en' ? ann.bodyEn : ann.bodyRw}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 6: SUPPORT REQUESTS */}
      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-black/[0.08] rounded-2xl p-6">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-2">
              {lang === 'en' ? 'Request Learner Support' : 'Saba Ubufasha'}
            </h2>
            {platformSettings?.enableSupportTickets === false ? (
              <p className="text-sm text-[#5D5D66] bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-4">
                {lang === 'en'
                  ? 'New support ticket submissions are temporarily paused by administrators. You can still review and reply to existing tickets on the right.'
                  : 'Gufungura ibibazo bishya byahagaritswe by’agateganyo. Ushobora gukomeza kureba ibibazo bisanzwe iburyo.'}
              </p>
            ) : (
              <>
                <p className="text-sm text-[#5D5D66] mb-4">
                  {lang === 'en'
                    ? 'Need help with Mobile Money verification, course access, or a lesson question? Open a ticket.'
                    : 'Ukeneye ubufasha ku bwishyu, amasomo, cyangwa impamyabumenyi? Tanga ikibazo hano.'}
                </p>
                <form onSubmit={handleSubmitSupportTicket} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        {lang === 'en' ? 'Category' : 'Icyiciro'}
                      </label>
                      <select
                        value={ticketCategory}
                        onChange={(e) =>
                          setTicketCategory(e.target.value as SupportTicket['category'])
                        }
                        className="w-full px-3 py-2 text-sm border border-black/15 rounded-lg bg-white"
                      >
                        <option value="access">Course Access</option>
                        <option value="payment">Payment / MoMo</option>
                        <option value="curriculum">Lesson / Quiz</option>
                        <option value="certificate">Certificate</option>
                        <option value="technical">Technical</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        {lang === 'en' ? 'Priority' : 'Uburemere'}
                      </label>
                      <select
                        value={ticketPriority}
                        onChange={(e) =>
                          setTicketPriority(e.target.value as SupportTicket['priority'])
                        }
                        className="w-full px-3 py-2 text-sm border border-black/15 rounded-lg bg-white"
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {lang === 'en' ? 'Subject' : 'Umutwe w’ikibazo'}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="e.g. Confirm MoMo reference MOMO-..."
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {lang === 'en' ? 'Details' : 'Ibisobanuro'}
                    </label>
                    <textarea
                      rows={4}
                      required
                      minLength={5}
                      value={ticketDesc}
                      onChange={(e) => setTicketDesc(e.target.value)}
                      className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                    />
                  </div>

                  {ticketMsg && (
                    <p className="text-sm text-[#007A38] bg-[#ECFDF5] border border-[#007A38]/20 rounded-lg px-3 py-2">
                      {ticketMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={ticketSaving}
                    className="w-full px-4 py-2.5 text-[15px] font-medium text-white bg-[#14191F] rounded-lg"
                  >
                    {ticketSaving
                      ? lang === 'en'
                        ? 'Submitting...'
                        : 'Biroherezwa...'
                      : lang === 'en'
                        ? 'Submit Support Ticket'
                        : 'Ohereza Ikibazo'}
                  </button>
                </form>
              </>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
              {lang === 'en' ? 'Your Support Requests' : 'Ibibazo Watanze'}
            </h2>
            {supportTickets.length === 0 ? (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 text-[15px] text-[#5D5D66]">
                {lang === 'en' ? 'No support tickets opened yet.' : 'Nta kibazo uratanga.'}
              </div>
            ) : (
              supportTickets.map((tkt) => {
                const thread = ticketMessages
                  .filter((m) => m.ticketId === tkt.id)
                  .sort((a, b) => getTimeMillis(a.createdAt) - getTimeMillis(b.createdAt));

                return (
                  <div
                    key={tkt.id}
                    className="bg-white border border-black/[0.08] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">{tkt.subject}</h3>
                      <span className="text-sm font-mono uppercase text-[#007A38]">
                        {tkt.status.replace('_', ' ')} · {tkt.priority}
                      </span>
                    </div>
                    <p className="text-sm text-[#5D5D66]">{tkt.description}</p>
                    {tkt.resolutionNote && (
                      <div className="bg-[#F4F7FA] border border-black/[0.06] rounded-lg p-3 text-sm text-[#14191F]">
                        <strong>Staff Resolution:</strong> {tkt.resolutionNote}
                      </div>
                    )}

                    {/* Conversation Thread */}
                    {thread.length > 0 && (
                      <div className="pt-2 border-t border-black/[0.06] space-y-2">
                        <p className="text-[15px] font-mono text-[#5D5D66] flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" />
                          <span>Conversation ({thread.length})</span>
                        </p>
                        {thread.map((msg) => (
                          <div
                            key={msg.id}
                            className={`rounded-xl px-3.5 py-2.5 text-sm ${
                              msg.senderRole === 'staff'
                                ? 'bg-[#ECF9F2] border border-[#007A38]/20 text-[#14191F]'
                                : 'bg-[#F4F7FA] border border-black/[0.06] text-[#14191F]'
                            }`}
                          >
                            <p className="font-semibold text-[15px] text-[#5D5D66] mb-0.5">
                              {msg.senderName} ({msg.senderRole === 'staff' ? 'Support Staff' : 'You'})
                            </p>
                            <p className="whitespace-pre-line">{msg.message}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {tkt.status !== 'closed' && (
                      <div className="pt-2 border-t border-black/[0.06] flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={replyDrafts[tkt.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                          }
                          placeholder={
                            lang === 'en' ? 'Write a reply to support...' : 'Andika igisubizo...'
                          }
                          className="flex-1 px-3 py-1.5 text-sm border border-black/15 rounded-lg"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={replyBusyId === tkt.id || !(replyDrafts[tkt.id] || '').trim()}
                            onClick={() => handleSendTicketReply(tkt)}
                            className="px-3 py-1.5 text-sm font-medium text-white bg-[#14191F] rounded-lg disabled:opacity-50"
                          >
                            {lang === 'en' ? 'Send Reply' : 'Ohereza'}
                          </button>
                          <button
                            type="button"
                            disabled={replyBusyId === tkt.id}
                            onClick={() => handleCloseTicket(tkt)}
                            className="px-3 py-1.5 text-sm font-medium border border-black/15 rounded-lg text-[#5D5D66] hover:text-[#14191F]"
                          >
                            {lang === 'en' ? 'Close Ticket' : 'Funga Ikibazo'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 7: LEARNER PROFILE, VERIFIED CERTIFICATES & SETTINGS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8">
              <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-4">
                {lang === 'en' ? 'Learner Profile & Settings' : 'Umwirondoro n’Ururimi'}
              </h2>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'en' ? 'Display Name (appears on Certificate)' : 'Amazina yawe'}
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'en'
                      ? 'Mobile Number (for SMS Course & Cohort Reminders)'
                      : 'Nimero ya Telefoni (y’Ubutumwa bwa SMS)'}
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+250 788 123 456"
                    className="w-full px-3.5 py-2 text-[15px] border border-black/15 rounded-lg"
                  />
                  <p className="text-sm text-[#5D5D66] mt-1">
                    {lang === 'en'
                      ? 'Used to alert you by SMS when your course, cohort, or workshop session starts.'
                      : 'Ikoreshwa mu kukumenyesha kuri SMS igihe isomo cyangwa amahugurwa bitangiye.'}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'en' ? 'Preferred Course Language' : 'Ururimi uhisemo'}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeLang('en')}
                      className={`px-3 py-2 text-sm font-medium rounded-lg border ${
                        lang === 'en'
                          ? 'bg-[#14191F] text-white border-[#14191F]'
                          : 'bg-white text-[#14191F] border-black/15'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLang('rw')}
                      className={`px-3 py-2 text-sm font-medium rounded-lg border ${
                        lang === 'rw'
                          ? 'bg-[#14191F] text-white border-[#14191F]'
                          : 'bg-white text-[#14191F] border-black/15'
                      }`}
                    >
                      Kinyarwanda
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-black/[0.08] space-y-2.5">
                  <p className="text-sm font-semibold text-[#14191F]">
                    {lang === 'en'
                      ? 'Course, Cohort & Platform Activity Alerts'
                      : 'Uko Wakira Amakuru y’Amasomo n’Ibyiciro'}
                  </p>

                  <label className="flex items-start gap-2.5 text-sm text-[#14191F]">
                    <input
                      type="checkbox"
                      checked={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {lang === 'en'
                        ? `Email reminders & activity alerts (${user.email})`
                        : `Amakuru kuri Imeli (${user.email})`}
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-sm text-[#14191F]">
                    <input
                      type="checkbox"
                      checked={notifySms}
                      onChange={(e) => setNotifySms(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {lang === 'en'
                        ? 'SMS alerts for cohort start times, live sessions, payments & project reviews'
                        : 'Amakuru kuri SMS ku masaha y’amasomo, ibyiciro, n’ubwishyu'}
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-sm text-[#14191F]">
                    <input
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {lang === 'en'
                        ? 'I accept the AI Education Rwanda privacy and learner record verification policy.'
                        : 'Nemeye amabwiriza y’ibanga n’ububiko bw’amakuru bya AI Education Rwanda.'}
                      {profile?.privacyConsentAcceptedAt && (
                        <span className="block text-sm font-mono text-[#007A38] mt-0.5">
                          Accepted: {profile.privacyConsentAcceptedAt.slice(0, 10)}
                        </span>
                      )}
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 text-sm text-[#14191F]">
                    <input
                      type="checkbox"
                      checked={marketingOptIn}
                      onChange={(e) => setMarketingOptIn(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {lang === 'en'
                        ? 'Receive announcements about upcoming Kigali workshops, cohorts, and new courses.'
                        : 'Nakire amakuru y’amahugurwa mashya i Kigali n’amasomo mashya.'}
                    </span>
                  </label>
                </div>

                {settingsSaved && (
                  <p className="text-sm text-[#007A38]">
                    {lang === 'en' ? 'Preferences saved.' : 'Byabitswe neza.'}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 text-[15px] font-medium text-white bg-[#14191F] rounded-lg"
                >
                  {savingSettings
                    ? lang === 'en'
                      ? 'Saving...'
                      : 'Birabikwa...'
                    : lang === 'en'
                      ? 'Save Settings'
                      : 'Bika Impinduka'}
                </button>
              </form>
            </div>

            {platformSettings?.enableReferrals !== false && (
              <div className="bg-[#ECF9F2] border border-[#007A38]/25 rounded-2xl p-6 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono uppercase text-[#007A38]">
                      {lang === 'en' ? 'Refer & Earn Rewards' : 'Tumira Inshuti Winjize'}
                    </p>
                    <h3 className="text-[19px] font-display font-bold text-[#14191F] mt-0.5">
                      {myReferralProfile
                        ? `${lang === 'en' ? 'Your Code' : 'Kode Yawe'}: ${myReferralProfile.code}`
                        : lang === 'en'
                          ? 'Invite Friends & Earn RWF'
                          : 'Tumira Inshuti Ubone Ibihembo'}
                    </h3>
                  </div>
                  <Gift className="w-5 h-5 text-[#007A38] shrink-0" />
                </div>
                <p className="text-sm text-[#5D5D66]">
                  {myReferralProfile
                    ? lang === 'en'
                      ? `${referralSummary.verifiedCount} verified conversion(s) · ${referralSummary.availableRwf.toLocaleString()} RWF available to redeem via MoMo or course credits.`
                      : `Abishyuye ${referralSummary.verifiedCount} · Ufite ${referralSummary.availableRwf.toLocaleString()} RWF wasaba kuri MoMo.`
                    : lang === 'en'
                      ? `Share your personal link to give friends ${platformSettings?.referralDiscountPercent ?? 10}% off and earn ${(platformSettings?.referralRewardRwf ?? 250).toLocaleString()} RWF per verified enrollment.`
                      : `Sangiza link yawe uhe inshuti ${platformSettings?.referralDiscountPercent ?? 10}% y’igabanyirizwa maze winjize ${(platformSettings?.referralRewardRwf ?? 250).toLocaleString()} RWF.`}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('referrals')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A38] hover:underline"
                >
                  <span>
                    {myReferralProfile
                      ? lang === 'en'
                        ? 'Open Refer & Earn Hub'
                        : 'Fungura Aho Batumirira'
                      : lang === 'en'
                        ? 'Activate Referral Link'
                        : 'Fungura Link Yo Gutumira'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-mono text-[#007A38] uppercase mb-1">
                  {lang === 'en' ? 'Verified Credentials' : 'Impamyabumenyi Zemewe'}
                </p>
                <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F]">
                  {lang === 'en' ? 'Course Completion Certificates' : 'Impamyabumenyi Z’Amasomo'}
                </h2>
              </div>
              <Award className="w-6 h-6 text-[#007A38] shrink-0" />
            </div>

            {pdfNotice && (
              <div
                className={`rounded-xl px-4 py-3 text-sm border ${
                  pdfNotice.type === 'ok'
                    ? 'bg-[#ECFDF5] border-[#007A38]/25 text-[#007A38]'
                    : 'bg-[#FEF2F2] border-[#DC2626]/25 text-[#DC2626]'
                }`}
              >
                {pdfNotice.text}
              </div>
            )}

            {certificates.length === 0 ? (
              <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-5 space-y-3">
                <p className="text-[15px] font-medium text-[#14191F]">
                  {lang === 'en'
                    ? 'No issued certificates on your profile yet.'
                    : 'Nta mpamyabumenyi irashyirwa kuri konti yawe.'}
                </p>
                <p className="text-sm text-[#5D5D66] leading-relaxed">
                  {lang === 'en'
                    ? 'Once you complete your course lessons, assessments, and approved final project, your verified PDF certificate will unlock for instant download right here.'
                    : 'Umaze kurangiza amasomo, amasuzuma, n’umushinga wa nyuma wemewe, uzashobora gukuraho PDF y’impamyabumenyi hano.'}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('courses')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A38] hover:underline"
                >
                  <span>{lang === 'en' ? 'Check course progress' : 'Reba aho ugeze wiga'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {certificates.map((cert) => {
                  const canDownload = isCertificateDownloadable(cert);
                  return (
                    <div
                      key={cert.id}
                      className="bg-[#F4F7FA] border border-black/[0.08] rounded-xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#007A38]">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>
                              {cert.status === 'valid'
                                ? lang === 'en'
                                  ? 'Verified Valid Certificate'
                                  : 'Impamyabumenyi Yemewe'
                                : cert.status.toUpperCase()}
                            </span>
                          </div>
                          <h3 className="text-[18px] font-display font-bold text-[#14191F] mt-1">
                            {cert.courseTitle}
                          </h3>
                          <p className="text-sm text-[#5D5D66] font-mono mt-0.5">
                            {cert.id} · {cert.finalScore}% · {formatCertificateIssuedDate(cert.issuedAt, lang)}
                          </p>
                        </div>
                        <CertificateQrCode value={`${window.location.origin}/?verify=${cert.id}`} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={!canDownload || pdfDownloadingId === cert.id}
                          onClick={() => handleDownloadCertificatePdf(cert)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg disabled:opacity-50"
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            {pdfDownloadingId === cert.id
                              ? lang === 'en'
                                ? 'Generating PDF...'
                                : 'Birategurwa...'
                              : canDownload
                                ? lang === 'en'
                                  ? 'Download Certificate PDF'
                                  : 'Kuraho Impamyabumenyi (PDF)'
                                : lang === 'en'
                                  ? 'Revoked'
                                  : 'Yahagaritswe'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintCert(cert)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium border border-black/15 bg-white rounded-lg hover:border-black/35"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Preview' : 'Reba'}</span>
                        </button>
                        {myReferralProfile && platformSettings?.enableReferrals !== false && (
                          <a
                            href={buildWhatsAppShareUrl({
                              code: myReferralProfile.code,
                              inviteUrl: buildReferralInviteLink(
                                window.location.origin,
                                myReferralProfile.code
                              ),
                              lang,
                              discountLabel: formatReferralDiscountLabel(myReferralProfile),
                              context: 'certificate'
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#007A38] border border-[#007A38]/25 bg-[#ECF9F2] rounded-lg hover:border-[#007A38]"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? 'Share & Invite' : 'Sangiza'}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Certificate Modal */}
      {printCert && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-black/15 rounded-t-2xl sm:rounded-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-8 space-y-6">
            <div className="flex items-center justify-between print:hidden">
              <span className="text-sm font-mono text-[#5D5D66]">Certificate Preview</span>
              <div className="flex items-center gap-2">
                {isCertificateDownloadable(printCert) && (
                  <button
                    type="button"
                    disabled={pdfDownloadingId === printCert.id}
                    onClick={() => handleDownloadCertificatePdf(printCert)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {pdfDownloadingId === printCert.id ? 'Preparing...' : 'Download PDF'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/35"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCert(null)}
                  className="p-1.5 rounded-lg hover:bg-[#EEF2F6]"
                  aria-label="Close certificate preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="border-2 border-[#14191F] rounded-xl p-8 space-y-6 bg-[#FAFAFC]">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <BrandLogoMark className="w-10 h-10 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-mono tracking-widest uppercase text-[#007A38]">
                      {platformSettings?.certificateOrgName || 'AI Education Rwanda'}
                    </p>
                    <h2 className="text-[24px] sm:text-[28px] tracking-[-0.02em] leading-[1.2] font-display font-bold text-[#14191F] mt-1">
                      Certificate of Practical Completion
                    </h2>
                  </div>
                </div>
                <CertificateQrCode value={`${window.location.origin}/?verify=${printCert.id}`} />
              </div>

              <div className="py-4 border-y border-black/10 space-y-2">
                <p className="text-sm text-[#5D5D66]">This certifies that</p>
                <p className="text-3xl font-display font-semibold text-[#14191F]">
                  {printCert.learnerName}
                </p>
                <p className="text-[15px] text-[#5D5D66]">
                  successfully completed{' '}
                  <strong className="text-[#14191F]">{printCert.courseTitle}</strong> with a final
                  rubric-verified score of{' '}
                  <strong className="text-[#14191F]">{printCert.finalScore}%</strong>.
                </p>
              </div>

              <div className="flex items-end justify-between gap-4 text-sm">
                <div>
                  <p className="font-semibold text-[#14191F]">
                    {platformSettings?.certificateSignatoryName || 'Founder & Academic Director'}
                  </p>
                  <p className="text-[#5D5D66]">
                    {platformSettings?.certificateSignatoryTitle || 'AI Education Rwanda'}
                  </p>
                </div>
                <div className="text-right font-mono text-[#5D5D66]">
                  <p>Certificate ID: {printCert.id}</p>
                  <p>Status: {printCert.status.toUpperCase()}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
