import type { User } from 'firebase/auth';
import { WORKSHOP_EVENTS } from '../data/curriculum';
import type { ResolvedAccess } from './permissions';
import { hasPermission } from './permissions';
import type { ControlSectionId } from '../components/control/ControlCenterTypes';
import type {
  Announcement,
  Certificate,
  Cohort,
  Course,
  Enrollment,
  EventRegistration,
  InquiryRecord,
  IntegrationStatusResponse,
  Language,
  NotificationRecord,
  PageRoute,
  PaymentRecord,
  ProgrammeRecord,
  ProjectSubmission,
  ReferralPayoutRequest,
  SupportTicket,
  TicketMessage
} from '../types';

export type NotificationSectionId =
  | 'all'
  | 'courses'
  | 'feedback'
  | 'reviews'
  | 'payments'
  | 'support'
  | 'announcements'
  | 'system';

export type LearnerTabKey =
  | 'courses'
  | 'quizzes'
  | 'projects'
  | 'certificates'
  | 'referrals'
  | 'notifications'
  | 'support'
  | 'settings';

export type NotificationActionTarget =
  | { kind: 'route'; route: PageRoute }
  | { kind: 'course'; courseId: string }
  | { kind: 'learner_tab'; tab: LearnerTabKey }
  | { kind: 'admin_section'; section: ControlSectionId }
  | { kind: 'sign_in' };

export interface NotificationFeedItem {
  id: string;
  tab: Exclude<NotificationSectionId, 'all'>;
  title: string;
  message: string;
  categoryLabel: string;
  timestampMs: number;
  timeLabel: string;
  isRead: boolean;
  severity?: 'info' | 'warning' | 'critical';
  firestoreNotifId?: string;
  actionLabel: string;
  target: NotificationActionTarget;
}

export interface NotificationFeedTab {
  id: NotificationSectionId;
  label: string;
  unreadCount: number;
  totalCount: number;
  emptyHeadline: string;
  emptyHint: string;
}

export interface StaffSignalSnapshot {
  payments: PaymentRecord[];
  submissions: ProjectSubmission[];
  supportTickets: SupportTicket[];
  inquiries: InquiryRecord[];
  enrollments: Enrollment[];
  eventRegistrations: EventRegistration[];
  referralPayouts: ReferralPayoutRequest[];
  integrations: IntegrationStatusResponse;
}

export interface NotificationAckState {
  ackAllBeforeMs: number;
  readItemIds: Record<string, number>;
}

const ACK_STORAGE_PREFIX = 'aer_notif_ack_';

export function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof val === 'object' && val !== null) {
    const obj = val as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      try {
        return obj.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000;
    }
  }
  return 0;
}

export function formatRelativeTime(timestampMs: number, lang: Language): string {
  if (!timestampMs || timestampMs <= 0) {
    return lang === 'en' ? 'Recent' : 'Vuba';
  }
  const diffMs = Math.max(0, Date.now() - timestampMs);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return lang === 'en' ? 'Just now' : 'Ubu nyine';
  if (mins < 60) return lang === 'en' ? `${mins}m ago` : `Hashize iminota ${mins}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return lang === 'en' ? `${hours}h ago` : `Hashize amasaha ${hours}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return lang === 'en' ? `${days}d ago` : `Hashize iminsi ${days}`;
  return new Date(timestampMs).toLocaleDateString(lang === 'en' ? 'en-US' : 'rw-RW', {
    month: 'short',
    day: 'numeric'
  });
}

export function readNotificationAckState(uid: string | null | undefined): NotificationAckState {
  if (!uid || typeof window === 'undefined') {
    return { ackAllBeforeMs: 0, readItemIds: {} };
  }
  try {
    const raw = window.localStorage.getItem(`${ACK_STORAGE_PREFIX}${uid}`);
    if (!raw) return { ackAllBeforeMs: 0, readItemIds: {} };
    const parsed = JSON.parse(raw) as Partial<NotificationAckState>;
    return {
      ackAllBeforeMs: typeof parsed.ackAllBeforeMs === 'number' ? parsed.ackAllBeforeMs : 0,
      readItemIds:
        parsed.readItemIds && typeof parsed.readItemIds === 'object' ? parsed.readItemIds : {}
    };
  } catch {
    return { ackAllBeforeMs: 0, readItemIds: {} };
  }
}

