import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  Edit3,
  FileText,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import type { CareerEducation, CareerExperience } from '../types/lifeos';
import { uid } from '../utils/helpers';

export const CareerView: React.FC = () => {
  const { data, updateSection } = useLifeOS();
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const career = data.career;

  const updateField = <K extends keyof typeof career>(field: K, value: (typeof career)[K]) => {
    updateSection('career', (prev) => ({ ...prev, [field]: value }));
  };

  const addExperience = () => {
    const newExp: CareerExperience = {
      id: uid('exp'),
      role: 'Cargo / Função',
      company: 'Nome da Empresa',
      location: 'Remoto',
      startDate: '2024-01',
      endDate: 'Atual',
      description: 'Resumo das responsabilidades principais.',
      highlights: ['Principal conquista ou entrega'],
    };
    updateField('experiences', [newExp, ...career.experiences]);
  };

  const updateExperience = (id: string, patch: Partial<CareerExperience>) => {
    updateField(
      'experiences',
      career.experiences.map((e) => (e.id === id ? { ...e, ...patch } : e))
    );
  };

  const deleteExperience = (id: string) => {
    updateField(
      'experiences',
      career.experiences.filter((e) => e.id !== id)
    );
  };

  const addEducation = () => {
    const newEdu: CareerEducation = {
      id: uid('edu'),
      degree: 'Curso / Graduação',
      institution: 'Instituição',
      period: '2020 - 2024',
      details: '',
    };
    updateField('education', [newEdu, ...career.education]);
  };

  const updateEducation = (id: string, patch: Partial<CareerEducation>) => {
    updateField(
      'education',
      career.education.map((e) => (e.id === id ? { ...e, ...patch } : e))
    );
  };

  const deleteEducation = (id: string) => {
    updateField(
      'education',
      career.education.filter((e) => e.id !== id)
    );
  };

  const addLink = () => {
    updateField('links', [...career.links, { id: uid('link'), label: 'Portfólio', url: 'https://' }]);
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Carreira & Currículo</h2>
          <p className="text-sm text-slate-400">
            Mantenha suas informações profissionais sempre atualizadas e exporte seu CV em PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                mode === 'preview' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Visualizar CV
            </button>
            <button
              onClick={() => setMode('edit')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                mode === 'edit' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" /> Editar Dados
            </button>
          </div>
          <button
            onClick={() => {
              setMode('preview');
              setTimeout(() => window.print(), 100);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500"
          >
            <Printer className="h-4 w-4" /> Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      {mode === 'preview' ? (
        /* Clean Printable CV Sheet */
        <div className="print-only-cv mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-slate-900 shadow-2xl">
          <header className="border-b border-slate-200 pb-6">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">{career.fullName}</h1>
            <p className="mt-1 text-base font-medium text-indigo-700">{career.headline}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
              {career.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" /> {career.email}
                </span>
              )}
              {career.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-400" /> {career.phone}
                </span>
              )}
              {career.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" /> {career.location}
                </span>
              )}
              {career.links.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-700 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" /> {link.label}
                </a>
              ))}
            </div>
          </header>

          {career.summary && (
            <section className="mt-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Resumo Profissional
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{career.summary}</p>
            </section>
          )}

          {career.experiences.length > 0 && (
            <section className="mt-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Experiência Profissional
              </h2>
              <div className="mt-3 space-y-5">
                {career.experiences.map((exp) => (
                  <div key={exp.id}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{exp.role}</h3>
                        <p className="text-sm font-medium text-slate-600">
                          {exp.company} {exp.location ? `• ${exp.location}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {exp.startDate} — {exp.endDate}
                      </span>
                    </div>
                    {exp.description && (
                      <p className="mt-1.5 text-sm text-slate-700">{exp.description}</p>
                    )}
                    {exp.highlights.length > 0 && (
                      <ul className="mt-1.5 list-disc pl-5 text-sm text-slate-700 space-y-1">
                        {exp.highlights.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {career.education.length > 0 && (
              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Formação Acadêmica
                </h2>
                <div className="mt-3 space-y-3">
                  {career.education.map((edu) => (
                    <div key={edu.id}>
                      <p className="text-sm font-semibold text-slate-900">{edu.degree}</p>
                      <p className="text-xs text-slate-600">
                        {edu.institution} • {edu.period}
                      </p>
                      {edu.details && <p className="mt-0.5 text-xs text-slate-500">{edu.details}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-4">
              {career.skills.length > 0 && (
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Habilidades
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {career.skills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 border border-slate-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {career.languages.length > 0 && (
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Idiomas
                  </h2>
                  <p className="mt-1 text-sm text-slate-700">{career.languages.join(' • ')}</p>
                </div>
              )}

              {career.certifications.length > 0 && (
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Certificações
                  </h2>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-700 space-y-0.5">
                    {career.certifications.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        /* Editor Mode */
        <div className="space-y-6">
          {/* Basic Profile */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <h3 className="text-base font-semibold text-white">Informações Pessoais & Contato</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={career.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="Nome completo"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                value={career.headline}
                onChange={(e) => updateField('headline', e.target.value)}
                placeholder="Título profissional (ex: Engenheiro de Software)"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
              <input
                type="email"
                value={career.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="E-mail"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none"
              />
              <input
                type="text"
                value={career.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="Telefone / WhatsApp"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none"
              />
              <input
                type="text"
                value={career.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="Cidade, Estado / País"
                className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none"
              />
            </div>

            <textarea
              rows={3}
              value={career.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              placeholder="Resumo profissional..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-sm text-white outline-none focus:border-indigo-500"
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Habilidades (vírgula)</label>
                <input
                  type="text"
                  value={career.skills.join(', ')}
                  onChange={(e) =>
                    updateField(
                      'skills',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Idiomas (vírgula)</label>
                <input
                  type="text"
                  value={career.languages.join(', ')}
                  onChange={(e) =>
                    updateField(
                      'languages',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Certificações (vírgula)</label>
                <input
                  type="text"
                  value={career.certifications.join(', ')}
                  onChange={(e) =>
                    updateField(
                      'certifications',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {/* Links */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Links (LinkedIn, GitHub, Portfólio)</span>
                <button
                  type="button"
                  onClick={addLink}
                  className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Adicionar link
                </button>
              </div>
              {career.links.map((link) => (
                <div key={link.id} className="flex gap-2">
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) =>
                      updateField(
                        'links',
                        career.links.map((l) => (l.id === link.id ? { ...l, label: e.target.value } : l))
                      )
                    }
                    className="w-36 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="url"
                    value={link.url}
                    onChange={(e) =>
                      updateField(
                        'links',
                        career.links.map((l) => (l.id === link.id ? { ...l, url: e.target.value } : l))
                      )
                    }
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    onClick={() =>
                      updateField(
                        'links',
                        career.links.filter((l) => l.id !== link.id)
                      )
                    }
                    className="rounded-lg p-1.5 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Experiences */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Experiências Profissionais</h3>
              <button
                onClick={addExperience}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" /> Nova Experiência
              </button>
            </div>
            <div className="space-y-4">
              {career.experiences.map((exp) => (
                <div
                  key={exp.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                >
                  <div className="flex justify-between gap-2">
                    <div className="grid flex-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) => updateExperience(exp.id, { role: e.target.value })}
                        placeholder="Cargo"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                      />
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                        placeholder="Empresa"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-white"
                      />
                      <input
                        type="text"
                        value={exp.startDate}
                        onChange={(e) => updateExperience(exp.id, { startDate: e.target.value })}
                        placeholder="Início (ex: 2023-01)"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={exp.endDate}
                        onChange={(e) => updateExperience(exp.id, { endDate: e.target.value })}
                        placeholder="Fim (ex: Atual)"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <button
                      onClick={() => deleteExperience(exp.id)}
                      className="self-start rounded-lg p-1.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={exp.description}
                    onChange={(e) => updateExperience(exp.id, { description: e.target.value })}
                    placeholder="Descrição geral da função"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-xs text-slate-200"
                  />
                  <textarea
                    rows={3}
                    value={exp.highlights.join('\n')}
                    onChange={(e) =>
                      updateExperience(exp.id, {
                        highlights: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Conquistas / resultados (uma por linha)"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-xs text-slate-200"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Education */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Formação Acadêmica</h3>
              <button
                onClick={addEducation}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar Formação
              </button>
            </div>
            <div className="space-y-3">
              {career.education.map((edu) => (
                <div
                  key={edu.id}
                  className="flex flex-col sm:flex-row gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                >
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                    placeholder="Curso / Grau"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                    placeholder="Instituição"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={edu.period}
                    onChange={(e) => updateEducation(edu.id, { period: e.target.value })}
                    placeholder="Período"
                    className="w-32 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    onClick={() => deleteEducation(edu.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
