import React from 'react';
import type { Language, PageRoute } from '../types';
import { BrandLogoMark, BrandRingsMotif } from './BrandVisuals';

interface FooterProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ lang, onChangeLang, onNavigate }: FooterProps) {
  return (
    <footer className="relative overflow-hidden bg-[#0D1218] text-white mt-16 pb-20 lg:pb-0 border-t border-white/10">
      <BrandRingsMotif
        className="absolute -right-28 -bottom-32 w-[480px] h-[480px]"
        opacity={0.14}
      />
      <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
          <div className="md:col-span-5">
            <div className="inline-flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shrink-0">
                <BrandLogoMark className="w-6 h-6" />
              </div>
              <p className="text-base font-display font-extrabold tracking-[-0.02em] text-white">
                AI Education <span className="text-[#38BDF8]">Rwanda</span>
              </p>
            </div>
            <p className="text-[14px] sm:text-[15px] text-[#CBD5E1] leading-relaxed max-w-sm mb-5">
              {lang === 'en'
                ? 'Learn AI. Apply AI. Build with AI. Practical bilingual AI education for students, professionals, and businesses.'
                : 'Iga AI. Koresha AI. Wubake na AI. Uburezi bwa AI bufatika mu Cyongereza no mu Kinyarwanda.'}
            </p>
            <div className="inline-flex items-center gap-2 text-sm text-[#CBD5E1]">
              <span>{lang === 'en' ? 'Language:' : 'Ururimi:'}</span>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`font-semibold transition-colors ${lang === 'en' ? 'text-[#FAD201] underline underline-offset-4' : 'hover:text-white'}`}
              >
                English
              </button>
              <span aria-hidden="true" className="text-white/40">/</span>
              <button
                type="button"
                onClick={() => onChangeLang('rw')}
                className={`font-semibold transition-colors ${lang === 'rw' ? 'text-[#FAD201] underline underline-offset-4' : 'hover:text-white'}`}
              >
                Kinyarwanda
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-[14px]">
            <p className="text-xs font-mono uppercase tracking-wider text-[#38BDF8] font-semibold mb-3">
              {lang === 'en' ? 'Platform & Learning' : 'Isomero n’Amasomo'}
            </p>
            <button type="button" onClick={() => onNavigate('courses')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Courses & 28-Day Challenge' : 'Amasomo y’Iminsi 28'}
            </button>
            <button type="button" onClick={() => onNavigate('guides')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Practical AI Guides' : 'Inyandiko Ngiro za AI'}
            </button>
            <button type="button" onClick={() => onNavigate('topics')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Rwanda Sector Hubs' : 'Ibyiciro bya AI mu Rwanda'}
            </button>
            <button type="button" onClick={() => onNavigate('events')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Live Workshops & Events' : 'Ibiganiro n’Amahugurwa'}
            </button>
            <button type="button" onClick={() => onNavigate('projects')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Projects & Free Tools' : 'Imishinga & Ibikoresho'}
            </button>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-[14px]">
            <p className="text-xs font-mono uppercase tracking-wider text-[#38BDF8] font-semibold mb-3">
              {lang === 'en' ? 'Trust, Standards & Verification' : 'Icyizere & Amategeko'}
            </p>
            <button type="button" onClick={() => onNavigate('verify')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Verify a Certificate' : 'Genzura Impamyabumenyi'}
            </button>
            <button type="button" onClick={() => onNavigate('about')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'About & FAQ' : 'Ibyacu & Ibibazo'}
            </button>
            <button type="button" onClick={() => onNavigate('contact')} className="block text-[#CBD5E1] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Contact & Partnerships' : 'Twandikire'}
            </button>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-[13px]">
              <button type="button" onClick={() => onNavigate('editorial-policy')} className="text-[#CBD5E1] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'Editorial Policy' : 'Ubwanditsi'}
              </button>
              <button type="button" onClick={() => onNavigate('ai-ethics')} className="text-[#CBD5E1] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'AI Ethics' : 'Imyitwarire'}
              </button>
              <button type="button" onClick={() => onNavigate('terms')} className="text-[#CBD5E1] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'Terms' : 'Amategeko'}
              </button>
              <button type="button" onClick={() => onNavigate('privacy')} className="text-[#CBD5E1] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'Privacy' : 'Ibanga'}
              </button>
              <button type="button" onClick={() => onNavigate('sitemap')} className="text-[#CBD5E1] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'HTML Sitemap' : 'Urutonde rwose'}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#94A3B8]">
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
