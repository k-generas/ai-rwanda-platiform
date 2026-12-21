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
    <footer className="relative overflow-hidden bg-[#0D1218] text-white mt-16 pb-24 lg:pb-6">
      {/* Branded 3-color Rwanda logo accent rule */}
      <div
        aria-hidden="true"
        className="w-full h-1 bg-gradient-to-r from-[#009ADE] via-[#FAD201] to-[#009E49]"
      />

      {/* Primary concentric logo ring trust watermark (clearly visible) */}
      <BrandRingsMotif
        className="absolute -right-20 sm:-right-10 top-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[500px] sm:h-[500px]"
        opacity={0.34}
      />
      {/* Subtle companion ring echoing the watermark on the opposite side */}
      <BrandRingsMotif
        className="hidden md:block absolute -left-40 -bottom-44 w-[360px] h-[360px]"
        opacity={0.14}
      />

      <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 pb-8 sm:pt-14 sm:pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/15">
          <div className="md:col-span-5">
            <div className="inline-flex items-center gap-3 mb-3.5">
              <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-xs">
                <BrandLogoMark className="w-7 h-7" />
              </div>
              <p className="text-lg font-display font-extrabold tracking-[-0.02em] text-white">
                AI Education <span className="text-[#38BDF8]">Rwanda</span>
              </p>
            </div>
            <p className="text-[14px] sm:text-[15px] text-[#E2E8F0] leading-relaxed max-w-sm mb-5">
              {lang === 'en'
                ? 'Learn AI. Apply AI. Build with AI. Practical bilingual AI education for students, professionals, and businesses.'
                : 'Iga AI. Koresha AI. Wubake na AI. Uburezi bwa AI bufatika mu Cyongereza no mu Kinyarwanda.'}
            </p>
            <div className="inline-flex items-center gap-2 text-sm text-[#E2E8F0]">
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
            <button type="button" onClick={() => onNavigate('courses')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Courses & 28-Day Challenge' : 'Amasomo y’Iminsi 28'}
            </button>
            <button type="button" onClick={() => onNavigate('guides')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Practical AI Guides' : 'Inyandiko Ngiro za AI'}
            </button>
            <button type="button" onClick={() => onNavigate('topics')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Rwanda Sector Hubs' : 'Ibyiciro bya AI mu Rwanda'}
            </button>
            <button type="button" onClick={() => onNavigate('events')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Live Workshops & Events' : 'Ibiganiro n’Amahugurwa'}
            </button>
            <button type="button" onClick={() => onNavigate('projects')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Projects & Free Tools' : 'Imishinga & Ibikoresho'}
            </button>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-[14px]">
            <p className="text-xs font-mono uppercase tracking-wider text-[#38BDF8] font-semibold mb-3">
              {lang === 'en' ? 'Trust, Standards & Verification' : 'Icyizere & Amategeko'}
            </p>
            <button type="button" onClick={() => onNavigate('verify')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Verify a Certificate' : 'Genzura Impamyabumenyi'}
            </button>
            <button type="button" onClick={() => onNavigate('about')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'About & FAQ' : 'Ibyacu & Ibibazo'}
            </button>
            <button type="button" onClick={() => onNavigate('contact')} className="block text-[#E2E8F0] hover:text-white transition-colors text-left">
              {lang === 'en' ? 'Contact & Partnerships' : 'Twandikire'}
            </button>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-[13px]">
              <button type="button" onClick={() => onNavigate('editorial-policy')} className="text-[#E2E8F0] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'Editorial Policy' : 'Ubwanditsi'}
              </button>
              <button type="button" onClick={() => onNavigate('ai-ethics')} className="text-[#E2E8F0] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'AI Ethics' : 'Imyitwarire'}
              </button>
              <button type="button" onClick={() => onNavigate('terms')} className="text-[#E2E8F0] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'Terms' : 'Amategeko'}
              </button>
              <button type="button" onClick={() => onNavigate('privacy')} className="text-[#E2E8F0] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'Privacy' : 'Ibanga'}
              </button>
              <button type="button" onClick={() => onNavigate('sitemap')} className="text-[#E2E8F0] hover:text-[#FAD201] transition-colors">
                {lang === 'en' ? 'HTML Sitemap' : 'Urutonde rwose'}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[#CBD5E1]">
          <p className="font-medium">© 2026 AI Education Rwanda. Kigali, Rwanda.</p>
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
