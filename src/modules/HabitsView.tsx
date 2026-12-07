import React, { useState } from 'react';
import {
  Flame,
  Plus,
  Trash2,
  Check,
  Pencil,
  Archive,
  ArchiveRestore,
  Tags,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import type { HabitItem } from '../types/lifeos';
import { calculateStreak, formatShortDate, getLastNDaysISO, uid } from '../utils/helpers';

const HABIT_COLORS = ['#06b6d4', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#6366f1', '#f43f5e'];

export const HabitsView: React.FC = () => {
  const { data, updateSection } = useLifeOS();
  const [filterTab, setFilterTab] = useState<'active' | 'archived'>('active');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  // Modal state (Create & Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [targetPerWeek, setTargetPerWeek] = useState(5);
  const [color, setColor] = useState(HABIT_COLORS[0]);

  const last7Days = getLastNDaysISO(7);
  const categories = data.habits.categories;

  const activeHabits = data.habits.items.filter((h) => !h.archived);
  const archivedHabits = data.habits.items.filter((h) => Boolean(h.archived));
  const displayedHabits = (filterTab === 'active' ? activeHabits : archivedHabits).filter((h) =>
    categoryFilter === 'all' ? true : h.category === categoryFilter
  );

  const openCreateModal = () => {
    setEditingHabitId(null);
    setName('');
    setCategory(categories[0] || 'Geral');
    setTargetPerWeek(5);
    setColor(HABIT_COLORS[data.habits.items.length % HABIT_COLORS.length]);
    setModalOpen(true);
  };

  const openEditModal = (habit: HabitItem) => {
    setEditingHabitId(habit.id);
    setName(habit.name);
    setCategory(habit.category);
    setTargetPerWeek(habit.targetPerWeek);
    setColor(habit.color);
    setModalOpen(true);
  };

  const handleSaveHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingHabitId) {
      updateSection('habits', (prev) => ({
        ...prev,
        items: prev.items.map((h) =>
          h.id === editingHabitId
            ? {
                ...h,
                name: name.trim(),
                category: category.trim() || 'Geral',
                targetPerWeek,
                color,
              }
            : h
        ),
      }));
    } else {
      updateSection('habits', (prev) => ({
        ...prev,
        items: [
          ...prev.items,
          {
            id: uid('hab'),
            name: name.trim(),
            category: category.trim() || 'Geral',
            color,
            targetPerWeek,
            completedDates: [],
            archived: false,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    }
    setModalOpen(false);
  };

  const toggleDate = (habitId: string, dateIso: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      items: prev.items.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateIso);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateIso)
            : [...h.completedDates, dateIso],
        };
      }),
    }));
  };

  const toggleArchiveHabit = (habitId: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      items: prev.items.map((h) => (h.id === habitId ? { ...h, archived: !h.archived } : h)),
    }));
  };

  const deleteHabit = (habitId: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      items: prev.items.filter((h) => h.id !== habitId),
    }));
  };

  // Category CRUD
  const addCategory = (cat: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      categories: [...prev.categories, cat],
    }));
  };

  const renameCategory = (oldName: string, newName: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      items: prev.items.map((h) => (h.category === oldName ? { ...h, category: newName } : h)),
    }));
    if (categoryFilter === oldName) setCategoryFilter(newName);
  };

  const deleteCategory = (cat: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== cat),
    }));
    if (categoryFilter === cat) setCategoryFilter('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Hábitos & Rotinas</h2>
          <p className="text-sm text-slate-400">
            Marque seus hábitos diários nos últimos 7 dias e acompanhe suas sequências.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setFilterTab('active')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                filterTab === 'active' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Ativas ({activeHabits.length})
            </button>
            <button
              onClick={() => setFilterTab('archived')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                filterTab === 'archived' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Arquivadas ({archivedHabits.length})
            </button>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">Todas categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            onClick={() => setCatManagerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Tags className="h-3.5 w-3.5" /> Categorias
          </button>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 transition"
          >
            <Plus className="h-4 w-4" /> Nova Rotina
          </button>
        </div>
      </div>

      {/* 7-day Habit Matrix */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
        <table className="w-full min-w-[680px] text-left">
          <thead>
            <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
              <th className="px-5 py-3.5">Hábito / Rotina</th>
              {last7Days.map((d) => (
                <th key={d} className="px-2 py-3.5 text-center">
                  {formatShortDate(d)}
                </th>
              ))}
              <th className="px-4 py-3.5 text-center">Streak</th>
              <th className="px-4 py-3.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {displayedHabits.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-5 py-10 text-center text-sm text-slate-400">
                  {filterTab === 'active'
                    ? 'Nenhuma rotina ativa neste filtro.'
                    : 'Nenhuma rotina arquivada.'}
                </td>
              </tr>
            ) : (
              displayedHabits.map((habit) => {
                const streak = calculateStreak(habit.completedDates);
                const weekHits = last7Days.filter((d) => habit.completedDates.includes(d)).length;
                return (
                  <tr key={habit.id} className="hover:bg-slate-900/80 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: habit.color }}
                        />
                        <div>
                          <p className="text-sm font-medium text-white">{habit.name}</p>
                          <p className="text-xs text-slate-400">
                            {habit.category} • {weekHits}/{habit.targetPerWeek} esta semana
                          </p>
                        </div>
                      </div>
                    </td>
                    {last7Days.map((d) => {
                      const done = habit.completedDates.includes(d);
                      return (
                        <td key={d} className="px-2 py-4 text-center">
                          <button
                            onClick={() => toggleDate(habit.id, d)}
                            className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              done
                                ? 'border-emerald-500 bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                                : 'border-slate-700 bg-slate-950 text-transparent hover:border-slate-500'
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                        <Flame className="h-3.5 w-3.5" />
                        {streak}d
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(habit)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                          title="Editar rotina"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => toggleArchiveHabit(habit.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-300"
                          title={habit.archived ? 'Desarquivar rotina' : 'Arquivar rotina'}
                        >
                          {habit.archived ? (
                            <ArchiveRestore className="h-4 w-4" />
                          ) : (
                            <Archive className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          onClick={() => deleteHabit(habit.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Excluir definitivamente"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Criar / Editar Rotina */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabitId ? 'Editar Rotina' : 'Nova Rotina'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Nome do Hábito / Rotina *</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Meditar 10 min, Estudar Inglês..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-500"
              >
                {!categories.includes(category) && category && (
                  <option value={category}>{category}</option>
                )}
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Meta semanal</label>
              <select
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-emerald-500"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n}x por semana
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-400">Cor</label>
            <div className="flex items-center gap-2.5">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition ${
                    color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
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
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              {editingHabitId ? 'Salvar Alterações' : 'Criar Rotina'}
            </button>
          </div>
        </form>
      </Modal>

      <CategoryManagerModal
        isOpen={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        title="Categorias de Hábitos"
        subtitle="Crie, renomeie ou remova categorias das suas rotinas."
        placeholder="Ex: Espiritualidade, Criatividade..."
        categories={categories}
        onCreate={addCategory}
        onRename={renameCategory}
        onDelete={deleteCategory}
      />
    </div>
  );
};
