import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Mail,
  MapPin,
  ShieldCheck
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Course, Language, PageRoute, ProgrammeRecord, SeoArticle } from '../types';
import { COURSES, WORKSHOP_EVENTS } from '../data/curriculum';
import { SEO_TOPICS } from '../lib/seoContent';
import {
  isAnalyticsOptedOut,
  setAnalyticsOptOut,
  trackEvent
} from '../lib/analytics';

interface TrustPagesViewProps {
  mode:
    | 'contact'
    | 'editorial-policy'
    | 'ai-ethics'
    | 'privacy'
    | 'terms'
    | 'sitemap'
    | 'not-found';
  lang: Language;
  courses?: Course[];
  articles?: SeoArticle[];
  programmes?: ProgrammeRecord[];
  onNavigate: (route: PageRoute) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenGuide: (slug: string, articleLang?: Language) => void;
  onOpenTopic: (slug: string) => void;
  onOpenProgramme: (slugOrId: string) => void;
}

export function TrustPagesView({
  mode,
  lang,
  courses = COURSES,
  articles = [],
  programmes = [],
  onNavigate,
  onSelectCourse,
  onOpenGuide,
  onOpenTopic,
  onOpenProgramme
}: TrustPagesViewProps) {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('Student / Enrollment Question');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [analyticsOptOut, setLocalOptOut] = useState(() => isAnalyticsOptedOut());

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactBusy(true);
    setContactError(null);
    const id = `inq_${Date.now()}`;
    const path = `inquiries/${id}`;
    try {
      const checkRes = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          type: 'contact'
        })
      });
      if (!checkRes.ok) {
        const errBody = (await checkRes.json().catch(() => ({}))) as { error?: string };
        setContactError(
          errBody.error ||
            (lang === 'rw'
              ? 'Wohereje ubutumwa bwinshi. Tegereza akanya wongere ugerageze.'
              : 'Too many submissions right now. Please wait a minute and try again.')
        );
        return;
      }

      await setDoc(doc(db, 'inquiries', id), {
        id,
        type: 'contact',
        name: contactName.trim(),
        email: contactEmail.trim(),
        topic: contactTopic,
        message: contactMsg.trim(),
        createdAt: serverTimestamp()
      });
      trackEvent('contact_submit', { topic: contactTopic });
      setContactSent(true);
      setContactName('');
      setContactEmail('');
      setContactMsg('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setContactBusy(false);
    }
  };

  if (mode === 'not-found') {
    return (
      <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-16 text-center space-y-5">
        <p className="text-sm font-mono uppercase text-[#007A38]">404 · Not Found</p>
        <h1 className="text-[36px] sm:text-[44px] font-display font-bold tracking-[-0.025em] text-[#14191F]">
          {lang === 'rw' ? 'Urupapuro ntirubonetse' : 'Page not found'}
        </h1>
        <p className="text-[16px] sm:text-[17px] text-[#5D5D66] leading-relaxed">
          {lang === 'rw'
            ? 'Aho ushaka ntihakiboneka cyangwa hashobora kuba harimuwe. Hitamo rimwe mu mashami akurikira.'
            : 'The URL you opened does not match a published page. Jump back into our courses, Rwanda AI guides, or topic hubs below.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
          >
            {lang === 'rw' ? 'Ahabanza' : 'Back to Home'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="px-5 py-2.5 text-[15px] font-semibold text-[#14191F] bg-white border border-black/15 rounded-lg hover:border-black/35"
          >
            {lang === 'rw' ? 'Amasomo' : 'Browse Courses'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('guides')}
            className="px-5 py-2.5 text-[15px] font-semibold text-[#14191F] bg-white border border-black/15 rounded-lg hover:border-black/35"
          >
            {lang === 'rw' ? 'Inyandiko Ngiro' : 'Practical Guides'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sitemap')}
            className="px-5 py-2.5 text-[15px] font-semibold text-[#14191F] bg-white border border-black/15 rounded-lg hover:border-black/35"
          >
            {lang === 'rw' ? 'Ibice byose' : 'HTML Sitemap'}
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'contact') {
    return (
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <header className="max-w-2xl space-y-2.5">
          <p className="text-sm font-mono uppercase text-[#007A38]">
            {lang === 'rw' ? 'Twandikire' : 'Contact & Partnerships'}
          </p>
          <h1 className="text-[34px] sm:text-[46px] font-display font-bold tracking-[-0.03em] leading-[1.08] text-[#14191F]">
            {lang === 'rw'
              ? 'Vugana na AI Education Rwanda'
              : 'Contact AI Education Rwanda'}
          </h1>
          <p className="text-[16px] sm:text-[18px] text-[#5D5D66] leading-relaxed">
            {lang === 'rw'
              ? 'Ukeneye ubufasha ku masomo, amahugurwa y’ikigo, amashuri ya TVET cyangwa kugenzura impamyabumenyi? Twandikire.'
              : 'Questions about learner enrollments, TVET/university collaborations, or SME & NGO workshops in Kigali and across Rwanda?'}
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-4">
              <h2 className="text-[20px] font-display font-bold text-[#14191F]">
                {lang === 'rw' ? 'Aho Tubarizwa' : 'Direct Channels'}
              </h2>
              <div className="space-y-3 text-[15px] text-[#5D5D66]">
                <p className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#007A38] shrink-0 mt-0.5" />
                  <span>Kigali, Rwanda · Online &amp; In-Person Workshops</span>
                </p>
                <p className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#007A38] shrink-0 mt-0.5" />
                  <span>
                    {lang === 'rw'
                      ? 'Ubutumwa bwose bwoherejwe kuri uru rubuga busubizwa mu masaha 24–48 y’akazi.'
                      : 'All inquiries submitted here are logged directly for education & support staff review within 1–2 business days.'}
                  </span>
                </p>
              </div>
              <div className="pt-3 border-t border-black/[0.06] flex flex-wrap gap-3 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigate('verify')}
                  className="font-semibold text-[#007A38] hover:underline"
                >
                  {lang === 'rw' ? 'Genzura Impamyabumenyi' : 'Verify a Certificate'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="font-semibold text-[#007A38] hover:underline"
                >
                  {lang === 'rw' ? 'Ibibazo Bikunze Kubazwa' : 'Read FAQ'}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-8">
            {contactSent ? (
              <div className="bg-[#ECFDF5] border border-[#007A38]/25 rounded-xl p-6 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#007A38] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-[18px] font-bold text-[#14191F]">
                    {lang === 'rw' ? 'Ubutumwa bwakiriwe' : 'Inquiry received'}
                  </h2>
                  <p className="text-[15px] text-[#5D5D66] mt-1">
                    {lang === 'rw'
                      ? 'Murakoze. Itsinda ryacu rizagusubiza vuba kuri imeri yawe.'
                      : 'Thank you. Our team will review your note and respond via email.'}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label htmlFor="contact-page-name" className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'rw' ? 'Amazina yose' : 'Full name'}
                  </label>
                  <input
                    id="contact-page-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="contact-page-email" className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'rw' ? 'Imeri' : 'Email address'}
                  </label>
                  <input
                    id="contact-page-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="contact-page-topic" className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'rw' ? 'Ingingo' : 'Topic'}
                  </label>
                  <select
                    id="contact-page-topic"
                    value={contactTopic}
                    onChange={(e) => setContactTopic(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-[15px] border border-black/15 rounded-lg bg-white"
                  >
                    <option>Student / Enrollment Question</option>
                    <option>TVET / University Partnership</option>
                    <option>Corporate / NGO Workshop</option>
                    <option>Certificate Verification Support</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact-page-msg" className="block text-sm font-medium text-[#14191F] mb-1">
                    {lang === 'rw' ? 'Ubutumwa' : 'Message'}
                  </label>
                  <textarea
                    id="contact-page-msg"
                    rows={4}
                    required
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-[15px] border border-black/15 rounded-lg"
                  />
                </div>
                {contactError && (
                  <p className="text-sm text-[#DC2626] bg-[#FEF2F2] border border-[#DC2626]/20 rounded-lg px-3 py-2">
                    {contactError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={contactBusy}
                  className="px-6 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
                >
                  {contactBusy
                    ? lang === 'rw'
                      ? 'Birimo koherezwa...'
                      : 'Sending...'
                    : lang === 'rw'
                      ? 'Ohereza ubutumwa'
                      : 'Send message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'sitemap') {
    const publicCourses = courses.filter(
      (c) => c.status !== 'draft' && c.status !== 'archived' && c.visibility !== 'private' && c.visibility !== 'unlisted'
    );
    const publishedArticles = articles.filter((a) => a.status === 'published' && !a.noIndex);
    const publicProgs = programmes.filter((p) => p.status !== 'draft' && p.status !== 'cancelled');

    return (
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <header className="max-w-2xl space-y-2">
          <p className="text-sm font-mono uppercase text-[#007A38]">HTML Sitemap</p>
          <h1 className="text-[34px] sm:text-[42px] font-display font-bold text-[#14191F]">
            {lang === 'rw' ? 'Urutonde rw’Ibice byose by’Urubuga' : 'Platform Directory & Sitemap'}
          </h1>
          <p className="text-[16px] text-[#5D5D66]">
            {lang === 'rw'
              ? 'Gera vuba ku masomo yose, ibyiciro, inyandiko ngiro, amahugurwa n’amahame y’urubuga.'
              : 'Browse every public course, Rwanda sector hub, bilingual guide, workshop programme, and trust policy page.'}
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[19px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Amasomo' : 'Courses'}
            </h2>
            <ul className="space-y-2 text-[15px]">
              <li>
                <button type="button" onClick={() => onNavigate('courses')} className="text-[#007A38] font-medium hover:underline text-left">
                  {lang === 'rw' ? 'Urutonde rw’amasomo yose' : 'All Courses Catalog'}
                </button>
              </li>
              {publicCourses.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => onSelectCourse(c.id)} className="text-[#27272A] hover:text-[#007A38] hover:underline text-left">
                    {c.title[lang]}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[19px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Ibyiciro mu Rwanda' : 'Rwanda Topic Hubs'}
            </h2>
            <ul className="space-y-2 text-[15px]">
              <li>
                <button type="button" onClick={() => onNavigate('topics')} className="text-[#007A38] font-medium hover:underline text-left">
                  {lang === 'rw' ? 'Reba Ibyiciro byose' : 'All Topic Hubs'}
                </button>
              </li>
              {SEO_TOPICS.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => onOpenTopic(t.slug)} className="text-[#27272A] hover:text-[#007A38] hover:underline text-left">
                    {t.title[lang]}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[19px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Inyandiko Ngiro' : 'Educational Guides'}
            </h2>
            <ul className="space-y-2 text-[15px]">
              <li>
                <button type="button" onClick={() => onNavigate('guides')} className="text-[#007A38] font-medium hover:underline text-left">
                  {lang === 'rw' ? 'Inyandiko zose' : 'All Guides'}
                </button>
              </li>
              {publishedArticles.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => onOpenGuide(a.slug, a.language)} className="text-[#27272A] hover:text-[#007A38] hover:underline text-left">
                    {a.title} ({a.language.toUpperCase()})
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[19px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Gahunda n’Amahugurwa' : 'Programmes & Workshops'}
            </h2>
            <ul className="space-y-2 text-[15px]">
              <li>
                <button type="button" onClick={() => onNavigate('events')} className="text-[#007A38] font-medium hover:underline text-left">
                  {lang === 'rw' ? 'Ibikorwa n’Amahugurwa' : 'Events & Workshops'}
                </button>
              </li>
              {(publicProgs.length > 0 ? publicProgs : WORKSHOP_EVENTS).map((p) => {
                const label = 'titleEn' in p ? (lang === 'rw' ? p.titleRw : p.titleEn) : p.title[lang];
                const target = 'slug' in p && p.slug ? p.slug : p.id;
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => onOpenProgramme(target)} className="text-[#27272A] hover:text-[#007A38] hover:underline text-left">
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[19px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Icyizere & Amategeko' : 'Trust, Governance & Policies'}
            </h2>
            <ul className="space-y-2 text-[15px]">
              {(
                [
                  ['about', lang === 'rw' ? 'Ibyerekeye AI Education Rwanda' : 'About & Mission'],
                  ['contact', lang === 'rw' ? 'Twandikire' : 'Contact Us'],
                  ['verify', lang === 'rw' ? 'Genzura Impamyabumenyi' : 'Certificate Verification'],
                  ['editorial-policy', lang === 'rw' ? 'Amahame y’Ubwanditsi' : 'Editorial Policy'],
                  ['ai-ethics', lang === 'rw' ? 'Imyitwarire Myiza kuri AI' : 'AI Ethics & Safety Policy'],
                  ['privacy', lang === 'rw' ? 'Politiki y’Amakuru Bwite' : 'Privacy Policy (Law 058/2021)'],
                  ['terms', lang === 'rw' ? 'Amabwiriza yo Gukoresha' : 'Terms & Conditions']
                ] as Array<[PageRoute, string]>
              ).map(([r, label]) => (
                <li key={r}>
                  <button type="button" onClick={() => onNavigate(r)} className="text-[#27272A] hover:text-[#007A38] hover:underline text-left">
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 space-y-3">
            <h2 className="text-[19px] font-display font-bold text-[#14191F]">
              {lang === 'rw' ? 'Imfashanyigisho za Search Engine' : 'Machine-Readable Endpoints'}
            </h2>
            <ul className="space-y-2 text-[15px] font-mono">
              <li>
                <a href="/sitemap.xml" className="inline-flex items-center gap-1.5 text-[#007A38] hover:underline">
                  <FileText className="w-4 h-4" /> /sitemap.xml
                </a>
              </li>
              <li>
                <a href="/sitemap-index.xml" className="inline-flex items-center gap-1.5 text-[#007A38] hover:underline">
                  <FileText className="w-4 h-4" /> /sitemap-index.xml
                </a>
              </li>
              <li>
                <a href="/robots.txt" className="inline-flex items-center gap-1.5 text-[#007A38] hover:underline">
                  <ShieldCheck className="w-4 h-4" /> /robots.txt
                </a>
              </li>
            </ul>
          </section>
        </div>
      </div>
    );
  }

  // Editorial Policy, AI Ethics, Privacy Policy, or Terms
  const policyContent: Record<
    'editorial-policy' | 'ai-ethics' | 'privacy' | 'terms',
    {
      kicker: string;
      title: { en: string; rw: string };
      lead: { en: string; rw: string };
      sections: Array<{ heading: { en: string; rw: string }; body: { en: string; rw: string } }>;
    }
  > = {
    'editorial-policy': {
      kicker: 'Editorial & Curriculum Review Standards',
      title: {
        en: 'Editorial Policy & Bilingual Accuracy Standards',
        rw: 'Amahame yo Gutegura no Kugenzura Inyandiko n’Amasomo'
      },
      lead: {
        en: 'Every public guide and bilingual course unit on AI Education Rwanda goes through practical workflow verification before publication.',
        rw: 'Buri somo n’inyandiko isohoka kuri AI Education Rwanda bigenzurwa n’itsinda ry’abarimu mbere yo kugezwa ku banyeshuri.'
      },
      sections: [
        {
          heading: { en: '1. Practical Grounding Over Hype', rw: '1. Ubushobozi Bufatika aho Kwogeza' },
          body: {
            en: 'We never publish fabricated job placement rates, invented learner reviews, or guaranteed income claims. Workflows are tested on accessible tools available in Rwanda.',
            rw: 'Ntitujya twandika imibare ihimbwe cyangwa ibinyoma byizeza umusaruro udashoboka. Buri gikorwa kigomba kuba cyageragejwe.'
          }
        },
        {
          heading: { en: '2. Human-Reviewed Kinyarwanda & English', rw: '2. Igenzura ry’Indimi Zombi' },
          body: {
            en: 'Kinyarwanda guides are authored or reviewed directly for clear comprehension rather than pushed live as unchecked machine translations.',
            rw: 'Inyandiko zo mu Kinyarwanda zitegurwa cyangwa zikagenzurwa n’abantu kugira ngo zisobanuke neza.'
          }
        },
        {
          heading: { en: '3. Correction & Update Cadence', rw: '3. Kuvugurura Amakuru' },
          body: {
            en: 'Tools evolve rapidly. Each published guide displays its last update timestamp and can be revised or unpublished in our editorial workspace if tool interfaces change.',
            rw: 'Buri nyandiko igaragaza itariki yaherukiyeho kuvugururwa kugira ngo abanyeshuri bahore babona amakuru agezweho.'
          }
        }
      ]
    },
    'ai-ethics': {
      kicker: 'AI Ethics & Classroom Integrity',
      title: {
        en: 'Responsible AI Usage & Human Verification Policy',
        rw: 'Amahame yo Gukoresha AI mu Bunyangamugayo n’Umutekano'
      },
      lead: {
        en: 'Practical AI education means teaching learners when to trust, how to verify, and what must stay strictly confidential.',
        rw: 'Kwiga AI mu buryo bwiza bisobanura kumenya igihe cyo kugenzura ibisubizo no kurinda amakuru bwite.'
      },
      sections: [
        {
          heading: { en: '1. Human-in-the-Loop Verification', rw: '1. Igenzura Rikorwa n’Umuntu' },
          body: {
            en: 'Generative AI systems can invent citations, prices, legal statutes, or numerical totals. Learners are trained to verify all outputs against primary sources.',
            rw: 'AI ishobora kwihimbira amakuru cyangwa imibare. Abanyeshuri bigishwa kugenzura buri gisubizo mbere yo kugikoresha.'
          }
        },
        {
          heading: { en: '2. Personal Data & Privacy Safeguards', rw: '2. Kurinda Amakuru Bwite' },
          body: {
            en: 'Never enter National IDs, full client contact lists, patient files, or Mobile Money financial credentials into external consumer AI prompts.',
            rw: 'Irinde gushyira indangamuntu, nimero z’abantu cyangwa amakuru y’imari mu bikoresho rusange bya AI.'
          }
        },
        {
          heading: { en: '3. Academic & Workplace Honesty', rw: '3. Ubunyangamugayo mu Masomo no mu Kazi' },
          body: {
            en: 'Capstone projects require clear problem definitions, documented human review notes, and genuine test runs rather than unedited copy-paste text.',
            rw: 'Imishinga isuzumwa harebwe uruhare nyakuri rw’umunyeshuri mu kuyitegura no kuyigerageza.'
          }
        }
      ]
    },
    privacy: {
      kicker: 'Rwanda Law No. 058/2021 Alignment',
      title: {
        en: 'Privacy Policy & Consent Controls',
        rw: 'Politiki yo Kurinda Amakuru Bwite (Itegeko No. 058/2021)'
      },
      lead: {
        en: 'AI Education Rwanda minimizes data collection and protects learner accounts, enrollments, and project records under Rwanda Law No. 058/2021 relating to the protection of personal data and privacy.',
        rw: 'AI Education Rwanda ikusanya amakuru make akenewe gusa mu gutanga amasomo no kugenzura impamyabumenyi hakurikijwe Itegeko No. 058/2021.'
      },
      sections: [
        {
          heading: { en: '1. What Information We Collect', rw: '1. Amakuru Akusanywa' },
          body: {
            en: 'Account sign-in email, display name, language choice, course progress, project submissions, and masked payment transaction references required for enrollment verification. Mobile Money PINs are never requested or stored.',
            rw: 'Imeri, izina, ururimi wahisemo, aho ugeze mu masomo, n’inomero y’ubwishyu isuzumwa. PIN ya Mobile Money ntishobora gusabwa cyangwa kubikwa.'
          }
        },
        {
          heading: { en: '2. Zero PII in Public Analytics', rw: '2. Kutaranga Umuntu mu Mibare Rusange' },
          body: {
            en: 'Anonymous page and course-interest events exclude private admin/learner workspaces and never transmit names, emails, or phone numbers. You may opt out at any time using the switch below.',
            rw: 'Imibare y’abasura urubuga ntirangwa n’amazina, imeri cyangwa telefoni. Ushobora guhagarika ibipimo hasi aha.'
          }
        },
        {
          heading: { en: '3. Your Rights', rw: '3. Uburenganzira Bwawe' },
          body: {
            en: 'You may request review, correction, or deletion of your account data via our Contact page.',
            rw: 'Ushobora gusaba ko amakuru yawe asuzumwa, akosorwa cyangwa asibwa unyuze ku rupapuro rwo kutwandikira.'
          }
        }
      ]
    },
    terms: {
      kicker: 'Platform Terms of Service',
      title: {
        en: 'Terms & Conditions of Enrollment',
        rw: 'Amabwiriza yo Gukoresha Urubuga n’Iyandikisha'
      },
      lead: {
        en: 'Clear, transparent rules governing course access, practical submissions, certificate verification, and respectful community participation.',
        rw: 'Amategeko asobanutse agenga kwiyandikisha mu masomo, kohereza imishinga no kugenzura impamyabumenyi.'
      },
      sections: [
        {
          heading: { en: '1. Course Access & Free Samples', rw: '1. Amasomo y’Ubuntu n’Ayishyurwa' },
          body: {
            en: 'Sample lessons are freely accessible to evaluate teaching quality before enrolling. Full cohort lessons unlock upon verified payment or official sponsorship grant.',
            rw: 'Amasomo y’ubuntu afunguye ku buntu mbere yo kwiyandikisha. Ayandi afunguka nyuma yo kwemeza ubwishyu.'
          }
        },
        {
          heading: { en: '2. Credential Integrity', rw: '2. Ukuri kw’Impamyabumenyi' },
          body: {
            en: 'Certificates are issued solely after completing required coursework and passing assessments/project review (>=70%). They verify practical training with AI Education Rwanda and do not claim government or university accreditation unless explicitly stated.',
            rw: 'Impamyabumenyi zihabwa abashoje amasomo bagatsinda isuzuma n’umushinga (>=70%).'
          }
        },
        {
          heading: { en: '3. Acceptable Use', rw: '3. Imikoreshereze Yemewe' },
          body: {
            en: 'Learners may not scrape private routes, impersonate staff, or attempt unauthorized access to admin or other learner accounts.',
            rw: 'Birabujijwe kugerageza kwinjira mu makuru y’abandi banyeshuri cyangwa mu buyobozi bw’urubuga.'
          }
        }
      ]
    }
  };

  const docData = policyContent[mode];

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <header className="space-y-3 border-b border-black/[0.08] pb-6">
        <p className="text-sm font-mono uppercase text-[#007A38]">{docData.kicker}</p>
        <h1 className="text-[32px] sm:text-[42px] font-display font-bold tracking-[-0.025em] leading-[1.1] text-[#14191F]">
          {docData.title[lang]}
        </h1>
        <p className="text-[17px] text-[#5D5D66] leading-relaxed">{docData.lead[lang]}</p>
      </header>

      <div className="space-y-5">
        {docData.sections.map((sec) => (
          <section key={sec.heading.en} className="bg-white border border-black/[0.08] rounded-2xl p-6 space-y-2">
            <h2 className="text-[20px] font-display font-bold text-[#14191F]">{sec.heading[lang]}</h2>
            <p className="text-[15px] sm:text-[16px] text-[#5D5D66] leading-relaxed">{sec.body[lang]}</p>
          </section>
        ))}

        {mode === 'privacy' && (
          <section className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[17px] font-bold text-[#14191F]">
                {lang === 'rw' ? 'Amahitamo y’Ibipimo by’Urubuga' : 'Public Analytics Preference'}
              </h2>
              <p className="text-sm text-[#5D5D66] mt-0.5">
                {analyticsOptOut
                  ? lang === 'rw'
                    ? 'Ibipimo by’ubuziranenge birahagaritswe kuri iyi mudasobwa.'
                    : 'Anonymous measurement is currently paused on this browser.'
                  : lang === 'rw'
                    ? 'Ibipimo bidafite amakuru bwite birakora.'
                    : 'Only anonymous, non-PII public route metrics are enabled.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !analyticsOptOut;
                setAnalyticsOptOut(next);
                setLocalOptOut(next);
              }}
              className="px-4 py-2 text-sm font-semibold rounded-lg border border-black/15 bg-white hover:border-[#007A38] text-[#14191F] shrink-0"
            >
              {analyticsOptOut
                ? lang === 'rw'
                  ? 'Subukura ibipimo'
                  : 'Re-enable Anonymous Analytics'
                : lang === 'rw'
                  ? 'Hagarika ibipimo'
                  : 'Opt Out of Analytics'}
            </button>
          </section>
        )}
      </div>

      <div className="pt-4 border-t border-black/[0.08] flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#007A38] hover:underline"
        >
          <span>{lang === 'rw' ? 'Baza ikibazo cyangwa utwandikire' : 'Questions? Contact our team'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('courses')}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg"
        >
          {lang === 'rw' ? 'Reba Amasomo' : 'Explore Courses'}
        </button>
      </div>
    </div>
  );
}
