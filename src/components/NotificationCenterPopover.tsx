import React, { useMemo, useState } from 'react';
import { ArrowRight, ListChecks, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language } from '../types';
import type {
  NotificationActionTarget,
  NotificationFeedItem,
  NotificationFeedTab,
  NotificationSectionId
} from '../lib/notificationFeed';

interface NotificationCenterPopoverProps {
  lang: Language;
  user: User | null;
  roleSubtitle: string;
  workspaceLabel: string;
  tabs: NotificationFeedTab[];
  items: NotificationFeedItem[];
  totalUnread: number;
  markingAll?: boolean;
  markingId?: string | null;
  onMarkItemRead: (item: NotificationFeedItem) => void;
  onMarkAllRead: () => void;
  onSelectTarget: (target: NotificationActionTarget) => void;
  onOpenWorkspaceUpdates: () => void;
  onSignIn: () => void;
  onClose: () => void;
}

export function EmptyInboxIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle ground shadow */}
      <ellipse cx="68" cy="96" rx="44" ry="8" fill="#E8ECEA" />
      {/* Back inner box */}
      <path d="M36 48L68 34L100 48V74L68 88L36 74V48Z" fill="#E2E8F0" />
      {/* Left front panel */}
      <path d="M36 48L68 62V88L36 74V48Z" fill="#CBD5E1" />
      {/* Right front panel */}
      <path d="M100 48L68 62V88L100 74V48Z" fill="#DCE3EC" />
      {/* Left open flap */}
      <path d="M36 48L68 62L55 72L23 58L36 48Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />
      {/* Right open flap */}
      <path d="M100 48L68 62L81 72L113 58L100 48Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
      {/* Dashed flight trail */}
      <path
        d="M68 48C66 36 72 28 84 22"
        stroke="#0D7A5F"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="3 4"
        opacity="0.7"
      />
      {/* Paper airplane */}
      <path d="M84 18L116 10L97 34L91 25L84 18Z" fill="#E6F4F0" stroke="#0D7A5F" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M91 25L116 10L97 34L91 25Z" fill="#0D7A5F" fillOpacity="0.18" />
    </svg>
  );
}