export function acknowledgeNotificationItem(
  uid: string | null | undefined,
  itemId: string
): NotificationAckState {
  const current = readNotificationAckState(uid);
  if (!uid || typeof window === 'undefined') return current;
  const entries = Object.entries(current.readItemIds).slice(-149);
  const nextIds: Record<string, number> = Object.fromEntries(entries);
  nextIds[itemId] = Date.now();
  const next: NotificationAckState = {
    ackAllBeforeMs: current.ackAllBeforeMs,
    readItemIds: nextIds
  };
  try {
    window.localStorage.setItem(`${ACK_STORAGE_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // Non-fatal storage limitation
  }
  return next;
}

export function acknowledgeAllNotifications(
  uid: string | null | undefined,
  markUpToMs: number = Date.now()
): NotificationAckState {
  const current = readNotificationAckState(uid);
  const next: NotificationAckState = {
    ackAllBeforeMs: Math.max(current.ackAllBeforeMs, markUpToMs),
    readItemIds: current.readItemIds
  };
  if (uid && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${ACK_STORAGE_PREFIX}${uid}`, JSON.stringify(next));
    } catch {
      // Non-fatal storage limitation
    }
  }
  return next;
}

function isDerivedItemRead(
  itemId: string,
  itemTs: number,
  ackState: NotificationAckState,
  defaultUnread = true
): boolean {
  if (!defaultUnread) return true;
  if (ackState.readItemIds[itemId]) return true;
  if (ackState.ackAllBeforeMs > 0 && itemTs <= ackState.ackAllBeforeMs) return true;
  return false;
}

function mapFirestoreCategoryToTab(
  notif: NotificationRecord,
  isStaff: boolean
): Exclude<NotificationSectionId, 'all'> {
  const cat = notif.category;
  const lowerTitle = notif.title.toLowerCase();
  if (cat === 'support' || (cat === 'system' && lowerTitle.includes('support ticket'))) {
    return 'support';
  }
  if (cat === 'payment' || cat === 'referral') {
    return 'payments';
  }
  if (cat === 'assessment' || cat === 'certificate') {
    return isStaff ? 'reviews' : 'feedback';
  }
  if (cat === 'enrollment' || cat === 'course' || cat === 'cohort' || cat === 'programme') {
    return 'courses';
  }
  return isStaff ? 'system' : 'announcements';
}

function formatCategoryLabel(cat: NotificationRecord['category'], lang: Language): string {
  const map: Record<NotificationRecord['category'], { en: string; rw: string }> = {
    enrollment: { en: 'Enrollment', rw: 'Kwiyandikisha' },
    course: { en: 'Course', rw: 'Isomo' },
    payment: { en: 'Payment', rw: 'Ubwishyu' },
    assessment: { en: 'Review', rw: 'Isuzuma' },
    certificate: { en: 'Certificate', rw: 'Impamyabumenyi' },
    referral: { en: 'Referral', rw: 'Ubufatanye' },
    cohort: { en: 'Cohort', rw: 'Itsinda' },
    programme: { en: 'Programme', rw: 'Gahunda' },
    support: { en: 'Support', rw: 'Ubufasha' },
    system: { en: 'System', rw: 'Sisitemu' }
  };
  return (map[cat] || map.system)[lang];
}

function mapFirestoreTarget(
  notif: NotificationRecord,
  isStaff: boolean
): { actionLabel: string; target: NotificationActionTarget } {
  if (isStaff) {
    const cat = notif.category;
    if (cat === 'payment') {
      return { actionLabel: 'Open Payments', target: { kind: 'admin_section', section: 'payments' } };
    }
    if (cat === 'referral') {
      return { actionLabel: 'Open Referrals', target: { kind: 'admin_section', section: 'referrals' } };
    }
    if (cat === 'assessment') {
      return { actionLabel: 'Open Reviews', target: { kind: 'admin_section', section: 'reviews' } };
    }
    if (cat === 'certificate') {
      return { actionLabel: 'Open Certificates', target: { kind: 'admin_section', section: 'certificates' } };
    }
    if (cat === 'support' || notif.title.toLowerCase().includes('support ticket')) {
      return { actionLabel: 'Open Support', target: { kind: 'admin_section', section: 'support' } };
    }
    if (cat === 'enrollment' || cat === 'cohort' || cat === 'programme' || cat === 'course') {
      return { actionLabel: 'Open Courses', target: { kind: 'admin_section', section: 'courses' } };
    }
    return { actionLabel: 'Open Overview', target: { kind: 'admin_section', section: 'alerts' } };
  }

  const cat = notif.category;
  if (cat === 'support' || notif.title.toLowerCase().includes('support ticket')) {
    return { actionLabel: 'View reply', target: { kind: 'learner_tab', tab: 'support' } };
  }
  if (cat === 'assessment') {
    return { actionLabel: 'View feedback', target: { kind: 'learner_tab', tab: 'projects' } };
  }
  if (cat === 'certificate') {
    return { actionLabel: 'View certificate', target: { kind: 'learner_tab', tab: 'certificates' } };
  }
  if (cat === 'referral') {
    return { actionLabel: 'View referrals', target: { kind: 'learner_tab', tab: 'referrals' } };
  }
  if (cat === 'payment' || cat === 'enrollment' || cat === 'course' || cat === 'cohort') {
    return { actionLabel: 'View courses', target: { kind: 'learner_tab', tab: 'courses' } };
  }
  if (cat === 'programme') {
    return { actionLabel: 'View events', target: { kind: 'route', route: 'events' } };
  }
  return { actionLabel: 'Open updates', target: { kind: 'learner_tab', tab: 'notifications' } };
}

