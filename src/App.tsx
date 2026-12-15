/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signOut,
  type User
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType
} from './firebase';
import type {
  Announcement,
  Certificate,
  Cohort,
  Course,
  CourseModule,
  DynamicQuiz,
  Enrollment,
  EventRegistration,
  InquiryRecord,
  IntegrationStatusResponse,
  Language,
  LearnerNote,
  LearningPath,
  LearningStreak,
  LessonContent,
  NotificationRecord,
  PageRoute,
  PaymentRecord,
  PlatformSettings,
  ProgrammeRecord,
  ProjectSubmission,
  QuizAttempt,
  ReferralPayoutRequest,
  ReferralProfile,
  ReferralRecord,
  ResourceItem,
  RubricConfig,
  SeoArticle,
  SeoPageConfig,
  SeoRedirect,
  StaffRoleRecord,
  StructuredLessonRecord,
  SupportTicket,
  TicketMessage,
  UserProfile
} from './types';
import { COURSES } from './data/curriculum';
import { hasPermission, resolveUserAccess, type ResolvedAccess } from './lib/permissions';
import {
  type NotificationActionTarget,
  type StaffSignalSnapshot
} from './lib/notificationFeed';
import {
  clearPendingRefCode,
  readPendingRefCode,
  sanitizeReferralCode,
  savePendingRefCode
} from './lib/referrals';
import {
  applyDocumentSeo,
  localizeRoutePath,
  parseAppPathname,
  resolveSeoForRoute
} from './lib/seo';
import { getTopicBySlugOrId, mergePublishedArticles } from './lib/seoContent';
import { configureAnalytics, trackEvent, trackPageView } from './lib/analytics';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { SidebarNav } from './components/SidebarNav';
import { SubBar } from './components/SubBar';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { CoursesView } from './components/CoursesView';
import { EventsView } from './components/EventsView';
import { ProjectsHubView } from './components/ProjectsHubView';
import { GuidesHubView } from './components/GuidesHubView';
import { AboutVerifyView } from './components/AboutVerifyView';
import { TrustPagesView } from './components/TrustPagesView';
import { LearnerDashboard } from './components/LearnerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import type { ControlSectionId } from './components/control/ControlCenterTypes';
import { AuthModal } from './components/AuthModal';
import { MobileBottomNav, type LearnerTabKey } from './components/MobileBottomNav';

const DEFAULT_ACCESS: ResolvedAccess = {
  role: 'learner',
  permissions: [],
  assignedCourseIds: [],
  isStaff: false,
  isSuperadmin: false,
  isAdmin: false
};

