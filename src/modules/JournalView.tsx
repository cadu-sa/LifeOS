import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Sparkles, Search, Pencil, Calendar } from 'lucide-react';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import type { JournalEntry } from '../types/lifeos';
import { formatFullDate, todayISO, uid } from '../utils/helpers';

export const JournalView: React.FC = () => {
  const { data, updateSection } = useLifeOS();
  const [search, setSearch] = useState('');

  // Modal state (Create & Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [gratitudeText, setGratitudeText] = useState('');
  const [highlights, setHighlights] = useState('');

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.journal.entries]
      .filter(
        (entry) =>
          !q ||
          entry.title.toLowerCase().includes(q) ||
          entry.content.toLowerCase().includes(q) ||
          entry.highlights.toLowerCase().includes(q) ||
          entry.gratitude.some((g) => g.toLowerCase().includes(q)) ||
          formatFullDate(entry.date).includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  }, [data.journal.entries, search]);

  const openCreateModal = () => {
    setEditingEntryId(null);
    setDate(todayISO());
    setTitle('');
    setContent('');
    setGratitudeText('');
    setHighlights('');
    setModalOpen(true);
  };

  const openEditModal = (entry: JournalEntry) => {
    setEditingEntryId(entry.id);
    setDate(entry.date);
    setTitle(entry.title);
    setContent(entry.content);
    setGratitudeText(entry.gratitude.join('\n'));
    setHighlights(entry.highlights);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;

    const gratitude = gratitudeText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingEntryId) {
      updateSection('journal', (prev) => ({
        entries: prev.entries.map((entry) =>
          entry.id === editingEntryId
            ? {
                ...entry,
                date,
                title: title.trim() || `Registro de ${formatFullDate(date)}`,
                content: content.trim(),
                gratitude,
                highlights: highlights.trim(),
                updatedAt: new Date().toISOString(),
              }
            : entry
        ),
      }));
    } else {
      updateSection('journal', (prev) => ({
        entries: [
          {
            id: uid('jour'),
            date,
            title: title.trim() || `Registro de ${formatFullDate(date)}`,
            content: content.trim(),
            gratitude,
            highlights: highlights.trim(),
            updatedAt: new Date().toISOString(),
          },
          ...prev.entries,
        ],
      }));
    }

    setModalOpen(false);
  };

  const deleteEntry = (id: string) => {
    updateSection('journal', (prev) => ({
      entries: prev.entries.filter((e) => e.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Diário / Journal</h2>
          <p className="text-sm text-slate-400">
            Registre reflexões diárias, aprendizados, gratidão e destaques.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
        >
          <Plus className="h-4 w-4" /> Nova Entrada
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar registros no diário por título, texto, gratidão ou data..."
          className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
        />
      </div>

      {/* Entries Timeline */}
      <div className="space-y-4">
        {filteredEntries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
            {search.trim()
              ? `Nenhum registro encontrado para "${search}".`
              : 'Seu diário ainda está vazio. Clique em "Nova Entrada" para começar.'}
          </p>
        ) : (
          filteredEntries.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-white">{entry.title}</h4>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                    {formatFullDate(entry.date)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEditModal(entry)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                    title="Editar entrada"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteEntry(entry.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                    title="Excluir entrada"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {entry.content && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                  {entry.content}
                </p>
              )}

              {entry.gratitude.length > 0 && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" /> Gratidão
                  </p>
                  <ul className="mt-1.5 list-disc pl-5 text-xs text-amber-100/90 space-y-0.5">
                    {entry.gratitude.map((g, idx) => (
                      <li key={idx}>{g}</li>
                    ))}
                  </ul>
                </div>
              )}

              {entry.highlights && (
                <p className="text-xs text-indigo-300">
                  <span className="font-semibold">Destaque:</span> {entry.highlights}
                </p>
              )}
            </article>
          ))
        )}
      </div>

      {/* Modal: Criar / Editar Entrada do Diário */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEntryId ? 'Editar Entrada do Diário' : 'Nova Entrada no Diário'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">Título</label>
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Título do dia..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Reflexão</label>
            <textarea
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="O que aconteceu hoje? Quais foram seus aprendizados e pensamentos?"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Gratidão (uma por linha)
            </label>
            <textarea
              rows={3}
              value={gratitudeText}
              onChange={(e) => setGratitudeText(e.target.value)}
              placeholder="Liste coisas pelas quais você é grato hoje..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Destaque do dia (opcional)
            </label>
            <input
              type="text"
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="O momento mais marcante de hoje"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              {editingEntryId ? 'Salvar Alterações' : 'Salvar no Diário'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
