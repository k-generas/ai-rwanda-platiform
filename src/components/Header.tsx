import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  FolderKanban,
  Globe,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  User as UserIcon,
  X
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import type {
  Announcement,
  Certificate,
  Cohort,
  Course,
  Enrollment,
  Language,
  NotificationRecord,
  PageRoute,
  ProgrammeRecord,
  ProjectSubmission,
  SeoArticle,
  StaffRole,
  SupportTicket,
  TicketMessage
} from '../types';
import { COURSES, PRACTICAL_PROJECTS, UI_COPY, WORKSHOP_EVENTS } from '../data/curriculum';
import { LESSONS_28 } from '../data/lessons28';
import { DEFAULT_ACCESS, ROLE_DISPLAY, type ResolvedAccess } from '../lib/permissions';
import {
  acknowledgeAllNotifications,
  acknowledgeNotificationItem,
  buildNotificationFeed,
  readNotificationAckState,
  type NotificationActionTarget,
  type NotificationAckState,
  type NotificationFeedItem,
  type StaffSignalSnapshot
} from '../lib/notificationFeed';
import { BrandLogoMark } from './BrandVisuals';
import { NotificationCenterPopover } from './NotificationCenterPopover';

interface HeaderProps {
  currentRoute: PageRoute;
  lang: Language;
  user: User | null;
  staffRole: StaffRole;
  access?: ResolvedAccess;
  mobileOpen: boolean;
  desktopSidebarHidden?: boolean;
  courses?: Course[];
  programmes?: ProgrammeRecord[];
  cohorts?: Cohort[];
  enrollments?: Enrollment[];
  submissions?: ProjectSubmission[];
  certificates?: Certificate[];
  supportTickets?: SupportTicket[];
  ticketMessages?: TicketMessage[];
  notifications?: NotificationRecord[];
  announcements?: Announcement[];
  articles?: SeoArticle[];
  staffSignals?: StaffSignalSnapshot | null;
  onToggleMobile: () => void;
  onToggleDesktopSidebar?: () => void;
  onChangeLang: (lang: Language) => void;
  onNavigate: (route: PageRoute) => void;
  onSelectCourse?: (courseId: string) => void;
  onOpenLesson?: (courseId: string, day: number) => void;
  onOpenGuide?: (slug: string, articleLang?: Language) => void;
  onNotificationTarget?: (target: NotificationActionTarget) => void;
  onRefreshNotifications?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

interface SearchHit {
  id: string;
  kind: 'course' | 'lesson' | 'event' | 'project' | 'guide';
  title: string;
  meta: string;
  action: () => void;
}

export function Header({
  lang,
  user,
  staffRole,
  access,
  mobileOpen,
  desktopSidebarHidden = false,
  courses = [],
  programmes = [],
  cohorts = [],
  enrollments = [],
  submissions = [],
  certificates = [],
  supportTickets = [],
  ticketMessages = [],
  notifications = [],
  announcements = [],
  articles = [],
  staffSignals = null,
  onToggleMobile,
  onToggleDesktopSidebar,
  onChangeLang,
  onNavigate,
  onSelectCourse,
  onOpenLesson,
  onOpenGuide,
  onNotificationTarget,
  onRefreshNotifications,
  onSignIn,
  onSignOut
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [ackState, setAckState] = useState<NotificationAckState>(() =>
    readNotificationAckState(user?.uid)
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const resolvedAccess: ResolvedAccess = access ?? {
    ...DEFAULT_ACCESS,
    role: staffRole,
    isStaff: staffRole !== 'learner',
    isAdmin: staffRole === 'superadmin' || staffRole === 'admin',
    isSuperadmin: staffRole === 'superadmin'
  };
  const isStaff = resolvedAccess.isStaff;
  const workspaceRoute: PageRoute = isStaff ? 'admin' : 'dashboard';
  const workspaceLabel =
    staffRole === 'superadmin'
      ? UI_COPY.nav.founderControl[lang]
      : isStaff
        ? UI_COPY.nav.staffConsole[lang]
        : UI_COPY.nav.dashboard[lang];

  useEffect(() => {
    setAckState(readNotificationAckState(user?.uid));
  }, [user?.uid]);

  const notificationFeed = useMemo(
    () =>
      buildNotificationFeed({
        lang,
        user,
        access: resolvedAccess,
        notifications,
        announcements,
        courses,
        programmes,
        cohorts,
        enrollments,
        submissions,
        certificates,
        supportTickets,
        ticketMessages,
        staffSignals,
        ackState
      }),
    [
      lang,
      user,
      resolvedAccess,
      notifications,
      announcements,
      courses,
      programmes,
      cohorts,
      enrollments,
      submissions,
      certificates,
      supportTickets,
      ticketMessages,
      staffSignals,
      ackState
    ]
  );

  const unreadCount = notificationFeed.totalUnread;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (desktopSearchRef.current && !desktopSearchRef.current.contains(e.target as Node)) {
        if (window.innerWidth >= 1024) {
          setSearchOpen(false);
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setNotifOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const handleMarkFeedItemRead = async (item: NotificationFeedItem) => {
    if (!user) return;
    setMarkingId(item.id);
    try {
      if (item.firestoreNotifId) {
        await updateDoc(doc(db, 'notifications', item.firestoreNotifId), { isRead: true });
        onRefreshNotifications?.();
      } else {
        setAckState(acknowledgeNotificationItem(user.uid, item.id));
      }
    } catch {
      // Fallback to local acknowledgment if offline
      setAckState(acknowledgeNotificationItem(user.uid, item.id));
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllFeedRead = async () => {
    if (!user) return;
    setMarkingAll(true);
    try {
      const unreadIds = notificationFeed.unreadFirestoreIds;
      if (unreadIds.length > 0) {
        for (let i = 0; i < unreadIds.length; i += 400) {
          const batch = writeBatch(db);
          unreadIds.slice(i, i + 400).forEach((id) => {
            batch.update(doc(db, 'notifications', id), { isRead: true });
          });
          await batch.commit();
        }
        onRefreshNotifications?.();
      }
      setAckState(acknowledgeAllNotifications(user.uid, Date.now()));
    } catch {
      setAckState(acknowledgeAllNotifications(user.uid, Date.now()));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleSelectFeedTarget = (target: NotificationActionTarget) => {
    setNotifOpen(false);
    if (onNotificationTarget) {
      onNotificationTarget(target);
      return;
    }
    if (target.kind === 'course') {
      if (onSelectCourse) onSelectCourse(target.courseId);
      else onNavigate('courses');
    } else if (target.kind === 'route') {
      onNavigate(target.route);
    } else if (target.kind === 'admin_section') {
      onNavigate('admin');
    } else if (target.kind === 'learner_tab') {
      onNavigate('dashboard');
    } else if (target.kind === 'sign_in') {
      onSignIn();
    }
  };

  const searchHits = useMemo<SearchHit[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const courseList = courses.length > 0 ? courses : COURSES;
    const hits: SearchHit[] = [];

    courseList.forEach((c) => {
      const title = c.title[lang];
      const sub = c.subtitle[lang];
      if (!q || title.toLowerCase().includes(q) || sub.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
        hits.push({
          id: `course-${c.id}`,
          kind: 'course',
          title,
          meta: `${c.code} · ${c.durationDays} ${lang === 'en' ? 'Days' : 'Iminsi'}`,
          action: () => {
            if (onSelectCourse) onSelectCourse(c.id);
            else onNavigate('courses');
          }
        });
      }
    });

    if (q) {
      LESSONS_28.forEach((l) => {
        const title = l.title[lang];
        if (
          title.toLowerCase().includes(q) ||
          `day ${l.dayNumber}`.includes(q) ||
          l.introduction[lang].toLowerCase().includes(q)
        ) {
          hits.push({
            id: `lesson-${l.dayNumber}`,
            kind: 'lesson',
            title: `Day ${l.dayNumber}: ${title}`,
            meta: l.isSample
              ? lang === 'en'
                ? 'Free Sample · 28-Day Challenge'
                : 'Isomo ry’ubuntu'
              : lang === 'en'
                ? `Week ${l.weekNumber} · 28-Day Challenge`
                : `Icyumweru ${l.weekNumber}`,
            action: () => {
              if (onOpenLesson) onOpenLesson('challenge-28', l.dayNumber);
              else onNavigate('courses');
            }
          });
        }
      });
    }

    const evtItems =
      programmes.length > 0
        ? programmes
            .filter((p) => p.status !== 'draft')
            .map((p) => ({
              id: p.id,
              title: lang === 'en' ? p.titleEn : p.titleRw,
              meta: `${p.dateLabel} · ${lang === 'en' ? p.locationEn : p.locationRw}`
            }))
        : WORKSHOP_EVENTS.map((w) => ({
            id: w.id,
            title: w.title[lang],
            meta: `${w.dateLabel} · ${w.location[lang]}`
          }));

    evtItems.forEach((evt) => {
      if (!q || evt.title.toLowerCase().includes(q) || evt.meta.toLowerCase().includes(q)) {
        hits.push({
          id: `evt-${evt.id}`,
          kind: 'event',
          title: evt.title,
          meta: evt.meta,
          action: () => onNavigate('events')
        });
      }
    });

    articles
      .filter((a) => a.status === 'published' && !a.noIndex)
      .forEach((a) => {
        if (
          !q ||
          a.title.toLowerCase().includes(q) ||
          a.excerpt.toLowerCase().includes(q) ||
          (a.keywords || '').toLowerCase().includes(q)
        ) {
          hits.push({
            id: `guide-${a.id}`,
            kind: 'guide',
            title: a.title,
            meta: `${a.language === 'rw' ? 'Kinyarwanda' : 'English'} · ${lang === 'en' ? 'Practical Guide' : 'Inyandiko Ngiro'}`,
            action: () => {
              if (onOpenGuide) onOpenGuide(a.slug, a.language);
              else onNavigate('guides');
            }
          });
        }
      });

    PRACTICAL_PROJECTS.forEach((p) => {
      const title = p.title[lang];
      if (!q || title.toLowerCase().includes(q) || p.summary[lang].toLowerCase().includes(q)) {
        hits.push({
          id: `proj-${p.key}`,
          kind: 'project',
          title: `${p.number}. ${title}`,
          meta: p.tools.join(' · '),
          action: () => onNavigate('projects')
        });
      }
    });

    return hits.slice(0, 8);
  }, [searchQuery, courses, programmes, articles, lang, onSelectCourse, onOpenLesson, onOpenGuide, onNavigate]);

  const initials = (user?.displayName || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-black/[0.08]">
        <div className="w-full px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-1.5 sm:gap-4">
          {/* Left: Brand Logo + Wordmark + Desktop Side Menu Toggle */}
          <div className="min-w-0 flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-w-0 inline-flex items-center gap-2 sm:gap-2.5 text-[15px] min-[400px]:text-[17px] sm:text-[20px] font-display font-extrabold tracking-[-0.025em] text-[#14191F] hover:opacity-85 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#009ADE]"
            >
              <BrandLogoMark className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" />
              <span className="truncate whitespace-nowrap">
                AI Education <span className="text-[#007A38]">Rwanda</span>
              </span>
            </button>

            {onToggleDesktopSidebar && (
              <button
                type="button"
                onClick={onToggleDesktopSidebar}
                aria-label={
                  desktopSidebarHidden
                    ? lang === 'en'
                      ? 'Show side navigation'
                      : 'Erekana urutonde rw’ibumoso'
                    : lang === 'en'
                      ? 'Hide side navigation'
                      : 'Hisha urutonde rw’ibumoso'
                }
                title={
                  desktopSidebarHidden
                    ? lang === 'en'
                      ? 'Show side menu'
                      : 'Erekana urutonde'
                    : lang === 'en'
                      ? 'Hide side menu'
                      : 'Hisha urutonde'
                }
                aria-expanded={!desktopSidebarHidden}
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-xl border border-black/[0.1] bg-white hover:bg-[#EEF2F6] text-[#4B5563] hover:text-[#14191F] transition-colors shrink-0 shadow-2xs"
              >
                {desktopSidebarHidden ? (
                  <PanelLeftOpen className="w-[18px] h-[18px]" />
                ) : (
                  <PanelLeftClose className="w-[18px] h-[18px]" />
                )}
              </button>
            )}
          </div>

          {/* Right: Search + Notification Bell + Circular Profile / Sign In + Mobile/Tablet Menu */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            {/* Desktop Inline Search Bar */}
            <div className="hidden lg:block relative" ref={desktopSearchRef}>
              <div className="relative w-64 xl:w-72">
                <Search className="w-4 h-4 text-[#5D5D66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={lang === 'en' ? 'Search courses, events...' : 'Shakisha amasomo...'}
                  aria-label={lang === 'en' ? 'Search platform' : 'Shakisha'}
                  className="w-full pl-10 pr-4 py-2 text-[14px] bg-[#EEF2F6] hover:bg-[#E4EAF1] focus:bg-white border border-transparent focus:border-[#009ADE] rounded-lg text-[#14191F] placeholder:text-[#5D5D66] focus:outline-none transition-colors"
                />
              </div>

              {searchOpen && (
                <div className="absolute right-0 top-12 w-96 bg-white border border-black/10 rounded-2xl shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-black/[0.06]">
                    <span className="text-xs font-semibold text-[#5D5D66] uppercase tracking-wide">
                      {searchQuery.trim()
                        ? lang === 'en'
                          ? 'Matching Results'
                          : 'Ibisubizo bibonetse'
                        : lang === 'en'
                          ? 'Quick Jump'
                          : 'Aho wanyura vuba'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="text-xs text-[#5D5D66] hover:text-[#14191F]"
                    >
                      {lang === 'en' ? 'Close' : 'Funga'}
                    </button>
                  </div>
                  {searchHits.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-[#5D5D66]">
                      {lang === 'en'
                        ? 'No matching courses, lessons, or events.'
                        : 'Nta bisubizo bibonetse.'}
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-80 overflow-y-auto">
                      {searchHits.map((hit) => (
                        <button
                          key={hit.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            hit.action();
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-[#F4F7FA] transition-colors flex items-start gap-3"
                        >
                          <span className="mt-0.5 text-[#007A38] shrink-0">
                            {hit.kind === 'event' ? (
                              <Calendar className="w-4 h-4" />
                            ) : hit.kind === 'project' ? (
                              <FolderKanban className="w-4 h-4" />
                            ) : (
                              <BookOpen className="w-4 h-4" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[15px] font-semibold text-[#14191F] truncate">
                              {hit.title}
                            </span>
                            <span className="block text-sm text-[#5D5D66] truncate">{hit.meta}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile & Tablet Search Icon Button */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={lang === 'en' ? 'Open search' : 'Shakisha'}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full text-[#4B4B55] hover:bg-[#EEF2F6] transition-colors shrink-0"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Notification Bell (Right beside Search & Profile across all screen sizes) */}
            <div className="relative shrink-0" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setMenuOpen(false);
                }}
                aria-expanded={notifOpen}
                aria-label={lang === 'en' ? 'Notifications' : 'Imenyesha'}
                className="relative inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full text-[#4B4B55] hover:bg-[#EEF2F6] transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#007A38] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <NotificationCenterPopover
                  lang={lang}
                  user={user}
                  roleSubtitle={
                    user
                      ? isStaff
                        ? `${ROLE_DISPLAY[resolvedAccess.role][lang]} · ${lang === 'en' ? 'System Alerts' : 'Imenyesha z’Ubuyobozi'}`
                        : lang === 'en'
                          ? 'Learner Updates'
                          : 'Amakuru y’Umunyeshuri'
                      : ''
                  }
                  workspaceLabel={workspaceLabel}
                  tabs={notificationFeed.tabs}
                  items={notificationFeed.items}
                  totalUnread={unreadCount}
                  markingAll={markingAll}
                  markingId={markingId}
                  onMarkItemRead={handleMarkFeedItemRead}
                  onMarkAllRead={handleMarkAllFeedRead}
                  onSelectTarget={handleSelectFeedTarget}
                  onOpenWorkspaceUpdates={() => {
                    setNotifOpen(false);
                    if (onNotificationTarget) {
                      onNotificationTarget(
                        isStaff
                          ? { kind: 'admin_section', section: 'alerts' }
                          : { kind: 'learner_tab', tab: 'notifications' }
                      );
                    } else {
                      onNavigate(workspaceRoute);
                    }
                  }}
                  onSignIn={() => {
                    setNotifOpen(false);
                    onSignIn();
                  }}
                  onClose={() => setNotifOpen(false)}
                />
              )}
            </div>

            {/* Profile Circle / Sign In Zone */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0" ref={menuRef}>
              {!user ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-4 py-1.5 sm:py-2 text-[13px] sm:text-[15px] font-medium lg:font-semibold text-[#14191F] lg:text-white bg-transparent lg:bg-[#007A38] hover:text-[#007A38] lg:hover:text-white lg:hover:bg-[#005727] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007A38]"
                >
                  <span>{UI_COPY.nav.signIn[lang]}</span>
                </button>
              ) : (
                <div className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen((prev) => !prev);
                      setNotifOpen(false);
                    }}
                    aria-expanded={menuOpen}
                    aria-label="Account menu"
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-black/15 hover:border-[#007A38] bg-[#EEF2F6] text-[#14191F] flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007A38]"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Profile avatar'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs sm:text-sm font-semibold">
                        {initials || <UserIcon className="w-4 h-4" />}
                      </span>
                    )}
                  </button>

                  {menuOpen && (
                    <div className="fixed sm:absolute right-3 sm:right-0 top-[70px] sm:top-12 w-[calc(100vw-1.5rem)] max-w-[320px] sm:w-80 bg-white border border-black/10 rounded-2xl shadow-xl p-3.5 z-50 max-h-[82vh] overflow-y-auto">
                      <div className="flex items-center gap-3 px-2 py-2.5 border-b border-black/[0.08] mb-2">
                        <div className="w-11 h-11 rounded-full overflow-hidden bg-[#EEF2F6] border border-black/10 flex items-center justify-center text-sm font-bold text-[#14191F] shrink-0">
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt={user.displayName || 'Profile avatar'}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            initials || <UserIcon className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-bold text-[#14191F] truncate">
                            {user.displayName || 'Learner'}
                          </p>
                          <p className="text-sm text-[#5D5D66] truncate">
                            {staffRole === 'superadmin'
                              ? 'Founder · Superadmin'
                              : isStaff
                                ? `Staff · ${staffRole}`
                                : 'Learner'}
                          </p>
                          <p className="text-sm text-[#5D5D66] truncate">{user.email}</p>
                        </div>
                      </div>

                      <div className="space-y-1 text-[15px]">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate(workspaceRoute);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[#14191F] hover:bg-[#F4F7FA] font-medium"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#007A38]" />
                          <span>{workspaceLabel}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate('events');
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[#14191F] hover:bg-[#F4F7FA]"
                        >
                          <Calendar className="w-4 h-4 text-[#5D5D66]" />
                          <span>{lang === 'en' ? 'My schedule & events' : 'Gahunda y’ibiganiro'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate('courses');
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[#14191F] hover:bg-[#F4F7FA]"
                        >
                          <BookOpen className="w-4 h-4 text-[#5D5D66]" />
                          <span>{lang === 'en' ? 'My courses' : 'Amasomo yanjye'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onNavigate('verify');
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[#14191F] hover:bg-[#F4F7FA]"
                        >
                          <Award className="w-4 h-4 text-[#5D5D66]" />
                          <span>{lang === 'en' ? 'My certificates' : 'Impamyabumenyi zanjye'}</span>
                        </button>

                        <div className="my-1.5 border-t border-black/[0.06]" />

                        <button
                          type="button"
                          onClick={() => {
                            onChangeLang(lang === 'en' ? 'rw' : 'en');
                            setMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-[#14191F] hover:bg-[#F4F7FA]"
                        >
                          <span className="inline-flex items-center gap-3">
                            <Globe className="w-4 h-4 text-[#5D5D66]" />
                            <span>{lang === 'en' ? 'Language' : 'Ururimi'}</span>
                          </span>
                          <span className="text-xs font-mono text-[#007A38]">
                            {lang === 'en' ? 'EN → RW' : 'RW → EN'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSignOut();
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{UI_COPY.nav.signOut[lang]}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile & Tablet Far-Right Menu Toggle */}
            <button
              type="button"
              onClick={onToggleMobile}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className={`lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-lg transition-colors shrink-0 ${
                mobileOpen
                  ? 'bg-[#EEF2F6] text-[#14191F] hover:bg-[#E5E7EB]'
                  : 'bg-[#007A38] text-white hover:bg-[#005727]'
              }`}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Responsive Search Modal */}
      {searchOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/45 flex items-start justify-center p-3 sm:p-6 pt-16 sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Search platform"
        >
          <div className="bg-white border border-black/10 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden max-h-[80dvh] flex flex-col">
            <div className="p-4 border-b border-black/[0.08] flex items-center gap-3">
              <Search className="w-5 h-5 text-[#5D5D66] shrink-0" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'en' ? 'Search courses, 28 days, events...' : 'Shakisha amasomo n’ibiganiro...'
                }
                className="flex-1 text-base text-[#14191F] placeholder:text-[#5D5D66] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 rounded-lg text-[#5D5D66] hover:bg-[#EEF2F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-1">
              {searchHits.length === 0 ? (
                <p className="py-8 text-center text-[15px] text-[#5D5D66]">
                  {lang === 'en'
                    ? 'No matching courses, lessons, or events.'
                    : 'Nta bisubizo bibonetse.'}
                </p>
              ) : (
                searchHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      hit.action();
                    }}
                    className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-[#F4F7FA] transition-colors flex items-start gap-3"
                  >
                    <span className="mt-0.5 text-[#007A38] shrink-0">
                      {hit.kind === 'event' ? (
                        <Calendar className="w-5 h-5" />
                      ) : hit.kind === 'project' ? (
                        <FolderKanban className="w-5 h-5" />
                      ) : (
                        <BookOpen className="w-5 h-5" />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[16px] font-semibold text-[#14191F]">
                        {hit.title}
                      </span>
                      <span className="block text-sm text-[#5D5D66] mt-0.5">{hit.meta}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
