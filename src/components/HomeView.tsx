import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Video
} from 'lucide-react';
import type {
  Course,
  Language,
  PageRoute,
  PlatformSettings,
  ProgrammeRecord,
  SeoArticle
} from '../types';
import {
  COURSES,
  LEARNING_LEVELS,
  PRACTICAL_PROJECTS,
  UI_COPY,
  WORKSHOP_EVENTS
} from '../data/curriculum';
import { getCategoryLabel } from '../lib/seoContent';
import heroStudioBanner from '../assets/images/banner_academy_hero_1795639441836.jpg';
import workflowsStudioBanner from '../assets/images/banner_practical_workflows_1795639442156.jpg';
import { LuminousCover, type LuminousCoverVariant } from './BrandVisuals';

interface HomeViewProps {
  lang: Language;
  courses: Course[];
  programmes?: ProgrammeRecord[];
  articles?: SeoArticle[];
  platformSettings?: PlatformSettings | null;
  onNavigate: (route: PageRoute) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenSampleDay: (dayNumber: number) => void;
  onOpenGuide?: (slug: string, articleLang?: Language) => void;
  onQuickVerifyCert: (certId: string) => void;
}

const AUDIENCE_TRACK_BANNERS: Array<{
  key: string;
  variant: LuminousCoverVariant;
  title: { en: string; rw: string };
  subtitle: { en: string; rw: string };
  action: 'sample1' | 'projects' | 'courses' | 'challenge';
}> = [
  {
    key: 'beginners',
    variant: 'emerald',
    title: { en: 'For learners & beginners', rw: 'Ku banyeshuri n’abatangira' },
    subtitle: {
      en: 'Start the 28-Day Challenge with free Day 1 & Day 2 samples.',
      rw: 'Tangira amasomo y’iminsi 28 n’amasomo y’ubuntu.'
    },
    action: 'sample1'
  },
  {
    key: 'builders',
    variant: 'amber',
    title: { en: 'For builders', rw: 'Ku bubaka sisitemu' },
    subtitle: {
      en: 'Automate Google Forms, Sheets, and Make workflows.',
      rw: 'Huza Google Forms, Sheets n’imiyoboro yikoresha.'
    },
    action: 'projects'
  },
  {
    key: 'leaders',
    variant: 'teal',
    title: { en: 'For leaders & SMEs', rw: 'Ku bayobozi n’ibigo' },
    subtitle: {
      en: 'Explore 8 Rwanda sector tracks and team AI adoption.',
      rw: 'Reba inzego 8 z’akazi zifasha ibigo mu Rwanda.'
    },
    action: 'courses'
  },
  {
    key: 'education',
    variant: 'coral',
    title: { en: 'For education', rw: 'Mu burezi n’abarimu' },
    subtitle: {
      en: 'Bilingual lesson kits for TVET, university & teachers.',
      rw: 'Imfashanyigisho mu Cyongereza n’Ikinyarwanda.'
    },
    action: 'challenge'
  }
];

const COURSE_GRADIENT_COVERS: Record<string, LuminousCoverVariant> = {
  foundations: 'emerald',
  prompting: 'teal',
  automation: 'amber',
  agents: 'lime',
  industry: 'coral'
};

const HOME_EVENT_VARIANTS: LuminousCoverVariant[] = ['emerald', 'teal', 'amber'];