function PlatformShell() {
  const [lang, setLang] = useState<Language>('en');
  const [route, setRoute] = useState<PageRoute>('home');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedGuideSlug, setSelectedGuideSlug] = useState<string | null>(null);
  const [selectedTopicSlug, setSelectedTopicSlug] = useState<string | null>(null);
  const [selectedProgrammeSlug, setSelectedProgrammeSlug] = useState<string | null>(null);
  const [verifyCertId, setVerifyCertId] = useState<string>('RW-AI-2026-0042');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarHidden, setDesktopSidebarHidden] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('aer_desktop_sidebar_hidden') === 'true';
    } catch {
      return false;
    }
  });
  const toggleDesktopSidebar = useCallback(() => {
    setDesktopSidebarHidden((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('aer_desktop_sidebar_hidden', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);
  const [courseTrackFilter, setCourseTrackFilter] = useState<string>('all');
  const [learnerTab, setLearnerTab] = useState<LearnerTabKey>('courses');
  const [adminSectionRequest, setAdminSectionRequest] = useState<{
    section: ControlSectionId;
    nonce: number;
  } | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [access, setAccess] = useState<ResolvedAccess>(DEFAULT_ACCESS);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [allowStaffLearnerPreview, setAllowStaffLearnerPreview] = useState(false);
  const syncInFlightRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);
  const pendingWorkspaceRedirectRef = useRef(false);
  const explicitUrlLangRef = useRef(false);
  const pendingCourseSlugRef = useRef<string | null>(null);
  const lastTrackedViewRef = useRef<string>('');

  const [courses, setCourses] = useState<Course[]>(COURSES);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([]);
  const [quizzes, setQuizzes] = useState<DynamicQuiz[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [seoPages, setSeoPages] = useState<SeoPageConfig[]>([]);
  const [firestoreArticles, setFirestoreArticles] = useState<SeoArticle[]>([]);
  const [seoRedirects, setSeoRedirects] = useState<SeoRedirect[]>([]);
  const [rubrics, setRubrics] = useState<RubricConfig[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [structuredLessons, setStructuredLessons] = useState<StructuredLessonRecord[]>([]);
  const [customLessonsMap, setCustomLessonsMap] = useState<Record<number, Partial<LessonContent>>>({});
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [eventRegistrations, setEventRegistrations] = useState<EventRegistration[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [learnerNotes, setLearnerNotes] = useState<LearnerNote[]>([]);
  const [learningStreak, setLearningStreak] = useState<LearningStreak | null>(null);
  const [ticketMessages, setTicketMessages] = useState<TicketMessage[]>([]);
  const [pendingRefCode, setPendingRefCode] = useState<string>(() => readPendingRefCode());
  const [pendingRefProfile, setPendingRefProfile] = useState<ReferralProfile | null>(null);
  const [inviteBannerDismissed, setInviteBannerDismissed] = useState(false);
  const [myReferralProfile, setMyReferralProfile] = useState<ReferralProfile | null>(null);
  const [myReferralAttribution, setMyReferralAttribution] = useState<ReferralRecord | null>(null);
  const [referredFriends, setReferredFriends] = useState<ReferralRecord[]>([]);
  const [myReferralPayouts, setMyReferralPayouts] = useState<ReferralPayoutRequest[]>([]);
  const [staffSignals, setStaffSignals] = useState<StaffSignalSnapshot | null>(null);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const [
        coursesSnap,
        modulesSnap,
        cohortsSnap,
        pathsSnap,
        sampleSnap,
        progSnap,
        quizSnap,
        resSnap,
        annSnap,
        seoPagesSnap,
        seoArticlesSnap,
        seoRedirectsSnap,
        settingsSnap
      ] = await Promise.all([
        getDocs(query(collection(db, 'courses'), where('status', 'in', ['active', 'upcoming', 'scheduled']))).catch(() => null),
        getDocs(query(collection(db, 'modules'), where('isPublished', '==', true))).catch(() => null),
        getDocs(collection(db, 'cohorts')).catch(() => null),
        getDocs(query(collection(db, 'learningPaths'), where('isPublished', '==', true))).catch(() => null),
        getDocs(
          query(
            collection(db, 'lessons'),
            where('isSample', '==', true),
            where('enStatus', '==', 'published')
          )
        ).catch(async () => {
          const safeNow = Math.max(0, Date.now() - 2000);
          const snap = await getDocs(
            query(
              collection(db, 'lessons'),
              where('isSample', '==', true),
              where('enStatus', '==', 'published'),
              where('releaseAtMs', '<=', safeNow)
            )
          ).catch(() => null);
          if (!snap) return null;
          return {
            empty: snap.empty,
            docs: snap.docs
          };
        }),
        getDocs(
          query(
            collection(db, 'programmes'),
            where('status', 'in', [
              'upcoming',
              'registration_open',
              'fully_booked',
              'in_progress',
              'completed',
              'cancelled'
            ])
          )
        ).catch(() => null),
        getDocs(query(collection(db, 'quizzes'), where('isPublished', '==', true))).catch(() => null),
        getDocs(query(collection(db, 'resources'), where('isPublished', '==', true))).catch(() => null),
        getDocs(query(collection(db, 'announcements'), where('isPublished', '==', true))).catch(() => null),
        getDocs(collection(db, 'seoPages')).catch(() => null),
        getDocs(query(collection(db, 'seoArticles'), where('status', '==', 'published'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'seoRedirects'), where('isActive', '==', true), limit(100))).catch(() => null),
        getDoc(doc(db, 'platformSettings', 'public')).catch(() => null)
      ]);

      if (coursesSnap && !coursesSnap.empty) {
        const mapped = coursesSnap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const fallback = COURSES.find((c) => c.id === raw.id) ?? COURSES[0];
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
            certificateEligible: raw.certificateEligible !== false,
            levelRange: String(raw.levelRange || fallback.levelRange),
            startDate: raw.startDate ? String(raw.startDate) : undefined,
            endDate: raw.endDate ? String(raw.endDate) : undefined,
            coverImageUrl: raw.coverImageUrl ? String(raw.coverImageUrl) : undefined,
            promoVideoUrl: raw.promoVideoUrl ? String(raw.promoVideoUrl) : undefined,
            promoVideoAssetId: raw.promoVideoAssetId ? String(raw.promoVideoAssetId) : undefined,
            prerequisitesText: raw.prerequisitesText ? String(raw.prerequisitesText) : undefined,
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
              en: String(raw.subtitleEn || fallback.subtitle.en),
              rw: String(raw.subtitleRw || fallback.subtitle.rw)
            },
            description: {
              en: String(raw.descriptionEn || fallback.description.en),
              rw: String(raw.descriptionRw || fallback.description.rw)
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
              en: typeof raw.deviceNoteEn === 'string' && raw.deviceNoteEn.trim() ? raw.deviceNoteEn : fallback.deviceNote.en,
              rw: typeof raw.deviceNoteRw === 'string' && raw.deviceNoteRw.trim() ? raw.deviceNoteRw : fallback.deviceNote.rw
            }
          };
        });
        setCourses(mapped);
      }

      if (modulesSnap) {
        setModules(
          modulesSnap.docs
            .map((d) => d.data() as CourseModule)
            .filter((m) => Boolean(m.isPublished))
        );
      }
      if (cohortsSnap) setCohorts(cohortsSnap.docs.map((d) => d.data() as Cohort));
      if (pathsSnap) setLearningPaths(pathsSnap.docs.map((d) => d.data() as LearningPath));
      if (progSnap) setProgrammes(progSnap.docs.map((d) => d.data() as ProgrammeRecord));
      if (quizSnap) setQuizzes(quizSnap.docs.map((d) => d.data() as DynamicQuiz));
      if (resSnap) setResources(resSnap.docs.map((d) => d.data() as ResourceItem));

      if (sampleSnap && !sampleSnap.empty) {
        const samples = sampleSnap.docs
          .map((docSnap) => docSnap.data() as StructuredLessonRecord)
          .filter((l) => l.enStatus === 'published' && Boolean(l.isSample));
        setStructuredLessons((prev) => {
          const byId = new Map<string, StructuredLessonRecord>();
          prev.forEach((l) => byId.set(l.id, l));
          samples.forEach((l) => byId.set(l.id, l));
          return Array.from(byId.values());
        });

        const nextMap: Record<number, Partial<LessonContent>> = {};
        samples.forEach((data) => {
          if (data.courseId === 'challenge-28' && data.dayNumber >= 1 && data.dayNumber <= 28) {
            nextMap[data.dayNumber] = {
              title: {
                en: String(data.titleEn || ''),
                rw: String(data.titleRw || '')
              },
              introduction: {
                en: String(data.summaryEn || ''),
                rw: String(data.summaryRw || '')
              }
            };
          }
        });
        setCustomLessonsMap(nextMap);
      }

      if (annSnap && !annSnap.empty) {
        setAnnouncements(annSnap.docs.map((d) => d.data() as Announcement));
      }

      if (seoPagesSnap) {
        setSeoPages(seoPagesSnap.docs.map((d) => d.data() as SeoPageConfig));
      }

      if (seoArticlesSnap) {
        setFirestoreArticles(seoArticlesSnap.docs.map((d) => d.data() as SeoArticle));
      }

      if (seoRedirectsSnap) {
        setSeoRedirects(seoRedirectsSnap.docs.map((d) => d.data() as SeoRedirect));
      }

      if (settingsSnap && settingsSnap.exists()) {
        const ps = settingsSnap.data() as PlatformSettings;
        setPlatformSettings(ps);
        if (
          !auth.currentUser &&
          !explicitUrlLangRef.current &&
          (ps.defaultLanguage === 'en' || ps.defaultLanguage === 'rw')
        ) {
          setLang(ps.defaultLanguage);
        }
      }
    } catch {
      // Keep built-in curriculum dataset if catalog hasn't been seeded yet
    }
  }, []);

  const publishedArticles = React.useMemo(
    () => mergePublishedArticles(firestoreArticles, true),
    [firestoreArticles]
  );

  const loadLearnerData = useCallback(async (currentUser: User, isEduStaff = false) => {
    try {
      const [
        enrSnap,
        quizSnap,
        subSnap,
        certSnap,
        regSnap,
        ntfSnap,
        tktSnap,
        rubricSnap,
        notesSnap,
        streakSnap,
        tktMsgsSnap,
        myRefProfSnap,
        myAttributionSnap,
        referredFriendsSnap,
        myPayoutsSnap
      ] = await Promise.all([
        getDocs(query(collection(db, 'enrollments'), where('userId', '==', currentUser.uid))),
        getDocs(query(collection(db, 'quizAttempts'), where('userId', '==', currentUser.uid))),
        getDocs(query(collection(db, 'projectSubmissions'), where('userId', '==', currentUser.uid))),
        getDocs(query(collection(db, 'certificates'), where('userId', '==', currentUser.uid))),
        getDocs(query(collection(db, 'eventRegistrations'), where('userId', '==', currentUser.uid))),
        getDocs(query(collection(db, 'notifications'), where('userId', '==', currentUser.uid))),
        getDocs(query(collection(db, 'supportTickets'), where('userId', '==', currentUser.uid))),
        getDocs(collection(db, 'rubrics')).catch(() => null),
        getDocs(query(collection(db, 'learnerNotes'), where('userId', '==', currentUser.uid))).catch(() => null),
        getDoc(doc(db, 'learningStreaks', currentUser.uid)).catch(() => null),
        getDocs(
          query(collection(db, 'ticketMessages'), where('ticketOwnerUid', '==', currentUser.uid))
        ).catch(() => null),
        getDocs(
          query(collection(db, 'referralProfiles'), where('ownerUid', '==', currentUser.uid), limit(5))
        ).catch(() => null),
        getDoc(doc(db, 'referrals', currentUser.uid)).catch(() => null),
        getDocs(
          query(collection(db, 'referrals'), where('referrerUid', '==', currentUser.uid), limit(100))
        ).catch(() => null),
        getDocs(
          query(collection(db, 'referralPayouts'), where('userId', '==', currentUser.uid), limit(50))
        ).catch(() => null)
      ]);

      const loadedEnrollments = enrSnap.docs.map((d) => d.data() as Enrollment);
      setEnrollments(loadedEnrollments);
      setQuizAttempts(quizSnap.docs.map((d) => d.data() as QuizAttempt));
      setSubmissions(subSnap.docs.map((d) => d.data() as ProjectSubmission));
      setCertificates(certSnap.docs.map((d) => d.data() as Certificate));
      setEventRegistrations(regSnap.docs.map((d) => d.data() as EventRegistration));
      setNotifications(ntfSnap.docs.map((d) => d.data() as NotificationRecord));
      setSupportTickets(tktSnap.docs.map((d) => d.data() as SupportTicket));
      if (rubricSnap) setRubrics(rubricSnap.docs.map((d) => d.data() as RubricConfig));
      if (notesSnap) setLearnerNotes(notesSnap.docs.map((d) => d.data() as LearnerNote));
      if (streakSnap && streakSnap.exists()) {
        setLearningStreak(streakSnap.data() as LearningStreak);
      } else {
        setLearningStreak(null);
      }
      if (tktMsgsSnap) setTicketMessages(tktMsgsSnap.docs.map((d) => d.data() as TicketMessage));
      if (myRefProfSnap) {
        const firstProf = myRefProfSnap.docs[0]?.data() as ReferralProfile | undefined;
        setMyReferralProfile(firstProf ?? null);
      }
      if (myAttributionSnap && myAttributionSnap.exists()) {
        setMyReferralAttribution(myAttributionSnap.data() as ReferralRecord);
      } else {
        setMyReferralAttribution(null);
      }
      if (referredFriendsSnap) {
        setReferredFriends(referredFriendsSnap.docs.map((d) => d.data() as ReferralRecord));
      }
      if (myPayoutsSnap) {
        setMyReferralPayouts(myPayoutsSnap.docs.map((d) => d.data() as ReferralPayoutRequest));
      }

      // Load full structured lessons/modules/courses for staff, or published lessons only for enrolled learners
      if (isEduStaff) {
        const [allCoursesSnap, allModulesSnap, allLessonsSnap] = await Promise.all([
          getDocs(collection(db, 'courses')).catch(() => null),
          getDocs(collection(db, 'modules')).catch(() => null),
          getDocs(collection(db, 'lessons'))
        ]);
        if (allCoursesSnap && !allCoursesSnap.empty) {
          const staffMapped = allCoursesSnap.docs.map((d) => {
            const raw = d.data() as Record<string, unknown>;
            const fallback = COURSES.find((c) => c.id === raw.id) ?? COURSES[0];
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
              certificateEligible: raw.certificateEligible !== false,
              levelRange: String(raw.levelRange || fallback.levelRange),
              startDate: raw.startDate ? String(raw.startDate) : undefined,
              endDate: raw.endDate ? String(raw.endDate) : undefined,
              coverImageUrl: raw.coverImageUrl ? String(raw.coverImageUrl) : undefined,
              promoVideoUrl: raw.promoVideoUrl ? String(raw.promoVideoUrl) : undefined,
              promoVideoAssetId: raw.promoVideoAssetId ? String(raw.promoVideoAssetId) : undefined,
              prerequisitesText: raw.prerequisitesText ? String(raw.prerequisitesText) : undefined,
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
                en: String(raw.subtitleEn || fallback.subtitle.en),
                rw: String(raw.subtitleRw || fallback.subtitle.rw)
              },
              description: {
                en: String(raw.descriptionEn || fallback.description.en),
                rw: String(raw.descriptionRw || fallback.description.rw)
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
                en: typeof raw.deviceNoteEn === 'string' && raw.deviceNoteEn.trim() ? raw.deviceNoteEn : fallback.deviceNote.en,
                rw: typeof raw.deviceNoteRw === 'string' && raw.deviceNoteRw.trim() ? raw.deviceNoteRw : fallback.deviceNote.rw
              }
            };
          });
          setCourses(staffMapped);
        }
        if (allModulesSnap) {
          setModules(allModulesSnap.docs.map((d) => d.data() as CourseModule));
        }
        setStructuredLessons(allLessonsSnap.docs.map((d) => d.data() as StructuredLessonRecord));
      } else {
        const activeCourseIds = Array.from(
          new Set(loadedEnrollments.filter((e) => e.status === 'active').map((e) => e.courseId))
        );
        if (activeCourseIds.length > 0) {
          const snaps = await Promise.all(
            activeCourseIds.map((cid) =>
              getDocs(
                query(
                  collection(db, 'lessons'),
                  where('courseId', '==', cid),
                  where('enStatus', '==', 'published')
                )
              ).catch(async () => {
                const safeNow = Math.max(0, Date.now() - 2000);
                const releasedSnap = await getDocs(
                  query(
                    collection(db, 'lessons'),
                    where('courseId', '==', cid),
                    where('enStatus', '==', 'published'),
                    where('releaseAtMs', '<=', safeNow)
                  )
                ).catch(() => null);
                if (!releasedSnap) return null;
                return { docs: releasedSnap.docs };
              })
            )
          );
          const merged = new Map<string, StructuredLessonRecord>();
          snaps.forEach((snap) => {
            snap?.docs.forEach((d) => {
              const rec = d.data() as StructuredLessonRecord;
              if (rec.enStatus === 'published') {
                merged.set(rec.id, rec);
              }
            });
          });
          if (merged.size > 0) {
            setStructuredLessons((prev) => {
              const combined = new Map<string, StructuredLessonRecord>();
              prev.forEach((l) => combined.set(l.id, l));
              merged.forEach((l, id) => combined.set(id, l));
              return Array.from(combined.values());
            });
          }
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'learner_workspace');
    }
  }, []);

  const loadStaffSignals = useCallback(async (resolvedAccess: ResolvedAccess) => {
    if (!resolvedAccess.isStaff) {
      setStaffSignals(null);
      return;
    }
    try {
      const canPayments = hasPermission(resolvedAccess, 'manage_payments');
      const canReviews = hasPermission(resolvedAccess, 'review_projects');
      const canCourses =
        hasPermission(resolvedAccess, 'manage_courses') ||
        hasPermission(resolvedAccess, 'manage_lessons') ||
        hasPermission(resolvedAccess, 'manage_access');
      const canSupport = hasPermission(resolvedAccess, 'manage_support');
      const canViewEnrollments =
        resolvedAccess.isAdmin || resolvedAccess.role === 'support_staff';

      const [
        paySnap,
        payoutSnap,
        subSnap,
        enrSnap,
        regSnap,
        tktSnap,
        inqSnap,
        integrationsRes
      ] = await Promise.all([
        canPayments
          ? getDocs(query(collection(db, 'payments'), limit(25))).catch(() => null)
          : Promise.resolve(null),
        canPayments
          ? getDocs(query(collection(db, 'referralPayouts'), limit(20))).catch(() => null)
          : Promise.resolve(null),
        canReviews
          ? getDocs(query(collection(db, 'projectSubmissions'), limit(25))).catch(() => null)
          : Promise.resolve(null),
        canViewEnrollments
          ? getDocs(query(collection(db, 'enrollments'), limit(25))).catch(() => null)
          : Promise.resolve(null),
        canCourses
          ? getDocs(query(collection(db, 'eventRegistrations'), limit(20))).catch(() => null)
          : Promise.resolve(null),
        canSupport
          ? getDocs(query(collection(db, 'supportTickets'), limit(25))).catch(() => null)
          : Promise.resolve(null),
        canSupport
          ? getDocs(query(collection(db, 'inquiries'), limit(20))).catch(() => null)
          : Promise.resolve(null),
        fetch('/api/integrations/status')
          .then((r) => (r.ok ? (r.json() as Promise<IntegrationStatusResponse>) : null))
          .catch(() => null)
      ]);

      setStaffSignals({
        payments: paySnap ? paySnap.docs.map((d) => d.data() as PaymentRecord) : [],
        referralPayouts: payoutSnap
          ? payoutSnap.docs.map((d) => d.data() as ReferralPayoutRequest)
          : [],
        submissions: subSnap ? subSnap.docs.map((d) => d.data() as ProjectSubmission) : [],
        enrollments: enrSnap ? enrSnap.docs.map((d) => d.data() as Enrollment) : [],
        eventRegistrations: regSnap
          ? regSnap.docs.map((d) => d.data() as EventRegistration)
          : [],
        supportTickets: tktSnap ? tktSnap.docs.map((d) => d.data() as SupportTicket) : [],
        inquiries: inqSnap ? inqSnap.docs.map((d) => d.data() as InquiryRecord) : [],
        integrations: integrationsRes ?? {
          momoActive: false,
          airtelActive: false,
          emailActive: false,
          smsActive: false
        }
      });
    } catch {
      // Keep non-blocking on background signal sync
    }
  }, []);

  const syncAuthenticatedUser = useCallback(
    async (nextUser: User | null, redirectToWorkspace = false) => {
      if (redirectToWorkspace) {
        pendingWorkspaceRedirectRef.current = true;
      }
      setUser(nextUser);
      if (!nextUser) {
        syncInFlightRef.current = null;
        pendingWorkspaceRedirectRef.current = false;
        setProfile(null);
        setAccess(DEFAULT_ACCESS);
        setAllowStaffLearnerPreview(false);
        setEnrollments([]);
        setQuizAttempts([]);
        setSubmissions([]);
        setCertificates([]);
        setEventRegistrations([]);
        setNotifications([]);
        setSupportTickets([]);
        setRubrics([]);
        setLearnerNotes([]);
        setLearningStreak(null);
        setTicketMessages([]);
        setMyReferralProfile(null);
        setMyReferralAttribution(null);
        setReferredFriends([]);
        setMyReferralPayouts([]);
        setStaffSignals(null);
        setAuthReady(true);
        return;
      }

      if (syncInFlightRef.current && syncInFlightRef.current.uid === nextUser.uid) {
        await syncInFlightRef.current.promise;
        return;
      }

      const run = (async () => {
        try {
          await nextUser.getIdToken().catch(() => null);

          let staffDoc: StaffRoleRecord | null = null;
          let adminDocExists = false;

          if (nextUser.emailVerified) {
            try {
              const [staffSnap, adminSnap] = await Promise.all([
                getDoc(doc(db, 'staffRoles', nextUser.uid)),
                getDoc(doc(db, 'admins', nextUser.uid))
              ]);
              staffDoc = staffSnap.exists() ? (staffSnap.data() as StaffRoleRecord) : null;
              adminDocExists = adminSnap.exists();
            } catch {
              staffDoc = null;
              adminDocExists = false;
            }
          }

          const resolved = resolveUserAccess(
            nextUser.email,
            nextUser.emailVerified,
            staffDoc,
            adminDocExists
          );
          setAccess(resolved);

          const userPath = `users/${nextUser.uid}`;
          const userRef = doc(db, 'users', nextUser.uid);
          const fallbackName = (
            nextUser.displayName ||
            nextUser.email?.split('@')[0] ||
            (resolved.isSuperadmin ? 'Founder Superadmin' : 'Learner')
          )
            .trim()
            .slice(0, 120);
          const fallbackEmail = (nextUser.email || '').trim().slice(0, 200);

          let userSnap;
          try {
            userSnap = await getDoc(userRef);
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, userPath);
            return;
          }

          if (!userSnap.exists()) {
            const newProfile: UserProfile = {
              uid: nextUser.uid,
              displayName: fallbackName || 'Learner',
              email: fallbackEmail,
              notifyEmail: true,
              notifySms: true,
              preferredLanguage: lang,
              role: resolved.role,
              accountStatus: 'active',
              privacyConsentAcceptedAt: new Date().toISOString(),
              marketingOptIn: false
            };
            try {
              await setDoc(userRef, {
                ...newProfile,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, userPath);
              return;
            }
            setProfile(newProfile);
          } else {
            const existingRaw = userSnap.data() as Record<string, unknown>;
            const existing = existingRaw as unknown as UserProfile;
            const targetRole = resolved.isSuperadmin
              ? 'superadmin'
              : resolved.role !== 'learner'
                ? resolved.role
                : existing.role || 'learner';
            const allowedKeys = new Set([
              'uid',
              'displayName',
              'email',
              'phoneNumber',
              'notifyEmail',
              'notifySms',
              'preferredLanguage',
              'role',
              'accountStatus',
              'suspensionReason',
              'privacyConsentAcceptedAt',
              'marketingOptIn',
              'createdAt',
              'updatedAt'
            ]);
            const hasExtraKeys = Object.keys(existingRaw).some((k) => !allowedKeys.has(k));
            const hasTimestampCreatedAt =
              Boolean(existingRaw.createdAt) &&
              typeof existingRaw.createdAt === 'object' &&
              existingRaw.createdAt !== null &&
              typeof (existingRaw.createdAt as { toMillis?: unknown }).toMillis === 'function';
            const missingRequired =
              !existingRaw.uid ||
              !existingRaw.displayName ||
              !existingRaw.email ||
              (existingRaw.preferredLanguage !== 'en' && existingRaw.preferredLanguage !== 'rw') ||
              (existingRaw.accountStatus !== 'active' && existingRaw.accountStatus !== 'suspended') ||
              !hasTimestampCreatedAt ||
              hasExtraKeys;
            const needsRoleSync = existing.role !== targetRole;

            if (needsRoleSync || missingRequired) {
              const safeDisplayName = String(existingRaw.displayName || fallbackName || 'Learner')
                .trim()
                .slice(0, 120);
              const safeEmail = String(existingRaw.email || fallbackEmail).trim().slice(0, 200);
              const safeLang: Language =
                existingRaw.preferredLanguage === 'en' || existingRaw.preferredLanguage === 'rw'
                  ? existingRaw.preferredLanguage
                  : lang;
              const safeStatus: 'active' | 'suspended' =
                existingRaw.accountStatus === 'suspended' ? 'suspended' : 'active';
              const cleanProfile: UserProfile = {
                uid: nextUser.uid,
                displayName: safeDisplayName,
                email: safeEmail,
                ...(typeof existingRaw.phoneNumber === 'string' && existingRaw.phoneNumber.trim()
                  ? { phoneNumber: existingRaw.phoneNumber.trim().slice(0, 32) }
                  : {}),
                ...(typeof existingRaw.notifyEmail === 'boolean'
                  ? { notifyEmail: existingRaw.notifyEmail }
                  : {}),
                ...(typeof existingRaw.notifySms === 'boolean'
                  ? { notifySms: existingRaw.notifySms }
                  : {}),
                preferredLanguage: safeLang,
                role: targetRole,
                accountStatus: safeStatus,
                ...(typeof existingRaw.suspensionReason === 'string' && existingRaw.suspensionReason
                  ? { suspensionReason: existingRaw.suspensionReason.slice(0, 400) }
                  : {}),
                ...(typeof existingRaw.privacyConsentAcceptedAt === 'string' &&
                existingRaw.privacyConsentAcceptedAt
                  ? {
                      privacyConsentAcceptedAt: existingRaw.privacyConsentAcceptedAt.slice(0, 64)
                    }
                  : { privacyConsentAcceptedAt: new Date().toISOString() }),
                marketingOptIn: Boolean(existingRaw.marketingOptIn)
              };
              try {
                await setDoc(userRef, {
                  ...cleanProfile,
                  createdAt: hasTimestampCreatedAt ? existingRaw.createdAt : serverTimestamp(),
                  updatedAt: serverTimestamp()
                });
              } catch (err) {
                handleFirestoreError(err, OperationType.UPDATE, userPath);
                return;
              }
              setProfile(cleanProfile);
            } else {
              setProfile(existing);
            }

            if (existing.preferredLanguage === 'en' || existing.preferredLanguage === 'rw') {
              setLang(existing.preferredLanguage);
            }
          }

          // Auto-attribute one referral record per account on sign-in if pendingRefCode exists
          const storedRef = readPendingRefCode();
          if (storedRef) {
            try {
              const existingRefSnap = await getDoc(doc(db, 'referrals', nextUser.uid));
              if (!existingRefSnap.exists()) {
                const profSnap = await getDoc(doc(db, 'referralProfiles', storedRef));
                if (profSnap.exists()) {
                  const prof = profSnap.data() as ReferralProfile;
                  if (prof.isActive && prof.ownerUid !== nextUser.uid) {
                    await setDoc(doc(db, 'referrals', nextUser.uid), {
                      id: nextUser.uid,
                      referralCode: prof.code,
                      referrerUid: prof.ownerUid,
                      referrerName: prof.referrerName.slice(0, 120),
                      referredUid: nextUser.uid,
                      referredName: (fallbackName || 'Learner').slice(0, 120),
                      discountRwf: 0,
                      rewardRwf: Number(prof.rewardRwfPerReferral ?? 250),
                      status: 'signed_up',
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp()
                    });
                  }
                }
              }
              clearPendingRefCode();
            } catch {
              // Non-blocking attribution safeguard
            }
          }

          const isEduStaff =
            resolved.isAdmin ||
            resolved.role === 'course_manager' ||
            resolved.role === 'instructor';
          await Promise.all([
            loadLearnerData(nextUser, isEduStaff),
            loadStaffSignals(resolved)
          ]);

          const shouldRedirect = pendingWorkspaceRedirectRef.current;
          pendingWorkspaceRedirectRef.current = false;
          setRoute((prev) => {
            if (resolved.isStaff) {
              if (shouldRedirect || prev === 'home' || prev === 'dashboard') {
                return 'admin';
              }
              return prev;
            }
            if (prev === 'admin') {
              return 'dashboard';
            }
            if (shouldRedirect && prev === 'home') {
              return 'dashboard';
            }
            return prev;
          });

          setAuthReady(true);
        } finally {
          if (syncInFlightRef.current?.uid === nextUser.uid) {
            syncInFlightRef.current = null;
          }
        }
      })();

      syncInFlightRef.current = { uid: nextUser.uid, promise: run };
      await run;
    },
    [lang, loadLearnerData, loadStaffSignals]
  );

  const applyUrlLocationState = useCallback(
    (catalogList: Course[], activeRedirects: SeoRedirect[] = seoRedirects) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const refParam = params.get('ref');
      if (refParam) {
        const saved = savePendingRefCode(refParam);
        if (saved) setPendingRefCode(saved);
      }

      // Apply active Firestore redirect rules before resolving route
      const normalizedPath =
        window.location.pathname.replace(/\/+$/, '') || '/';
      const matchedRedir = activeRedirects.find(
        (r) =>
          r.isActive &&
          r.fromPath &&
          r.toPath &&
          r.fromPath !== r.toPath &&
          (r.fromPath.replace(/\/+$/, '') || '/') === normalizedPath
      );
      if (matchedRedir && window.history?.replaceState) {
        window.history.replaceState({}, '', matchedRedir.toPath);
      }

      const parsed = parseAppPathname(window.location.pathname, window.location.search);
      if (parsed.langPrefix) {
        explicitUrlLangRef.current = true;
        setLang(parsed.langPrefix);
      } else if (parsed.queryLang) {
        explicitUrlLangRef.current = true;
        setLang(parsed.queryLang);
      }

      const dayParam = params.get('day');
      if (parsed.legacyVerifyQuery || parsed.verifyId) {
        setVerifyCertId(parsed.legacyVerifyQuery || parsed.verifyId || 'RW-AI-2026-0042');
        setRoute('verify');
        return;
      }

      if (parsed.legacyCourseQuery || parsed.route === 'course-detail') {
        const targetSlug = parsed.courseSlug || parsed.legacyCourseQuery || '';
        pendingCourseSlugRef.current = targetSlug || null;
        const matched = catalogList.find((c) => c.slug === targetSlug || c.id === targetSlug);
        setSelectedCourseId(matched ? matched.id : targetSlug || null);
        if (dayParam && Number.isFinite(Number(dayParam)) && Number(dayParam) >= 1) {
          setSelectedDay(Math.floor(Number(dayParam)));
        } else {
          setSelectedDay(null);
        }
        setRoute('course-detail');
        return;
      }

      if (parsed.route === 'guide-detail') {
        setSelectedGuideSlug(parsed.guideSlug || null);
        setRoute('guide-detail');
        return;
      }

      if (parsed.route === 'topic-detail') {
        setSelectedTopicSlug(parsed.topicSlug || null);
        setRoute('topic-detail');
        return;
      }

      if (parsed.route === 'programme-detail') {
        setSelectedProgrammeSlug(parsed.programmeSlug || null);
        setRoute('programme-detail');
        return;
      }

      if (parsed.route === 'courses') {
        setSelectedCourseId(null);
        setSelectedDay(null);
        setRoute('courses');
        return;
      }

      if (parsed.route === 'guides') {
        setSelectedGuideSlug(null);
        setRoute('guides');
        return;
      }

      if (parsed.route === 'topics') {
        setSelectedTopicSlug(null);
        setRoute('topics');
        return;
      }

      if (parsed.route === 'programmes') {
        setSelectedProgrammeSlug(null);
        setRoute('programmes');
        return;
      }

      setRoute(parsed.route);
    },
    [seoRedirects]
  );

  useEffect(() => {
    applyUrlLocationState(COURSES, []);
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    if (seoRedirects.length === 0) return;
    const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
    const matched = seoRedirects.find(
      (r) =>
        r.isActive &&
        r.fromPath &&
        r.toPath &&
        r.fromPath !== r.toPath &&
        (r.fromPath.replace(/\/+$/, '') || '/') === normalizedPath
    );
    if (matched) {
      applyUrlLocationState(courses, seoRedirects);
    }
  }, [seoRedirects, courses, applyUrlLocationState]);

  useEffect(() => {
    const slug = pendingCourseSlugRef.current;
    if (!slug) return;
    const matched = courses.find((c) => c.slug === slug || c.id === slug);
    if (matched) {
      setSelectedCourseId(matched.id);
      pendingCourseSlugRef.current = null;
    }
  }, [courses]);

  useEffect(() => {
    const onPopState = () => {
      applyUrlLocationState(courses, seoRedirects);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyUrlLocationState, courses, seoRedirects]);

  useEffect(() => {
    if (!pendingRefCode) {
      setPendingRefProfile(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'referralProfiles', pendingRefCode))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as ReferralProfile;
          setPendingRefProfile(data.isActive ? data : null);
        } else {
          setPendingRefProfile(null);
        }
      })
      .catch(() => {
        if (!cancelled) setPendingRefProfile(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingRefCode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      await syncAuthenticatedUser(nextUser, false);
    });
    return () => unsub();
  }, [syncAuthenticatedUser]);

  const handleOpenSignIn = () => {
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAllowStaffLearnerPreview(false);
    if (route === 'dashboard' || route === 'admin') {
      setRoute('home');
    }
  };

  const syncBrowserUrl = useCallback(
    (
      nextRoute: PageRoute,
      nextLang: Language,
      opts?: {
        courseId?: string | null;
        guideSlug?: string | null;
        topicSlug?: string | null;
        programmeSlug?: string | null;
      }
    ) => {
      if (typeof window === 'undefined' || !window.history?.pushState) return;
      let basePath = '/';
      if (nextRoute === 'courses') basePath = '/courses';
      else if (nextRoute === 'course-detail' && opts?.courseId) {
        const matched = courses.find((c) => c.id === opts.courseId || c.slug === opts.courseId);
        basePath = `/courses/${encodeURIComponent(matched?.slug || opts.courseId)}`;
      } else if (nextRoute === 'events') basePath = '/events';
      else if (nextRoute === 'programmes') basePath = '/programmes';
      else if (nextRoute === 'programme-detail' && opts?.programmeSlug) {
        basePath = `/programmes/${encodeURIComponent(opts.programmeSlug)}`;
      } else if (nextRoute === 'guides') basePath = '/guides';
      else if (nextRoute === 'guide-detail' && opts?.guideSlug) {
        basePath = `/guides/${encodeURIComponent(opts.guideSlug)}`;
      } else if (nextRoute === 'topics') basePath = '/topics';
      else if (nextRoute === 'topic-detail' && opts?.topicSlug) {
        basePath = `/topics/${encodeURIComponent(opts.topicSlug)}`;
      } else if (nextRoute === 'projects') basePath = '/projects';
      else if (nextRoute === 'about') basePath = '/about';
      else if (nextRoute === 'contact') basePath = '/contact';
      else if (nextRoute === 'verify') basePath = '/verify';
      else if (nextRoute === 'editorial-policy') basePath = '/editorial-policy';
      else if (nextRoute === 'ai-ethics') basePath = '/ai-ethics';
      else if (nextRoute === 'privacy') basePath = '/privacy';
      else if (nextRoute === 'terms') basePath = '/terms';
      else if (nextRoute === 'sitemap') basePath = '/sitemap';
      else if (nextRoute === 'dashboard') basePath = '/dashboard';
      else if (nextRoute === 'admin') basePath = '/admin';

      const targetPath =
        nextRoute === 'admin' || nextRoute === 'dashboard'
          ? basePath
          : localizeRoutePath(basePath, nextLang);
      if (window.location.pathname !== targetPath || window.location.search) {
        window.history.pushState({}, '', targetPath);
      }
    },
    [courses]
  );

  const handleChangeLang = useCallback(
    (nextLang: Language) => {
      setLang(nextLang);
      trackEvent('language_switch', { language: nextLang });
      if (route === 'admin' || route === 'dashboard' || route === 'not-found') return;

      if (route === 'guide-detail' && selectedGuideSlug) {
        const cur = publishedArticles.find((a) => a.slug === selectedGuideSlug);
        const paired =
          cur?.pairedSlug &&
          publishedArticles.find((a) => a.slug === cur.pairedSlug && a.language === nextLang);
        if (paired) {
          setSelectedGuideSlug(paired.slug);
          syncBrowserUrl('guide-detail', nextLang, { guideSlug: paired.slug });
          return;
        }
        syncBrowserUrl('guides', nextLang);
        setSelectedGuideSlug(null);
        setRoute('guides');
        return;
      }

      syncBrowserUrl(route, nextLang, {
        courseId: selectedCourseId,
        guideSlug: selectedGuideSlug,
        topicSlug: selectedTopicSlug,
        programmeSlug: selectedProgrammeSlug
      });
    },
    [
      route,
      selectedGuideSlug,
      selectedCourseId,
      selectedTopicSlug,
      selectedProgrammeSlug,
      publishedArticles,
      syncBrowserUrl
    ]
  );

  const handleNavigate = (nextRoute: PageRoute) => {
    if (nextRoute === 'dashboard' && access.isStaff && !allowStaffLearnerPreview) {
      setAllowStaffLearnerPreview(false);
    }
    setRoute(nextRoute);
    if (nextRoute !== 'courses' && nextRoute !== 'course-detail') {
      setSelectedCourseId(null);
      setSelectedDay(null);
    }
    if (nextRoute !== 'guide-detail') setSelectedGuideSlug(null);
    if (nextRoute !== 'topic-detail') setSelectedTopicSlug(null);
    if (nextRoute !== 'programme-detail') setSelectedProgrammeSlug(null);
    syncBrowserUrl(nextRoute, lang, {
      courseId: nextRoute === 'course-detail' ? selectedCourseId : null
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCourse = (courseId: string | null) => {
    setSelectedCourseId(courseId);
    setSelectedDay(null);
    const nextRoute: PageRoute = courseId ? 'course-detail' : 'courses';
    setRoute(nextRoute);
    syncBrowserUrl(nextRoute, lang, { courseId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSampleDay = (dayNumber: number) => {
    setSelectedCourseId('challenge-28');
    setSelectedDay(dayNumber);
    setRoute('course-detail');
    syncBrowserUrl('course-detail', lang, { courseId: 'challenge-28' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenGuide = (slug: string, articleLang?: Language) => {
    const matched = publishedArticles.find((a) => a.slug === slug);
    const nextLang = articleLang || matched?.language || lang;
    if (nextLang !== lang) {
      setLang(nextLang);
    }
    setSelectedGuideSlug(slug);
    setRoute('guide-detail');
    syncBrowserUrl('guide-detail', nextLang, { guideSlug: slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTopic = (slug: string) => {
    setSelectedTopicSlug(slug);
    setRoute('topic-detail');
    syncBrowserUrl('topic-detail', lang, { topicSlug: slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProgramme = (slugOrId: string) => {
    setSelectedProgrammeSlug(slugOrId);
    setRoute('programme-detail');
    syncBrowserUrl('programme-detail', lang, { programmeSlug: slugOrId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeSeoCourse =
    selectedCourseId
      ? courses.find((c) => c.id === selectedCourseId || c.slug === selectedCourseId) ?? null
      : null;

  const activeSeoArticle =
    route === 'guide-detail' && selectedGuideSlug
      ? publishedArticles.find((a) => a.slug === selectedGuideSlug) ?? null
      : null;

  const activePairedArticle =
    activeSeoArticle?.pairedSlug
      ? publishedArticles.find((a) => a.slug === activeSeoArticle.pairedSlug) ?? null
      : null;

  const activeSeoTopic =
    route === 'topic-detail' && selectedTopicSlug
      ? getTopicBySlugOrId(selectedTopicSlug) ?? null
      : null;

  const activeSeoProgramme =
    route === 'programme-detail' && selectedProgrammeSlug
      ? programmes.find(
          (p) => p.slug === selectedProgrammeSlug || p.id === selectedProgrammeSlug
        ) ?? null
      : null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    configureAnalytics(platformSettings?.gaMeasurementId);
    const effectiveLang = activeSeoArticle?.language ?? lang;
    const resolvedSeo = resolveSeoForRoute({
      route,
      lang: effectiveLang,
      baseUrl: window.location.origin,
      selectedCourse: activeSeoCourse,
      selectedArticle: activeSeoArticle,
      pairedArticle: activePairedArticle,
      selectedTopic: activeSeoTopic,
      selectedProgramme: activeSeoProgramme,
      seoPages,
      settings: platformSettings
    });
    applyDocumentSeo(resolvedSeo, effectiveLang, platformSettings?.googleSiteVerification);

    const trackKey = `${route}:${effectiveLang}:${window.location.pathname}`;
    if (lastTrackedViewRef.current !== trackKey) {
      lastTrackedViewRef.current = trackKey;
      trackPageView(route, effectiveLang, window.location.pathname);
    }
  }, [
    route,
    lang,
    activeSeoCourse,
    activeSeoArticle,
    activePairedArticle,
    activeSeoTopic,
    activeSeoProgramme,
    seoPages,
    platformSettings
  ]);

  const handleSubmitWaitlist = async (courseSlug: string, name: string, email: string) => {
    const id = `wl_${Date.now()}`;
    try {
      const checkRes = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          type: 'waitlist'
        })
      });
      if (!checkRes.ok) {
        const errBody = (await checkRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Waitlist request throttled. Please try again shortly.');
      }
      await setDoc(doc(db, 'inquiries', id), {
        id,
        type: 'waitlist',
        name: name.trim(),
        email: email.trim(),
        courseSlug,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
    }
  };

  const visibleCourses = courses.filter((c) => {
    if (access.isStaff) return true;
    const isPublishedCourse =
      c.status === 'active' || c.status === 'upcoming' || c.status === 'scheduled';
    if (!isPublishedCourse) return false;
    const isEnrolled = enrollments.some((e) => e.courseId === c.id && e.status === 'active');
    if (isEnrolled) return true;
    const isPublicVis = !c.visibility || c.visibility === 'public';
    return isPublicVis;
  });

  const handleNotificationTarget = (target: NotificationActionTarget) => {
    if (target.kind === 'course') {
      handleSelectCourse(target.courseId);
      return;
    }
    if (target.kind === 'route') {
      handleNavigate(target.route);
      return;
    }
    if (target.kind === 'learner_tab') {
      setLearnerTab(target.tab);
      if (access.isStaff) {
        setAllowStaffLearnerPreview(true);
      }
      setRoute('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target.kind === 'admin_section') {
      setAdminSectionRequest((prev) => ({
        section: target.section,
        nonce: (prev?.nonce ?? 0) + 1
      }));
      setRoute('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target.kind === 'sign_in') {
      handleOpenSignIn();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#0D0D0F]">
      <Header
        currentRoute={route}
        lang={lang}
        user={user}
        staffRole={access.role}
        access={access}
        mobileOpen={mobileNavOpen}
        desktopSidebarHidden={desktopSidebarHidden}
        courses={visibleCourses}
        programmes={programmes}
        cohorts={cohorts}
        enrollments={enrollments}
        submissions={submissions}
        certificates={certificates}
        supportTickets={supportTickets}
        ticketMessages={ticketMessages}
        notifications={notifications}
        announcements={announcements}
        articles={publishedArticles}
        staffSignals={staffSignals}
        onToggleMobile={() => setMobileNavOpen((prev) => !prev)}
        onToggleDesktopSidebar={toggleDesktopSidebar}
        onChangeLang={handleChangeLang}
        onNavigate={handleNavigate}
        onSelectCourse={(id) => handleSelectCourse(id)}
        onOpenGuide={handleOpenGuide}
        onOpenLesson={(courseId, day) => {
          setSelectedCourseId(courseId);
          setSelectedDay(day);
          setRoute('course-detail');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNotificationTarget={handleNotificationTarget}
        onRefreshNotifications={() => {
          if (user) {
            void loadLearnerData(user);
            if (access.isStaff) {
              void loadStaffSignals(access);
            }
          }
        }}
        onSignIn={handleOpenSignIn}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 flex min-w-0">
        <SidebarNav
          currentRoute={route}
          lang={lang}
          mobileOpen={mobileNavOpen}
          desktopHidden={desktopSidebarHidden}
          userName={profile?.displayName || user?.displayName || null}
          userRoleLabel={
            user
              ? access.isSuperadmin
                ? 'Founder · Superadmin'
                : access.isStaff
                  ? `Staff · ${access.role}`
                  : lang === 'en'
                    ? 'Learner Account'
                    : 'Konti y’Umunyeshuri'
              : null
          }
          onCloseMobile={() => setMobileNavOpen(false)}
          onNavigate={handleNavigate}
          onOpenChallenge={() => handleSelectCourse('challenge-28')}
          onSelectTrack={(cat) => {
            setCourseTrackFilter(cat);
            setSelectedCourseId(null);
            setSelectedDay(null);
            setRoute('courses');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <SubBar
            lang={lang}
            onChangeLang={handleChangeLang}
            currentRoute={route}
            onNavigate={handleNavigate}
            user={user}
            staffRole={access.role}
            onSignOut={handleSignOut}
          />

          {platformSettings?.maintenanceMode && (
            <div className="bg-[#FFFBEB] border-b border-[#D97706]/25 px-4 py-2 text-center text-xs text-[#92400E]">
              {lang === 'en'
                ? 'Scheduled platform maintenance is active. Existing lessons remain accessible.'
                : 'Platform iri mu ivugurura ryoroheje. Amasomo asanzwe akomeje gukora.'}
            </div>
          )}

          {platformSettings?.enableReferrals !== false &&
            !inviteBannerDismissed &&
            ((pendingRefProfile && (!user || pendingRefProfile.ownerUid !== user.uid)) ||
              (myReferralAttribution && myReferralAttribution.status === 'signed_up')) && (
              <div className="bg-[#F2FBF8] border-b border-[#0D7A5F]/20 px-4 py-2.5">
                <div className="max-w-[1220px] mx-auto flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="text-[#0D0D0F]">
                    <span className="font-semibold text-[#0D7A5F]">
                      {lang === 'en' ? 'Invited Referral Discount · ' : 'Ubutumire bw’Inshuti · '}
                    </span>
                    <span>
                      {myReferralAttribution
                        ? lang === 'en'
                          ? `Referred by ${myReferralAttribution.referrerName} — use code ${myReferralAttribution.referralCode} at checkout.`
                          : `Watumiwe na ${myReferralAttribution.referrerName} — kode ${myReferralAttribution.referralCode} irakora mu kwishyura.`
                        : pendingRefProfile
                          ? lang === 'en'
                            ? `${pendingRefProfile.referrerName} invited you! Get ${
                                pendingRefProfile.discountType === 'fixed_rwf'
                                  ? `${pendingRefProfile.discountValue.toLocaleString()} RWF`
                                  : `${pendingRefProfile.discountValue}%`
                              } off enrollment with code ${pendingRefProfile.code}.`
                            : `${pendingRefProfile.referrerName} yagutumiye! Bona ${
                                pendingRefProfile.discountType === 'fixed_rwf'
                                  ? `${pendingRefProfile.discountValue.toLocaleString()} RWF`
                                  : `${pendingRefProfile.discountValue}%`
                              } y’igabanyirizwa ukoresheje kode ${pendingRefProfile.code}.`
                          : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectCourse('challenge-28')}
                      className="px-3 py-1.5 text-sm font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg"
                    >
                      {lang === 'en' ? 'Apply at Checkout' : 'Reba Isomo'}
                    </button>
                    {!user && (
                      <button
                        type="button"
                        onClick={handleOpenSignIn}
                        className="px-3 py-1.5 text-sm font-medium bg-white border border-black/15 rounded-lg"
                      >
                        {lang === 'en' ? 'Sign up' : 'Iyandikishe'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInviteBannerDismissed(true)}
                      className="px-2 py-1 text-sm text-[#5D5D66] hover:text-[#0D0D0F]"
                    >
                      {lang === 'en' ? 'Dismiss' : 'Funga'}
                    </button>
                  </div>
                </div>
              </div>
            )}

          <main className="flex-1">
            {!authReady ? (
              <div className="max-w-[1220px] mx-auto px-6 py-20 text-sm text-[#5D5D66]">
                Loading AI Education Rwanda...
              </div>
            ) : route === 'home' ? (
              <HomeView
                lang={lang}
                courses={visibleCourses}
                programmes={programmes}
                platformSettings={platformSettings}
                onNavigate={handleNavigate}
                onSelectCourse={(id) => handleSelectCourse(id)}
                onOpenSampleDay={handleOpenSampleDay}
                onQuickVerifyCert={(certId) => {
                  setVerifyCertId(certId);
                  setRoute('verify');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            ) : route === 'courses' || route === 'course-detail' ? (
              <CoursesView
                lang={lang}
                courses={visibleCourses}
                modules={modules}
                learningPaths={learningPaths}
                structuredLessons={structuredLessons}
                cohorts={cohorts}
                learnerNotes={learnerNotes}
                articles={publishedArticles}
                platformSettings={platformSettings}
                selectedCourseId={selectedCourseId}
                selectedDay={selectedDay}
                initialCategoryFilter={courseTrackFilter}
                user={user}
                enrollments={enrollments}
                isAdmin={access.isStaff}
                customLessonsMap={customLessonsMap}
                onSelectCourse={handleSelectCourse}
                onSelectDay={setSelectedDay}
                onSignIn={handleOpenSignIn}
                onNavigate={handleNavigate}
                onOpenGuide={handleOpenGuide}
                onOpenTopic={handleOpenTopic}
                onEnrollmentSuccess={() => {
                  if (user) {
                    const isEduStaff =
                      access.isAdmin ||
                      access.role === 'course_manager' ||
                      access.role === 'instructor';
                    loadLearnerData(user, isEduStaff);
                  }
                }}
                onNotesUpdated={() => user && loadLearnerData(user)}
                onSubmitWaitlist={handleSubmitWaitlist}
                myReferralProfile={myReferralProfile}
                myReferralAttribution={myReferralAttribution}
                pendingRefCode={pendingRefCode}
                onOpenReferAndEarn={() => {
                  if (!user) {
                    handleOpenSignIn();
                  } else {
                    setLearnerTab('referrals');
                    setRoute('dashboard');
                  }
                }}
              />
            ) : route === 'events' || route === 'programmes' || route === 'programme-detail' ? (
              <EventsView
                lang={lang}
                user={user}
                programmes={programmes}
                registrations={eventRegistrations}
                selectedProgrammeSlug={route === 'programme-detail' ? selectedProgrammeSlug : null}
                onOpenProgramme={handleOpenProgramme}
                onBackToEvents={() => handleNavigate('events')}
                onSignIn={handleOpenSignIn}
                onRegistrationUpdated={() => user && loadLearnerData(user)}
              />
            ) : route === 'guides' || route === 'guide-detail' || route === 'topics' || route === 'topic-detail' ? (
              <GuidesHubView
                mode={route}
                lang={lang}
                articles={publishedArticles}
                courses={visibleCourses}
                selectedSlug={
                  route === 'guide-detail'
                    ? selectedGuideSlug || undefined
                    : route === 'topic-detail'
                      ? selectedTopicSlug || undefined
                      : undefined
                }
                onNavigate={handleNavigate}
                onOpenGuide={handleOpenGuide}
                onOpenTopic={handleOpenTopic}
                onSelectCourse={(id) => handleSelectCourse(id)}
                onOpenSampleDay={handleOpenSampleDay}
              />
            ) : route === 'projects' ? (
              <ProjectsHubView
                lang={lang}
                resources={resources}
                onNavigate={handleNavigate}
              />
            ) : route === 'about' || route === 'verify' ? (
              <AboutVerifyView
                lang={lang}
                mode={route === 'verify' ? 'verify' : 'about'}
                initialCertId={verifyCertId}
                enablePublicVerify={platformSettings?.enablePublicVerify ?? true}
                user={user}
                certificates={certificates}
                platformSettings={platformSettings}
                onSignIn={handleOpenSignIn}
                onNavigate={handleNavigate}
              />
            ) : route === 'contact' ||
              route === 'editorial-policy' ||
              route === 'ai-ethics' ||
              route === 'privacy' ||
              route === 'terms' ||
              route === 'sitemap' ||
              route === 'not-found' ? (
              <TrustPagesView
                mode={route}
                lang={lang}
                courses={visibleCourses}
                articles={publishedArticles}
                programmes={programmes}
                onNavigate={handleNavigate}
                onSelectCourse={(id) => handleSelectCourse(id)}
                onOpenGuide={handleOpenGuide}
                onOpenTopic={handleOpenTopic}
                onOpenProgramme={handleOpenProgramme}
              />
        ) : route === 'dashboard' ? (
          !user ? (
            <div className="max-w-md mx-auto px-6 py-20 text-center space-y-4">
              <h1 className="text-2xl font-display font-semibold">
                {lang === 'en' ? 'Sign in to access your workspace' : 'Injira muri konti yawe'}
              </h1>
              <button
                type="button"
                onClick={handleOpenSignIn}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                {lang === 'en' ? 'Sign in' : 'Injira'}
              </button>
            </div>
          ) : access.isStaff && !allowStaffLearnerPreview ? (
            <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
              <p className="text-xs font-mono text-[#0D7A5F] uppercase">
                {access.isSuperadmin ? 'Founder · Superadmin Account' : `Staff Account · ${access.role}`}
              </p>
              <h1 className="text-2xl font-display font-semibold text-[#0D0D0F]">
                {access.isSuperadmin
                  ? 'You are signed in to the Superadmin Governance Account'
                  : 'You are signed in to a Staff Operations Account'}
              </h1>
              <p className="text-sm text-[#5D5D66] leading-relaxed">
                Administrative controls are separated from the Learner Portal. Use the Control Center for governance, courses, payments, and oversight.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('admin')}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#0D7A5F] rounded-lg hover:bg-[#0B664F]"
                >
                  {access.isSuperadmin ? 'Open Founder Control Center' : 'Open Staff Console'}
                </button>
                <button
                  type="button"
                  onClick={() => setAllowStaffLearnerPreview(true)}
                  className="px-4 py-2.5 text-sm font-medium border border-black/15 rounded-lg hover:border-black/30"
                >
                  Preview Learner Portal View
                </button>
              </div>
            </div>
          ) : (
            <LearnerDashboard
              lang={lang}
              user={user}
              profile={profile}
              courses={visibleCourses}
              modules={modules}
              structuredLessons={structuredLessons}
              cohorts={cohorts}
              quizzes={quizzes}
              rubrics={rubrics}
              learnerNotes={learnerNotes}
              learningStreak={learningStreak}
              ticketMessages={ticketMessages}
              platformSettings={platformSettings}
              enrollments={enrollments}
              quizAttempts={quizAttempts}
              submissions={submissions}
              certificates={certificates}
              eventRegistrations={eventRegistrations}
              notifications={notifications}
              announcements={announcements}
              supportTickets={supportTickets}
              myReferralProfile={myReferralProfile}
              myReferralAttribution={myReferralAttribution}
              referredFriends={referredFriends}
              referralPayouts={myReferralPayouts}
              activeTab={learnerTab}
              onTabChange={setLearnerTab}
              onChangeLang={handleChangeLang}
              onOpenLesson={(courseId, day) => {
                setSelectedCourseId(courseId);
                setSelectedDay(day);
                setRoute('course-detail');
              }}
              onNavigate={handleNavigate}
              onRefreshData={() => loadLearnerData(user)}
            />
          )
        ) : route === 'admin' ? (
          !user ? (
            <div className="max-w-md mx-auto px-6 py-20 text-center space-y-4">
              <h1 className="text-2xl font-display font-semibold">
                {lang === 'en' ? 'Sign in required' : 'Injira muri konti yawe'}
              </h1>
              <button
                type="button"
                onClick={handleOpenSignIn}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                {lang === 'en' ? 'Sign in' : 'Injira'}
              </button>
            </div>
          ) : access.isStaff ? (
            <AdminDashboard
              lang={lang}
              user={user}
              access={access}
              requestedSection={adminSectionRequest}
              onRefreshPublic={() => {
                void loadPublicCatalog();
              }}
              onSyncStaffSignals={setStaffSignals}
            />
          ) : (
            <div className="max-w-lg mx-auto px-6 py-20 text-center space-y-4">
              <p className="text-xs font-mono text-[#DC2626] uppercase">Access Restricted</p>
              <h1 className="text-2xl font-display font-semibold text-[#0D0D0F]">
                {lang === 'en'
                  ? 'Superadmin or Staff Authorization Required'
                  : 'Urugendo rwagenewe Ubuyobozi gusa'}
              </h1>
              <p className="text-sm text-[#5D5D66]">
                {lang === 'en'
                  ? 'Your account uses the Learner Portal. Governance controls are strictly isolated under Row-Level Security.'
                  : 'Konti yawe ikoresha Ibikorwa by’Umunyeshuri gusa.'}
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#0D0D0F] rounded-lg"
              >
                {lang === 'en' ? 'Open Learner Portal' : 'Fungura Ibikorwa byanjye'}
              </button>
            </div>
          )
        ) : (
          <HomeView
            lang={lang}
            courses={visibleCourses}
            programmes={programmes}
            platformSettings={platformSettings}
            onNavigate={handleNavigate}
            onSelectCourse={(id) => handleSelectCourse(id)}
            onOpenSampleDay={handleOpenSampleDay}
            onQuickVerifyCert={(certId) => {
              setVerifyCertId(certId);
              setRoute('verify');
            }}
          />
        )}
          </main>

          <Footer lang={lang} onChangeLang={handleChangeLang} onNavigate={handleNavigate} />
        </div>
      </div>

      <MobileBottomNav
        currentRoute={route}
        lang={lang}
        user={user}
        profile={profile}
        access={access}
        enrollments={enrollments}
        learnerTab={learnerTab}
        hideFloatingTriggers={authModalOpen || mobileNavOpen}
        onChangeLang={handleChangeLang}
        onNavigate={handleNavigate}
        onNavigateLearnerTab={(nextTab) => {
          setLearnerTab(nextTab);
          if (access.isStaff) {
            setAllowStaffLearnerPreview(true);
          }
          setRoute('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateAdminSection={(section) => {
          setAdminSectionRequest((prev) => ({
            section,
            nonce: (prev?.nonce ?? 0) + 1
          }));
          setRoute('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectCourse={(courseId) => handleSelectCourse(courseId)}
        onOpenLesson={(courseId, day) => {
          setSelectedCourseId(courseId);
          setSelectedDay(day);
          setRoute('course-detail');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectTrack={(cat) => {
          setCourseTrackFilter(cat);
          setSelectedCourseId(null);
          setSelectedDay(null);
          setRoute('courses');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSignIn={handleOpenSignIn}
        onSignOut={handleSignOut}
      />

      <AuthModal
        open={authModalOpen}
        lang={lang}
        allowSelfRegistration={platformSettings?.allowSelfRegistration ?? true}
        initialReferralCode={pendingRefCode}
        onReferralCodeApplied={(code) => {
          const cleaned = sanitizeReferralCode(code);
          if (cleaned) {
            const saved = savePendingRefCode(cleaned);
            if (saved) setPendingRefCode(saved);
          }
        }}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(authedUser) => syncAuthenticatedUser(authedUser, true)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformShell />
    </ErrorBoundary>
  );
}
