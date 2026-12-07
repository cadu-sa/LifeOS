import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  CheckSquare,
  Flame,
  BookOpen,
  Target,
  PenLine,
  Wallet,
  Briefcase,
  Image as ImageIcon,
  Settings,
  LayoutDashboard,
  Palette,
  Camera,
  CornerDownLeft,
  X,
  Users,
  BookMarked,
  History,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import type { ModuleId, ThemeId } from '../types/lifeos';
import { formatCurrency, formatFullDate, stripHtml } from '../utils/helpers';

export interface SearchNavigatePayload {
  module: ModuleId;
  taskId?: string;
  noteId?: string;
  goalsTab?: 'goals' | 'reviews';
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (payload: SearchNavigatePayload) => void;
}

interface SearchResultItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { data, theme, setTheme, createSnapshot } = useLifeOS();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const go = (payload: SearchNavigatePayload) => () => {
      onNavigate(payload);
      onClose();
    };

    const nextTheme = (): ThemeId =>
      theme === 'slate' ? 'tokyo' : theme === 'tokyo' ? 'light' : 'slate';

    const quickNav: SearchResultItem[] = [
      { id: 'nav-dashboard', group: 'Navegação', title: 'Visão Geral (Pulse)', subtitle: 'Painel principal e alertas', icon: LayoutDashboard, action: go({ module: 'dashboard' }) },
      { id: 'nav-timeline', group: 'Navegação', title: 'Linha do Tempo Pessoal', subtitle: 'Marcos, fases, tarefas, financeiro e histórico completo', icon: History, action: go({ module: 'timeline' }) },
      { id: 'nav-tasks', group: 'Navegação', title: 'Tarefas & Projetos', subtitle: 'Kanban, lista e histórico', icon: CheckSquare, action: go({ module: 'tasks' }) },
      { id: 'nav-habits', group: 'Navegação', title: 'Hábitos & Rotinas', subtitle: 'Checklist diário e streaks', icon: Flame, action: go({ module: 'habits' }) },
      { id: 'nav-notes', group: 'Navegação', title: 'Notas / Segundo Cérebro', subtitle: 'Editor rico e exportação .md', icon: BookOpen, action: go({ module: 'notes' }) },
      { id: 'nav-goals', group: 'Navegação', title: 'Metas & Revisões', subtitle: 'Objetivos e revisão semanal', icon: Target, action: go({ module: 'goals' }) },
      { id: 'nav-journal', group: 'Navegação', title: 'Diário / Journal', subtitle: 'Registros e reflexões', icon: PenLine, action: go({ module: 'journal' }) },
      { id: 'nav-finances', group: 'Navegação', title: 'Financeiro', subtitle: 'Lançamentos, a pagar, a receber e reserva', icon: Wallet, action: go({ module: 'finances' }) },
      { id: 'nav-people', group: 'Navegação', title: 'Família & Amigos', subtitle: 'Contatos, aniversários, informações e planos', icon: Users, action: go({ module: 'people' }) },
      { id: 'nav-media', group: 'Navegação', title: 'Consumo & Cultura', subtitle: 'Livros, filmes, séries, ensaios e blogs', icon: BookMarked, action: go({ module: 'media' }) },
      { id: 'nav-career', group: 'Navegação', title: 'Carreira & CV', subtitle: 'Perfil profissional e PDF', icon: Briefcase, action: go({ module: 'career' }) },
      { id: 'nav-photos', group: 'Navegação', title: 'Fotos & Memórias', subtitle: 'Google Fotos e álbuns', icon: ImageIcon, action: go({ module: 'photos' }) },
      { id: 'nav-settings', group: 'Navegação', title: 'Drive & Configurações', subtitle: 'Google Drive, snapshots e temas', icon: Settings, action: go({ module: 'settings' }) },
      {
        id: 'act-theme',
        group: 'Ações Rápidas',
        title: `Alternar tema visual (atual: ${theme === 'slate' ? 'Escuro' : theme === 'tokyo' ? 'Tokyo Night' : 'Claro'})`,
        subtitle: 'Trocar entre Escuro, Tokyo Night e Claro',
        icon: Palette,
        action: () => {
          setTheme(nextTheme());
          onClose();
        },
      },
      {
        id: 'act-snap',
        group: 'Ações Rápidas',
        title: 'Criar Snapshot de Backup agora',
        subtitle: 'Salva ponto de restauração no Drive ou localmente',
        icon: Camera,
        action: () => {
          void createSnapshot('Snapshot rápido');
          onClose();
        },
      },
    ];

    if (!q) {
      return quickNav;
    }

    const items: SearchResultItem[] = [];

    // Modules & actions matching query
    for (const nav of quickNav) {
      if (
        nav.title.toLowerCase().includes(q) ||
        (nav.subtitle || '').toLowerCase().includes(q)
      ) {
        items.push(nav);
      }
    }

    // Tasks
    for (const t of data.tasks.items) {
      const desc = stripHtml(t.description);
      if (
        t.title.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      ) {
        items.push({
          id: `task-${t.id}`,
          group: 'Tarefas',
          title: t.title,
          subtitle: t.dueDate ? `Prazo: ${formatFullDate(t.dueDate)}` : desc.slice(0, 70) || 'Tarefa',
          icon: CheckSquare,
          action: go({ module: 'tasks', taskId: t.id }),
        });
      }
    }

    // Notes
    for (const n of data.notes.items) {
      const plain = stripHtml(n.content);
      if (
        n.title.toLowerCase().includes(q) ||
        plain.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q) ||
        n.tags.some((tag) => tag.toLowerCase().includes(q))
      ) {
        items.push({
          id: `note-${n.id}`,
          group: 'Notas',
          title: n.title || 'Sem título',
          subtitle: `${n.category}${plain ? ' • ' + plain.slice(0, 60) : ''}`,
          icon: BookOpen,
          action: go({ module: 'notes', noteId: n.id }),
        });
      }
    }

    // Goals
    for (const g of data.goals.goals) {
      if (
        g.title.toLowerCase().includes(q) ||
        g.area.toLowerCase().includes(q) ||
        g.milestones.some((m) => m.title.toLowerCase().includes(q))
      ) {
        items.push({
          id: `goal-${g.id}`,
          group: 'Metas',
          title: g.title,
          subtitle: `${g.area} • ${g.progress}% concluído`,
          icon: Target,
          action: go({ module: 'goals', goalsTab: 'goals' }),
        });
      }
    }

    // Habits
    for (const h of data.habits.items) {
      if (h.name.toLowerCase().includes(q) || h.category.toLowerCase().includes(q)) {
        items.push({
          id: `hab-${h.id}`,
          group: 'Hábitos',
          title: h.name,
          subtitle: `${h.category}${h.archived ? ' (Arquivado)' : ''}`,
          icon: Flame,
          action: go({ module: 'habits' }),
        });
      }
    }

    // Journal
    for (const j of data.journal.entries) {
      if (
        j.title.toLowerCase().includes(q) ||
        j.content.toLowerCase().includes(q) ||
        j.highlights.toLowerCase().includes(q)
      ) {
        items.push({
          id: `jour-${j.id}`,
          group: 'Diário',
          title: j.title,
          subtitle: formatFullDate(j.date),
          icon: PenLine,
          action: go({ module: 'journal' }),
        });
      }
    }

    // Financeiro (transactions, payables, receivables, reserves)
    const cur = data.finances.currency;
    for (const tx of data.finances.transactions) {
      if (tx.description.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q)) {
        items.push({
          id: `tx-${tx.id}`,
          group: 'Financeiro',
          title: tx.description,
          subtitle: `Lançamento • ${formatFullDate(tx.date)} • ${tx.category} • ${formatCurrency(tx.amount, cur)}`,
          icon: Wallet,
          action: go({ module: 'finances' }),
        });
      }
    }
    for (const p of data.finances.payables) {
      if (p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)) {
        items.push({
          id: `pay-${p.id}`,
          group: 'Financeiro',
          title: p.title,
          subtitle: `A pagar • Venc. ${formatFullDate(p.dueDate)} • ${formatCurrency(p.amount, cur)}`,
          icon: Wallet,
          action: go({ module: 'finances' }),
        });
      }
    }
    for (const r of data.finances.receivables) {
      if (r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)) {
        items.push({
          id: `rec-${r.id}`,
          group: 'Financeiro',
          title: r.title,
          subtitle: `A receber • Prev. ${formatFullDate(r.dueDate)} • ${formatCurrency(r.amount, cur)}`,
          icon: Wallet,
          action: go({ module: 'finances' }),
        });
      }
    }
    for (const res of data.finances.reserves) {
      if (res.title.toLowerCase().includes(q) || res.category.toLowerCase().includes(q)) {
        items.push({
          id: `res-${res.id}`,
          group: 'Financeiro',
          title: res.title,
          subtitle: `Reserva (${res.category}) • ${formatCurrency(res.amount, cur)}`,
          icon: Wallet,
          action: go({ module: 'finances' }),
        });
      }
    }

    // Família & Amigos
    for (const person of data.people.contacts) {
      if (
        person.name.toLowerCase().includes(q) ||
        (person.relationship || '').toLowerCase().includes(q) ||
        (person.notes || '').toLowerCase().includes(q) ||
        (person.giftIdeas || '').toLowerCase().includes(q)
      ) {
        items.push({
          id: `per-${person.id}`,
          group: 'Família & Amigos',
          title: person.name,
          subtitle: `${person.category}${person.relationship ? ' • ' + person.relationship : ''}`,
          icon: Users,
          action: go({ module: 'people' }),
        });
      }
    }
    for (const plan of data.people.plans) {
      if (plan.title.toLowerCase().includes(q) || (plan.location || '').toLowerCase().includes(q)) {
        items.push({
          id: `plan-${plan.id}`,
          group: 'Família & Amigos',
          title: plan.title,
          subtitle: plan.date ? `Plano • ${formatFullDate(plan.date)}` : 'Plano / Encontro',
          icon: Users,
          action: go({ module: 'people' }),
        });
      }
    }

    // Consumo & Cultura
    for (const med of data.media.items) {
      if (
        med.title.toLowerCase().includes(q) ||
        (med.creator || '').toLowerCase().includes(q) ||
        med.category.toLowerCase().includes(q) ||
        (med.notes || '').toLowerCase().includes(q)
      ) {
        items.push({
          id: `med-${med.id}`,
          group: 'Consumo',
          title: med.title,
          subtitle: `${med.category}${med.creator ? ' • ' + med.creator : ''}`,
          icon: BookMarked,
          action: go({ module: 'media' }),
        });
      }
    }

    // Linha do Tempo (Marcos manuais)
    for (const ev of data.timeline.events) {
      if (
        ev.title.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        (ev.description || '').toLowerCase().includes(q) ||
        (ev.location || '').toLowerCase().includes(q)
      ) {
        items.push({
          id: `tl-${ev.id}`,
          group: 'Linha do Tempo',
          title: ev.title,
          subtitle: `${formatFullDate(ev.date)} • ${ev.category}`,
          icon: History,
          action: go({ module: 'timeline' }),
        });
      }
    }

    return items.slice(0, 30);
  }, [query, data, theme, setTheme, createSnapshot, onNavigate, onClose]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      results[selectedIndex].action();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-indigo-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar em tarefas, notas, metas, financeiro, diário..."
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Nenhum resultado encontrado para "{query}".
            </p>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.action}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    active ? 'bg-indigo-600/20 text-white' : 'text-slate-300 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-400' : 'text-slate-400'}`} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{item.title}</p>
                      {item.subtitle && (
                        <p className="truncate text-xs text-slate-400">{item.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                      {item.group}
                    </span>
                    {active && <CornerDownLeft className="h-3.5 w-3.5 text-indigo-400" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 text-[11px] text-slate-500">
          <span>↑↓ navegar • Enter abrir • Esc fechar</span>
          <span>Busca Global</span>
        </div>
      </div>
    </div>
  );
};