export function HomeView({
  lang,
  courses,
  programmes = [],
  articles = [],
  platformSettings,
  onNavigate,
  onSelectCourse,
  onOpenSampleDay,
  onOpenGuide,
  onQuickVerifyCert
}: HomeViewProps) {
  const [activeLevel, setActiveLevel] = useState<number>(1);
  const [certInput, setCertInput] = useState<string>('RW-AI-2026-0042');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [workflowImgFailed, setWorkflowImgFailed] = useState(false);
  const [openOutlines, setOpenOutlines] = useState<Record<string, boolean>>({});

  const selectedLevel =
    LEARNING_LEVELS.find((lvl) => lvl.level === activeLevel) || LEARNING_LEVELS[0];
  const featuredCourses = (courses.length > 0 ? courses : COURSES).slice(0, 3);

  const liveUpcoming = programmes
    .filter((p) => ['upcoming', 'registration_open', 'in_progress'].includes(p.status))
    .slice(0, 3)
    .map((p) => ({
      id: p.id,
      dateLabel: p.dateLabel,
      timeLabel: p.timeLabel,
      format: p.format,
      locationLabel: lang === 'en' ? p.locationEn : p.locationRw,
      languageLabel: p.languageLabel,
      titleLabel: lang === 'en' ? p.titleEn : p.titleRw,
      speaker: p.speaker
    }));

  const upcomingEvents =
    liveUpcoming.length > 0
      ? liveUpcoming
      : WORKSHOP_EVENTS.filter((e) => e.status === 'upcoming')
          .slice(0, 3)
          .map((e) => ({
            id: e.id,
            dateLabel: e.dateLabel,
            timeLabel: e.timeLabel,
            format: e.format,
            locationLabel: e.location[lang],
            languageLabel: e.languageLabel,
            titleLabel: e.title[lang],
            speaker: e.speaker
          }));

  const showVerifyBox = platformSettings?.enablePublicVerify !== false;

  const handleTrackCardClick = (action: 'sample1' | 'projects' | 'courses' | 'challenge') => {
    if (action === 'sample1') onOpenSampleDay(1);
    else if (action === 'projects') onNavigate('projects');
    else if (action === 'courses') onNavigate('courses');
    else onSelectCourse('challenge-28');
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 sm:space-y-10">
      {/* 1. Hero Banner — Full visible studio photo with directional scrim for crisp readability */}
      <section className="relative rounded-2xl overflow-hidden bg-[#14191F] min-h-[380px] sm:min-h-[440px] flex items-end border border-[#14191F]/15">
        {!heroImgFailed && (
          <img
            src={heroStudioBanner}
            alt={
              lang === 'en'
                ? 'Rwandan learners working together on laptops in a Kigali AI learning studio'
                : 'Abanyeshuri biga AI hamwe i Kigali'
            }
            loading="eager"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0D1218]/90 via-[#0D1218]/50 to-[#0D1218]/10"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1218]/78 via-[#0D1218]/20 to-transparent"
        />
        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col gap-6 text-white">
          <div className="max-w-3xl">
            <p className="text-xs sm:text-[13px] font-mono font-semibold uppercase tracking-[0.14em] text-[#FAD201] mb-3">
              {UI_COPY.hero.kicker[lang]}
            </p>
            <h1 className="text-[34px] sm:text-[50px] lg:text-[62px] font-display font-extrabold tracking-[-0.03em] leading-[1.04] text-balance mb-4">
              {UI_COPY.hero.headline[lang]}
            </h1>
            <p className="text-[15px] sm:text-[18px] text-[#E2E8F0] leading-relaxed max-w-2xl">
              {UI_COPY.hero.subheadline[lang]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectCourse('challenge-28')}
              className="inline-flex items-center gap-2 px-5 py-3 text-[15px] font-bold text-white bg-[#007A38] hover:bg-[#00662F] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>{UI_COPY.hero.primaryCta[lang]}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenSampleDay(1)}
              className="inline-flex items-center gap-2 px-5 py-3 text-[15px] font-bold text-[#14191F] bg-white hover:bg-[#EEF2F6] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>{UI_COPY.hero.secondaryCta[lang]}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenSampleDay(2)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm sm:text-[15px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC] underline underline-offset-4 whitespace-nowrap"
            >
              <span>{lang === 'en' ? 'Day 2: AI vs ML vs DL' : 'Umunsi wa 2: AI vs ML vs DL'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. "Build the AI skills Rwanda needs" 4-Track Section (OpenAI Academy Typography Scale) */}
      <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-10">
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-10">
          <h2 className="text-[28px] sm:text-[38px] lg:text-[42px] font-display font-bold tracking-[-0.025em] leading-[1.15] text-[#14191F] text-balance">
            {lang === 'en'
              ? 'Build the AI skills Rwanda needs'
              : 'Wubake ubumenyi bwa AI bukenewe mu Rwanda'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {AUDIENCE_TRACK_BANNERS.map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={() => handleTrackCardClick(card.action)}
              className="group text-left flex flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#007A38]"
            >
              <LuminousCover
                variant={card.variant}
                className="w-full h-36 rounded-xl mb-3.5 transition-transform duration-200 group-hover:scale-[1.01]"
              />
              <span className="text-[17px] sm:text-[18px] font-semibold text-[#007A38] group-hover:underline underline-offset-4">
                {card.title[lang]}
              </span>
              <span className="text-[15px] text-[#5D5D66] mt-1.5 leading-relaxed">
                {card.subtitle[lang]}
              </span>
            </button>
          ))}
        </div>

        {/* Clean 4-column Proof Figures Bar */}
        <div className="mt-9 pt-7 border-t border-black/[0.07] grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-2xl sm:text-3xl font-display font-extrabold text-[#14191F] tabular-nums">
              28 Days
            </p>
            <p className="text-sm text-[#5D5D66] mt-1">
              {lang === 'en' ? '5–12 min bilingual daily lessons' : 'Amasomo y’iminota 5–12 buri munsi'}
            </p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-display font-extrabold text-[#0073A8] tabular-nums">
              7 Levels
            </p>
            <p className="text-sm text-[#5D5D66] mt-1">
              {lang === 'en' ? 'From AI basics to real systems' : 'Kuva ku ntangiriro kugeza kuri sisitemu'}
            </p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-display font-extrabold text-[#14191F] tabular-nums">
              6 Projects
            </p>
            <p className="text-sm text-[#5D5D66] mt-1">
              {lang === 'en' ? 'Free-tier Workspace & Make builds' : 'Imishinga ikoresha porogaramu z’ubuntu'}
            </p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-display font-extrabold text-[#007A38] tabular-nums">
              1,000 RWF
            </p>
            <p className="text-sm text-[#5D5D66] mt-1">
              {lang === 'en' ? 'Pilot fee via MTN MoMo / Airtel' : 'Kwishyura na MTN MoMo / Airtel'}
            </p>
          </div>
        </div>
      </section>

      {/* 3. OpenAI Academy Course Cards Section ("ABOUT THE COURSES") */}
      <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[13px] sm:text-sm font-semibold tracking-wider text-[#007A38] uppercase mb-1.5">
              {lang === 'en' ? 'About the courses' : 'Ibyerekeye amasomo'}
            </p>
            <h2 className="text-[28px] sm:text-[38px] lg:text-[42px] font-display font-bold tracking-[-0.025em] leading-[1.15] text-[#14191F] text-balance">
              {lang === 'en' ? 'Learning is part of the work' : 'Kwiga ni igice cy’akazi ka buri munsi'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="inline-flex items-center gap-1.5 text-[15px] sm:text-base font-semibold text-[#007A38] hover:underline whitespace-nowrap"
          >
            <span>{lang === 'en' ? 'View all courses' : 'Reba amasomo yose'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredCourses.map((course) => {
            const coverGrad =
              COURSE_GRADIENT_COVERS[course.category] || COURSE_GRADIENT_COVERS.foundations;
            const outlineExpanded = Boolean(openOutlines[course.id]);
            return (
              <article
                key={course.id}
                className="bg-white border border-black/[0.08] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <LuminousCover variant={coverGrad} className="h-36 w-full" />
                  <div className="p-6">
                    <p className="text-[15px] font-semibold text-[#007A38] mb-2">
                      {course.code} · {course.durationDays} {lang === 'en' ? 'Days' : 'Iminsi'} ·{' '}
                      {course.status === 'active'
                        ? course.isFree || course.priceRwf === 0
                          ? lang === 'en'
                            ? 'Free'
                            : 'Ubuntu'
                          : `${course.priceRwf.toLocaleString()} RWF`
                        : lang === 'en'
                          ? 'Upcoming'
                          : 'Biri hafi'}
                    </p>
                    <h3 className="text-[22px] sm:text-[24px] font-display font-bold tracking-[-0.02em] leading-[1.25] text-[#14191F] mb-3">
                      {course.title[lang]}
                    </h3>
                    <p className="text-[15px] sm:text-[16px] text-[#5D5D66] leading-relaxed">
                      {course.description[lang]}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 space-y-4">
                  <div className="border-t border-black/[0.08] pt-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenOutlines((prev) => ({ ...prev, [course.id]: !prev[course.id] }))
                      }
                      className="w-full flex items-center justify-between text-[16px] font-semibold text-[#14191F] py-1.5"
                    >
                      <span>{lang === 'en' ? 'Course outline' : 'Incamake y’amasomo'}</span>
                      {outlineExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#5D5D66]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#5D5D66]" />
                      )}
                    </button>
                    {outlineExpanded && (
                      <ul className="mt-2.5 space-y-2 text-[14px] text-[#5D5D66]">
                        {course.outcomes[lang].slice(0, 4).map((out) => (
                          <li key={out} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#007A38] shrink-0 mt-0.5" />
                            <span>{out}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectCourse(course.id)}
                    className="w-full sm:w-auto px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg transition-colors"
                  >
                    {lang === 'en' ? 'Go to course' : 'Jya ku isomo'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Upcoming Events Section (Exact OpenAI Academy Visual Event Cards from Screenshot Comparison) */}
      <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[13px] sm:text-sm font-semibold tracking-wider text-[#007A38] uppercase mb-1.5">
              {lang === 'en' ? 'Live Workshops' : 'Amahugurwa Imbonankubone'}
            </p>
            <h2 className="text-[28px] sm:text-[38px] lg:text-[42px] font-display font-bold tracking-[-0.025em] leading-[1.15] text-[#14191F]">
              {lang === 'en' ? 'Upcoming Events' : 'Ibiganiro Biri Imbere'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-1.5 text-[15px] sm:text-base font-semibold text-[#007A38] hover:underline whitespace-nowrap"
          >
            <span>{lang === 'en' ? 'All events' : 'Ibiganiro byose'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {upcomingEvents.map((evt, idx) => {
            const coverVariant = HOME_EVENT_VARIANTS[idx % HOME_EVENT_VARIANTS.length];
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
            return (
              <article
                key={evt.id}
                className="bg-white border border-black/[0.08] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <LuminousCover variant={coverVariant} scrim className="aspect-[16/9] p-5 text-white">
                    <div className="flex items-center justify-between text-xs font-medium text-white/95">
                      <span>AI Education Rwanda</span>
                      <span className="tabular-nums">{evt.dateLabel}</span>
                    </div>
                    <div>
                      <p className="text-[20px] sm:text-[22px] font-display font-bold leading-snug text-balance text-white">
                        {evt.titleLabel}
                      </p>
                      <p className="text-sm text-white/90 mt-1">{evt.speaker}</p>
                    </div>
                  </LuminousCover>
                  <div className="p-6">
                    <p className="text-[15px] font-semibold text-[#007A38] mb-1.5">
                      {formatLabel} · {evt.languageLabel}
                    </p>
                    <h3 className="text-[21px] sm:text-[23px] font-display font-bold leading-[1.26] text-[#14191F]">
                      {evt.titleLabel}
                    </h3>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-3 border-t border-black/[0.06] flex items-end justify-between gap-3">
                  <div className="space-y-1.5 text-[15px] text-[#5D5D66] min-w-0">
                    <p className="inline-flex items-center gap-2 tabular-nums truncate w-full">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span className="truncate">{evt.timeLabel}</span>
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
                      <span className="truncate">{evt.locationLabel}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('events')}
                    className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {lang === 'en' ? 'Register' : 'Iyandikishe'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 5. 7 Learning Levels Interactive Framework */}
      <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-10">
        <div className="max-w-3xl mb-8">
          <p className="text-[13px] sm:text-sm font-semibold tracking-wider text-[#007A38] uppercase mb-1.5">
            {lang === 'en' ? 'Educational Framework' : 'Imiterere y’Imyigire'}
          </p>
          <h2 className="text-[28px] sm:text-[38px] lg:text-[42px] font-display font-bold tracking-[-0.025em] leading-[1.15] text-[#14191F] mb-3 text-balance">
            {lang === 'en'
              ? 'Seven levels from basic usage to AI systems'
              : 'Ibyiciro birindwi kuva ku ntangiriro kugeza kuri sisitemu za AI'}
          </h2>
          <p className="text-[15px] sm:text-[17px] text-[#5D5D66] leading-relaxed">
            {lang === 'en'
              ? 'Every cohort builds step by step—prioritizing practical workflows and human verification rather than empty hype.'
              : 'Buri cyiciro cyubaka intambwe ku yindi gishingiye ku bikorwa bifatika.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {LEARNING_LEVELS.map((item) => {
              const active = item.level === activeLevel;
              return (
                <button
                  key={item.level}
                  type="button"
                  onClick={() => setActiveLevel(item.level)}
                  className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[#007A38] text-white border-[#007A38]'
                      : 'bg-[#F4F7FA] text-[#14191F] border-black/[0.08] hover:border-black/25'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`text-sm font-mono tabular-nums shrink-0 ${
                        active ? 'text-white/90' : 'text-[#007A38]'
                      }`}
                    >
                      0{item.level}
                    </span>
                    <span className="text-[15px] sm:text-base font-semibold truncate">
                      {item.title[lang]}
                    </span>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#5D5D66]'}`} />
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 sm:p-8">
            <p className="text-sm font-mono text-[#007A38] mb-2 tabular-nums">
              {lang === 'en' ? `Level 0${selectedLevel.level}` : `Icyiciro cya 0${selectedLevel.level}`}
            </p>
            <h3 className="text-2xl sm:text-[28px] font-display font-bold text-[#14191F] mb-2.5">
              {selectedLevel.title[lang]}
            </h3>
            <p className="text-[15px] sm:text-[17px] text-[#5D5D66] leading-relaxed mb-6">
              {selectedLevel.summary[lang]}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              {selectedLevel.topics[lang].map((topic) => (
                <div
                  key={topic}
                  className="bg-white border border-black/[0.06] rounded-xl px-4 py-3.5 text-[14px] sm:text-[15px] text-[#14191F] flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#007A38] shrink-0 mt-0.5" />
                  <span>{topic}</span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-black/[0.08]">
              <p className="text-sm font-semibold text-[#14191F] mb-1">
                {lang === 'en' ? 'Expected learner outcome' : 'Icyo umunyeshuri ageraho'}
              </p>
              <p className="text-[15px] text-[#5D5D66] leading-relaxed">
                {selectedLevel.outcome[lang]}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Practical Projects + Prompt Templates + Certificate Quick Verify */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[13px] sm:text-sm font-semibold tracking-wider text-[#007A38] uppercase mb-1">
                {lang === 'en' ? 'Hands-On Portfolio' : 'Imishinga Ngiro'}
              </p>
              <h2 className="text-2xl sm:text-[32px] font-display font-bold text-[#14191F]">
                {lang === 'en' ? 'Six projects learners build' : 'Imishinga 6 abanyeshuri bubaka'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-[15px] font-semibold text-[#007A38] hover:underline whitespace-nowrap"
            >
              {lang === 'en' ? 'Open tools & templates ->' : 'Fungura ibikoresho ->'}
            </button>
          </div>

          <div className="space-y-3">
            {PRACTICAL_PROJECTS.map((proj) => (
              <div
                key={proj.key}
                className="bg-[#F4F7FA] border border-black/[0.07] rounded-xl p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-1.5">
                  <span className="text-[16px] font-semibold text-[#14191F]">
                    {proj.number}. {proj.title[lang]}
                  </span>
                  <span className="text-xs sm:text-sm text-[#5D5D66] font-mono shrink-0">
                    {proj.tools.slice(0, 2).join(' · ')}
                  </span>
                </div>
                <p className="text-[14px] sm:text-[15px] text-[#5D5D66] leading-relaxed">
                  {proj.summary[lang]}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="relative min-h-[240px] flex-1 rounded-2xl overflow-hidden bg-[#14191F] border border-black/[0.08] flex items-end">
            {!workflowImgFailed && (
              <img
                src={workflowsStudioBanner}
                alt={
                  lang === 'en'
                    ? 'Study desk with laptop, notebook, and smartphone'
                    : 'Ibikoresho byo kwiga AI'
                }
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setWorkflowImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#14191F]/90 via-[#14191F]/45 to-transparent"
            />
            <div className="relative z-10 p-6 text-white flex flex-col items-start gap-4 w-full">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider font-semibold text-[#FAD201] mb-1.5">
                  {lang === 'en' ? 'Phone & Laptop Ready' : 'Kuri Telefoni & Mudasobwa'}
                </p>
                <p className="text-xl sm:text-2xl font-display font-extrabold leading-snug">
                  {lang === 'en'
                    ? 'Copy prompt templates cleanly into daily tools.'
                    : 'Koporora inyandiko z’imyitozo ako kanya.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="px-5 py-2.5 text-[15px] font-bold text-white bg-[#007A38] hover:bg-[#00662F] rounded-lg whitespace-nowrap"
              >
                {lang === 'en' ? 'Browse templates' : 'Reba imishinga'}
              </button>
            </div>
          </div>

          {showVerifyBox && (
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8">
              <p className="text-[13px] sm:text-sm font-semibold tracking-wider text-[#007A38] uppercase mb-1.5">
                {lang === 'en' ? 'Credential Verification' : 'Igenzura ry’Impamyabumenyi'}
              </p>
              <h3 className="text-2xl font-display font-bold text-[#14191F] mb-2">
                {lang === 'en'
                  ? 'Verify a Certificate of Completion'
                  : 'Genzura ukuri kw’Impamyabumenyi'}
              </h3>
              <p className="text-[15px] text-[#5D5D66] mb-5 leading-relaxed">
                {lang === 'en'
                  ? 'Verify issued credentials by Certificate ID (sample: RW-AI-2026-0042).'
                  : 'Genzura impamyabumenyi ukoresheje nimero yayo (urugero: RW-AI-2026-0042).'}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (certInput.trim()) onQuickVerifyCert(certInput.trim());
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={certInput}
                  onChange={(e) => setCertInput(e.target.value)}
                  placeholder="RW-AI-2026-0042"
                  aria-label="Certificate ID"
                  className="flex-1 px-4 py-2.5 text-base font-mono bg-[#F4F7FA] border border-black/15 rounded-lg focus:outline-none focus:border-[#007A38]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {lang === 'en' ? 'Verify ID' : 'Genzura'}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* 7. Bilingual Guides & Rwanda Sector Topic Hubs */}
      {(() => {
        const langGuides = articles.filter(
          (a) => a.status === 'published' && a.language === lang
        );
        const featuredGuides = (
          langGuides.length >= 3
            ? langGuides
            : articles.filter((a) => a.status === 'published')
        ).slice(0, 3);

        return (
          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-[13px] sm:text-sm font-mono font-semibold tracking-wider text-[#007A38] uppercase mb-1">
                  {lang === 'en' ? 'Rwanda Knowledge Base' : 'Inyandiko Ngiro mu Rwanda'}
                </p>
                <h2 className="text-[22px] sm:text-[28px] font-display font-bold text-[#14191F] leading-tight mb-2">
                  {lang === 'en'
                    ? 'Practical AI guides by sector in English and Kinyarwanda'
                    : 'Inyandiko z’ubumenyi bwa AI zishingiye ku nzego mu Rwanda'}
                </h2>
                <p className="text-[15px] text-[#5D5D66] leading-relaxed">
                  {lang === 'en'
                    ? 'Explore verified workflows for Rwandan students, teachers, small businesses, job seekers, nonprofits, and cooperatives.'
                    : 'Reba imikoreshereze yagenzuwe ku banyeshuri, abarimu, abacuruzi bato, imiryango n’ubuhinzi.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('guides')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>{lang === 'en' ? 'Browse AI Guides' : 'Soma Inyandiko'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('topics')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-[15px] font-semibold text-[#14191F] border border-black/15 hover:border-black/35 rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>{lang === 'en' ? 'Sector Hubs' : 'Ibyiciro'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('events')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-[15px] font-semibold text-[#0077B3] bg-[#E8F6FC] hover:bg-[#D5EEFA] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Live Workshops' : 'Amahugurwa'}</span>
                </button>
              </div>
            </div>

            {featuredGuides.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-black/[0.06]">
                {featuredGuides.map((guide) => (
                  <button
                    key={guide.id}
                    type="button"
                    onClick={() => {
                      if (onOpenGuide) onOpenGuide(guide.slug, guide.language);
                      else onNavigate('guides');
                    }}
                    className="group text-left bg-[#F4F7FA] hover:bg-[#ECF9F2] border border-black/[0.06] hover:border-[#007A38]/30 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase tracking-wide text-[#007A38]">
                        <span className="truncate">
                          {getCategoryLabel(guide.category, guide.language)}
                        </span>
                        <span className="text-[#5D5D66] shrink-0">
                          {guide.readingMinutes || 5} min
                        </span>
                      </div>
                      <h3 className="text-[16px] font-display font-bold text-[#14191F] leading-snug group-hover:text-[#007A38] transition-colors">
                        {guide.title}
                      </h3>
                      <p className="text-[14px] text-[#5D5D66] leading-relaxed line-clamp-2">
                        {guide.excerpt}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#007A38]">
                      <span>{guide.language === 'rw' ? 'Soma inyandiko' : 'Read guide'}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })()}
    </div>
  );
}
