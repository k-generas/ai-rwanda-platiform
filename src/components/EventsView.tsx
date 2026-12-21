import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  List as ListIcon,
  MapPin,
  PlayCircle,
  Radio,
  Users,
  Video,
  X
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Course,
  EventAgendaItem,
  EventPhotoItem,
  EventRegistration,
  EventSpeakerItem,
  Language,
  ProgrammeRecord
} from '../types';
import { COURSES, WORKSHOP_EVENTS } from '../data/curriculum';
import { LuminousCover, type LuminousCoverVariant } from './BrandVisuals';

interface EventsViewProps {
  lang: Language;
  user: User | null;
  programmes?: ProgrammeRecord[];
  courses?: Course[];
  registrations: EventRegistration[];
  selectedProgrammeSlug?: string | null;
  onOpenProgramme?: (slugOrId: string) => void;
  onBackToEvents?: () => void;
  onSelectCourse?: (courseId: string) => void;
  onSignIn: () => void;
  onRegistrationUpdated: () => void;
}

interface UnifiedProgrammeItem {
  id: string;
  slug: string;
  typeLabel: string;
  titleEn: string;
  titleRw: string;
  descriptionEn: string;
  descriptionRw: string;
  dateLabel: string;
  timeLabel: string;
  timezone: string;
  format: 'online' | 'kigali_in_person' | 'hybrid';
  locationEn: string;
  locationRw: string;
  languageLabel: string;
  meetingUrl?: string;
  capacity: number;
  registeredCount?: number;
  eligibilityEn?: string;
  eligibilityRw?: string;
  priceRwf: number;
  status: 'upcoming' | 'registration_open' | 'fully_booked' | 'in_progress' | 'completed' | 'cancelled' | 'past';
  featured: boolean;
  speaker: string;
  coverImageUrl?: string;
  attendeeCountLabel?: string;
  recordingUrl?: string;
  slidesUrl?: string;
  slidesLabel?: string;
  recapSummaryEn?: string;
  recapSummaryRw?: string;
  highlightsEn?: string[];
  highlightsRw?: string[];
  galleryPhotos: EventPhotoItem[];
  speakers: EventSpeakerItem[];
  agenda: EventAgendaItem[];
  agendaSidePhotoUrl?: string;
  promoVideoUrl?: string;
  promoVideoTitle?: string;
  promoVideoCaption?: string;
  promoTranscript?: string;
  relatedCourseId?: string;
}

const EVENT_BANNER_VARIANTS: LuminousCoverVariant[] = [
  'emerald',
  'teal',
  'amber',
  'coral',
  'lime'
];

function parseSpeakers(raw?: string): EventSpeakerItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is EventSpeakerItem =>
          Boolean(item && typeof item.name === 'string' && item.name.trim())
      )
      .slice(0, 12);
  } catch {
    return [];
  }
}

function parseAgenda(raw?: string): EventAgendaItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is EventAgendaItem =>
          Boolean(item && typeof item.title === 'string' && item.title.trim())
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

function parseGalleryPhotos(raw?: string): EventPhotoItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is EventPhotoItem =>
          Boolean(item && typeof item.url === 'string' && item.url.trim())
      )
      .slice(0, 20);
  } catch {
    return [];
  }
}

function getSafeHref(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  } catch {
    return null;
  }
  return null;
}

function getVideoEmbedInfo(
  rawUrl?: string
): { kind: 'iframe' | 'video' | 'link'; src: string } | null {
  const safe = getSafeHref(rawUrl);
  if (!safe) return null;

  try {
    const url = new URL(safe, 'https://aieducationrwanda.com');
    const host = url.hostname.toLowerCase();

    // YouTube
    if (host.includes('youtube.com') || host === 'youtu.be') {
      const videoId =
        host === 'youtu.be'
          ? url.pathname.replace('/', '').trim()
          : url.searchParams.get('v') ||
            url.pathname.split('/embed/')[1]?.split('/')[0] ||
            url.pathname.split('/live/')[1]?.split('/')[0] ||
            '';
      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${videoId}` };
      }
    }

    // Vimeo
    if (host.includes('vimeo.com')) {
      const vimeoId = url.pathname.split('/').filter(Boolean).pop() || '';
      if (/^\d{5,15}$/.test(vimeoId)) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeoId}` };
      }
    }

    // Loom
    if (host.includes('loom.com') && url.pathname.includes('/share/')) {
      const loomId = url.pathname.split('/share/')[1]?.split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{8,64}$/.test(loomId)) {
        return { kind: 'iframe', src: `https://www.loom.com/embed/${loomId}` };
      }
    }

    // Direct video file or uploaded stream
    if (
      /\.(mp4|webm|mov|m4v)(\?|$)/i.test(safe) ||
      safe.startsWith('/api/videos/') ||
      safe.startsWith('/api/files/')
    ) {
      return { kind: 'video', src: safe };
    }
  } catch {
    // fallback to external link
  }

  return { kind: 'link', src: safe };
}

function SafeRecapMarkdown({ content }: { content: string }) {
  const blocks = useMemo(() => {
    const lines = content.split('\n');
    const result: Array<
      { type: 'heading'; text: string } | { type: 'list'; items: string[] } | { type: 'para'; text: string }
    > = [];
    let currentList: string[] = [];

    const flushList = () => {
      if (currentList.length > 0) {
        result.push({ type: 'list', items: currentList });
        currentList = [];
      }
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        continue;
      }
      if (line.startsWith('### ') || line.startsWith('## ')) {
        flushList();
        result.push({ type: 'heading', text: line.replace(/^#{2,3}\s+/, '') });
      } else if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
        currentList.push(line.replace(/^[-*•]\s+/, ''));
      } else {
        flushList();
        result.push({ type: 'para', text: line });
      }
    }
    flushList();
    return result;
  }, [content]);

  return (
    <div className="space-y-4 text-[16px] text-[#374151] leading-relaxed">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h3
              key={idx}
              className="text-[20px] sm:text-[22px] font-display font-bold text-[#14191F] pt-2"
            >
              {block.text}
            </h3>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={idx} className="space-y-2.5 pl-1">
              {block.items.map((item, li) => (
                <li key={li} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#007A38] shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          );
        }
        return <p key={idx}>{block.text}</p>;
      })}
    </div>
  );
}

