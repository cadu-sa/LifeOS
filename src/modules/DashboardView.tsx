import React from 'react';
import {
  CheckCircle2,
  Circle,
  Flame,
  TrendingUp,
  TrendingDown,
  Target,
  BookOpen,
  Briefcase,
  Image as ImageIcon,
  ArrowRight,
  Cloud,
  AlertTriangle,
  CalendarClock,
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardCheck,
  Activity,
  Cake,
  Users,
  BookMarked,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import type { ModuleId } from '../types/lifeos';
import {
  calculateStreak,
  formatCurrency,
  formatFullDate,
  getBirthdayCountdown,
  getGreeting,
  getLastNDaysISO,
  todayISO,
} from '../utils/helpers';

interface DashboardViewProps {
  onNavigate: (
    module: ModuleId,
    opts?: { taskId?: string; goalsTab?: 'goals' | 'reviews' }
  ) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { data, updateSection, user, syncState } = useLifeOS();
  const today = todayISO();
  const last7Days = getLastNDaysISO(7);
  const currency = data.finances.currency;

  // Date +7 days ISO
  const next7Date = new Date();
  next7Date.setDate(next7Date.getDate() + 7);
  const plus7ISO = `${next7Date.getFullYear()}-${String(next7Date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(next7Date.getDate()).padStart(2, '0')}`;

  // 1. Tasks: Overdue & Focus Today
  const pendingTasks = data.tasks.items.filter((t) => t.status !== 'done');
  const overdueTasks = pendingTasks
    .filter((t) => Boolean(t.dueDate && t.dueDate < today))
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  const todayTasks = pendingTasks
    .filter((t) => t.dueDate === today || (!t.dueDate && t.priority === 'high'))
    .slice(0, 5);

  // 2. Habits: Today & Weekly Consistency Rate
  const activeHabits = data.habits.items.filter((h) => !h.archived);
  const habitsCompletedToday = activeHabits.filter((h) => h.completedDates.includes(today)).length;
  const totalHabits = activeHabits.length;

  const weeklyTargetSum = activeHabits.reduce((acc, h) => acc + Math.max(1, h.targetPerWeek), 0);
  const weeklyActualSum = activeHabits.reduce((acc, h) => {
    const hits = last7Days.filter((d) => h.completedDates.includes(d)).length;
    return acc + Math.min(hits, Math.max(1, h.targetPerWeek));
  }, 0);
  const weeklyConsistencyPct =
    weeklyTargetSum > 0 ? Math.round((weeklyActualSum / weeklyTargetSum) * 100) : 0;

  // 3. Financeiro: Balance, Reserve, Urgent Payables (overdue or <= 7d), Expected Receivables
  const totalIncome = data.finances.transactions
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = data.finances.transactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalBalance = totalIncome - totalExpense;
  const totalReserve = data.finances.reserves.reduce((acc, r) => acc + r.amount, 0);

  const urgentPayables = data.finances.payables
    .filter((p) => !p.settled && p.dueDate <= plus7ISO)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overduePayablesCount = urgentPayables.filter((p) => p.dueDate < today).length;
  const urgentPayablesTotal = urgentPayables.reduce((acc, p) => acc + p.amount, 0);

  const pendingReceivables = data.finances.receivables
    .filter((r) => !r.settled)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const pendingReceivablesTotal = pendingReceivables.reduce((acc, r) => acc + r.amount, 0);

  // 4. Goals & Weekly Review Alert (> 7 days since last review)
  const avgGoalProgress =
    data.goals.goals.length > 0
      ? Math.round(data.goals.goals.reduce((acc, g) => acc + g.progress, 0) / data.goals.goals.length)
      : 0;

  const latestReview = [...data.goals.reviews].sort((a, b) =>
    (b.weekOf || b.createdAt).localeCompare(a.weekOf || a.createdAt)
  )[0];
  let daysSinceReview: number | null = null;
  if (latestReview) {
    const refDate = new Date((latestReview.weekOf || latestReview.createdAt.slice(0, 10)) + 'T00:00:00');
    const diffMs = Date.now() - refDate.getTime();
    daysSinceReview = Math.floor(diffMs / 86_400_000);
  }
  const needsWeeklyReview = daysSinceReview === null || daysSinceReview >= 7;

  // 5. Upcoming Birthdays (next 14 days)
  const soonBirthdays = data.people.contacts
    .map((p) => ({ person: p, info: getBirthdayCountdown(p.birthday) }))
    .filter((x): x is { person: typeof x.person; info: NonNullable<typeof x.info> } =>
      Boolean(x.info && x.info.daysUntil <= 14)
    )
    .sort((a, b) => a.info.daysUntil - b.info.daysUntil);

  const toggleHabitToday = (habitId: string) => {
    updateSection('habits', (prev) => ({
      ...prev,
      items: prev.items.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(today);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== today)
            : [...h.completedDates, today],
        };
      }),
    }));
  };

  const toggleTaskDone = (taskId: string) => {
    updateSection('tasks', (prev) => ({
      ...prev,
      items: prev.items.map((t) => {
        if (t.id !== taskId) return t;
        const nextStatus = t.status === 'done' ? 'todo' : 'done';
        return {
          ...t,
          status: nextStatus,
          completedAt: nextStatus === 'done' ? t.completedAt || today : t.completedAt,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-indigo-400">
            <Activity className="h-3.5 w-3.5" /> Pulse • {formattedDate}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {getGreeting()},{' '}
            {user?.name?.split(' ')[0] || data.career.fullName.split(' ')[0] || 'Bem-vindo'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Alertas acionáveis e saúde semanal do seu Life OS.
          </p>
        </div>

        {syncState.status === 'disconnected' && (
          <button
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
          >
            <Cloud className="h-4 w-4" />
            Conectar Google Drive
          </button>
        )}
      </div>

      {/* Weekly Review Actionable Alert Banner */}
      {needsWeeklyReview && (
        <div className="flex flex-col gap-3 rounded-2xl border border-violet-500/40 bg-violet-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                {daysSinceReview === null
                  ? 'Nenhuma Revisão Semanal registrada ainda'
                  : `Faz ${daysSinceReview} dias desde sua última Revisão Semanal`}
              </p>
              <p className="text-xs text-slate-300">
                Reserve 5 minutos para revisar vitórias, tarefas concluídas e definir o foco da próxima semana.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('goals', { goalsTab: 'reviews' })}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition sm:self-center"
          >
            Fazer Revisão agora <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Upcoming Birthdays Banner (next 14 days) */}
      {soonBirthdays.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-pink-500/30 bg-pink-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-500/20 text-pink-300">
              <Cake className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                Aniversários chegando ({soonBirthdays.length})
              </p>
              <p className="text-xs text-slate-300">
                {soonBirthdays
                  .slice(0, 3)
                  .map(
                    ({ person, info }) =>
                      `${person.name} (${
                        info.daysUntil === 0
                          ? 'Hoje!'
                          : info.daysUntil === 1
                          ? 'Amanhã'
                          : `em ${info.daysUntil}d`
                      } • ${info.dayMonth})`
                  )
                  .join(' · ')}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('people')}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition sm:self-center"
          >
            Ver Família & Amigos <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          onClick={() => onNavigate('habits')}
          className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Consistência semanal</span>
            <Flame className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{weeklyConsistencyPct}%</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${weeklyConsistencyPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Hoje: {habitsCompletedToday}/{totalHabits} hábitos ativos
          </p>
        </button>

        <button
          onClick={() => onNavigate('tasks')}
          className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-indigo-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Tarefas abertas</span>
            <CheckCircle2 className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{pendingTasks.length}</p>
          <p
            className={`mt-1 text-xs ${
              overdueTasks.length > 0 ? 'font-medium text-rose-400' : 'text-slate-400'
            }`}
          >
            {overdueTasks.length > 0
              ? `${overdueTasks.length} com prazo vencido`
              : 'Nenhuma atrasada'}
          </p>
        </button>

        <button
          onClick={() => onNavigate('finances')}
          className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Financeiro</span>
            {totalBalance >= 0 ? (
              <TrendingUp className="h-4 w-4 text-cyan-400" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-400" />
            )}
          </div>
          <p className={`mt-2 text-2xl font-bold ${totalBalance >= 0 ? 'text-white' : 'text-rose-400'}`}>
            {formatCurrency(totalBalance, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Reserva: {formatCurrency(totalReserve, currency)}
          </p>
        </button>

        <button
          onClick={() => onNavigate('goals')}
          className="group rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-violet-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Progresso de metas</span>
            <Target className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{avgGoalProgress}%</p>
          <p className="mt-1 text-xs text-slate-400">{data.goals.goals.length} metas ativas</p>
        </button>
      </div>

      {/* PULSE: Actionable Financial & Overdue Alerts Grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* 1. Contas a Pagar (atrasadas ou vencendo em 7 dias) */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <ArrowUpRight className="h-4 w-4 text-rose-400" />
              A Pagar (próx. 7 dias)
            </h3>
            <button
              onClick={() => onNavigate('finances')}
              className="text-xs font-medium text-cyan-400 hover:underline"
            >
              Ver todas
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Total urgente:{' '}
            <span className="font-semibold text-rose-400">
              {formatCurrency(urgentPayablesTotal, currency)}
            </span>
            {overduePayablesCount > 0 && (
              <span className="ml-1.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                {overduePayablesCount} atrasada(s)
              </span>
            )}
          </p>

          <div className="mt-3 space-y-2 flex-1">
            {urgentPayables.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Nenhuma conta atrasada ou vencendo nos próximos 7 dias.
              </p>
            ) : (
              urgentPayables.slice(0, 4).map((item) => {
                const isOverdue = item.dueDate < today;
                return (
                  <button
                    key={item.id}
                    onClick={() => onNavigate('finances')}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                      isOverdue
                        ? 'border-rose-500/40 bg-rose-500/10'
                        : 'border-amber-500/30 bg-amber-500/5 hover:border-amber-500/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">{item.title}</p>
                      <p className={`text-[11px] ${isOverdue ? 'text-rose-300' : 'text-amber-300'}`}>
                        {isOverdue ? 'Atrasada' : 'Vence'} • {formatFullDate(item.dueDate)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-rose-400">
                      {formatCurrency(item.amount, currency)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* 2. Valores a Receber previstos */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
              A Receber Previstos
            </h3>
            <button
              onClick={() => onNavigate('finances')}
              className="text-xs font-medium text-cyan-400 hover:underline"
            >
              Ver todos
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Total previsto:{' '}
            <span className="font-semibold text-emerald-400">
              {formatCurrency(pendingReceivablesTotal, currency)}
            </span>
          </p>

          <div className="mt-3 space-y-2 flex-1">
            {pendingReceivables.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Nenhum valor pendente a receber.
              </p>
            ) : (
              pendingReceivables.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  onClick={() => onNavigate('finances')}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-left hover:border-emerald-500/40 transition"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-400">
                      Prev. {formatFullDate(item.dueDate)} • {item.category}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-emerald-400">
                    {formatCurrency(item.amount, currency)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* 3. Tarefas com Prazo Vencido */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <AlertTriangle
                className={`h-4 w-4 ${overdueTasks.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}
              />
              Tarefas Atrasadas
            </h3>
            <button
              onClick={() => onNavigate('tasks')}
              className="text-xs font-medium text-indigo-400 hover:underline"
            >
              Abrir tarefas
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {overdueTasks.length > 0
              ? `${overdueTasks.length} tarefa(s) precisam de atenção`
              : 'Tudo em dia com os prazos!'}
          </p>

          <div className="mt-3 space-y-2 flex-1">
            {overdueTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Nenhuma tarefa com prazo vencido.
              </p>
            ) : (
              overdueTasks.slice(0, 4).map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5"
                >
                  <button
                    onClick={() => toggleTaskDone(task.id)}
                    className="mt-0.5 text-rose-300 hover:text-emerald-400"
                    title="Concluir tarefa"
                  >
                    <Circle className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onNavigate('tasks', { taskId: task.id })}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-xs font-medium text-white hover:underline">
                      {task.title}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[11px] text-rose-300">
                      <CalendarClock className="h-3 w-3" /> Venceu em {formatFullDate(task.dueDate || '')}
                    </p>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Main 2-column focus: Today Tasks + Habits Quick Check */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Foco de Hoje</h3>
            <button
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {todayTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-sm text-slate-400">
                Nenhuma tarefa prioritária ou com prazo para hoje.
              </p>
            ) : (
              todayTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
                >
                  <button
                    onClick={() => toggleTaskDone(task.id)}
                    className="mt-0.5 text-slate-400 hover:text-indigo-400 transition"
                  >
                    <Circle className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onNavigate('tasks', { taskId: task.id })}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-sm font-medium text-slate-100 hover:text-indigo-300 transition">
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-medium ${
                          task.priority === 'high'
                            ? 'bg-rose-500/15 text-rose-300'
                            : task.priority === 'medium'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Média' : 'Baixa'}
                      </span>
                      {task.dueDate && <span>Prazo: {formatFullDate(task.dueDate)}</span>}
                    </div>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Checklist de Hábitos</h3>
            <button
              onClick={() => onNavigate('habits')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Gerenciar <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {activeHabits.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-sm text-slate-400">
                Adicione hábitos para acompanhar sua consistência diária.
              </p>
            ) : (
              activeHabits.map((habit) => {
                const done = habit.completedDates.includes(today);
                const streak = calculateStreak(habit.completedDates);
                const weekHits = last7Days.filter((d) => habit.completedDates.includes(d)).length;
                return (
                  <button
                    key={habit.id}
                    onClick={() => toggleHabitToday(habit.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800/80 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: habit.color }}
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            done ? 'text-emerald-200 line-through' : 'text-slate-100'
                          }`}
                        >
                          {habit.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {habit.category} • {weekHits}/{habit.targetPerWeek} esta semana
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                      <Flame className="h-3.5 w-3.5" />
                      <span>{streak}d</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Quick Access Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <button
          onClick={() => onNavigate('notes')}
          className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left hover:border-slate-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Notas</p>
              <p className="text-xs text-slate-400">{data.notes.items.length} salvas</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </button>

        <button
          onClick={() => onNavigate('people')}
          className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left hover:border-slate-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-500/15 text-pink-300">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Família & Amigos</p>
              <p className="text-xs text-slate-400">{data.people.contacts.length} contatos</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </button>

        <button
          onClick={() => onNavigate('media')}
          className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left hover:border-slate-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Consumo</p>
              <p className="text-xs text-slate-400">
                {data.media.items.filter((m) => m.status === 'in_progress').length} em andamento
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </button>

        <button
          onClick={() => onNavigate('career')}
          className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left hover:border-slate-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Carreira & CV</p>
              <p className="text-xs text-slate-400">{data.career.experiences.length} exp.</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </button>

        <button
          onClick={() => onNavigate('photos')}
          className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left hover:border-slate-700 transition"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Fotos</p>
              <p className="text-xs text-slate-400">{data.photos.items.length} memórias</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </button>
      </div>
    </div>
  );
};