export function NotificationCenterPopover({
  lang,
  user,
  roleSubtitle,
  workspaceLabel,
  tabs,
  items,
  totalUnread,
  markingAll = false,
  markingId = null,
  onMarkItemRead,
  onMarkAllRead,
  onSelectTarget,
  onOpenWorkspaceUpdates,
  onSignIn,
  onClose
}: NotificationCenterPopoverProps) {
  const [activeTab, setActiveTab] = useState<NotificationSectionId>(tabs[0]?.id ?? 'all');

  const resolvedActiveTab = useMemo(() => {
    if (tabs.some((t) => t.id === activeTab)) return activeTab;
    return tabs[0]?.id ?? 'all';
  }, [tabs, activeTab]);

  const activeTabMeta = useMemo(
    () => tabs.find((t) => t.id === resolvedActiveTab) ?? tabs[0],
    [tabs, resolvedActiveTab]
  );

  const visibleItems = useMemo(
    () =>
      resolvedActiveTab === 'all'
        ? items
        : items.filter((item) => item.tab === resolvedActiveTab),
    [items, resolvedActiveTab]
  );

  return (
    <div
      role="dialog"
      aria-label={lang === 'en' ? 'Notifications' : 'Imenyesha'}
      className="fixed sm:absolute right-3 sm:right-0 top-[70px] sm:top-12 w-[calc(100vw-1.5rem)] max-w-[400px] sm:w-[430px] bg-white border border-black/10 rounded-2xl shadow-xl overflow-hidden z-50 flex flex-col max-h-[82vh]"
    >
      {/* Top Bar */}
      <div className="px-5 pt-4 pb-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="text-[17px] font-bold font-display text-[#0D0D0F] tracking-[-0.015em]">
              {lang === 'en' ? 'Notification' : 'Imenyesha'}
            </p>
            {user && (
              <span className="text-[12px] font-medium text-[#5D5D66] truncate">
                {roleSubtitle}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {user && (
            <button
              type="button"
              onClick={onMarkAllRead}
              disabled={markingAll || totalUnread === 0}
              title={lang === 'en' ? 'Mark all as read' : 'Emeza ko byose byasomwe'}
              aria-label={lang === 'en' ? 'Mark all as read' : 'Emeza ko byose byasomwe'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#4B4B55] hover:bg-[#F4F5F7] hover:text-[#0D7A5F] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ListChecks className="w-[18px] h-[18px]" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close notifications' : 'Funga imenyesha'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#5D5D66] hover:bg-[#F4F5F7] hover:text-[#0D0D0F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Section Underline Tabs */}
      <div
        role="tablist"
        aria-label={lang === 'en' ? 'Notification sections' : 'Ibyiciro by’imenyesha'}
        className="px-4 border-b border-black/[0.08] flex items-center gap-5 overflow-x-auto no-scrollbar shrink-0"
      >
        {tabs.map((tab) => {
          const isSelected = resolvedActiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`relative py-2.5 text-[13.5px] whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#0D7A5F] ${
                isSelected
                  ? 'border-[#0D7A5F] text-[#0D0D0F] font-semibold'
                  : 'border-transparent text-[#5D5D66] hover:text-[#0D0D0F] font-medium'
              }`}
            >
              <span>{tab.label}</span>
              {tab.unreadCount > 0 && (
                <span className="ml-1.5 text-[11px] font-semibold tabular-nums text-[#0D7A5F]">
                  {tab.unreadCount > 99 ? '99+' : tab.unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Notification List or Empty State */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-black/[0.06]">
        {visibleItems.length === 0 ? (
          <div className="py-10 px-6 flex flex-col items-center text-center">
            <EmptyInboxIllustration className="w-28 h-24 mb-3" />
            <p className="text-[15px] font-semibold text-[#0D0D0F]">
              {activeTabMeta?.emptyHeadline ||
                (lang === 'en' ? 'You have no new notifications.' : 'Nta menyesha mashya uhari.')}
            </p>
            <p className="text-[13px] text-[#5D5D66] mt-1 max-w-[290px] leading-relaxed">
              {activeTabMeta?.emptyHint}
            </p>
          </div>
        ) : (
          visibleItems.slice(0, 25).map((item) => {
            const isBusy = markingId === item.id;
            return (
              <div
                key={item.id}
                onClick={() => {
                  if (!item.isRead) {
                    onMarkItemRead(item);
                  }
                  onSelectTarget(item.target);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!item.isRead) {
                      onMarkItemRead(item);
                    }
                    onSelectTarget(item.target);
                  }
                }}
                className={`w-full text-left px-5 py-3.5 cursor-pointer transition-colors hover:bg-[#F7F8F6] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0D7A5F] ${
                  item.isRead ? 'bg-white' : 'bg-[#F4FBF8]/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] text-[#5D5D66] min-w-0">
                    {!item.isRead && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          item.severity === 'critical'
                            ? 'bg-[#DC2626]'
                            : item.severity === 'warning'
                              ? 'bg-[#D97706]'
                              : 'bg-[#0D7A5F]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    {item.severity === 'critical' && (
                      <span className="font-semibold text-[#DC2626] uppercase tracking-wide text-[11px]">
                        Action Needed
                      </span>
                    )}
                    {item.severity === 'warning' && (
                      <span className="font-semibold text-[#D97706] uppercase tracking-wide text-[11px]">
                        Pending
                      </span>
                    )}
                    <span className="font-medium text-[#4B4B55] truncate">{item.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">{item.timeLabel}</span>
                  </div>

                  {!item.isRead && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkItemRead(item);
                      }}
                      className="text-[12px] font-medium text-[#0D7A5F] hover:underline shrink-0"
                    >
                      {isBusy ? '...' : lang === 'en' ? 'Mark read' : 'Yasomwe'}
                    </button>
                  )}
                </div>

                <p className="text-[14px] font-semibold text-[#0D0D0F] mt-1 leading-snug">
                  {item.title}
                </p>
                <p className="text-[13px] text-[#5D5D66] mt-0.5 line-clamp-2 leading-relaxed">
                  {item.message}
                </p>

                <div className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#0D7A5F]">
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Action */}
      <div className="border-t border-black/[0.08] px-5 py-3 bg-[#FAFAFB] shrink-0">
        {!user ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12.5px] text-[#5D5D66] leading-snug">
              {lang === 'en'
                ? 'Sign in for enrollment, payment & support alerts.'
                : 'Injira ubone imenyesha z’amasomo yawe.'}
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-1.5 text-[13px] font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === 'en' ? 'Sign in' : 'Injira'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenWorkspaceUpdates}
            className="w-full py-1 text-[13.5px] font-semibold text-[#0D7A5F] hover:underline text-center"
          >
            {lang === 'en' ? `Open ${workspaceLabel}` : `Fungura ${workspaceLabel}`}
          </button>
        )}
      </div>
    </div>
  );
}