export function EventsView({
  lang,
  user,
  programmes = [],
  courses = [],
  registrations,
  selectedProgrammeSlug = null,
  onOpenProgramme,
  onBackToEvents,
  onSelectCourse,
  onSignIn,
  onRegistrationUpdated
}: EventsViewProps) {
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'now' | 'past'>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'kigali' | 'online'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [rsvpEvent, setRsvpEvent] = useState<UnifiedProgrammeItem | null>(null);
  const [replayEvent, setReplayEvent] = useState<UnifiedProgrammeItem | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [attendanceMode, setAttendanceMode] = useState<'online' | 'kigali_in_person'>('online');
  const [saving, setSaving] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const courseCatalog = courses.length > 0 ? courses : COURSES;

  const unifiedList: UnifiedProgrammeItem[] =
    programmes.length > 0
      ? programmes
          .filter((p) => p.status !== 'draft')
          .map((p) => ({
            id: p.id,
            slug: p.slug || p.id,
            typeLabel: p.type.replace('_', ' '),
            titleEn: p.titleEn,
            titleRw: p.titleRw,
            descriptionEn: p.descriptionEn,
            descriptionRw: p.descriptionRw,
            dateLabel: p.dateLabel,
            timeLabel: p.timeLabel,
            timezone: p.timezone || 'CAT (UTC+2)',
            format: p.format,
            locationEn: p.locationEn,
            locationRw: p.locationRw,
            languageLabel: p.languageLabel,
            meetingUrl: p.meetingUrl,
            capacity: p.capacity,
            registeredCount: p.registeredCount ?? 0,
            eligibilityEn: p.eligibilityEn,
            eligibilityRw: p.eligibilityRw,
            priceRwf: p.priceRwf,
            status: p.status === 'draft' ? 'upcoming' : p.status,
            featured: p.featured,
            speaker: p.speaker,
            coverImageUrl: p.coverImageUrl,
            attendeeCountLabel: p.attendeeCountLabel,
            recordingUrl: p.recordingUrl,
            slidesUrl: p.slidesUrl,
            slidesLabel: p.slidesLabel,
            recapSummaryEn: p.recapSummaryEn,
            recapSummaryRw: p.recapSummaryRw,
            highlightsEn: p.highlightsEn,
            highlightsRw: p.highlightsRw,
            galleryPhotos: parseGalleryPhotos(p.galleryPhotosJson),
            speakers: parseSpeakers(p.speakersJson),
            agenda: parseAgenda(p.agendaJson),
            agendaSidePhotoUrl: p.agendaSidePhotoUrl,
            promoVideoUrl: p.promoVideoUrl,
            promoVideoTitle: p.promoVideoTitle,
            promoVideoCaption: p.promoVideoCaption,
            promoTranscript: p.promoTranscript,
            relatedCourseId: p.relatedCourseId
          }))
      : WORKSHOP_EVENTS.map((w) => ({
          id: w.id,
          slug: w.id,
          typeLabel: 'workshop',
          titleEn: w.title.en,
          titleRw: w.title.rw,
          descriptionEn: w.description.en,
          descriptionRw: w.description.rw,
          dateLabel: w.dateLabel,
          timeLabel: w.timeLabel,
          timezone: 'CAT (UTC+2)',
          format: w.format,
          locationEn: w.location.en,
          locationRw: w.location.rw,
          languageLabel: w.languageLabel,
          capacity: 120,
          priceRwf: 0,
          status: w.status === 'past' ? 'completed' : 'registration_open',
          featured: Boolean(w.featured),
          speaker: w.speaker,
          coverImageUrl: w.coverImageUrl,
          attendeeCountLabel: w.attendeeCountLabel,
          recordingUrl: w.recordingUrl,
          slidesUrl: w.slidesUrl,
          slidesLabel: w.slidesLabel,
          recapSummaryEn: w.recapSummary?.en,
          recapSummaryRw: w.recapSummary?.rw,
          highlightsEn: w.highlightsEn,
          highlightsRw: w.highlightsRw,
          galleryPhotos: w.galleryPhotos || [],
          speakers: w.speakers || [],
          agenda: w.agenda || [],
          agendaSidePhotoUrl: w.agendaSidePhotoUrl,
          promoVideoUrl: w.promoVideoUrl,
          promoVideoTitle: w.promoVideoTitle,
          promoVideoCaption: w.promoVideoCaption,
          promoTranscript: w.promoTranscript,
          relatedCourseId: w.relatedCourseId
        }));

  const isPastStatus = (s: UnifiedProgrammeItem['status']) =>
    s === 'past' || s === 'completed' || s === 'cancelled';

  const filteredEvents = unifiedList.filter((evt) => {
    const matchesTime =
      filter === 'all'
        ? true
        : filter === 'upcoming'
          ? !isPastStatus(evt.status)
          : filter === 'now'
            ? evt.status === 'in_progress'
            : evt.status === 'past' || evt.status === 'completed';
    const matchesFormat =
      formatFilter === 'all'
        ? true
        : formatFilter === 'kigali'
          ? evt.format === 'kigali_in_person' || evt.format === 'hybrid'
          : evt.format === 'online' || evt.format === 'hybrid';
    return matchesTime && matchesFormat;
  });

  const isRegistered = (eventId: string) =>
    registrations.some((r) => r.eventId === eventId && r.status === 'registered');

  const canRsvp = (evt: UnifiedProgrammeItem) => {
    const isFull = evt.capacity > 0 && (evt.registeredCount ?? 0) >= evt.capacity;
    return (
      !isFull &&
      (evt.status === 'upcoming' ||
        evt.status === 'registration_open' ||
        evt.status === 'in_progress')
    );
  };

  const handleConfirmRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !rsvpEvent) return;
    setSaving(true);
    setRsvpError(null);
    const regId = `${user.uid}_${rsvpEvent.id}`;
    const path = `eventRegistrations/${regId}`;

    try {
      await runTransaction(db, async (tx) => {
        const regRef = doc(db, 'eventRegistrations', regId);
        const existingReg = await tx.get(regRef);
        const alreadyRegistered =
          existingReg.exists() && (existingReg.data() as EventRegistration).status === 'registered';

        const progRef = doc(db, 'programmes', rsvpEvent.id);
        const progSnap = await tx.get(progRef);
        if (progSnap.exists() && !alreadyRegistered) {
          const prog = progSnap.data() as ProgrammeRecord;
          const currentCount = Number(prog.registeredCount ?? 0);
          if (prog.capacity > 0 && currentCount >= prog.capacity) {
            throw new Error(
              lang === 'en'
                ? 'This session just reached maximum capacity.'
                : 'Imyanya kuri iki kiganiro yaruzuye.'
            );
          }
          tx.update(progRef, {
            registeredCount: currentCount + 1,
            updatedAt: serverTimestamp()
          });
        }

        if (existingReg.exists()) {
          tx.update(regRef, {
            status: 'registered',
            attendanceMode,
            updatedAt: serverTimestamp()
          });
        } else {
          tx.set(regRef, {
            id: regId,
            userId: user.uid,
            eventId: rsvpEvent.id,
            eventTitle: rsvpEvent.titleEn,
            attendeeName: user.displayName || 'Learner',
            attendeeEmail: user.email || '',
            attendanceMode,
            status: 'registered',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }
      });

      setDoneMessage(
        lang === 'en'
          ? `Confirmed for ${rsvpEvent.titleEn}`
          : `Kwiyandikisha byemejwe kuri ${rsvpEvent.titleRw}`
      );
      onRegistrationUpdated();
    } catch (err) {
      if (err instanceof Error && !err.message.toLowerCase().includes('permission')) {
        setRsvpError(err.message);
      } else {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancelRsvp = async (evt: UnifiedProgrammeItem) => {
    if (!user) return;
    setCancellingId(evt.id);
    const regId = `${user.uid}_${evt.id}`;
    try {
      await runTransaction(db, async (tx) => {
        const regRef = doc(db, 'eventRegistrations', regId);
        const existingReg = await tx.get(regRef);
        if (!existingReg.exists() || (existingReg.data() as EventRegistration).status !== 'registered') {
          return;
        }
        const progRef = doc(db, 'programmes', evt.id);
        const progSnap = await tx.get(progRef);
        if (progSnap.exists()) {
          const prog = progSnap.data() as ProgrammeRecord;
          const currentCount = Number(prog.registeredCount ?? 0);
          if (currentCount > 0) {
            tx.update(progRef, {
              registeredCount: currentCount - 1,
              updatedAt: serverTimestamp()
            });
          }
        }
        tx.update(regRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp()
        });
      });
      onRegistrationUpdated();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `eventRegistrations/${regId}`);
    } finally {
      setCancellingId(null);
    }
  };

  const selectedProgrammeItem = selectedProgrammeSlug
    ? unifiedList.find(
        (item) =>
          item.slug.toLowerCase() === selectedProgrammeSlug.toLowerCase() ||
          item.id.toLowerCase() === selectedProgrammeSlug.toLowerCase()
      ) ?? null
    : null;

  const renderProgrammeDetail = (item: UnifiedProgrammeItem) => {
    const isEnded = item.status === 'past' || item.status === 'completed';
    const title = lang === 'en' ? item.titleEn : item.titleRw;
    const description = lang === 'en' ? item.descriptionEn : item.descriptionRw;
    const recapText =
      lang === 'en'
        ? item.recapSummaryEn || ''
        : item.recapSummaryRw || item.recapSummaryEn || '';
    const highlights =
      lang === 'en'
        ? item.highlightsEn || []
        : item.highlightsRw && item.highlightsRw.length > 0
          ? item.highlightsRw
          : item.highlightsEn || [];
    const safeCover = getSafeHref(item.coverImageUrl);
    const replaySource = item.recordingUrl || (isEnded ? item.meetingUrl : undefined);
    const embedInfo = getVideoEmbedInfo(replaySource);
    const safeSlidesUrl = getSafeHref(item.slidesUrl);
    const promoEmbed = getVideoEmbedInfo(item.promoVideoUrl);
    const safeAgendaPhoto = getSafeHref(item.agendaSidePhotoUrl) || safeCover;
    const relatedCourse = item.relatedCourseId
      ? courseCatalog.find((c) => c.id === item.relatedCourseId)
      : undefined;

    return (
      <section className="space-y-8">
        <button
          type="button"
          onClick={() => {
            setLightboxIndex(null);
            setShowTranscript(false);
            onBackToEvents?.();
          }}
          className="inline-flex items-center gap-2 text-[15px] font-medium text-[#5D5D66] hover:text-[#14191F]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'en' ? 'All Events & Recaps' : 'Ibikorwa n’Incamake Zose'}</span>
        </button>

        {/* Hero Banner (Cover Photo or Luminous Banner) */}
        <div className="relative rounded-2xl overflow-hidden bg-[#0D1218] text-white border border-black/[0.08]">
          {safeCover ? (
            <>
              <img
                src={safeCover}
                alt={title}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D1218]/92 via-[#0D1218]/65 to-[#0D1218]/35" />
            </>
          ) : (
            <LuminousCover variant="banner" className="absolute inset-0 w-full h-full opacity-95" />
          )}

          <div className="relative z-10 p-6 sm:p-10 lg:p-12 space-y-5">
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-mono font-semibold uppercase tracking-[0.12em]">
              <span className="text-[#FAD201]">
                {isEnded
                  ? lang === 'en'
                    ? 'Event Recap'
                    : 'Incamake y’Igikorwa'
                  : item.typeLabel}
              </span>
              <span className="text-white/50">•</span>
              <span className="text-[#E2E8F0]">{item.languageLabel}</span>
              <span className="text-white/50">•</span>
              <span className="text-[#E2E8F0]">{item.dateLabel}</span>
            </div>

            <h1 className="text-[30px] sm:text-[42px] lg:text-[48px] font-display font-extrabold tracking-[-0.03em] leading-[1.08] text-white max-w-4xl">
              {title}
            </h1>

            <p className="text-[16px] sm:text-[18px] text-[#E2E8F0] leading-relaxed max-w-3xl">
              {description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {canRsvp(item) && !isRegistered(item.id) && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) onSignIn();
                    else {
                      setRsvpEvent(item);
                      setRsvpError(null);
                      setDoneMessage(null);
                    }
                  }}
                  className="px-6 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#009E49] rounded-lg transition-colors"
                >
                  {lang === 'en' ? 'Register for This Session' : 'Iyandikishe'}
                </button>
              )}
              {isRegistered(item.id) && (
                <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#FAD201]">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{lang === 'en' ? 'You are registered' : 'Wariyandikishije'}</span>
                </span>
              )}
              {safeSlidesUrl && (
                <a
                  href={safeSlidesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-semibold text-[#14191F] bg-white hover:bg-[#F4F7FA] rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4 text-[#0077B3]" />
                  <span>
                    {item.slidesLabel ||
                      (lang === 'en' ? 'Download Slides & Handout' : 'Kuramo Imfashanyigisho')}
                  </span>
                </a>
              )}
              {relatedCourse && onSelectCourse && (
                <button
                  type="button"
                  onClick={() => onSelectCourse(relatedCourse.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#009E49] rounded-lg transition-colors"
                >
                  <span>
                    {lang === 'en' ? 'Join Next Course' : 'Tangira Isomo Rikurikira'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Metadata Strip */}
        <div className="bg-white border border-black/[0.08] rounded-2xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-[15px]">
          <div>
            <p className="text-xs font-mono uppercase text-[#5D5D66] mb-1">
              {lang === 'en' ? 'Schedule' : 'Igihe'}
            </p>
            <p className="font-semibold text-[#14191F] inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#007A38] shrink-0" />
              <span>
                {item.dateLabel} · {item.timeLabel}
              </span>
            </p>
          </div>
          <div>
            <p className="text-xs font-mono uppercase text-[#5D5D66] mb-1">
              {lang === 'en' ? 'Location' : 'Aho byabereye'}
            </p>
            <p className="font-semibold text-[#14191F] inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#0077B3] shrink-0" />
              <span>{lang === 'en' ? item.locationEn : item.locationRw}</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-mono uppercase text-[#5D5D66] mb-1">
              {lang === 'en' ? 'Speaker & Fee' : 'Umuyobozi & Ikiguzi'}
            </p>
            <p className="font-semibold text-[#14191F]">
              {item.speaker} ·{' '}
              {item.priceRwf > 0
                ? `${item.priceRwf.toLocaleString()} RWF`
                : lang === 'en'
                  ? 'Free'
                  : 'Ubuntu'}
            </p>
          </div>
          <div>
            <p className="text-xs font-mono uppercase text-[#5D5D66] mb-1">
              {lang === 'en' ? 'Attendance' : 'Abitabiriye'}
            </p>
            <p className="font-semibold text-[#14191F] inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#007A38] shrink-0" />
              <span>
                {item.attendeeCountLabel ||
                  (item.registeredCount && item.registeredCount > 0
                    ? `${item.registeredCount} ${lang === 'en' ? 'registered' : 'biyandikishije'}`
                    : item.capacity > 0
                      ? `${item.capacity} ${lang === 'en' ? 'seats' : 'imyanya'}`
                      : lang === 'en'
                        ? 'Open session'
                        : 'Ifunguye')}
              </span>
            </p>
          </div>
        </div>

        {/* Replay Video Player */}
        {embedInfo && (
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2">
              <PlayCircle className="w-5 h-5 text-[#007A38]" />
              <h2 className="text-[22px] sm:text-[26px] font-display font-bold text-[#14191F]">
                {lang === 'en' ? 'Session Recording' : 'Amashusho y’Ikiganiro'}
              </h2>
            </div>

            {embedInfo.kind === 'iframe' ? (
              <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-[#0D1218] border border-black/10">
                <iframe
                  src={embedInfo.src}
                  title={title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full"
                />
              </div>
            ) : embedInfo.kind === 'video' ? (
              <video
                src={embedInfo.src}
                controls
                playsInline
                poster={safeCover || undefined}
                className="w-full max-h-[520px] rounded-xl bg-[#0D1218] border border-black/10"
              />
            ) : (
              <a
                href={embedInfo.src}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
              >
                <span>{lang === 'en' ? 'Open Session Replay' : 'Fungura Amashusho'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        {/* Recap Story & Key Takeaways Two-Column Grid */}
        {(recapText || highlights.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {recapText && (
              <article
                className={`bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-4 ${
                  highlights.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                }`}
              >
                <p className="text-xs font-mono font-semibold uppercase tracking-[0.12em] text-[#007A38]">
                  {lang === 'en' ? 'Full Event Recap' : 'Incamake Yuzuye'}
                </p>
                <h2 className="text-[24px] sm:text-[28px] font-display font-bold text-[#14191F] leading-tight">
                  {lang === 'en' ? 'What happened & what was built' : 'Ibyabaye n’ibyakozwe'}
                </h2>
                <SafeRecapMarkdown content={recapText} />
              </article>
            )}

            {highlights.length > 0 && (
              <aside
                className={`bg-[#ECF9F2] border border-[#007A38]/20 rounded-2xl p-6 sm:p-8 space-y-4 ${
                  recapText ? 'lg:col-span-5' : 'lg:col-span-12'
                }`}
              >
                <p className="text-xs font-mono font-semibold uppercase tracking-[0.12em] text-[#007A38]">
                  {lang === 'en' ? 'Key Takeaways' : 'Amasomo y’Ingenzi'}
                </p>
                <ul className="space-y-3 text-[15px] text-[#14191F] leading-relaxed">
                  {highlights.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-[#007A38] shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </div>
        )}

        {/* Before the Day Invitation Video & Transcript */}
        {promoEmbed && (
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5">
              {promoEmbed.kind === 'iframe' ? (
                <div className="relative w-full aspect-[16/10] sm:aspect-video rounded-xl overflow-hidden bg-[#0D1218] border border-black/10">
                  <iframe
                    src={promoEmbed.src}
                    title={item.promoVideoTitle || title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                </div>
              ) : promoEmbed.kind === 'video' ? (
                <video
                  src={promoEmbed.src}
                  controls
                  playsInline
                  poster={safeCover || undefined}
                  className="w-full max-h-[380px] rounded-xl bg-[#0D1218] border border-black/10"
                />
              ) : (
                <a
                  href={promoEmbed.src}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Watch Invitation Video' : 'Reba Videwo'}</span>
                </a>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#0077B3]">
                {lang === 'en' ? 'Before the Day' : 'Mbere y’Igikorwa'}
              </p>
              <h2 className="text-[24px] sm:text-[28px] font-display font-bold text-[#14191F] leading-tight">
                {item.promoVideoTitle ||
                  (lang === 'en' ? `Invitation to ${title}` : `Ubutumire kuri ${title}`)}
              </h2>
              {item.promoVideoCaption && (
                <p className="text-[15px] text-[#374151] font-medium">
                  {item.promoVideoCaption}
                </p>
              )}
              {isEnded && (
                <p className="text-sm text-[#5D5D66]">
                  {lang === 'en'
                    ? 'Recorded before the event, which has since taken place. Registration mentioned is closed.'
                    : 'Yafashwe mbere y’igikorwa cyarangiye. Kwiyandikisha bivugwa harimo byarafunzwe.'}
                </p>
              )}
              {item.promoTranscript && (
                <div className="pt-2 border-t border-black/[0.08]">
                  <button
                    type="button"
                    onClick={() => setShowTranscript((prev) => !prev)}
                    className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#007A38] hover:underline"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      {showTranscript
                        ? lang === 'en'
                          ? 'Hide transcript'
                          : 'Hisha inyandiko'
                        : lang === 'en'
                          ? 'Read the transcript'
                          : 'Soma inyandiko y’ijambo'}
                    </span>
                    {showTranscript ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {showTranscript && (
                    <div className="mt-3 p-4 rounded-xl bg-[#F4F7FA] border border-black/[0.06] text-[14px] text-[#374151] leading-relaxed whitespace-pre-line">
                      {item.promoTranscript}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Speakers Grid */}
        {item.speakers.length > 0 && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#007A38] mb-1">
                {lang === 'en' ? 'Lineup' : 'Abatumiwe'}
              </p>
              <h2 className="text-[26px] sm:text-[32px] font-display font-bold text-[#14191F] tracking-[-0.02em]">
                {lang === 'en' ? 'Speakers' : 'Abatanze Ibiganiro'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {item.speakers.map((sp, idx) => {
                const safePhoto = getSafeHref(sp.photoUrl);
                const initials = sp.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase() || '')
                  .join('');
                return (
                  <article
                    key={`${sp.name}-${idx}`}
                    className="bg-white border border-black/[0.08] rounded-2xl overflow-hidden flex flex-col"
                  >
                    {safePhoto ? (
                      <div className="aspect-[4/3] bg-[#0D1218] overflow-hidden">
                        <img
                          src={safePhoto}
                          alt={sp.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[4/3] bg-[#0D1218] flex items-center justify-center relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-br from-[#009ADE]/25 via-transparent to-[#009E49]/25" />
                        <span className="relative text-[40px] font-display font-extrabold text-[#FAD201] tracking-tight">
                          {initials || 'AE'}
                        </span>
                      </div>
                    )}
                    <div className="p-5 space-y-1">
                      <h3 className="text-[18px] font-display font-bold text-[#14191F] leading-snug">
                        {sp.name}
                      </h3>
                      <p className="text-[14px] font-semibold text-[#0077B3]">{sp.role}</p>
                      {sp.talkTitle && (
                        <p className="text-[14px] text-[#5D5D66] leading-snug pt-0.5">
                          {sp.talkTitle}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Agenda / Schedule */}
        {item.agenda.length > 0 && (
          <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className={safeAgendaPhoto ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
              <div>
                <p className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#007A38] mb-1">
                  {lang === 'en' ? 'The Schedule' : 'Gahunda y’Umunsi'}
                </p>
                <h2 className="text-[26px] sm:text-[32px] font-display font-bold text-[#14191F] tracking-[-0.02em]">
                  {lang === 'en' ? 'Agenda' : 'Ibyari kuri Gahunda'}
                </h2>
              </div>

              <div className="divide-y divide-black/[0.08]">
                {item.agenda.map((slot, idx) => (
                  <div
                    key={`${slot.time}-${idx}`}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6"
                  >
                    <span className="w-24 shrink-0 text-[14px] font-mono font-semibold text-[#007A38] tabular-nums">
                      {slot.time}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[16px] font-display font-bold text-[#14191F] leading-snug">
                        {slot.title}
                      </p>
                      {slot.speaker && (
                        <p className="text-[14px] text-[#5D5D66] mt-0.5">{slot.speaker}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {safeAgendaPhoto && (
              <div className="lg:col-span-5">
                <div className="rounded-2xl overflow-hidden border border-black/[0.08] aspect-[4/3] bg-[#0D1218]">
                  <img
                    src={safeAgendaPhoto}
                    alt={`${title} schedule highlight`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Dark "Every Frame" Photo Gallery */}
        {item.galleryPhotos.length > 0 && (
          <div className="bg-[#0D1218] text-white border border-black/[0.08] rounded-2xl p-6 sm:p-10 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-semibold uppercase tracking-[0.16em] text-[#FAD201] mb-1">
                  {lang === 'en' ? 'Every Frame' : 'Buri Shusho'}
                </p>
                <h2 className="text-[26px] sm:text-[34px] font-display font-extrabold text-white tracking-[-0.02em] leading-tight">
                  {lang === 'en' ? `Photos from ${title}` : `Amafoto ya ${title}`}
                </h2>
              </div>
              <span className="text-xs font-mono text-[#E2E8F0] inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#38BDF8]" />
                <span>
                  {item.galleryPhotos.length}{' '}
                  {lang === 'en'
                    ? item.galleryPhotos.length === 1
                      ? 'photo'
                      : 'photos'
                    : 'amafoto'}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {item.galleryPhotos.map((photo, idx) => {
                const caption =
                  lang === 'en'
                    ? photo.captionEn || photo.captionRw || ''
                    : photo.captionRw || photo.captionEn || '';
                const safePhotoUrl = getSafeHref(photo.url);
                if (!safePhotoUrl) return null;
                return (
                  <button
                    key={`${safePhotoUrl}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group text-left rounded-xl overflow-hidden border border-white/10 bg-[#14191F] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  >
                    <div className="aspect-[16/10] overflow-hidden">
                      <img
                        src={safePhotoUrl}
                        alt={caption || `${title} — photo ${idx + 1}`}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    {caption && (
                      <p className="px-3.5 py-2.5 text-[14px] text-[#E2E8F0] leading-snug">
                        {caption}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Eligibility Note (for upcoming sessions) */}
        {!isEnded && (item.eligibilityEn || item.eligibilityRw) && (
          <div className="bg-[#F4F7FA] border border-black/[0.07] rounded-xl p-5 text-[15px] text-[#5D5D66]">
            <strong className="text-[#14191F]">
              {lang === 'en' ? 'Who should attend: ' : 'Abo bigenewe: '}
            </strong>
            {lang === 'en' ? item.eligibilityEn : item.eligibilityRw || item.eligibilityEn}
          </div>
        )}

        {/* Next Course Conversion Banner */}
        {relatedCourse && onSelectCourse && (
          <div className="rounded-2xl bg-[#0D1218] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-black/[0.08]">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#FAD201]">
                {lang === 'en' ? 'Continue Learning' : 'Komeza Kwiga'}
              </p>
              <h2 className="text-[22px] sm:text-[26px] font-display font-bold text-white">
                {relatedCourse.title[lang]}
              </h2>
              <p className="text-[15px] text-[#E2E8F0] leading-relaxed">
                {relatedCourse.subtitle[lang]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCourse(relatedCourse.id)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#009E49] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>{lang === 'en' ? 'Explore Course' : 'Reba Isomo'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Full-screen Photo Lightbox */}
        {lightboxIndex !== null && item.galleryPhotos[lightboxIndex] && (
          <div
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setLightboxIndex(null)}
          >
            <button
              type="button"
              aria-label={lang === 'en' ? 'Close gallery' : 'Funga amafoto'}
              onClick={() => setLightboxIndex(null)}
              className="absolute top-4 right-4 p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-5 h-5" />
            </button>

            {item.galleryPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex(
                      (lightboxIndex - 1 + item.galleryPhotos.length) % item.galleryPhotos.length
                    );
                  }}
                  className="absolute left-3 sm:left-6 p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex + 1) % item.galleryPhotos.length);
                  }}
                  className="absolute right-3 sm:right-6 p-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            <div
              className="max-w-5xl w-full flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={getSafeHref(item.galleryPhotos[lightboxIndex].url) || ''}
                alt={
                  (lang === 'en'
                    ? item.galleryPhotos[lightboxIndex].captionEn
                    : item.galleryPhotos[lightboxIndex].captionRw) || title
                }
                className="max-h-[80dvh] w-auto max-w-full rounded-xl object-contain"
              />
              <p className="text-sm text-[#E2E8F0] text-center max-w-2xl">
                {lightboxIndex + 1} / {item.galleryPhotos.length}
                {item.galleryPhotos[lightboxIndex].captionEn ||
                item.galleryPhotos[lightboxIndex].captionRw
                  ? ` — ${
                      lang === 'en'
                        ? item.galleryPhotos[lightboxIndex].captionEn ||
                          item.galleryPhotos[lightboxIndex].captionRw
                        : item.galleryPhotos[lightboxIndex].captionRw ||
                          item.galleryPhotos[lightboxIndex].captionEn
                    }`
                  : ''}
              </p>
            </div>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {selectedProgrammeItem ? (
        renderProgrammeDetail(selectedProgrammeItem)
      ) : (
        <>
          {/* Events Banner */}
          <LuminousCover
            variant="banner"
            className="rounded-2xl text-white p-8 sm:p-12 lg:p-14 shadow-xs"
          >
            <Radio className="w-8 h-8 text-white mb-4" aria-hidden="true" />
            <h1 className="text-[36px] sm:text-[48px] lg:text-[54px] font-display font-bold tracking-[-0.03em] leading-[1.08] mb-3">
              {lang === 'en' ? 'Events & Recaps' : 'Ibiganiro n’Incamake'}
            </h1>
            <p className="text-[16px] sm:text-[19px] text-white/95 max-w-2xl leading-relaxed">
              {lang === 'en'
                ? 'Join live Kigali & online workshops, or browse full recaps, photos, recordings, and slides from past sessions.'
                : 'Kwitabira amahugurwa imbonankubone i Kigali cyangwa kuri interineti, cyangwa usome incamake n’amafoto y’ibyabaye.'}
            </p>
          </LuminousCover>

          {/* Filter & View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'all', label: lang === 'en' ? 'All' : 'Byose' },
                { key: 'upcoming', label: lang === 'en' ? 'Upcoming' : 'Biri imbere' },
                { key: 'now', label: lang === 'en' ? 'Now' : 'Ubu' },
                { key: 'past', label: lang === 'en' ? 'Past Recaps' : 'Ibyabaye' }
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key as typeof filter)}
                  className={`px-4 py-2.5 text-[15px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.key
                      ? 'bg-[#007A38] text-white'
                      : 'bg-[#EEF2F6] text-[#4B4B55] hover:bg-[#EAECEF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <select
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value as typeof formatFilter)}
                aria-label={lang === 'en' ? 'Filter by event format' : 'Hitamo uburyo'}
                className="px-4 py-2.5 text-[15px] bg-white border border-black/15 rounded-lg text-[#14191F]"
              >
                <option value="all">{lang === 'en' ? 'All formats' : 'Uburyo bwose'}</option>
                <option value="kigali">{lang === 'en' ? 'In-Person (Kigali)' : 'I Kigali'}</option>
                <option value="online">{lang === 'en' ? 'Livestream' : 'Kuri Interineti'}</option>
              </select>

              <div className="inline-flex items-center border border-black/15 rounded-lg p-1 bg-white">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`p-2 rounded-md ${
                    viewMode === 'list' ? 'bg-[#ECFDF5] text-[#007A38]' : 'text-[#5D5D66]'
                  }`}
                >
                  <ListIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`p-2 rounded-md ${
                    viewMode === 'grid' ? 'bg-[#ECFDF5] text-[#007A38]' : 'text-[#5D5D66]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Events Cards Grid / List */}
          {filteredEvents.length === 0 ? (
            <div className="bg-white border border-black/[0.08] rounded-2xl p-12 text-center text-[16px] text-[#5D5D66]">
              {lang === 'en'
                ? 'No sessions match the selected filter right now.'
                : 'Nta kiganiro kibonetse muri iki cyiciro.'}
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'
                  : 'space-y-5'
              }
            >
              {filteredEvents.map((evt, index) => {
                const registered = isRegistered(evt.id);
                const isPast = evt.status === 'past' || evt.status === 'completed';
                const coverVariant = EVENT_BANNER_VARIANTS[index % EVENT_BANNER_VARIANTS.length];
                const safeCover = getSafeHref(evt.coverImageUrl);
                const formatLabel =
                  evt.format === 'kigali_in_person'
                    ? lang === 'en'
                      ? 'In-Person'
                      : 'I Kigali'
                    : evt.format === 'hybrid'
                      ? lang === 'en'
                        ? 'Hybrid'
                        : 'Imbonankubone & Online'
                      : lang === 'en'
                        ? 'Livestream'
                        : 'Kuri Interineti';
                const hasRecapExtras =
                  Boolean(evt.recapSummaryEn) ||
                  Boolean(evt.recordingUrl) ||
                  evt.galleryPhotos.length > 0;

                return (
                  <article
                    key={evt.id}
                    className={`bg-white border border-black/[0.08] rounded-2xl overflow-hidden flex ${
                      viewMode === 'list' ? 'flex-col md:flex-row' : 'flex-col justify-between'
                    }`}
                  >
                    {/* Cover Photo or Luminous Gradient Banner */}
                    {safeCover ? (
                      <button
                        type="button"
                        onClick={() => onOpenProgramme?.(evt.slug)}
                        className={`relative text-left overflow-hidden bg-[#0D1218] text-white ${
                          viewMode === 'list' ? 'md:w-80 shrink-0 min-h-[190px]' : 'aspect-[16/9] w-full'
                        }`}
                      >
                        <img
                          src={safeCover}
                          alt={lang === 'en' ? evt.titleEn : evt.titleRw}
                          className="absolute inset-0 w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1218]/90 via-[#0D1218]/35 to-[#0D1218]/20" />
                        <div className="relative z-10 h-full p-5 flex flex-col justify-between">
                          <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase text-[#FAD201]">
                            <span>{isPast ? (lang === 'en' ? 'Recap' : 'Incamake') : evt.typeLabel}</span>
                            <span className="text-white/95 tabular-nums">{evt.dateLabel}</span>
                          </div>
                          <div>
                            <p className="text-[18px] sm:text-[20px] font-display font-bold leading-snug text-white line-clamp-2">
                              {lang === 'en' ? evt.titleEn : evt.titleRw}
                            </p>
                            {evt.galleryPhotos.length > 0 && (
                              <p className="text-xs font-mono text-[#E2E8F0] mt-1 inline-flex items-center gap-1">
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>{evt.galleryPhotos.length} photos</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </button>
                    ) : (
                      <LuminousCover
                        variant={coverVariant}
                        scrim
                        className={`p-5 sm:p-6 text-white ${
                          viewMode === 'list' ? 'md:w-80 shrink-0 min-h-[180px]' : 'aspect-[16/9]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-white/95">
                          <span>AI Education Rwanda</span>
                          <span className="tabular-nums">{evt.dateLabel}</span>
                        </div>
                        <div>
                          <p className="text-[20px] sm:text-[22px] font-display font-bold leading-snug text-balance text-white">
                            {lang === 'en' ? evt.titleEn : evt.titleRw}
                          </p>
                          <p className="text-sm text-white/90 mt-1">{evt.speaker}</p>
                        </div>
                      </LuminousCover>
                    )}

                    {/* Card Body */}
                    <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                      <div>
                        <p className="text-[15px] font-semibold text-[#007A38] mb-1.5">
                          {formatLabel} · {evt.typeLabel} · {evt.languageLabel}
                        </p>
                        <h2 className="text-[22px] sm:text-[24px] font-display font-bold text-[#14191F] leading-[1.25] tracking-[-0.015em] mb-2.5">
                          {onOpenProgramme ? (
                            <button
                              type="button"
                              onClick={() => onOpenProgramme(evt.slug)}
                              className="text-left hover:text-[#007A38] transition-colors"
                            >
                              {lang === 'en' ? evt.titleEn : evt.titleRw}
                            </button>
                          ) : (
                            lang === 'en' ? evt.titleEn : evt.titleRw
                          )}
                        </h2>
                        <p className="text-[15px] text-[#5D5D66] leading-relaxed line-clamp-2">
                          {lang === 'en' ? evt.descriptionEn : evt.descriptionRw}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-black/[0.06] flex flex-wrap items-end justify-between gap-4">
                        <div className="space-y-1.5 text-[15px] text-[#5D5D66] min-w-0 flex-1">
                          <p className="inline-flex items-center gap-2 tabular-nums truncate w-full">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              {evt.timeLabel} ({evt.timezone})
                            </span>
                          </p>
                          <p className="inline-flex items-center gap-2 tabular-nums truncate w-full">
                            <Calendar className="w-4 h-4 shrink-0" />
                            <span className="truncate">{evt.dateLabel}</span>
                          </p>
                          <p className="inline-flex items-center gap-2 truncate w-full">
                            {evt.format === 'online' ? (
                              <Video className="w-4 h-4 shrink-0" />
                            ) : (
                              <MapPin className="w-4 h-4 shrink-0" />
                            )}
                            <span className="truncate">
                              {lang === 'en' ? evt.locationEn : evt.locationRw}
                            </span>
                          </p>
                        </div>

                        <div className="shrink-0">
                          {isPast ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (onOpenProgramme) onOpenProgramme(evt.slug);
                                else setReplayEvent(evt);
                              }}
                              className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-semibold text-[#007A38] border border-[#007A38]/40 hover:bg-[#ECFDF5] rounded-lg transition-colors whitespace-nowrap"
                            >
                              <span>
                                {hasRecapExtras
                                  ? lang === 'en'
                                    ? 'View Recap'
                                    : 'Reba Incamake'
                                  : lang === 'en'
                                    ? 'View Details'
                                    : 'Reba Byose'}
                              </span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          ) : evt.status === 'cancelled' ? (
                            <span className="text-sm font-mono text-[#DC2626]">
                              {lang === 'en' ? 'Cancelled' : 'Byahagaritswe'}
                            </span>
                          ) : evt.status === 'fully_booked' ||
                            (evt.capacity > 0 && (evt.registeredCount ?? 0) >= evt.capacity) ? (
                            <span className="text-sm font-mono text-[#D97706]">
                              {lang === 'en' ? 'Fully Booked' : 'Byuzuye'}
                            </span>
                          ) : registered ? (
                            <div className="flex flex-col items-end gap-1.5">
                              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A38]">
                                <CheckCircle2 className="w-4 h-4" />
                                <span>{lang === 'en' ? 'Registered' : 'Byemejwe'}</span>
                              </span>
                              <div className="flex items-center gap-3">
                                {evt.meetingUrl && (
                                  <a
                                    href={evt.meetingUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-sm font-medium text-[#007A38] underline"
                                  >
                                    {lang === 'en' ? 'Join' : 'Injira'}
                                  </a>
                                )}
                                <button
                                  type="button"
                                  disabled={cancellingId === evt.id}
                                  onClick={() => handleCancelRsvp(evt)}
                                  className="text-sm text-[#5D5D66] hover:text-[#DC2626] underline"
                                >
                                  {cancellingId === evt.id
                                    ? '...'
                                    : lang === 'en'
                                      ? 'Cancel'
                                      : 'Hagarika'}
                                </button>
                              </div>
                            </div>
                          ) : canRsvp(evt) ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (!user) {
                                  onSignIn();
                                } else {
                                  setRsvpEvent(evt);
                                  setRsvpError(null);
                                  setDoneMessage(null);
                                }
                              }}
                              className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg transition-colors whitespace-nowrap"
                            >
                              {lang === 'en' ? 'Register' : 'Iyandikishe'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Fallback Replay Modal (only if no onOpenProgramme handler passed) */}
      {replayEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-black/10 rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-display font-bold text-[#14191F]">
                {lang === 'en' ? 'Session Recording & Notes' : 'Inyandiko n’Amashusho y’Ikiganiro'}
              </h2>
              <button
                type="button"
                onClick={() => setReplayEvent(null)}
                className="px-3 py-1.5 text-sm font-medium text-[#5D5D66] hover:text-[#14191F] rounded-lg hover:bg-[#EEF2F6]"
              >
                {lang === 'en' ? 'Close' : 'Funga'}
              </button>
            </div>
            <p className="text-lg font-semibold text-[#14191F]">
              {lang === 'en' ? replayEvent.titleEn : replayEvent.titleRw}
            </p>
            <p className="text-[15px] text-[#5D5D66] leading-relaxed">
              {lang === 'en' ? replayEvent.descriptionEn : replayEvent.descriptionRw}
            </p>
            {(replayEvent.recordingUrl || replayEvent.meetingUrl) && (
              <a
                href={replayEvent.recordingUrl || replayEvent.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
              >
                <span>{lang === 'en' ? 'Watch Replay' : 'Reba Ikiganiro'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* RSVP Modal */}
      {rsvpEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-black/10 rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-xl font-display font-bold text-[#14191F]">
                {lang === 'en' ? 'Confirm Event Registration' : 'Emeza Kwiyandikisha'}
              </h2>
              <button
                type="button"
                onClick={() => setRsvpEvent(null)}
                className="px-3 py-1.5 text-sm font-medium text-[#5D5D66] hover:text-[#14191F] rounded-lg hover:bg-[#EEF2F6]"
              >
                {lang === 'en' ? 'Close' : 'Funga'}
              </button>
            </div>

            {doneMessage ? (
              <div className="space-y-4">
                <p className="text-[15px] text-[#007A38] font-medium">{doneMessage}</p>
                {rsvpEvent.meetingUrl && (
                  <a
                    href={rsvpEvent.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#007A38] underline"
                  >
                    <span>{lang === 'en' ? 'Save Session Link' : 'Bika Link y’Ikiganiro'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setRsvpEvent(null)}
                  className="w-full min-h-[44px] px-5 py-3 text-[15px] font-semibold text-white bg-[#007A38] rounded-lg"
                >
                  {lang === 'en' ? 'Done' : 'Byarangiye'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmRsvp} className="space-y-5">
                <div>
                  <p className="text-lg font-semibold text-[#14191F]">
                    {lang === 'en' ? rsvpEvent.titleEn : rsvpEvent.titleRw}
                  </p>
                  <p className="text-[15px] text-[#5D5D66] mt-1">
                    {rsvpEvent.dateLabel} · {rsvpEvent.timeLabel} ({rsvpEvent.timezone})
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#14191F] mb-2">
                    {lang === 'en' ? 'Attendance preference' : 'Uko uzitabira'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAttendanceMode('online')}
                      className={`min-h-[44px] px-4 py-2.5 text-[15px] font-medium rounded-lg border ${
                        attendanceMode === 'online'
                          ? 'bg-[#007A38] text-white border-[#007A38]'
                          : 'bg-white text-[#14191F] border-black/15'
                      }`}
                    >
                      {lang === 'en' ? 'Online Stream' : 'Kuri Interineti'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendanceMode('kigali_in_person')}
                      className={`min-h-[44px] px-4 py-2.5 text-[15px] font-medium rounded-lg border ${
                        attendanceMode === 'kigali_in_person'
                          ? 'bg-[#007A38] text-white border-[#007A38]'
                          : 'bg-white text-[#14191F] border-black/15'
                      }`}
                    >
                      {lang === 'en' ? 'Kigali In-Person' : 'I Kigali Imbonankubone'}
                    </button>
                  </div>
                </div>

                {rsvpError && (
                  <p className="text-sm text-[#DC2626] bg-[#FEF2F2] border border-[#DC2626]/20 rounded-lg px-4 py-3">
                    {rsvpError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[44px] px-5 py-3 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
                >
                  {saving
                    ? lang === 'en'
                      ? 'Confirming...'
                      : 'Birabikwa...'
                    : lang === 'en'
                      ? 'Confirm Registration'
                      : 'Emeza'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
