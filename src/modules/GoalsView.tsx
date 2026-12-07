import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  CheckSquare,
  Square,
  Star,
  Tags,
  Pencil,
  Search,
  Sparkles,
  CheckCircle2,
  Flame,
  PenLine,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import type { GoalItem } from '../types/lifeos';
import { formatFullDate, getLastNDaysISO, todayISO, uid } from '../utils/helpers';

interface GoalsViewProps {
  initialTab?: 'goals' | 'reviews' | null;
  onConsumeInitialTab?: () => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  initialTab,
  onConsumeInitialTab,
}) => {
  const { data, updateSection } = useLifeOS();
  const [tab, setTab] = useState<'goals' | 'reviews'>('goals');
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  // Filters inside Metas tab
  const [goalSearch, setGoalSearch] = useState('');
  const [goalCategoryFilter, setGoalCategoryFilter] = useState<string>('all');
  const [goalTimeframeFilter, setGoalTimeframeFilter] = useState<string>('all');

  // Create / Edit Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [area, setArea] = useState('');
  const [timeframe, setTimeframe] = useState<GoalItem['timeframe']>('Trimestral');
  const [targetDate, setTargetDate] = useState('');
  const [progress, setProgress] = useState(0);
  const [notes, setNotes] = useState('');

  // Milestone input per goal
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  // New weekly review form
  const [wins, setWins] = useState('');
  const [challenges, setChallenges] = useState('');
  const [nextFocus, setNextFocus] = useState('');
  const [rating, setRating] = useState(4);

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      onConsumeInitialTab?.();
    }
  }, [initialTab, onConsumeInitialTab]);

  const categories = data.goals.categories;
  const last7Days = getLastNDaysISO(7);
  const sevenDaysAgoISO = last7Days[0];

  // Automated 7-day summary for Weekly Review
  const weeklySummary = useMemo(() => {
    const completedTasks = data.tasks.items.filter((t) => {
      if (t.status !== 'done') return false;
      const ref = (t.updatedAt || t.createdAt || '').slice(0, 10);
      return !ref || ref >= sevenDaysAgoISO;
    });

    const activeHabits = data.habits.items.filter((h) => !h.archived);
    const targetSum = activeHabits.reduce((acc, h) => acc + Math.max(1, h.targetPerWeek), 0);
    const actualSum = activeHabits.reduce((acc, h) => {
      const hits = last7Days.filter((d) => h.completedDates.includes(d)).length;
      return acc + Math.min(hits, Math.max(1, h.targetPerWeek));
    }, 0);
    const habitRate = targetSum > 0 ? Math.round((actualSum / targetSum) * 100) : 0;
    const habitsHitTarget = activeHabits.filter(
      (h) => last7Days.filter((d) => h.completedDates.includes(d)).length >= h.targetPerWeek
    );

    const recentJournal = data.journal.entries.filter((j) => j.date >= sevenDaysAgoISO);

    return {
      completedTasks,
      activeHabitsCount: activeHabits.length,
      habitRate,
      habitsHitTarget,
      recentJournal,
    };
  }, [data.tasks.items, data.habits.items, data.journal.entries, last7Days, sevenDaysAgoISO]);

  const filteredGoals = useMemo(() => {
    const q = goalSearch.trim().toLowerCase();
    return data.goals.goals
      .filter((g) => (goalCategoryFilter === 'all' ? true : g.area === goalCategoryFilter))
      .filter((g) => (goalTimeframeFilter === 'all' ? true : g.timeframe === goalTimeframeFilter))
      .filter(
        (g) =>
          !q ||
          g.title.toLowerCase().includes(q) ||
          g.area.toLowerCase().includes(q) ||
          (g.notes || '').toLowerCase().includes(q) ||
          g.milestones.some((m) => m.title.toLowerCase().includes(q))
      );
  }, [data.goals.goals, goalSearch, goalCategoryFilter, goalTimeframeFilter]);

  const openCreateGoalModal = () => {
    setEditingGoalId(null);
    setTitle('');
    setArea(categories[0] || 'Carreira');
    setTimeframe('Trimestral');
    setTargetDate('');
    setProgress(0);
    setNotes('');
    setGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: GoalItem) => {
    setEditingGoalId(goal.id);
    setTitle(goal.title);
    setArea(goal.area);
    setTimeframe(goal.timeframe);
    setTargetDate(goal.targetDate || '');
    setProgress(goal.progress);
    setNotes(goal.notes || '');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingGoalId) {
      updateSection('goals', (prev) => ({
        ...prev,
        goals: prev.goals.map((g) =>
          g.id === editingGoalId
            ? {
                ...g,
                title: title.trim(),
                area: area.trim() || categories[0] || 'Geral',
                timeframe,
                targetDate: targetDate || undefined,
                progress: g.milestones.length > 0 ? g.progress : progress,
                notes: notes.trim() || undefined,
              }
            : g
        ),
      }));
    } else {
      updateSection('goals', (prev) => ({
        ...prev,
        goals: [
          {
            id: uid('goal'),
            title: title.trim(),
            area: area.trim() || categories[0] || 'Geral',
            timeframe,
            targetDate: targetDate || undefined,
            progress,
            milestones: [],
            notes: notes.trim() || undefined,
          },
          ...prev.goals,
        ],
      }));
    }
    setGoalModalOpen(false);
  };

  const addMilestone = (goalId: string) => {
    const text = (milestoneInputs[goalId] || '').trim();
    if (!text) return;
    updateSection('goals', (prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = [...g.milestones, { id: uid('ms'), title: text, done: false }];
        const doneCount = milestones.filter((m) => m.done).length;
        return {
          ...g,
          milestones,
          progress: Math.round((doneCount / milestones.length) * 100),
        };
      }),
    }));
    setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
  };

  const toggleMilestone = (goalId: string, milestoneId: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.map((m) =>
          m.id === milestoneId ? { ...m, done: !m.done } : m
        );
        const doneCount = milestones.filter((m) => m.done).length;
        return {
          ...g,
          milestones,
          progress: milestones.length ? Math.round((doneCount / milestones.length) * 100) : g.progress,
        };
      }),
    }));
  };

  const deleteMilestone = (goalId: string, milestoneId: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const milestones = g.milestones.filter((m) => m.id !== milestoneId);
        const doneCount = milestones.filter((m) => m.done).length;
        return {
          ...g,
          milestones,
          progress: milestones.length ? Math.round((doneCount / milestones.length) * 100) : 0,
        };
      }),
    }));
  };

  const deleteGoal = (goalId: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
    }));
  };

  const fillWinsFromSummary = () => {
    const lines: string[] = [];
    if (weeklySummary.completedTasks.length > 0) {
      lines.push(
        `• ${weeklySummary.completedTasks.length} tarefa(s) concluída(s): ${weeklySummary.completedTasks
          .slice(0, 4)
          .map((t) => t.title)
          .join('; ')}`
      );
    }
    if (weeklySummary.activeHabitsCount > 0) {
      lines.push(`• Consistência semanal nos hábitos: ${weeklySummary.habitRate}%`);
    }
    if (weeklySummary.recentJournal.length > 0) {
      lines.push(`• ${weeklySummary.recentJournal.length} registro(s) no diário nesta semana`);
    }
    const generated = lines.join('\n');
    setWins((prev) => (prev.trim() ? `${prev.trim()}\n${generated}` : generated));
  };

  const addReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wins.trim() && !nextFocus.trim()) return;
    updateSection('goals', (prev) => ({
      ...prev,
      reviews: [
        {
          id: uid('rev'),
          weekOf: todayISO(),
          wins: wins.trim(),
          challenges: challenges.trim(),
          nextFocus: nextFocus.trim(),
          rating,
          createdAt: new Date().toISOString(),
        },
        ...prev.reviews,
      ],
    }));
    setWins('');
    setChallenges('');
    setNextFocus('');
    setRating(4);
  };

  const deleteReview = (id: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      reviews: prev.reviews.filter((r) => r.id !== id),
    }));
  };

  const addCategory = (name: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      categories: [...prev.categories, name],
    }));
  };

  const renameCategory = (oldName: string, newName: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      goals: prev.goals.map((g) => (g.area === oldName ? { ...g, area: newName } : g)),
    }));
    if (goalCategoryFilter === oldName) setGoalCategoryFilter(newName);
    if (area === oldName) setArea(newName);
  };

  const deleteCategory = (name: string) => {
    updateSection('goals', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    if (goalCategoryFilter === name) setGoalCategoryFilter('all');
  };

  const editingGoalObj = editingGoalId
    ? data.goals.goals.find((g) => g.id === editingGoalId)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Metas & Revisões</h2>
          <p className="text-sm text-slate-400">
            Defina objetivos claros com marcos e faça sua revisão semanal com resumo automático.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setTab('goals')}
              className={`rounded-lg px-4 py-1.5 text-xs font-medium ${
                tab === 'goals' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Metas ({data.goals.goals.length})
            </button>
            <button
              onClick={() => setTab('reviews')}
              className={`rounded-lg px-4 py-1.5 text-xs font-medium ${
                tab === 'reviews' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Revisão Semanal ({data.goals.reviews.length})
            </button>
          </div>
        </div>
      </div>

      {tab === 'goals' ? (
        <>
          {/* Search, Category Filter & Actions */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={goalSearch}
                onChange={(e) => setGoalSearch(e.target.value)}
                placeholder="Buscar metas, áreas ou marcos..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-violet-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={goalCategoryFilter}
                onChange={(e) => setGoalCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todas categorias</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={goalTimeframeFilter}
                onChange={(e) => setGoalTimeframeFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todos prazos</option>
                <option value="Trimestral">Trimestral</option>
                <option value="Anual">Anual</option>
                <option value="Longo Prazo">Longo Prazo</option>
              </select>

              <button
                onClick={() => setCatManagerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Tags className="h-3.5 w-3.5" /> Categorias
              </button>

              <button
                onClick={openCreateGoalModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-600/20 hover:bg-violet-500 transition"
              >
                <Plus className="h-4 w-4" /> Nova Meta
              </button>
            </div>
          </div>

          {filteredGoals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
              Nenhuma meta encontrada nos filtros atuais.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-medium text-violet-300">
                          {goal.timeframe}
                        </span>
                        <span className="text-slate-400">{goal.area}</span>
                        {goal.targetDate && (
                          <span className="text-slate-500">• Alvo: {formatFullDate(goal.targetDate)}</span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-white">{goal.title}</h3>
                      {goal.notes && (
                        <p className="mt-1 text-xs text-slate-400">{goal.notes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditGoalModal(goal)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                        title="Editar meta"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteGoal(goal.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        title="Excluir meta"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Progresso</span>
                      <span className="font-semibold text-violet-300">{goal.progress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-400 transition-all"
                        style={{ width: `${goal.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    {goal.milestones.map((m) => (
                      <div
                        key={m.id}
                        className="group flex items-center justify-between gap-2 rounded-xl bg-slate-950/60 px-3 py-2 text-sm hover:bg-slate-950"
                      >
                        <button
                          onClick={() => toggleMilestone(goal.id, m.id)}
                          className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                        >
                          {m.done ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-500" />
                          )}
                          <span className={m.done ? 'line-through text-slate-500' : 'text-slate-200'}>
                            {m.title}
                          </span>
                        </button>
                        <button
                          onClick={() => deleteMilestone(goal.id, m.id)}
                          className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-500 hover:text-rose-400 transition"
                          title="Remover marco"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={milestoneInputs[goal.id] || ''}
                        onChange={(e) =>
                          setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addMilestone(goal.id);
                          }
                        }}
                        placeholder="Adicionar marco/etapa..."
                        className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-white outline-none focus:border-violet-500"
                      />
                      <button
                        onClick={() => addMilestone(goal.id)}
                        className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {/* Automated 7-Day Review Summary Card */}
          <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                  <Sparkles className="h-4 w-4 text-violet-300" />
                  Resumo automático dos últimos 7 dias
                </h3>
                <p className="text-xs text-slate-300">
                  Dados consolidados automaticamente de Tarefas, Hábitos e Diário para ajudar na sua reflexão.
                </p>
              </div>
              <button
                type="button"
                onClick={fillWinsFromSummary}
                className="inline-flex items-center gap-1.5 self-start rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
              >
                <Sparkles className="h-3.5 w-3.5" /> Inserir nas Vitórias
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Tarefas concluídas
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {weeklySummary.completedTasks.length}
                </p>
                {weeklySummary.completedTasks.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-400">
                    {weeklySummary.completedTasks.slice(0, 3).map((t) => (
                      <li key={t.id} className="truncate">
                        • {t.title}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <Flame className="h-3.5 w-3.5" /> Consistência de hábitos
                </p>
                <p className="mt-1 text-xl font-bold text-white">{weeklySummary.habitRate}%</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {weeklySummary.habitsHitTarget.length} de {weeklySummary.activeHabitsCount} hábito(s) bateram a meta semanal
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300">
                  <PenLine className="h-3.5 w-3.5" /> Registros no Diário
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {weeklySummary.recentJournal.length}
                </p>
                {weeklySummary.recentJournal.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-400">
                    {weeklySummary.recentJournal.slice(0, 3).map((j) => (
                      <li key={j.id} className="truncate">
                        • {j.title} ({formatFullDate(j.date)})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={addReview}
              className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 h-fit"
            >
              <h3 className="text-base font-semibold text-white">Nova Revisão Semanal</h3>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Principais vitórias</label>
                <textarea
                  rows={4}
                  value={wins}
                  onChange={(e) => setWins(e.target.value)}
                  placeholder="O que deu certo nesta semana?"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Desafios e aprendizados</label>
                <textarea
                  rows={2}
                  value={challenges}
                  onChange={(e) => setChallenges(e.target.value)}
                  placeholder="O que travou ou pode melhorar?"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Foco da próxima semana</label>
                <textarea
                  rows={2}
                  value={nextFocus}
                  onChange={(e) => setNextFocus(e.target.value)}
                  placeholder="As 1–3 prioridades mais importantes"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-violet-500"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Nota da semana:</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className={`p-1 ${n <= rating ? 'text-amber-400' : 'text-slate-600'}`}
                    >
                      <Star className="h-5 w-5 fill-current" />
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
              >
                Salvar Revisão
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {data.goals.reviews.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
                  Nenhuma revisão semanal registrada ainda.
                </p>
              ) : (
                data.goals.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-white">
                          Semana de {formatFullDate(rev.weekOf)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                          <Star className="h-3 w-3 fill-current" /> {rev.rating}/5
                        </span>
                      </div>
                      <button
                        onClick={() => deleteReview(rev.id)}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {rev.wins && (
                      <div>
                        <p className="text-xs font-medium text-emerald-400">Vitórias</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-200">{rev.wins}</p>
                      </div>
                    )}
                    {rev.challenges && (
                      <div>
                        <p className="text-xs font-medium text-amber-400">Desafios</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-300">{rev.challenges}</p>
                      </div>
                    )}
                    {rev.nextFocus && (
                      <div>
                        <p className="text-xs font-medium text-indigo-400">Próximo foco</p>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-200">{rev.nextFocus}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Criar / Editar Meta */}
      <Modal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoalId ? 'Editar Meta' : 'Nova Meta'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Título da Meta *</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Correr 10km, Economizar R$ 15.000..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Categoria / Área</label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-violet-500"
              >
                {!categories.includes(area) && area && <option value={area}>{area}</option>}
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Horizonte</label>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as GoalItem['timeframe'])}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-violet-500"
              >
                <option value="Trimestral">Trimestral</option>
                <option value="Anual">Anual</option>
                <option value="Longo Prazo">Longo Prazo</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data alvo</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-violet-500"
              />
            </div>

            {(!editingGoalObj || editingGoalObj.milestones.length === 0) && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Progresso ({progress}%)
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="mt-2 w-full accent-violet-500"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Notas / Critério de sucesso (opcional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Como você saberá que alcançou esta meta?"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              {editingGoalId ? 'Salvar Alterações' : 'Criar Meta'}
            </button>
          </div>
        </form>
      </Modal>

      <CategoryManagerModal
        isOpen={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        title="Categorias / Áreas de Metas"
        subtitle="Personalize as áreas usadas para organizar seus objetivos."
        placeholder="Ex: Relacionamentos, Viagens, Saúde..."
        categories={categories}
        onCreate={addCategory}
        onRename={renameCategory}
        onDelete={deleteCategory}
      />
    </div>
  );
};
