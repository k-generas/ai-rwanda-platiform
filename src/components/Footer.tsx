import React from 'react';
import type { Language, PageRoute } from '../types';
import { BrandLogoMark } from './BrandVisuals';

interface FooterProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ lang, onChangeLang, onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-black/[0.08] bg-white mt-16 pb-20 lg:pb-0">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-black/[0.06]">
          <div className="md:col-span-5">
            <div className="inline-flex items-center gap-2.5 mb-2.5">
              <BrandLogoMark className="w-7 h-7 shrink-0" />
              <p className="text-base font-display font-semibold text-[#0D0D0F]">
                AI Education Rwanda
              </p>
            </div>
            <p className="text-[15px] text-[#5D5D66] leading-relaxed max-w-sm mb-4">
              {lang === 'en'
                ? 'Learn AI. Apply AI. Build with AI. Practical bilingual AI education for students, professionals, and businesses.'
                : 'Iga AI. Koresha AI. Wubake na AI. Uburezi bwa AI bufatika mu Cyongereza no mu Kinyarwanda.'}
            </p>
            <div className="inline-flex items-center gap-2 text-sm text-[#5D5D66]">
              <span>{lang === 'en' ? 'Language:' : 'Ururimi:'}</span>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`font-medium ${lang === 'en' ? 'text-[#0D0D0F] underline' : ''}`}
              >
                English
              </button>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => onChangeLang('rw')}
                className={`font-medium ${lang === 'rw' ? 'text-[#0D0D0F] underline' : ''}`}
              >
                Kinyarwanda
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2 text-[15px]">
            <p className="text-sm font-semibold text-[#0D0D0F] mb-3">
              {lang === 'en' ? 'Platform & Learning' : 'Isomero n’Amasomo'}
            </p>
            <button type="button" onClick={() => onNavigate('courses')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Courses & 28-Day Challenge' : 'Amasomo y’Iminsi 28'}
            </button>
            <button type="button" onClick={() => onNavigate('guides')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Practical AI Guides' : 'Inyandiko Ngiro za AI'}
            </button>
            <button type="button" onClick={() => onNavigate('topics')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Rwanda Sector Hubs' : 'Ibyiciro bya AI mu Rwanda'}
            </button>
            <button type="button" onClick={() => onNavigate('events')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Live Workshops & Events' : 'Ibiganiro n’Amahugurwa'}
            </button>
            <button type="button" onClick={() => onNavigate('projects')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Projects & Free Tools' : 'Imishinga & Ibikoresho'}
            </button>
          </div>

          <div className="md:col-span-4 space-y-2 text-[15px]">
            <p className="text-sm font-semibold text-[#0D0D0F] mb-3">
              {lang === 'en' ? 'Trust, Standards & Verification' : 'Icyizere & Amategeko'}
            </p>
            <button type="button" onClick={() => onNavigate('verify')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Verify a Certificate' : 'Genzura Impamyabumenyi'}
            </button>
            <button type="button" onClick={() => onNavigate('about')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'About & FAQ' : 'Ibyacu & Ibibazo'}
            </button>
            <button type="button" onClick={() => onNavigate('contact')} className="block text-[#5D5D66] hover:text-[#0D0D0F] text-left">
              {lang === 'en' ? 'Contact & Partnerships' : 'Twandikire'}
            </button>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-sm">
              <button type="button" onClick={() => onNavigate('editorial-policy')} className="text-[#5D5D66] hover:text-[#0D0D0F]">
                {lang === 'en' ? 'Editorial Policy' : 'Ubwanditsi'}
              </button>
              <button type="button" onClick={() => onNavigate('ai-ethics')} className="text-[#5D5D66] hover:text-[#0D0D0F]">
                {lang === 'en' ? 'AI Ethics' : 'Imyitwarire'}
              </button>
              <button type="button" onClick={() => onNavigate('terms')} className="text-[#5D5D66] hover:text-[#0D0D0F]">
                {lang === 'en' ? 'Terms' : 'Amategeko'}
              </button>
              <button type="button" onClick={() => onNavigate('privacy')} className="text-[#5D5D66] hover:text-[#0D0D0F]">
                {lang === 'en' ? 'Privacy' : 'Ibanga'}
              </button>
              <button type="button" onClick={() => onNavigate('sitemap')} className="text-[#5D5D66] hover:text-[#0D0D0F]">
                {lang === 'en' ? 'HTML Sitemap' : 'Urutonde rwose'}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-[#5D5D66]">
          <p>© 2026 AI Education Rwanda. Kigali, Rwanda.</p>
          <p>
            {lang === 'en'
              ? 'Aligned with Rwanda Law No. 058/2021 on personal data protection.'
              : 'Byubahiriza Itegeko N° 058/2021 rirengera amakuru bwite mu Rwanda.'}
          </p>
        </div>
      </div>
    </footer>
  );
}
