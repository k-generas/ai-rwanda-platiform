import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Compass,
  CreditCard,
  Download,
  FolderKanban,
  Gift,
  GraduationCap,
  HeartHandshake,
  Home,
  Info,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  LogIn,
  LogOut,
  Play,
  ShieldCheck,
  Store,
  User as UserIcon,
  X,
  Zap
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Enrollment, Language, PageRoute, UserProfile } from '../types';
import type { ResolvedAccess } from '../lib/permissions';
import type { ControlSectionId } from './control/ControlCenterTypes';

export type LearnerTabKey =
  | 'courses'
  | 'quizzes'
  | 'projects'
  | 'certificates'
  | 'referrals'
  | 'notifications'
  | 'support'
  | 'settings';

interface MobileBottomNavProps {
  currentRoute: PageRoute;
  lang: Language;
  user: User | null;
  profile: UserProfile | null;
  access: ResolvedAccess;
  enrollments: Enrollment[];
  learnerTab: LearnerTabKey;
  hideFloatingTriggers?: boolean;
  onChangeLang: (lang: Language) => void;
  onNavigate: (route: PageRoute) => void;
  onNavigateLearnerTab: (tab: LearnerTabKey) => void;
  onNavigateAdminSection: (section: ControlSectionId) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenLesson: (courseId: string, day: number) => void;
  onSelectTrack: (category: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

interface QuickActionItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
  onClick: () => void;
}

interface MoreGridTool {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  onClick: () => void;
}

export function MobileBottomNav({
  currentRoute,
  lang,
  user,
  profile,
  access,
  enrollments,
  learnerTab,
  hideFloatingTriggers = false,
  onChangeLang,
  onNavigate,
  onNavigateLearnerTab,
  onNavigateAdminSection,
  onSelectCourse,
  onOpenLesson,
  onSelectTrack,
  onSignIn,
  onSignOut
}: MobileBottomNavProps) {
  const [quickOpen, setQuickOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeEnrollment = enrollments.find((e) => e.status === 'active');

  const quickActions: QuickActionItem[] = !user
    ? [
        {
          id: 'qa-sample',
          label: lang === 'en' ? 'Read Day 1 Free Sample' : 'Soma Umunsi wa 1 ku Ubuntu',
          icon: BookOpen,
          iconColorClass: 'text-[#0D7A5F]',
          onClick: () => onOpenLesson('challenge-28', 1)
        },
        {
          id: 'qa-challenge',
          label: lang === 'en' ? 'Explore 28-Day Challenge' : 'Reba Iminsi 28',
          icon: Compass,
          iconColorClass: 'text-[#2563EB]',
          onClick: () => onSelectCourse('challenge-28')
        },
        {
          id: 'qa-verify',
          label: lang === 'en' ? 'Verify a Certificate' : 'Genzura Impamyabumenyi',
          icon: Award,
          iconColorClass: 'text-[#D97706]',
          onClick: () => onNavigate('verify')
        },
        {
          id: 'qa-signin',
          label: lang === 'en' ? 'Sign in / Create Account' : 'Injira / Fungura Konti',
          icon: LogIn,
          iconColorClass: 'text-[#0D0D0F]',
          onClick: onSignIn
        }
      ]
    : access.isStaff
      ? [
          {
            id: 'qa-admin-courses',
            label: lang === 'en' ? 'Course Builder' : 'Kubaka Amasomo',
            icon: GraduationCap,
            iconColorClass: 'text-[#0D7A5F]',
            onClick: () => onNavigateAdminSection('courses')
          },
          {
            id: 'qa-admin-payments',
            label: lang === 'en' ? 'Verify Payments' : 'Emeza Ubwishyu',
            icon: CreditCard,
            iconColorClass: 'text-[#D97706]',
            onClick: () => onNavigateAdminSection('payments')
          },
          {
            id: 'qa-admin-reviews',
            label: lang === 'en' ? 'Review Projects' : 'Genzura Imishinga',
            icon: ClipboardCheck,
            iconColorClass: 'text-[#2563EB]',
            onClick: () => onNavigateAdminSection('reviews')
          },
          {
            id: 'qa-admin-certs',
            label: lang === 'en' ? 'Issue Certificates' : 'Tanga Impamyabumenyi',
            icon: Award,
            iconColorClass: 'text-[#0D0D0F]',
            onClick: () => onNavigateAdminSection('certificates')
          }
        ]
      : [
          {
            id: 'qa-resume',
            label: activeEnrollment
              ? lang === 'en'
                ? `Continue Day ${activeEnrollment.currentDay}`
                : `Komeza Umunsi wa ${activeEnrollment.currentDay}`
              : lang === 'en'
                ? 'Start 28-Day Challenge'
                : 'Tangira Iminsi 28',
            icon: Play,
            iconColorClass: 'text-[#0D7A5F]',
            onClick: () =>
              activeEnrollment
                ? onOpenLesson(activeEnrollment.courseId, activeEnrollment.currentDay || 1)
                : onSelectCourse('challenge-28')
          },
          {
            id: 'qa-cert-pdf',
            label: lang === 'en' ? 'Download Certificate PDF' : 'Kuraho PDF y’Impamyabumenyi',
            icon: Download,
            iconColorClass: 'text-[#0D7A5F]',
            onClick: () => onNavigateLearnerTab('settings')
          },
          {
            id: 'qa-project',
            label: lang === 'en' ? 'Submit Project' : 'Ohereza Umushinga',
            icon: FolderKanban,
            iconColorClass: 'text-[#2563EB]',
            onClick: () => onNavigateLearnerTab('projects')
          },
          {
            id: 'qa-refer',
            label: lang === 'en' ? 'Refer & Earn Rewards' : 'Tumira Inshuti Ubikeshe',
            icon: Gift,
            iconColorClass: 'text-[#0D7A5F]',
            onClick: () => onNavigateLearnerTab('referrals')
          },
          {
            id: 'qa-support',
            label: lang === 'en' ? 'Learner Support' : 'Ubufasha',
            icon: LifeBuoy,
            iconColorClass: 'text-[#D97706]',
            onClick: () => onNavigateLearnerTab('support')
          }
        ];

  const moreTools: MoreGridTool[] = [
    {
      id: 'more-home',
      label: lang === 'en' ? 'Home' : 'Ahabanza',
      icon: Home,
      active: currentRoute === 'home',
      onClick: () => onNavigate('home')
    },
    {
      id: 'more-courses',
      label: lang === 'en' ? 'All Courses' : 'Amasomo',
      icon: GraduationCap,
      active: currentRoute === 'courses' || currentRoute === 'course-detail',
      onClick: () => onNavigate('courses')
    },
    {
      id: 'more-events',
      label: lang === 'en' ? 'Events' : 'Ibiganiro',
      icon: Calendar,
      active: currentRoute === 'events',
      onClick: () => onNavigate('events')
    },
    {
      id: 'more-projects',
      label: lang === 'en' ? 'Projects' : 'Imishinga',
      icon: FolderKanban,
      active: currentRoute === 'projects',
      onClick: () => onNavigate('projects')
    },
    ...(user && !access.isStaff
      ? [
          {
            id: 'more-quizzes',
            label: lang === 'en' ? 'Assessments' : 'Amasuzuma',
            icon: ClipboardCheck,
            active: currentRoute === 'dashboard' && learnerTab === 'quizzes',
            onClick: () => onNavigateLearnerTab('quizzes')
          },
          {
            id: 'more-certs',
            label: lang === 'en' ? 'Certificates' : 'Impamyabumenyi',
            icon: Award,
            active: currentRoute === 'dashboard' && learnerTab === 'certificates',
            onClick: () => onNavigateLearnerTab('certificates')
          },
          {
            id: 'more-referrals',
            label: lang === 'en' ? 'Refer & Earn' : 'Tumira Inshuti',
            icon: Gift,
            active: currentRoute === 'dashboard' && learnerTab === 'referrals',
            onClick: () => onNavigateLearnerTab('referrals')
          },
          {
            id: 'more-support',
            label: lang === 'en' ? 'Support' : 'Ubufasha',
            icon: LifeBuoy,
            active: currentRoute === 'dashboard' && learnerTab === 'support',
            onClick: () => onNavigateLearnerTab('support')
          },
          {
            id: 'more-profile',
            label: lang === 'en' ? 'My Profile' : 'Umwirondoro',
            icon: UserIcon,
            active: currentRoute === 'dashboard' && learnerTab === 'settings',
            onClick: () => onNavigateLearnerTab('settings')
          }
        ]
      : user && access.isStaff
        ? [
            {
              id: 'more-admin-overview',
              label: lang === 'en' ? 'Overview' : 'Incamake',
              icon: ShieldCheck,
              active: currentRoute === 'admin',
              onClick: () => onNavigateAdminSection('overview')
            },
            {
              id: 'more-admin-payments',
              label: lang === 'en' ? 'Payments' : 'Ubwishyu',
              icon: CreditCard,
              onClick: () => onNavigateAdminSection('payments')
            },
            {
              id: 'more-admin-reviews',
              label: lang === 'en' ? 'Reviews' : 'Igenzura',
              icon: ClipboardCheck,
              onClick: () => onNavigateAdminSection('reviews')
            },
            {
              id: 'more-admin-support',
              label: lang === 'en' ? 'Support' : 'Ubufasha',
              icon: LifeBuoy,
              onClick: () => onNavigateAdminSection('support')
            }
          ]
        : [
            {
              id: 'more-edu',
              label: lang === 'en' ? 'Education' : 'Uburezi',
              icon: BookOpen,
              onClick: () => onSelectTrack('foundations')
            },
            {
              id: 'more-biz',
              label: lang === 'en' ? 'Businesses' : 'Ubucuruzi',
              icon: Store,
              onClick: () => onSelectTrack('automation')
            },
            {
              id: 'more-ngo',
              label: lang === 'en' ? 'Nonprofits' : 'Imiryango',
              icon: HeartHandshake,
              onClick: () => onSelectTrack('industry')
            },
            {
              id: 'more-org',
              label: lang === 'en' ? 'Organizations' : 'Ibigo',
              icon: Landmark,
              onClick: () => onSelectTrack('prompting')
            }
          ]),
    {
      id: 'more-about',
      label: lang === 'en' ? 'About & FAQ' : 'Ibyacu',
      icon: Info,
      active: currentRoute === 'about',
      onClick: () => onNavigate('about')
    },
    {
      id: 'more-sample',
      label: lang === 'en' ? 'Day 1 Sample' : 'Isomo rya 1',
      icon: Play,
      onClick: () => onOpenLesson('challenge-28', 1)
    }
  ];

  const bottomTabs: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    onClick: () => void;
  }> = !user
    ? [
        {
          id: 'tab-home',
          label: lang === 'en' ? 'Home' : 'Ahabanza',
          icon: Home,
          active: currentRoute === 'home',
          onClick: () => onNavigate('home')
        },
        {
          id: 'tab-courses',
          label: lang === 'en' ? 'Courses' : 'Amasomo',
          icon: GraduationCap,
          active: currentRoute === 'courses' || currentRoute === 'course-detail',
          onClick: () => onNavigate('courses')
        },
        {
          id: 'tab-events',
          label: lang === 'en' ? 'Events' : 'Ibiganiro',
          icon: Calendar,
          active: currentRoute === 'events',
          onClick: () => onNavigate('events')
        },
        {
          id: 'tab-more',
          label: lang === 'en' ? 'More' : 'Ibindi',
          icon: LayoutGrid,
          active: moreOpen,
          onClick: () => {
            setQuickOpen(false);
            setMoreOpen(true);
          }
        },
        {
          id: 'tab-signin',
          label: lang === 'en' ? 'Sign in' : 'Injira',
          icon: LogIn,
          active: false,
          onClick: () => {
            setQuickOpen(false);
            onSignIn();
          }
        }
      ]
    : access.isStaff
      ? [
          {
            id: 'tab-control',
            label: lang === 'en' ? 'Control' : 'Ubuyobozi',
            icon: ShieldCheck,
            active: currentRoute === 'admin',
            onClick: () => onNavigate('admin')
          },
          {
            id: 'tab-courses',
            label: lang === 'en' ? 'Courses' : 'Amasomo',
            icon: GraduationCap,
            active: currentRoute === 'courses' || currentRoute === 'course-detail',
            onClick: () => onNavigate('courses')
          },
          {
            id: 'tab-events',
            label: lang === 'en' ? 'Events' : 'Ibiganiro',
            icon: Calendar,
            active: currentRoute === 'events',
            onClick: () => onNavigate('events')
          },
          {
            id: 'tab-verify',
            label: lang === 'en' ? 'Verify' : 'Genzura',
            icon: Award,
            active: currentRoute === 'verify',
            onClick: () => onNavigate('verify')
          },
          {
            id: 'tab-more',
            label: lang === 'en' ? 'More' : 'Ibindi',
            icon: LayoutGrid,
            active: moreOpen,
            onClick: () => {
              setQuickOpen(false);
              setMoreOpen(true);
            }
          }
        ]
      : [
          {
            id: 'tab-home',
            label: lang === 'en' ? 'Home' : 'Ahabanza',
            icon: Home,
            active: currentRoute === 'home',
            onClick: () => onNavigate('home')
          },
          {
            id: 'tab-courses',
            label: lang === 'en' ? 'Courses' : 'Amasomo',
            icon: GraduationCap,
            active: currentRoute === 'courses' || currentRoute === 'course-detail',
            onClick: () => onNavigate('courses')
          },
          {
            id: 'tab-portal',
            label: lang === 'en' ? 'Portal' : 'Isomero',
            icon: LayoutDashboard,
            active: currentRoute === 'dashboard' && learnerTab !== 'settings',
            onClick: () => onNavigateLearnerTab('courses')
          },
          {
            id: 'tab-profile',
            label: lang === 'en' ? 'Profile' : 'Konti',
            icon: UserIcon,
            active: currentRoute === 'dashboard' && learnerTab === 'settings',
            onClick: () => onNavigateLearnerTab('settings')
          },
          {
            id: 'tab-more',
            label: lang === 'en' ? 'More' : 'Ibindi',
            icon: LayoutGrid,
            active: moreOpen,
            onClick: () => {
              setQuickOpen(false);
              setMoreOpen(true);
            }
          }
        ];

  return (
    <>
      {/* Backdrop when Quick Actions menu is expanded */}
      {quickOpen && !hideFloatingTriggers && !moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/15"
          aria-hidden="true"
          onClick={() => setQuickOpen(false)}
        />
      )}

      {/* Floating Quick Actions Trigger & Popover Menu (Matches mobile thumb-zone reference) */}
      {!hideFloatingTriggers && !moreOpen && (
        <div className="lg:hidden fixed right-4 bottom-20 z-40 flex flex-col items-end">
          {quickOpen && (
            <div
              role="menu"
              aria-label={lang === 'en' ? 'Quick Actions' : 'Ibikorwa byihuse'}
              className="mb-3 w-72 max-w-[calc(100vw-2rem)] bg-white border border-black/10 rounded-2xl shadow-2xl overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="w-full flex items-center justify-between px-4 py-3 border-b border-black/[0.06] text-sm font-medium text-[#5D5D66] hover:bg-[#FAFAFB]"
              >
                <span>{lang === 'en' ? 'Quick Actions' : 'Ibikorwa byihuse'}</span>
                <ChevronDown className="w-4 h-4" />
              </button>
              <div className="divide-y divide-black/[0.05]">
                {quickActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickOpen(false);
                        act.onClick();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#F7F8FA] transition-colors min-h-[48px]"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className={`w-5 h-5 shrink-0 ${act.iconColorClass}`} />
                        <span className="text-[15px] font-semibold text-[#0D0D0F] truncate">
                          {act.label}
                        </span>
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setQuickOpen((prev) => !prev)}
            aria-expanded={quickOpen}
            aria-label={lang === 'en' ? 'Quick Actions' : 'Ibikorwa byihuse'}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#0D7A5F] hover:bg-[#095945] active:scale-[0.98] text-white text-[15px] font-semibold shadow-[0_8px_24px_rgba(13,122,95,0.28)] min-h-[46px] transition-all"
          >
            <Zap className="w-4 h-4 fill-current shrink-0" />
            <span>{lang === 'en' ? 'Quick Actions' : 'Ibikorwa byihuse'}</span>
          </button>
        </div>
      )}

      {/* Fixed Bottom Mobile Tab Bar */}
      <nav
        aria-label={lang === 'en' ? 'Mobile bottom navigation' : 'Ibyihuse hasi'}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-black/[0.08]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {bottomTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  item.onClick();
                }}
                aria-current={item.active ? 'page' : undefined}
                className="group h-full min-w-[44px] flex flex-col items-center justify-center gap-0.5 px-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0D7A5F]"
              >
                <span
                  className={`px-3 py-1 rounded-xl transition-colors ${
                    item.active
                      ? 'bg-[#ECFDF5] text-[#0D7A5F]'
                      : 'text-[#5D5D66] group-hover:text-[#0D0D0F]'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                </span>
                <span
                  className={`text-[11px] leading-tight truncate max-w-full ${
                    item.active ? 'font-semibold text-[#0D7A5F]' : 'font-medium text-[#5D5D66]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* "More" Bottom Sheet Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'en' ? 'More navigation tools' : 'Ibindi bikoresho'}
        >
          <div
            className="fixed inset-0"
            aria-hidden="true"
            onClick={() => setMoreOpen(false)}
          />
          <div className="relative z-10 w-full bg-white rounded-t-3xl border-t border-black/10 max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl">
            <div className="w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto mt-3 mb-2 shrink-0" />

            <div className="px-5 pb-3.5 flex items-start justify-between gap-3 border-b border-black/[0.06]">
              <div className="min-w-0">
                <p className="text-[18px] font-display font-bold text-[#0D0D0F] truncate">
                  {profile?.displayName || user?.displayName || 'AI Education Rwanda'}
                </p>
                <p className="text-sm text-[#5D5D66]">
                  {lang === 'en' ? 'Jump straight to any section' : 'Gera kuri buri gice vuba'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={lang === 'en' ? 'Close navigation sheet' : 'Funga'}
                className="w-10 h-10 rounded-full bg-[#F4F5F7] text-[#0D0D0F] hover:bg-[#E5E7EB] flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-4 overflow-y-auto space-y-4">
              {/* Top 2 Action CTAs */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    if (access.isStaff) onNavigate('admin');
                    else onSelectCourse('challenge-28');
                  }}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#0D7A5F] hover:bg-[#095945] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>
                    {access.isStaff
                      ? lang === 'en'
                        ? 'Control Center'
                        : 'Ubuyobozi'
                      : lang === 'en'
                        ? '28-Day Course'
                        : 'Iminsi 28'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    if (user && !access.isStaff) onNavigateLearnerTab('settings');
                    else onNavigate('verify');
                  }}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#F4F5F7] hover:bg-[#ECEEF2] text-[#0D0D0F] text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-4 h-4 text-[#0D7A5F] shrink-0" />
                  <span>
                    {user && !access.isStaff
                      ? lang === 'en'
                        ? 'Certificate PDF'
                        : 'PDF Impamyabumenyi'
                      : lang === 'en'
                        ? 'Verify Cert'
                        : 'Genzura'}
                  </span>
                </button>
              </div>

              {/* 2-Column Tool Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {moreTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        tool.onClick();
                      }}
                      className={`min-h-[48px] px-3 py-3 rounded-xl border text-left flex items-center gap-2 text-sm font-medium transition-colors ${
                        tool.active
                          ? 'bg-[#ECFDF5] border-[#0D7A5F]/25 text-[#0D7A5F] font-semibold'
                          : 'bg-[#FAFAFB] hover:bg-[#F4F5F7] border-black/[0.06] text-[#0D0D0F]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          tool.active ? 'text-[#0D7A5F]' : 'text-[#5D5D66]'
                        }`}
                      />
                      <span className="truncate">{tool.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Utility Row */}
            <div className="px-5 py-3.5 border-t border-black/[0.08] bg-[#FAFAFB] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-white border border-black/[0.08] rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => onChangeLang('en')}
                  className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors ${
                    lang === 'en' ? 'bg-[#0D7A5F] text-white' : 'text-[#5D5D66]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLang('rw')}
                  className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors ${
                    lang === 'rw' ? 'bg-[#0D7A5F] text-white' : 'text-[#5D5D66]'
                  }`}
                >
                  RW
                </button>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onSignOut();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#DC2626] bg-white border border-black/[0.08] rounded-lg"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Sign out' : 'Sohoka'}</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 text-sm text-[#5D5D66]">
                  <Building2 className="w-4 h-4 text-[#0D7A5F]" />
                  <span>Kigali, Rwanda</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