export function buildNotificationFeed(params: {
  lang: Language;
  user: User | null;
  access: ResolvedAccess;
  notifications: NotificationRecord[];
  announcements: Announcement[];
  courses?: Course[];
  programmes?: ProgrammeRecord[];
  cohorts?: Cohort[];
  enrollments?: Enrollment[];
  submissions?: ProjectSubmission[];
  certificates?: Certificate[];
  supportTickets?: SupportTicket[];
  ticketMessages?: TicketMessage[];
  staffSignals?: StaffSignalSnapshot | null;
  ackState: NotificationAckState;
}): {
  tabs: NotificationFeedTab[];
  items: NotificationFeedItem[];
  totalUnread: number;
  unreadFirestoreIds: string[];
} {
  const {
    lang,
    user,
    access,
    notifications,
    announcements,
    courses = [],
    programmes = [],
    cohorts = [],
    enrollments = [],
    submissions = [],
    certificates = [],
    supportTickets = [],
    ticketMessages = [],
    staffSignals,
    ackState
  } = params;

  const items: NotificationFeedItem[] = [];
  const isStaff = Boolean(user && access.isStaff);

  // 1. GUEST / PUBLIC VIEW
  if (!user) {
    announcements
      .filter((a) => a.isPublished && a.audience === 'all')
      .forEach((ann) => {
        const ts = toTimestampMs(ann.createdAt);
        items.push({
          id: `pub_ann_${ann.id}`,
          tab: 'announcements',
          title: lang === 'en' ? ann.titleEn : ann.titleRw,
          message: lang === 'en' ? ann.bodyEn : ann.bodyRw,
          categoryLabel: lang === 'en' ? 'Announcement' : 'Itangazo',
          timestampMs: ts,
          timeLabel: formatRelativeTime(ts, lang),
          isRead: true,
          actionLabel: lang === 'en' ? 'Explore courses' : 'Reba amasomo',
          target: { kind: 'route', route: 'courses' }
        });
      });

    const openProgrammes =
      programmes.length > 0
        ? programmes.filter((p) => p.status === 'registration_open' || p.status === 'upcoming').slice(0, 2)
        : [];

    openProgrammes.forEach((prog) => {
      items.push({
        id: `pub_prog_${prog.id}`,
        tab: 'courses',
        title: lang === 'en' ? prog.titleEn : prog.titleRw,
        message: `${prog.dateLabel} · ${lang === 'en' ? prog.locationEn : prog.locationRw}`,
        categoryLabel: lang === 'en' ? 'Programme' : 'Gahunda',
        timestampMs: Date.now() - 3600_000,
        timeLabel: prog.dateLabel,
        isRead: true,
        actionLabel: lang === 'en' ? 'View events' : 'Reba ibiganiro',
        target: { kind: 'route', route: 'events' }
      });
    });

    if (openProgrammes.length === 0) {
      WORKSHOP_EVENTS.filter((e) => e.status === 'upcoming')
        .slice(0, 2)
        .forEach((evt) => {
          items.push({
            id: `pub_evt_${evt.id}`,
            tab: 'courses',
            title: evt.title[lang],
            message: `${evt.dateLabel} · ${evt.location[lang]}`,
            categoryLabel: lang === 'en' ? 'Workshop' : 'Amahugurwa',
            timestampMs: Date.now() - 3600_000,
            timeLabel: evt.dateLabel,
            isRead: true,
            actionLabel: lang === 'en' ? 'View events' : 'Reba ibiganiro',
            target: { kind: 'route', route: 'events' }
          });
        });
    }

    courses
      .filter((c) => c.status === 'active' && (!c.visibility || c.visibility === 'public'))
      .slice(0, 2)
      .forEach((course) => {
        items.push({
          id: `pub_course_${course.id}`,
          tab: 'courses',
          title: course.title[lang],
          message: course.subtitle[lang],
          categoryLabel: lang === 'en' ? 'Featured Course' : 'Isomo',
          timestampMs: Date.now() - 7200_000,
          timeLabel: `${course.durationDays} ${lang === 'en' ? 'days' : 'iminsi'}`,
          isRead: true,
          actionLabel: lang === 'en' ? 'Open course' : 'Fungura isomo',
          target: { kind: 'course', courseId: course.id }
        });
      });

    const guestTabs: NotificationFeedTab[] = [
      buildTabMeta('all', lang, items, false),
      buildTabMeta('announcements', lang, items, false),
      buildTabMeta('courses', lang, items, false)
    ];

    return {
      tabs: guestTabs,
      items,
      totalUnread: 0,
      unreadFirestoreIds: []
    };
  }

  // 2. PERSONAL FIRESTORE NOTIFICATIONS (BOTH STAFF & LEARNERS)
  const sortedNotifs = [...notifications].sort(
    (a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt)
  );
  const unreadFirestoreIds = sortedNotifs.filter((n) => !n.isRead).map((n) => n.id);

  sortedNotifs.forEach((n) => {
    const tab = mapFirestoreCategoryToTab(n, isStaff);
    const ts = toTimestampMs(n.createdAt);
    const { actionLabel, target } = mapFirestoreTarget(n, isStaff);
    items.push({
      id: `ntf_${n.id}`,
      tab,
      title: n.title,
      message: n.message,
      categoryLabel: formatCategoryLabel(n.category, lang),
      timestampMs: ts,
      timeLabel: formatRelativeTime(ts, lang),
      isRead: Boolean(n.isRead),
      firestoreNotifId: n.id,
      actionLabel,
      target
    });
  });

  // 3. STAFF / ADMIN / SUPERADMIN SYSTEM SIGNALS (PERMISSION-SCOPED)
  if (isStaff && staffSignals) {
    const canPayments = hasPermission(access, 'manage_payments');
    const canReviews = hasPermission(access, 'review_projects');
    const canCourses =
      hasPermission(access, 'manage_courses') ||
      hasPermission(access, 'manage_lessons') ||
      hasPermission(access, 'manage_access');
    const canSupport = hasPermission(access, 'manage_support');

    if (canPayments) {
      staffSignals.payments
        .filter((p) => p.status === 'pending')
        .slice(0, 8)
        .forEach((pay) => {
          const ts = toTimestampMs(pay.createdAt) || Date.now();
          const itemId = `staff_pay_pending_${pay.id}`;
          items.push({
            id: itemId,
            tab: 'payments',
            title: `${pay.amountRwf.toLocaleString()} RWF payment awaiting verification`,
            message: `${pay.courseId} · ${pay.provider === 'mtn_momo' ? 'MTN MoMo' : pay.provider === 'airtel_money' ? 'Airtel Money' : 'Manual'} (${pay.phoneMasked}) · Ref ${pay.transactionRef}`,
            categoryLabel: 'Payment Queue',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: 'warning',
            actionLabel: 'Verify payment',
            target: { kind: 'admin_section', section: 'payments' }
          });
        });

      staffSignals.payments
        .filter((p) => p.status === 'failed')
        .slice(0, 4)
        .forEach((pay) => {
          const ts = toTimestampMs(pay.createdAt) || Date.now();
          const itemId = `staff_pay_failed_${pay.id}`;
          items.push({
            id: itemId,
            tab: 'payments',
            title: `Failed payment: ${pay.amountRwf.toLocaleString()} RWF`,
            message: `${pay.courseId} (${pay.phoneMasked}) · Ref ${pay.transactionRef}`,
            categoryLabel: 'Failed Payment',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: 'critical',
            actionLabel: 'Inspect payment',
            target: { kind: 'admin_section', section: 'payments' }
          });
        });

      staffSignals.referralPayouts
        .filter((r) => r.status === 'requested')
        .slice(0, 5)
        .forEach((payout) => {
          const ts = toTimestampMs(payout.createdAt) || Date.now();
          const itemId = `staff_payout_${payout.id}`;
          items.push({
            id: itemId,
            tab: 'payments',
            title: `Referral payout request: ${payout.amountRwf.toLocaleString()} RWF`,
            message: `${payout.userName}${payout.phoneMasked ? ` (${payout.phoneMasked})` : ''} · ${payout.provider === 'mtn_momo' ? 'MTN MoMo' : payout.provider === 'airtel_money' ? 'Airtel Money' : 'Course credit'}`,
            categoryLabel: 'Referral Payout',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: 'warning',
            actionLabel: 'Review payout',
            target: { kind: 'admin_section', section: 'referrals' }
          });
        });
    }

    if (canReviews) {
      staffSignals.submissions
        .filter((s) => s.status === 'submitted' || s.status === 'under_review')
        .slice(0, 8)
        .forEach((sub) => {
          const ts = toTimestampMs(sub.updatedAt) || toTimestampMs(sub.createdAt) || Date.now();
          const itemId = `staff_review_${sub.id}_${sub.status}`;
          items.push({
            id: itemId,
            tab: 'reviews',
            title: `Project submission ready for grading: ${sub.title}`,
            message: `${sub.userName || sub.userEmail} · Course ${sub.courseId}`,
            categoryLabel: sub.status === 'under_review' ? 'Under Review' : 'New Submission',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: 'info',
            actionLabel: 'Grade project',
            target: { kind: 'admin_section', section: 'reviews' }
          });
        });
    }

    if (canCourses) {
      staffSignals.enrollments
        .filter((enr) => enr.status === 'pending')
        .slice(0, 6)
        .forEach((enr) => {
          const ts = toTimestampMs(enr.updatedAt) || toTimestampMs(enr.createdAt) || Date.now();
          const courseObj = courses.find((c) => c.id === enr.courseId);
          const itemId = `staff_enr_pending_${enr.id}`;
          items.push({
            id: itemId,
            tab: 'courses',
            title: `Pending enrollment: ${courseObj ? courseObj.title[lang] : enr.courseId}`,
            message: `${enr.userName || enr.userEmail} · ${enr.amountRwf > 0 ? `${enr.amountRwf.toLocaleString()} RWF` : 'Pending activation'}`,
            categoryLabel: 'Enrollment',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: 'warning',
            actionLabel: 'Manage access',
            target: { kind: 'admin_section', section: 'access' }
          });
        });

      staffSignals.eventRegistrations
        .filter((reg) => reg.status === 'registered')
        .slice(0, 4)
        .forEach((reg) => {
          const ts = toTimestampMs(reg.createdAt) || Date.now();
          const itemId = `staff_reg_${reg.id}`;
          items.push({
            id: itemId,
            tab: 'courses',
            title: `Event registration: ${reg.attendeeName}`,
            message: `${reg.eventTitle || reg.eventId} · ${reg.attendanceMode === 'kigali_in_person' ? 'In-person' : 'Online'}`,
            categoryLabel: 'Programme RSVP',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: 'info',
            actionLabel: 'View programmes',
            target: { kind: 'admin_section', section: 'programmes' }
          });
        });
    }

    if (canSupport) {
      staffSignals.supportTickets
        .filter((t) => t.status === 'open' || t.status === 'in_progress')
        .slice(0, 8)
        .forEach((tkt) => {
          const ts = toTimestampMs(tkt.updatedAt) || toTimestampMs(tkt.createdAt) || Date.now();
          const itemId = `staff_tkt_${tkt.id}_${tkt.status}`;
          items.push({
            id: itemId,
            tab: 'support',
            title: `Support ticket (${tkt.status === 'open' ? 'Open' : 'In Progress'}): ${tkt.subject}`,
            message: `${tkt.userName} · ${tkt.category} · ${tkt.priority} priority`,
            categoryLabel: 'Support Ticket',
            timestampMs: ts,
            timeLabel: formatRelativeTime(ts, lang),
            isRead: isDerivedItemRead(itemId, ts, ackState),
            severity: tkt.priority === 'urgent' || tkt.priority === 'high' ? 'warning' : 'info',
            actionLabel: 'Reply to ticket',
            target: { kind: 'admin_section', section: 'support' }
          });
        });

      staffSignals.inquiries.slice(0, 5).forEach((inq) => {
        const ts = toTimestampMs(inq.createdAt) || Date.now();
        const itemId = `staff_inq_${inq.id}`;
        items.push({
          id: itemId,
          tab: 'support',
          title:
            inq.type === 'waitlist'
              ? `Course waitlist signup: ${inq.name}`
              : `Public inquiry from ${inq.name}`,
          message: inq.message || inq.topic || inq.courseSlug || inq.email,
          categoryLabel: inq.type === 'waitlist' ? 'Waitlist' : 'Inquiry',
          timestampMs: ts,
          timeLabel: formatRelativeTime(ts, lang),
          isRead: isDerivedItemRead(itemId, ts, ackState),
          severity: 'info',
          actionLabel: 'Open inquiries',
          target: { kind: 'admin_section', section: 'support' }
        });
      });
    }

    // System & announcements for staff
    if (
      access.isSuperadmin &&
      (!staffSignals.integrations.momoActive || !staffSignals.integrations.airtelActive)
    ) {
      const itemId = 'staff_sys_gateway_mode';
      items.push({
        id: itemId,
        tab: 'system',
        title: 'Mobile Money running in manual verification mode',
        message:
          'Configure MTN MoMo or Airtel Money API keys under Settings & Integrations when ready for automated checkout.',
        categoryLabel: 'Integrations',
        timestampMs: 0,
        timeLabel: 'System',
        isRead: isDerivedItemRead(itemId, 0, ackState, false),
        severity: 'info',
        actionLabel: 'Open settings',
        target: { kind: 'admin_section', section: 'settings' }
      });
    }

    announcements
      .filter((a) => a.isPublished && (a.audience === 'all' || a.audience === 'staff'))
      .forEach((ann) => {
        const ts = toTimestampMs(ann.createdAt);
        const itemId = `staff_ann_${ann.id}`;
        items.push({
          id: itemId,
          tab: 'system',
          title: lang === 'en' ? ann.titleEn : ann.titleRw,
          message: lang === 'en' ? ann.bodyEn : ann.bodyRw,
          categoryLabel: 'Announcement',
          timestampMs: ts,
          timeLabel: formatRelativeTime(ts, lang),
          isRead: isDerivedItemRead(itemId, ts, ackState),
          severity: 'info',
          actionLabel: 'Manage notices',
          target: { kind: 'admin_section', section: 'communication' }
        });
      });

    items.sort((a, b) => {
      if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
      return b.timestampMs - a.timestampMs;
    });

    const staffTabs: NotificationFeedTab[] = [buildTabMeta('all', lang, items, true)];
    if (canPayments) staffTabs.push(buildTabMeta('payments', lang, items, true));
    if (canReviews) staffTabs.push(buildTabMeta('reviews', lang, items, true));
    if (canCourses) staffTabs.push(buildTabMeta('courses', lang, items, true));
    if (canSupport) staffTabs.push(buildTabMeta('support', lang, items, true));
    staffTabs.push(buildTabMeta('system', lang, items, true));

    return {
      tabs: staffTabs,
      items,
      totalUnread: items.filter((i) => !i.isRead).length,
      unreadFirestoreIds
    };
  }

  // 4. LEARNER FEATURE-BASED SIGNALS (COURSES, FEEDBACK, SUPPORT REPLIES, ANNOUNCEMENTS)
  // Support replies from staff
  const ticketTitleById = new Map<string, string>();
  supportTickets.forEach((t) => ticketTitleById.set(t.id, t.subject));

  const staffReplies = ticketMessages
    .filter((m) => m.senderRole === 'staff')
    .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt))
    .slice(0, 6);

  staffReplies.forEach((reply) => {
    const ts = toTimestampMs(reply.createdAt);
    const subj = ticketTitleById.get(reply.ticketId) || (lang === 'en' ? 'Support Ticket' : 'Ikibazo');
    const alreadyHasFirestoreNotif = sortedNotifs.some(
      (n) =>
        (n.category === 'support' || n.title.toLowerCase().includes('support ticket')) &&
        Math.abs(toTimestampMs(n.createdAt) - ts) < 120_000
    );
    if (alreadyHasFirestoreNotif) return;

    const itemId = `lrn_reply_${reply.id}`;
    items.push({
      id: itemId,
      tab: 'support',
      title: lang === 'en' ? `Reply from ${reply.senderName}: ${subj}` : `Igisubizo kuri: ${subj}`,
      message: reply.message,
      categoryLabel: lang === 'en' ? 'Support Reply' : 'Igisubizo cy’Ubufasha',
      timestampMs: ts,
      timeLabel: formatRelativeTime(ts, lang),
      isRead: isDerivedItemRead(itemId, ts, ackState),
      actionLabel: lang === 'en' ? 'Open support' : 'Reba ubufasha',
      target: { kind: 'learner_tab', tab: 'support' }
    });
  });

  // Graded projects & issued certificates (if not duplicated by recent firestore notification)
  submissions
    .filter((s) => s.status === 'approved' || s.status === 'needs_revision')
    .slice(0, 4)
    .forEach((sub) => {
      const ts = toTimestampMs(sub.updatedAt) || toTimestampMs(sub.createdAt);
      const alreadyNotified = sortedNotifs.some(
        (n) => n.category === 'assessment' && Math.abs(toTimestampMs(n.createdAt) - ts) < 120_000
      );
      if (alreadyNotified) return;
      const itemId = `lrn_sub_${sub.id}_${sub.status}`;
      items.push({
        id: itemId,
        tab: 'feedback',
        title:
          sub.status === 'approved'
            ? lang === 'en'
              ? `Project approved: ${sub.title}`
              : `Umushinga wemewe: ${sub.title}`
            : lang === 'en'
              ? `Revision requested: ${sub.title}`
              : `Umushinga ukeneye kunozwa: ${sub.title}`,
        message:
          sub.reviewerFeedback ||
          (typeof sub.score === 'number'
            ? lang === 'en'
              ? `Rubric score: ${sub.score}/100`
              : `Amanota: ${sub.score}/100`
            : lang === 'en'
              ? 'Open Projects to review your feedback.'
              : 'Fungura Imishinga urebe ibisubizo.'),
        categoryLabel: lang === 'en' ? 'Project Review' : 'Isuzuma ry’Umushinga',
        timestampMs: ts,
        timeLabel: formatRelativeTime(ts, lang),
        isRead: isDerivedItemRead(itemId, ts, ackState),
        actionLabel: lang === 'en' ? 'View review' : 'Reba isuzuma',
        target: { kind: 'learner_tab', tab: 'projects' }
      });
    });

  certificates
    .filter((c) => c.status === 'valid')
    .slice(0, 3)
    .forEach((cert) => {
      const ts = toTimestampMs(cert.issuedAt);
      const alreadyNotified = sortedNotifs.some(
        (n) => n.category === 'certificate' && Math.abs(toTimestampMs(n.createdAt) - ts) < 120_000
      );
      if (alreadyNotified) return;
      const itemId = `lrn_cert_${cert.id}`;
      items.push({
        id: itemId,
        tab: 'feedback',
        title: lang === 'en' ? `Certificate issued: ${cert.courseTitle}` : `Impamyabumenyi: ${cert.courseTitle}`,
        message: `${lang === 'en' ? 'Verification ID' : 'Nimero'}: ${cert.id}`,
        categoryLabel: lang === 'en' ? 'Certificate' : 'Impamyabumenyi',
        timestampMs: ts,
        timeLabel: formatRelativeTime(ts, lang),
        isRead: isDerivedItemRead(itemId, ts, ackState),
        actionLabel: lang === 'en' ? 'View certificate' : 'Reba impamyabumenyi',
        target: { kind: 'learner_tab', tab: 'certificates' }
      });
    });

  // Active/enrolling cohorts linked to the learner's enrollments
  const myCourseIds = new Set(enrollments.map((e) => e.courseId));
  const myCohortIds = new Set(enrollments.map((e) => e.cohortId).filter(Boolean));
  cohorts
    .filter(
      (ch) =>
        (myCohortIds.has(ch.id) || myCourseIds.has(ch.courseId)) &&
        (ch.status === 'enrolling' || ch.status === 'active')
    )
    .slice(0, 3)
    .forEach((ch) => {
      const ts = toTimestampMs(ch.updatedAt) || Date.parse(ch.startDate || '') || 0;
      const itemId = `lrn_coh_${ch.id}`;
      items.push({
        id: itemId,
        tab: 'courses',
        title: lang === 'en' ? `Cohort schedule: ${ch.name}` : `Gahunda y’itsinda: ${ch.name}`,
        message: `${ch.code} · ${ch.startDate} → ${ch.endDate}`,
        categoryLabel: lang === 'en' ? 'Cohort' : 'Itsinda',
        timestampMs: ts,
        timeLabel: ch.startDate || formatRelativeTime(ts, lang),
        isRead: isDerivedItemRead(itemId, ts, ackState, false),
        actionLabel: lang === 'en' ? 'Go to course' : 'Fungura isomo',
        target: { kind: 'course', courseId: ch.courseId }
      });
    });

  // Published announcements for learners
  announcements
    .filter((a) => a.isPublished && (a.audience === 'all' || a.audience === 'learners'))
    .forEach((ann) => {
      const ts = toTimestampMs(ann.createdAt);
      const itemId = `lrn_ann_${ann.id}`;
      items.push({
        id: itemId,
        tab: 'announcements',
        title: lang === 'en' ? ann.titleEn : ann.titleRw,
        message: lang === 'en' ? ann.bodyEn : ann.bodyRw,
        categoryLabel: lang === 'en' ? 'Announcement' : 'Itangazo',
        timestampMs: ts,
        timeLabel: formatRelativeTime(ts, lang),
        isRead: isDerivedItemRead(itemId, ts, ackState),
        actionLabel: lang === 'en' ? 'Open updates' : 'Reba amakuru',
        target: { kind: 'learner_tab', tab: 'notifications' }
      });
    });

  items.sort((a, b) => {
    if (a.isRead !== b.isRead) return a.isRead ? 1 : -1;
    return b.timestampMs - a.timestampMs;
  });

  const learnerTabs: NotificationFeedTab[] = [
    buildTabMeta('all', lang, items, false),
    buildTabMeta('courses', lang, items, false),
    buildTabMeta('feedback', lang, items, false),
    buildTabMeta('payments', lang, items, false),
    buildTabMeta('support', lang, items, false),
    buildTabMeta('announcements', lang, items, false)
  ];

  return {
    tabs: learnerTabs,
    items,
    totalUnread: items.filter((i) => !i.isRead).length,
    unreadFirestoreIds
  };
}

