import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Pencil,
  Search,
  Tags,
  CheckCircle2,
  Circle,
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  Receipt,
  CheckCheck,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import type {
  PayableReceivableItem,
  ReserveItem,
  TransactionItem,
  TransactionType,
} from '../types/lifeos';
import { formatCurrency, formatFullDate, todayISO, uid } from '../utils/helpers';

type FinanceTab = 'transactions' | 'payables' | 'receivables' | 'reserves';

export const FinancesView: React.FC = () => {
  const { data, updateSection } = useLifeOS();
  const [activeTab, setActiveTab] = useState<FinanceTab>('transactions');

  // Category manager modal state
  const [catManagerType, setCatManagerType] = useState<'finance' | 'reserve' | null>(null);

  // Per-tab search & filters
  // 1. Lançamentos
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | TransactionType>('all');
  const [txCategoryFilter, setTxCategoryFilter] = useState<string>('all');

  // 2. A pagar
  const [paySearch, setPaySearch] = useState('');
  const [payStatusFilter, setPayStatusFilter] = useState<'pending' | 'settled' | 'all'>('all');
  const [payCategoryFilter, setPayCategoryFilter] = useState<string>('all');

  // 3. A receber
  const [recSearch, setRecSearch] = useState('');
  const [recStatusFilter, setRecStatusFilter] = useState<'pending' | 'settled' | 'all'>('all');
  const [recCategoryFilter, setRecCategoryFilter] = useState<string>('all');

  // 4. Reserva
  const [resSearch, setResSearch] = useState('');
  const [resCategoryFilter, setResCategoryFilter] = useState<string>('all');

  // Modal: Lançamento
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txCategory, setTxCategory] = useState('');
  const [txDate, setTxDate] = useState(todayISO());
  const [txNotes, setTxNotes] = useState('');

  // Modal: A pagar / A receber
  const [prModalKind, setPrModalKind] = useState<'payables' | 'receivables' | null>(null);
  const [editingPrId, setEditingPrId] = useState<string | null>(null);
  const [prTitle, setPrTitle] = useState('');
  const [prAmount, setPrAmount] = useState('');
  const [prDueDate, setPrDueDate] = useState(todayISO());
  const [prCategory, setPrCategory] = useState('');
  const [prSettled, setPrSettled] = useState(false);
  const [prNotes, setPrNotes] = useState('');

  // Modal: Reserva
  const [resModalOpen, setResModalOpen] = useState(false);
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resCategory, setResCategory] = useState('');
  const [resAmount, setResAmount] = useState('');
  const [resUpdatedAt, setResUpdatedAt] = useState(todayISO());
  const [resNotes, setResNotes] = useState('');

  const financeCategories = data.finances.categories;
  const reserveCategories = data.finances.reserveCategories;
  const currency = data.finances.currency;

  // --- Category Management Handlers ---
  const handleAddFinanceCategory = (name: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      categories: [...prev.categories, name],
    }));
  };

  const handleRenameFinanceCategory = (oldName: string, newName: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      transactions: prev.transactions.map((t) =>
        t.category === oldName ? { ...t, category: newName } : t
      ),
      payables: prev.payables.map((p) => (p.category === oldName ? { ...p, category: newName } : p)),
      receivables: prev.receivables.map((r) =>
        r.category === oldName ? { ...r, category: newName } : r
      ),
    }));
    if (txCategoryFilter === oldName) setTxCategoryFilter(newName);
    if (payCategoryFilter === oldName) setPayCategoryFilter(newName);
    if (recCategoryFilter === oldName) setRecCategoryFilter(newName);
  };

  const handleDeleteFinanceCategory = (name: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    if (txCategoryFilter === name) setTxCategoryFilter('all');
    if (payCategoryFilter === name) setPayCategoryFilter('all');
    if (recCategoryFilter === name) setRecCategoryFilter('all');
  };

  const handleAddReserveCategory = (name: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      reserveCategories: [...prev.reserveCategories, name],
    }));
  };

  const handleRenameReserveCategory = (oldName: string, newName: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      reserveCategories: prev.reserveCategories.map((c) => (c === oldName ? newName : c)),
      reserves: prev.reserves.map((r) => (r.category === oldName ? { ...r, category: newName } : r)),
    }));
    if (resCategoryFilter === oldName) setResCategoryFilter(newName);
  };

  const handleDeleteReserveCategory = (name: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      reserveCategories: prev.reserveCategories.filter((c) => c !== name),
    }));
    if (resCategoryFilter === name) setResCategoryFilter('all');
  };

  // --- Filtered Lists ---
  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return [...data.finances.transactions]
      .filter((t) => (txTypeFilter === 'all' ? true : t.type === txTypeFilter))
      .filter((t) => (txCategoryFilter === 'all' ? true : t.category === txCategoryFilter))
      .filter(
        (t) =>
          !q ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.notes || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.finances.transactions, txSearch, txTypeFilter, txCategoryFilter]);

  const txIncome = filteredTx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const txExpense = filteredTx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  const txBalance = txIncome - txExpense;

  const expenseByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of filteredTx) {
      if (t.type !== 'expense') continue;
      map[t.category] = (map[t.category] || 0) + t.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredTx]);

  const filteredPayables = useMemo(() => {
    const q = paySearch.trim().toLowerCase();
    return [...data.finances.payables]
      .filter((p) =>
        payStatusFilter === 'all'
          ? true
          : payStatusFilter === 'settled'
          ? p.settled
          : !p.settled
      )
      .filter((p) => (payCategoryFilter === 'all' ? true : p.category === payCategoryFilter))
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.notes || '').toLowerCase().includes(q)
      )
      .sort((a, b) => Number(a.settled) - Number(b.settled) || a.dueDate.localeCompare(b.dueDate));
  }, [data.finances.payables, paySearch, payStatusFilter, payCategoryFilter]);

  const payablesPendingTotal = data.finances.payables
    .filter((p) => !p.settled)
    .reduce((a, p) => a + p.amount, 0);
  const payablesSettledTotal = data.finances.payables
    .filter((p) => p.settled)
    .reduce((a, p) => a + p.amount, 0);

  const filteredReceivables = useMemo(() => {
    const q = recSearch.trim().toLowerCase();
    return [...data.finances.receivables]
      .filter((r) =>
        recStatusFilter === 'all'
          ? true
          : recStatusFilter === 'settled'
          ? r.settled
          : !r.settled
      )
      .filter((r) => (recCategoryFilter === 'all' ? true : r.category === recCategoryFilter))
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          (r.notes || '').toLowerCase().includes(q)
      )
      .sort((a, b) => Number(a.settled) - Number(b.settled) || a.dueDate.localeCompare(b.dueDate));
  }, [data.finances.receivables, recSearch, recStatusFilter, recCategoryFilter]);

  const receivablesPendingTotal = data.finances.receivables
    .filter((r) => !r.settled)
    .reduce((a, r) => a + r.amount, 0);
  const receivablesSettledTotal = data.finances.receivables
    .filter((r) => r.settled)
    .reduce((a, r) => a + r.amount, 0);

  const filteredReserves = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return [...data.finances.reserves]
      .filter((r) => (resCategoryFilter === 'all' ? true : r.category === resCategoryFilter))
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          (r.notes || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.amount - a.amount);
  }, [data.finances.reserves, resSearch, resCategoryFilter]);

  const totalReserve = filteredReserves.reduce((a, r) => a + r.amount, 0);
  const reserveByLocation = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of filteredReserves) {
      map[r.category] = (map[r.category] || 0) + r.amount;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredReserves]);

  // --- CRUD: Lançamentos ---
  const openCreateTxModal = () => {
    setEditingTxId(null);
    setTxType('expense');
    setTxDescription('');
    setTxCategory(financeCategories[0] || 'Outros');
    setTxAmount('');
    setTxDate(todayISO());
    setTxNotes('');
    setTxModalOpen(true);
  };

  const openEditTxModal = (tx: TransactionItem) => {
    setEditingTxId(tx.id);
    setTxType(tx.type);
    setTxDescription(tx.description);
    setTxCategory(tx.category);
    setTxAmount(String(tx.amount));
    setTxDate(tx.date);
    setTxNotes(tx.notes || '');
    setTxModalOpen(true);
  };

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(txAmount.replace(',', '.'));
    if (!txDescription.trim() || Number.isNaN(numeric) || numeric <= 0) return;

    if (editingTxId) {
      updateSection('finances', (prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === editingTxId
            ? {
                ...t,
                date: txDate,
                description: txDescription.trim(),
                category: txCategory || 'Outros',
                type: txType,
                amount: numeric,
                notes: txNotes.trim() || undefined,
              }
            : t
        ),
      }));
    } else {
      updateSection('finances', (prev) => ({
        ...prev,
        transactions: [
          {
            id: uid('tx'),
            date: txDate,
            description: txDescription.trim(),
            category: txCategory || 'Outros',
            type: txType,
            amount: numeric,
            notes: txNotes.trim() || undefined,
          },
          ...prev.transactions,
        ],
      }));
    }
    setTxModalOpen(false);
  };

  const deleteTx = (id: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  // --- CRUD: A pagar / A receber ---
  const openCreatePrModal = (kind: 'payables' | 'receivables') => {
    setPrModalKind(kind);
    setEditingPrId(null);
    setPrTitle('');
    setPrAmount('');
    setPrDueDate(todayISO());
    setPrCategory(financeCategories[0] || 'Outros');
    setPrSettled(false);
    setPrNotes('');
  };

  const openEditPrModal = (kind: 'payables' | 'receivables', item: PayableReceivableItem) => {
    setPrModalKind(kind);
    setEditingPrId(item.id);
    setPrTitle(item.title);
    setPrAmount(String(item.amount));
    setPrDueDate(item.dueDate);
    setPrCategory(item.category);
    setPrSettled(item.settled);
    setPrNotes(item.notes || '');
  };

  const handleSavePr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prModalKind) return;
    const numeric = Number(prAmount.replace(',', '.'));
    if (!prTitle.trim() || Number.isNaN(numeric) || numeric <= 0) return;

    const kind = prModalKind;
    if (editingPrId) {
      updateSection('finances', (prev) => ({
        ...prev,
        [kind]: prev[kind].map((item) =>
          item.id === editingPrId
            ? {
                ...item,
                title: prTitle.trim(),
                dueDate: prDueDate,
                category: prCategory || 'Outros',
                amount: numeric,
                settled: prSettled,
                notes: prNotes.trim() || undefined,
              }
            : item
        ),
      }));
    } else {
      updateSection('finances', (prev) => ({
        ...prev,
        [kind]: [
          {
            id: uid(kind === 'payables' ? 'pay' : 'rec'),
            title: prTitle.trim(),
            dueDate: prDueDate,
            category: prCategory || 'Outros',
            amount: numeric,
            settled: prSettled,
            notes: prNotes.trim() || undefined,
          },
          ...prev[kind],
        ],
      }));
    }
    setPrModalKind(null);
  };

  const togglePrSettled = (kind: 'payables' | 'receivables', id: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      [kind]: prev[kind].map((item) => {
        if (item.id !== id) return item;
        const nextSettled = !item.settled;
        return {
          ...item,
          settled: nextSettled,
          settledAt: nextSettled ? todayISO() : undefined,
        };
      }),
    }));
  };

  const settleAndLaunch = (kind: 'payables' | 'receivables', item: PayableReceivableItem) => {
    const today = todayISO();
    updateSection('finances', (prev) => ({
      ...prev,
      [kind]: prev[kind].map((x) =>
        x.id === item.id ? { ...x, settled: true, settledAt: today } : x
      ),
      transactions: [
        {
          id: uid('tx'),
          date: today,
          description: item.title,
          category: item.category,
          type: kind === 'payables' ? 'expense' : 'income',
          amount: item.amount,
          notes: item.notes,
        },
        ...prev.transactions,
      ],
    }));
  };

  const deletePr = (kind: 'payables' | 'receivables', id: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      [kind]: prev[kind].filter((x) => x.id !== id),
    }));
  };

  // --- CRUD: Reserva ---
  const openCreateResModal = () => {
    setEditingResId(null);
    setResTitle('');
    setResCategory(reserveCategories[0] || 'Poupança');
    setResAmount('');
    setResUpdatedAt(todayISO());
    setResNotes('');
    setResModalOpen(true);
  };

  const openEditResModal = (item: ReserveItem) => {
    setEditingResId(item.id);
    setResTitle(item.title);
    setResCategory(item.category);
    setResAmount(String(item.amount));
    setResUpdatedAt(item.updatedAt);
    setResNotes(item.notes || '');
    setResModalOpen(true);
  };

  const handleSaveRes = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(resAmount.replace(',', '.'));
    if (!resTitle.trim() || Number.isNaN(numeric) || numeric < 0) return;

    if (editingResId) {
      updateSection('finances', (prev) => ({
        ...prev,
        reserves: prev.reserves.map((r) =>
          r.id === editingResId
            ? {
                ...r,
                title: resTitle.trim(),
                category: resCategory || 'Outros',
                amount: numeric,
                updatedAt: resUpdatedAt,
                notes: resNotes.trim() || undefined,
              }
            : r
        ),
      }));
    } else {
      updateSection('finances', (prev) => ({
        ...prev,
        reserves: [
          {
            id: uid('res'),
            title: resTitle.trim(),
            category: resCategory || 'Outros',
            amount: numeric,
            updatedAt: resUpdatedAt,
            notes: resNotes.trim() || undefined,
          },
          ...prev.reserves,
        ],
      }));
    }
    setResModalOpen(false);
  };

  const deleteRes = (id: string) => {
    updateSection('finances', (prev) => ({
      ...prev,
      reserves: prev.reserves.filter((r) => r.id !== id),
    }));
  };

  const TABS: { id: FinanceTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'transactions', label: 'Lançamentos', count: data.finances.transactions.length, icon: Receipt },
    { id: 'payables', label: 'A pagar', count: data.finances.payables.filter((p) => !p.settled).length, icon: ArrowUpRight },
    { id: 'receivables', label: 'A receber', count: data.finances.receivables.filter((r) => !r.settled).length, icon: ArrowDownLeft },
    { id: 'reserves', label: 'Reserva', count: data.finances.reserves.length, icon: PiggyBank },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Financeiro</h2>
          <p className="text-sm text-slate-400">
            Gerencie lançamentos, contas a pagar, valores a receber e suas reservas.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap rounded-xl border border-slate-800 bg-slate-900 p-1 gap-1 self-start">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TAB 1: LANÇAMENTOS ================= */}
      {activeTab === 'transactions' && (
        <div className="space-y-5">
          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Entradas</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                {formatCurrency(txIncome, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Saídas</span>
                <TrendingDown className="h-4 w-4 text-rose-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-400">
                {formatCurrency(txExpense, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Saldo</span>
                <Wallet className="h-4 w-4 text-indigo-400" />
              </div>
              <p className={`mt-2 text-2xl font-bold ${txBalance >= 0 ? 'text-white' : 'text-rose-400'}`}>
                {formatCurrency(txBalance, currency)}
              </p>
            </div>
          </div>

          {/* Search, Filters & Actions for Lançamentos */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Buscar lançamentos..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value as 'all' | TransactionType)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todos os tipos</option>
                <option value="income">Receitas</option>
                <option value="expense">Despesas</option>
              </select>

              <select
                value={txCategoryFilter}
                onChange={(e) => setTxCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todas categorias</option>
                {financeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCatManagerType('finance')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Tags className="h-3.5 w-3.5" /> Categorias
              </button>

              <button
                onClick={openCreateTxModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                <Plus className="h-4 w-4" /> Novo Lançamento
              </button>
            </div>
          </div>

          {/* List + Breakdown */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
              <div className="border-b border-slate-800 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-white">Lançamentos ({filteredTx.length})</h3>
              </div>
              <div className="divide-y divide-slate-800/70">
                {filteredTx.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-400">Nenhum lançamento encontrado.</p>
                ) : (
                  filteredTx.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-900/80 transition"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                        <span className="truncate text-sm font-medium text-white">{tx.description}</span>
                        <span className="text-xs text-slate-400 shrink-0">{formatFullDate(tx.date)}</span>
                        <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300 shrink-0">
                          {tx.category}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`mr-1.5 text-sm font-semibold ${
                            tx.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount, currency)}
                        </span>
                        <button
                          onClick={() => openEditTxModal(tx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                          title="Editar lançamento"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteTx(tx.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Excluir lançamento"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 h-fit space-y-4">
              <h3 className="text-sm font-semibold text-white">Despesas por Categoria</h3>
              {expenseByCategory.length === 0 ? (
                <p className="text-xs text-slate-400">Sem despesas nos filtros atuais.</p>
              ) : (
                <div className="space-y-3">
                  {expenseByCategory.map(([cat, val]) => {
                    const pct = txExpense ? Math.round((val / txExpense) * 100) : 0;
                    return (
                      <div key={cat}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300">{cat}</span>
                          <span className="font-medium text-slate-200">
                            {formatCurrency(val, currency)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: A PAGAR ================= */}
      {activeTab === 'payables' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs text-slate-400">Total pendente a pagar</p>
              <p className="mt-1.5 text-2xl font-bold text-rose-400">
                {formatCurrency(payablesPendingTotal, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs text-slate-400">Total marcado como pago</p>
              <p className="mt-1.5 text-2xl font-bold text-emerald-400">
                {formatCurrency(payablesSettledTotal, currency)}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Buscar contas a pagar..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={payStatusFilter}
                onChange={(e) => setPayStatusFilter(e.target.value as 'pending' | 'settled' | 'all')}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todos os status</option>
                <option value="pending">Pendentes</option>
                <option value="settled">Pagos</option>
              </select>

              <select
                value={payCategoryFilter}
                onChange={(e) => setPayCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todas categorias</option>
                {financeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCatManagerType('finance')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Tags className="h-3.5 w-3.5" /> Categorias
              </button>

              <button
                onClick={() => openCreatePrModal('payables')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <Plus className="h-4 w-4" /> Nova Conta a Pagar
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70">
            {filteredPayables.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">Nenhuma conta a pagar encontrada.</p>
            ) : (
              filteredPayables.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-900/80 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => togglePrSettled('payables', item.id)}
                      className={item.settled ? 'text-emerald-400' : 'text-slate-500 hover:text-emerald-400'}
                      title={item.settled ? 'Marcar como pendente' : 'Marcar como pago'}
                    >
                      {item.settled ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                    </button>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                      <span
                        className={`truncate text-sm font-medium ${
                          item.settled ? 'line-through text-slate-500' : 'text-white'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="text-xs text-slate-400 shrink-0">
                        Venc. {formatFullDate(item.dueDate)}
                      </span>
                      <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300 shrink-0">
                        {item.category}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="mr-1.5 text-sm font-semibold text-rose-400">
                      {formatCurrency(item.amount, currency)}
                    </span>
                    {!item.settled && (
                      <button
                        onClick={() => settleAndLaunch('payables', item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                        title="Marcar como pago e registrar em Lançamentos"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Pagar e lançar
                      </button>
                    )}
                    <button
                      onClick={() => openEditPrModal('payables', item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                      title="Editar"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deletePr('payables', item.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      title="Excluir"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 3: A RECEBER ================= */}
      {activeTab === 'receivables' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs text-slate-400">Total pendente a receber</p>
              <p className="mt-1.5 text-2xl font-bold text-cyan-400">
                {formatCurrency(receivablesPendingTotal, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs text-slate-400">Total marcado como recebido</p>
              <p className="mt-1.5 text-2xl font-bold text-emerald-400">
                {formatCurrency(receivablesSettledTotal, currency)}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={recSearch}
                onChange={(e) => setRecSearch(e.target.value)}
                placeholder="Buscar valores a receber..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={recStatusFilter}
                onChange={(e) => setRecStatusFilter(e.target.value as 'pending' | 'settled' | 'all')}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todos os status</option>
                <option value="pending">Pendentes</option>
                <option value="settled">Recebidos</option>
              </select>

              <select
                value={recCategoryFilter}
                onChange={(e) => setRecCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todas categorias</option>
                {financeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCatManagerType('finance')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Tags className="h-3.5 w-3.5" /> Categorias
              </button>

              <button
                onClick={() => openCreatePrModal('receivables')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4" /> Novo a Receber
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70">
            {filteredReceivables.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">Nenhum valor a receber encontrado.</p>
            ) : (
              filteredReceivables.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-900/80 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => togglePrSettled('receivables', item.id)}
                      className={item.settled ? 'text-emerald-400' : 'text-slate-500 hover:text-emerald-400'}
                      title={item.settled ? 'Marcar como pendente' : 'Marcar como recebido'}
                    >
                      {item.settled ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                    </button>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                      <span
                        className={`truncate text-sm font-medium ${
                          item.settled ? 'line-through text-slate-500' : 'text-white'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="text-xs text-slate-400 shrink-0">
                        Prev. {formatFullDate(item.dueDate)}
                      </span>
                      <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 text-[11px] font-medium text-slate-300 shrink-0">
                        {item.category}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="mr-1.5 text-sm font-semibold text-emerald-400">
                      {formatCurrency(item.amount, currency)}
                    </span>
                    {!item.settled && (
                      <button
                        onClick={() => settleAndLaunch('receivables', item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                        title="Marcar como recebido e registrar em Lançamentos"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Receber e lançar
                      </button>
                    )}
                    <button
                      onClick={() => openEditPrModal('receivables', item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                      title="Editar"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => deletePr('receivables', item.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      title="Excluir"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: RESERVA ================= */}
      {activeTab === 'reserves' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-400">Total em Reserva (nos filtros atuais)</p>
              <p className="mt-1 text-3xl font-bold text-indigo-300">
                {formatCurrency(totalReserve, currency)}
              </p>
            </div>
            <PiggyBank className="h-10 w-10 text-indigo-400/70" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={resSearch}
                onChange={(e) => setResSearch(e.target.value)}
                placeholder="Buscar reservas por nome ou onde está guardado..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={resCategoryFilter}
                onChange={(e) => setResCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todos os locais</option>
                {reserveCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCatManagerType('reserve')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Tags className="h-3.5 w-3.5" /> Categorias (Onde está)
              </button>

              <button
                onClick={openCreateResModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" /> Nova Reserva
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70">
              {filteredReserves.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-400">Nenhuma reserva cadastrada.</p>
              ) : (
                filteredReserves.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-900/80 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="truncate text-sm font-medium text-white">{item.title}</span>
                        <span className="text-xs text-slate-400 shrink-0">
                          {formatFullDate(item.updatedAt)}
                        </span>
                        <span className="rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300 shrink-0">
                          {item.category}
                        </span>
                      </div>
                      {item.notes && <p className="mt-1 text-xs text-slate-400">{item.notes}</p>}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="mr-1.5 text-sm font-semibold text-white">
                        {formatCurrency(item.amount, currency)}
                      </span>
                      <button
                        onClick={() => openEditResModal(item)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                        title="Editar reserva"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteRes(item.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        title="Excluir reserva"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 h-fit space-y-4">
              <h3 className="text-sm font-semibold text-white">Distribuição por Local</h3>
              {reserveByLocation.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhuma reserva nos filtros atuais.</p>
              ) : (
                <div className="space-y-3">
                  {reserveByLocation.map(([loc, val]) => {
                    const pct = totalReserve ? Math.round((val / totalReserve) * 100) : 0;
                    return (
                      <div key={loc}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300">{loc}</span>
                          <span className="font-medium text-slate-200">
                            {formatCurrency(val, currency)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div className="h-full rounded-full bg-cyan-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODALS ================= */}

      {/* Modal: Criar / Editar Lançamento */}
      <Modal
        isOpen={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={editingTxId ? 'Editar Lançamento' : 'Novo Lançamento'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTxType('expense')}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                txType === 'expense'
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              Despesa (-)
            </button>
            <button
              type="button"
              onClick={() => setTxType('income')}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                txType === 'income'
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              Receita (+)
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Título / Descrição *</label>
            <input
              type="text"
              required
              autoFocus
              value={txDescription}
              onChange={(e) => setTxDescription(e.target.value)}
              placeholder="Ex: Supermercado, Salário, Academia..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Valor (R$) *</label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="0,00"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data *</label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Categoria</label>
            <select
              value={txCategory}
              onChange={(e) => setTxCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
            >
              {financeCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Observações (opcional)</label>
            <input
              type="text"
              value={txNotes}
              onChange={(e) => setTxNotes(e.target.value)}
              placeholder="Alguma nota adicional..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTxModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              {editingTxId ? 'Salvar Alterações' : 'Adicionar Lançamento'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Criar / Editar A Pagar / A Receber */}
      <Modal
        isOpen={prModalKind !== null}
        onClose={() => setPrModalKind(null)}
        title={
          prModalKind === 'payables'
            ? editingPrId
              ? 'Editar Conta a Pagar'
              : 'Nova Conta a Pagar'
            : editingPrId
            ? 'Editar Valor a Receber'
            : 'Novo Valor a Receber'
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSavePr} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Título *</label>
            <input
              type="text"
              required
              autoFocus
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              placeholder={prModalKind === 'payables' ? 'Ex: Aluguel, Fatura Cartão...' : 'Ex: Freelance, Reembolso...'}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Valor (R$) *</label>
              <input
                type="number"
                required
                step="0.01"
                min="0.01"
                value={prAmount}
                onChange={(e) => setPrAmount(e.target.value)}
                placeholder="0,00"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                {prModalKind === 'payables' ? 'Data de Vencimento *' : 'Data Prevista *'}
              </label>
              <input
                type="date"
                required
                value={prDueDate}
                onChange={(e) => setPrDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Categoria</label>
            <select
              value={prCategory}
              onChange={(e) => setPrCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-cyan-500"
            >
              {financeCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Observações (opcional)</label>
            <input
              type="text"
              value={prNotes}
              onChange={(e) => setPrNotes(e.target.value)}
              placeholder="Detalhes adicionais..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={prSettled}
              onChange={(e) => setPrSettled(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 accent-emerald-500"
            />
            {prModalKind === 'payables' ? 'Já foi pago' : 'Já foi recebido'}
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPrModalKind(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              {editingPrId ? 'Salvar Alterações' : 'Salvar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Criar / Editar Reserva */}
      <Modal
        isOpen={resModalOpen}
        onClose={() => setResModalOpen(false)}
        title={editingResId ? 'Editar Reserva' : 'Nova Reserva'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveRes} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Nome da Reserva *</label>
            <input
              type="text"
              required
              autoFocus
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="Ex: Reserva de Emergência, Viagem, Troca de Notebook..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Onde o valor está (Categoria) *
            </label>
            <select
              value={resCategory}
              onChange={(e) => setResCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
            >
              {reserveCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Valor (R$) *</label>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={resAmount}
                onChange={(e) => setResAmount(e.target.value)}
                placeholder="0,00"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data de atualização *</label>
              <input
                type="date"
                required
                value={resUpdatedAt}
                onChange={(e) => setResUpdatedAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Observações (opcional)</label>
            <input
              type="text"
              value={resNotes}
              onChange={(e) => setResNotes(e.target.value)}
              placeholder="Ex: Rende 100% do CDI, liquidez diária..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              {editingResId ? 'Salvar Alterações' : 'Adicionar Reserva'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Category Managers */}
      <CategoryManagerModal
        isOpen={catManagerType === 'finance'}
        onClose={() => setCatManagerType(null)}
        title="Categorias do Financeiro"
        subtitle="Usadas em Lançamentos, A pagar e A receber. Renomear atualiza os itens existentes."
        placeholder="Ex: Assinaturas, Pets, Investimentos..."
        categories={financeCategories}
        onCreate={handleAddFinanceCategory}
        onRename={handleRenameFinanceCategory}
        onDelete={handleDeleteFinanceCategory}
      />

      <CategoryManagerModal
        isOpen={catManagerType === 'reserve'}
        onClose={() => setCatManagerType(null)}
        title="Categorias de Reserva (Onde o valor está)"
        subtitle="Cadastre bancos, corretoras, caixinhas ou carteiras onde sua reserva fica guardada."
        placeholder="Ex: Inter Cofrinho, BTG CDB, NuConta..."
        categories={reserveCategories}
        onCreate={handleAddReserveCategory}
        onRename={handleRenameReserveCategory}
        onDelete={handleDeleteReserveCategory}
      />
    </div>
  );
};
