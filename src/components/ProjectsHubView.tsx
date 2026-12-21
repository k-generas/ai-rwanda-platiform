import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import type {
  Course,
  CourseProjectDef,
  Language,
  PageRoute,
  ResourceItem,
  RubricConfig
} from '../types';
import {
  COURSES,
  FINAL_PROJECT_RUBRIC_7,
  LEARNING_TOOLS,
  PRACTICAL_PROJECTS,
  TEMPLATE_RESOURCES
} from '../data/curriculum';
import { parseCourseProjects, parseRubricCriteria } from '../lib/domain';
import { isSafeUrl } from './LessonBlocksRenderer';
import { LuminousCover } from './BrandVisuals';

interface ProjectsHubViewProps {
  lang: Language;
  courses?: Course[];
  rubrics?: RubricConfig[];
  resources?: ResourceItem[];
  onNavigate: (route: PageRoute) => void;
}

export function ProjectsHubView({
  lang,
  courses = COURSES,
  rubrics = [],
  resources = [],
  onNavigate
}: ProjectsHubViewProps) {
  const catalog = courses.length > 0 ? courses : COURSES;
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    catalog.find((c) => c.id === 'challenge-28')?.id || catalog[0]?.id || 'challenge-28'
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedCourse =
    catalog.find((c) => c.id === selectedCourseId) ?? catalog[0] ?? COURSES[0];

  const dynamicProjects: CourseProjectDef[] = useMemo(() => {
    const parsed = parseCourseProjects(selectedCourse);
    if (parsed.length > 0) return parsed;
    if (selectedCourse?.id === 'challenge-28') {
      return PRACTICAL_PROJECTS.map((p) => ({
        id: p.key,
        key: p.key,
        number: p.number,
        titleEn: p.title.en,
        titleRw: p.title.rw,
        summaryEn: p.summary.en,
        summaryRw: p.summary.rw,
        deliverableEn: p.deliverable.en,
        deliverableRw: p.deliverable.rw,
        tools: p.tools,
        workflowStepsEn: p.workflowSteps.en,
        workflowStepsRw: p.workflowSteps.rw,
        isRequired: true
      }));
    }
    return [];
  }, [selectedCourse]);

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    dynamicProjects[0]?.id ?? 'custom'
  );

  const activeProject =
    dynamicProjects.find((p) => p.id === selectedProjectId || p.key === selectedProjectId) ??
    dynamicProjects[0] ??
    null;

  const activeRubric = useMemo(
    () =>
      rubrics.find((r) => r.courseId === selectedCourse?.id) ??
      rubrics.find((r) => r.courseId === 'challenge-28') ??
      null,
    [rubrics, selectedCourse?.id]
  );

  const rubricCriteria = useMemo(() => {
    if (activeRubric) return parseRubricCriteria(activeRubric);
    if (selectedCourse?.id === 'challenge-28') {
      return FINAL_PROJECT_RUBRIC_7.map((c) => ({
        id: c.id,
        labelEn: c.criterion.en,
        labelRw: c.criterion.rw,
        descriptionEn: c.description.en,
        descriptionRw: c.description.rw,
        weightPct: c.weightPct
      }));
    }
    return parseRubricCriteria(null);
  }, [activeRubric, selectedCourse?.id]);

  const displayResources = useMemo(() => {
    const matching = resources.filter(
      (r) => !r.courseId || r.courseId === 'all' || r.courseId === selectedCourse?.id
    );
    if (matching.length > 0) {
      return matching.map((r) => ({
        id: r.id,
        courseId: r.courseId,
        category: r.category,
        title: { en: r.titleEn, rw: r.titleRw || r.titleEn },
        description: { en: r.descriptionEn, rw: r.descriptionRw || r.descriptionEn },
        filename: r.filename,
        externalUrl: r.externalUrl,
        contentEn: r.contentEn,
        contentRw: r.contentRw || r.contentEn
      }));
    }
    return TEMPLATE_RESOURCES.map((r) => ({
      ...r,
      courseId: 'all',
      externalUrl: undefined as string | undefined
    }));
  }, [resources, selectedCourse?.id]);

  const handleDownloadMarkdown = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-14">
      {/* Header */}
      <LuminousCover
        variant="banner"
        className="rounded-2xl text-white p-8 sm:p-12 lg:p-14 shadow-xs border border-[#14191F]/15"
      >
        <p className="text-xs font-mono uppercase tracking-[0.14em] font-semibold text-[#FAD201] mb-3">
          {lang === 'en' ? 'Practical Builds, Tools & Templates' : 'Imishinga, Ibikoresho n’Impapuro'}
        </p>
        <h1 className="text-[34px] sm:text-[46px] lg:text-[54px] font-display font-extrabold tracking-[-0.03em] leading-[1.06] mb-3">
          {lang === 'en' ? (
            <>
              Projects &amp; <span className="text-[#38BDF8]">Downloadable</span> Resources
            </>
          ) : (
            'Imishinga Ngiro n’Ibikoresho byo Gukuramo'
          )}
        </h1>
        <p className="text-[15px] sm:text-[18px] text-[#E2E8F0] leading-relaxed max-w-2xl">
          {lang === 'en'
            ? 'Every learner completes practical builds using free-tier tools—or proposes a custom workflow solving a real local problem.'
            : 'Buri munyeshuri akora umushinga ufatika akoresheje porogaramu z’ubuntu cyangwa agahimba uwe ukemura ikibazo cyo hafi.'}
        </p>
      </LuminousCover>

      {/* Practical Projects Interactive Explorer */}
      <section className="bg-white border border-black/[0.08] rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[28px] sm:text-[36px] font-display font-bold tracking-[-0.025em] text-[#14191F]">
              {lang === 'en' ? '01. Practical Course Projects' : '01. Imishinga y’Amasomo'}
            </h2>
            <p className="text-[15px] text-[#5D5D66] mt-1">
              {selectedCourse?.code} · {selectedCourse?.title[lang]}
              {selectedCourse?.allowCustomProject !== false && (
                <span className="text-[#007A38] font-medium">
                  {' '}
                  ·{' '}
                  {lang === 'en'
                    ? 'Custom proposals accepted'
                    : 'Imishinga yihariye iremewe'}
                </span>
              )}
            </p>
          </div>

          {catalog.length > 1 && (
            <select
              aria-label={lang === 'en' ? 'Select course projects' : 'Hitamo isomo'}
              value={selectedCourse?.id}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedProjectId('');
              }}
              className="px-3.5 py-2 text-sm border border-black/15 rounded-xl bg-white"
            >
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title[lang]}
                </option>
              ))}
            </select>
          )}
        </div>

        {dynamicProjects.length === 0 ? (
          <div className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-display font-bold text-[#14191F]">
                {lang === 'en'
                  ? 'Open-Ended Practical Project Track'
                  : 'Umushinga Wihariye w’Umunyeshuri'}
              </h3>
              <p className="text-[15px] text-[#5D5D66] mt-1 max-w-2xl">
                {selectedCourse?.allowCustomProject !== false
                  ? lang === 'en'
                    ? 'Learners in this course submit a custom practical AI project solving a real-world workflow problem using the evaluation rubric below.'
                    : 'Abanyeshuri muri iri somo batanga umushinga wihariye ukemura ikibazo cyo hafi hakurikijwe ibipimo by’amanota.'
                  : lang === 'en'
                    ? 'Practical projects for this course are guided inside individual daily lessons.'
                    : 'Imishinga y’iri somo iboneka imbere mu masomo ya buri munsi.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg whitespace-nowrap shrink-0"
            >
              {lang === 'en' ? 'Submit in Dashboard' : 'Tanga Umushinga'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              {dynamicProjects.map((proj) => {
                const active = activeProject ? proj.id === activeProject.id : false;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => setSelectedProjectId(proj.id)}
                    className={`w-full text-left px-4 py-4 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#007A38] text-white border-[#007A38]'
                        : 'bg-[#F4F7FA] text-[#14191F] border-black/[0.08] hover:border-black/25'
                    }`}
                  >
                    <p
                      className={`text-sm font-mono tabular-nums mb-1 ${
                        active ? 'text-white/90' : 'text-[#007A38]'
                      }`}
                    >
                      Project {proj.number}
                    </p>
                    <p className="text-[16px] font-semibold">
                      {lang === 'en' ? proj.titleEn : proj.titleRw || proj.titleEn}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeProject && (
              <div className="lg:col-span-7 bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-6 sm:p-8">
                <p className="text-[15px] font-mono text-[#007A38] mb-2">
                  Project {activeProject.number}
                  {activeProject.tools.length > 0
                    ? ` · ${activeProject.tools.join(' · ')}`
                    : ''}
                </p>
                <h3 className="text-2xl sm:text-[28px] font-display font-bold text-[#14191F] mb-3">
                  {lang === 'en'
                    ? activeProject.titleEn
                    : activeProject.titleRw || activeProject.titleEn}
                </h3>
                <p className="text-[15px] sm:text-[17px] text-[#5D5D66] leading-relaxed mb-6">
                  {lang === 'en'
                    ? activeProject.summaryEn
                    : activeProject.summaryRw || activeProject.summaryEn}
                </p>

                {((lang === 'en'
                  ? activeProject.workflowStepsEn
                  : activeProject.workflowStepsRw) || activeProject.workflowStepsEn).length > 0 && (
                  <>
                    <h4 className="text-[15px] font-semibold text-[#14191F] mb-3">
                      {lang === 'en'
                        ? 'Architecture & Execution Steps'
                        : 'Imiterere n’Intambwe z’Umushinga'}
                    </h4>
                    <ol className="space-y-2.5 mb-6">
                      {(lang === 'en'
                        ? activeProject.workflowStepsEn
                        : activeProject.workflowStepsRw.length > 0
                          ? activeProject.workflowStepsRw
                          : activeProject.workflowStepsEn
                      ).map((step, i) => (
                        <li
                          key={`${activeProject.id}_step_${i}`}
                          className="bg-white border border-black/[0.06] rounded-xl px-4 py-3.5 text-[15px] text-[#14191F] flex items-start gap-3"
                        >
                          <span className="font-mono text-[15px] text-[#007A38] tabular-nums mt-0.5">
                            {`0${i + 1}`}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </>
                )}

                <div className="pt-4 border-t border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[15px] font-semibold text-[#14191F]">
                      {lang === 'en' ? 'Expected Deliverable' : 'Ibisabwa Gutangwa'}
                    </p>
                    <p className="text-[14px] text-[#5D5D66] mt-0.5">
                      {lang === 'en'
                        ? activeProject.deliverableEn
                        : activeProject.deliverableRw || activeProject.deliverableEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#005727] rounded-lg whitespace-nowrap shrink-0"
                  >
                    {lang === 'en' ? 'Submit in Dashboard' : 'Tanga Umushinga'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Evaluation Rubric Preview */}
        {rubricCriteria.length > 0 && (
          <div className="pt-4 border-t border-black/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#14191F]">
                {lang === 'en'
                  ? `Project Evaluation Rubric (${selectedCourse?.code}) · Pass ≥${activeRubric?.passThreshold ?? 70}%`
                  : `Ibipimo by’Amanota (${selectedCourse?.code}) · Fatizo ≥${activeRubric?.passThreshold ?? 70}%`}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
              {rubricCriteria.map((c, idx) => (
                <div
                  key={c.id}
                  className={`border rounded-xl p-3 ${
                    idx % 3 === 0
                      ? 'bg-[#EBF7FD] border-[#009ADE]/20'
                      : idx % 3 === 1
                        ? 'bg-[#ECF9F2] border-[#009E49]/20'
                        : 'bg-[#FEF9E1] border-[#C89B00]/20'
                  }`}
                >
                  <p className="text-xs text-[#14191F]/80 leading-snug font-medium">
                    {lang === 'en' ? c.labelEn : c.labelRw || c.labelEn}
                  </p>
                  <p
                    className={`text-sm font-mono font-semibold mt-1 tabular-nums ${
                      idx % 3 === 0
                        ? 'text-[#0073A8]'
                        : idx % 3 === 1
                          ? 'text-[#007A38]'
                          : 'text-[#8A6D00]'
                    }`}
                  >
                    {c.weightPct}%
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Downloadable Worksheets & Templates */}
      <section>
        <h2 className="text-[28px] sm:text-[36px] font-display font-bold tracking-[-0.025em] text-[#14191F] mb-2">
          {lang === 'en' ? '02. Downloadable Learning Templates' : '02. Impapuro z’Imyitozo zo Gukuramo'}
        </h2>
        <p className="text-[15px] text-[#5D5D66] mb-6">
          {lang === 'en'
            ? 'Lightweight markdown worksheets for prompt design, workflow mapping, human approval, and capstone rubrics.'
            : 'Impapuro nto zorohera telefoni zigufasha gutegura amabwiriza, imiyoboro n’umushinga wa nyuma.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {displayResources.map((res) => {
            const content = lang === 'en' ? res.contentEn : res.contentRw;
            return (
              <div
                key={res.id}
                className="bg-white border border-black/[0.08] rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <p className="text-sm font-mono text-[#007A38] mb-1">
                    {res.filename}
                    {res.courseId && res.courseId !== 'all' ? ` · ${res.courseId}` : ''}
                  </p>
                  <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F] mb-2">
                    {res.title[lang]}
                  </h3>
                  <p className="text-[15px] text-[#5D5D66] leading-relaxed mb-5">
                    {res.description[lang]}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-black/[0.06]">
                  <button
                    type="button"
                    onClick={() => handleDownloadMarkdown(res.filename, content)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#14191F] rounded-lg hover:bg-[#232329] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Download .md' : 'Kuramo (.md)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(res.id, content)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#14191F] border border-black/15 rounded-lg hover:border-black/30 transition-colors"
                  >
                    {copiedId === res.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#007A38]" />
                        <span>{lang === 'en' ? 'Copied' : 'Byakoporowe'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Copy text' : 'Kopora'}</span>
                      </>
                    )}
                  </button>
                  {res.externalUrl && isSafeUrl(res.externalUrl) && (
                    <a
                      href={res.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#007A38] border border-[#007A38]/25 rounded-lg hover:bg-[#ECF9F2]"
                    >
                      <span>{lang === 'en' ? 'Open Link' : 'Fungura Link'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9 Tools Directory */}
      <section>
        <h2 className="text-[21px] sm:text-[25px] font-bold tracking-[-0.02em] leading-[1.22] font-display text-[#14191F] mb-2">
          {lang === 'en' ? '03. Free-Tier Tools You Will Explore' : '03. Porogaramu Wiga Gukoresha'}
        </h2>
        <p className="text-[15px] text-[#5D5D66] mb-6">
          {lang === 'en'
            ? 'No paid software subscription is required for the 28-Day Practical AI Challenge.'
            : 'Nta porogaramu igomba kwishyurwa isabwa mu cyiciro cy’iminsi 28.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {LEARNING_TOOLS.map((tool) => (
            <div
              key={tool.name}
              className="bg-[#F4F7FA] border border-black/[0.08] rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-[18px] sm:text-[20px] font-bold tracking-[-0.015em] leading-[1.3] font-display text-[#14191F]">{tool.name}</h3>
                  <a
                    href={tool.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Visit ${tool.name}`}
                    className="text-[#5D5D66] hover:text-[#14191F]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <p className="text-sm font-medium text-[#007A38] mb-2">{tool.category[lang]}</p>
                <p className="text-sm text-[#5D5D66] leading-relaxed mb-3">{tool.purpose[lang]}</p>
              </div>
              <p className="text-[15px] font-mono text-[#14191F]/75 pt-3 border-t border-black/[0.06]">
                {tool.freeTierNote[lang]}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