function buildTabMeta(
  id: NotificationSectionId,
  lang: Language,
  items: NotificationFeedItem[],
  isStaff: boolean
): NotificationFeedTab {
  const matching = id === 'all' ? items : items.filter((i) => i.tab === id);
  const unreadCount = matching.filter((i) => !i.isRead).length;

  const labels: Record<NotificationSectionId, { en: string; rw: string }> = {
    all: { en: 'All', rw: 'Byose' },
    courses: { en: isStaff ? 'Courses' : 'Courses', rw: 'Amasomo' },
    feedback: { en: 'Feedback', rw: 'Ibisubizo' },
    reviews: { en: 'Reviews', rw: 'Isuzuma' },
    payments: { en: 'Payments', rw: 'Ubwishyu' },
    support: { en: 'Support', rw: 'Ubufasha' },
    announcements: { en: 'Announcements', rw: 'Amatangazo' },
    system: { en: 'System', rw: 'Sisitemu' }
  };

  const emptyText: Record<NotificationSectionId, { en: string; rw: string; hintEn: string; hintRw: string }> = {
    all: {
      en: 'You have no new notifications.',
      rw: 'Nta menyesha mashya uhari.',
      hintEn: 'Updates across courses, payments, reviews, and support appear here.',
      hintRw: 'Amakuru ku masomo, ubwishyu, isuzuma, n’ubufasha azajya aboneka hano.'
    },
    courses: {
      en: isStaff ? 'You have no new course updates.' : 'You have no new course updates.',
      rw: 'Nta makuru mashya ku masomo.',
      hintEn: isStaff
        ? 'Pending enrollments and workshop RSVPs appear here.'
        : 'Enrollments, scheduled lesson releases, and cohort updates appear here.',
      hintRw: 'Kwiyandikisha, amasomo afunguwe, n’amatsinda bizagaragara hano.'
    },
    feedback: {
      en: 'You have no new project feedback.',
      rw: 'Nta bisubizo bishya by’isuzuma.',
      hintEn: 'Rubric evaluations, quiz results, and certificates appear here.',
      hintRw: 'Amanota y’imishinga n’impamyabumenyi bizagaragara hano.'
    },
    reviews: {
      en: 'You have no pending project reviews.',
      rw: 'Nta mishinga itegereje gusuzumwa.',
      hintEn: 'Submitted learner capstones awaiting grading appear here.',
      hintRw: 'Imishinga y’abanyeshuri itegereje amanota izagaragara hano.'
    },
    payments: {
      en: isStaff ? 'You have no new payment alerts.' : 'You have no new payment updates.',
      rw: 'Nta makuru mashya ku bwishyu.',
      hintEn: isStaff
        ? 'Pending Mobile Money payments, failed transactions, and payout requests appear here.'
        : 'MTN MoMo, Airtel Money approvals, and referral payouts appear here.',
      hintRw: 'Ibikorwa bya MTN MoMo, Airtel Money, n’ibihembo bizagaragara hano.'
    },
    support: {
      en: isStaff ? 'You have no open support updates.' : 'You have no new support replies.',
      rw: 'Nta butumwa bushya bw’ubufasha.',
      hintEn: isStaff
        ? 'Open support tickets and public waitlist inquiries appear here.'
        : 'Replies from the AI Education Rwanda support team appear here.',
      hintRw: 'Ibisubizo by’ubufasha n’ibibazo bizagaragara hano.'
    },
    announcements: {
      en: 'You have no new announcements.',
      rw: 'Nta matangazo mashya ahari.',
      hintEn: 'Platform-wide broadcasts and new programme launches appear here.',
      hintRw: 'Amatangazo rusange y’urubuga azagaragara hano.'
    },
    system: {
      en: 'You have no new system updates.',
      rw: 'Nta makuru mashya ya sisitemu.',
      hintEn: 'Integration checks and staff broadcasts appear here.',
      hintRw: 'Imikorere ya sisitemu n’amatangazo y’abakozi bizagaragara hano.'
    }
  };

  return {
    id,
    label: labels[id][lang],
    unreadCount,
    totalCount: matching.length,
    emptyHeadline: emptyText[id][lang],
    emptyHint: lang === 'en' ? emptyText[id].hintEn : emptyText[id].hintRw
  };
}
