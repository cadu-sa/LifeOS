import React, { useState } from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  Flame,
  BookOpen,
  Target,
  PenLine,
  Wallet,
  Briefcase,
  Image as ImageIcon,
  Settings,
  Cloud,
  CloudOff,
  RefreshCw,
  AlertCircle,
  Menu,
  X,
  Search,
  Sun,
  Moon,
  Sparkles,
  Users,
  BookMarked,
  History,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import type { ModuleId, ThemeId } from '../types/lifeos';

interface LayoutProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  onOpenSearch: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'timeline', label: 'Linha do Tempo', icon: History },
  { id: 'tasks', label: 'Tarefas & Projetos', icon: CheckSquare },
  { id: 'habits', label: 'Hábitos & Rotinas', icon: Flame },
  { id: 'notes', label: 'Notas / 2º Cérebro', icon: BookOpen },
  { id: 'goals', label: 'Metas & Revisões', icon: Target },
  { id: 'journal', label: 'Diário / Journal', icon: PenLine },
  { id: 'finances', label: 'Financeiro', icon: Wallet },
  { id: 'people', label: 'Família & Amigos', icon: Users },
  { id: 'media', label: 'Consumo & Cultura', icon: BookMarked },
  { id: 'career', label: 'Carreira & CV', icon: Briefcase },
  { id: 'photos', label: 'Fotos & Memórias', icon: ImageIcon },
  { id: 'settings', label: 'Drive & Config.', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activeModule,
  onSelectModule,
  onOpenSearch,
  children,
}) => {
  const { user, syncState, token, clientId, connectGoogle, syncNow, theme, setTheme } = useLifeOS();
  const [mobileOpen, setMobileOpen] = useState(false);

  const cycleTheme = () => {
    const next: ThemeId = theme === 'slate' ? 'tokyo' : theme === 'tokyo' ? 'light' : 'slate';
    setTheme(next);
  };

  const handleSyncBadgeClick = async () => {
    if (token) {
      await syncNow();
    } else if (clientId) {
      try {
        await connectGoogle({ includePhotos: true });
      } catch {
        onSelectModule('settings');
      }
    } else {
      onSelectModule('settings');
    }
  };

  const renderSyncBadge = () => {
    if (syncState.status === 'syncing') {
      return (
        <button
          onClick={handleSyncBadgeClick}
          className="flex items-center gap-2 rounded-lg bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-300 border border-indigo-500/30"
        >
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          <span>Sincronizando...</span>
        </button>
      );
    }
    if (syncState.status === 'synced') {
      return (
        <button
          onClick={handleSyncBadgeClick}
          title={syncState.lastSyncedAt ? `Última sincronização: ${new Date(syncState.lastSyncedAt).toLocaleTimeString('pt-BR')}` : 'Sincronizado'}
          className="flex items-center gap-2 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition"
        >
          <Cloud className="h-3.5 w-3.5" />
          <span>Drive sincronizado</span>
        </button>
      );
    }
    if (syncState.status === 'error') {
      return (
        <button
          onClick={() => onSelectModule('settings')}
          title={syncState.error || 'Erro de sincronização'}
          className="flex items-center gap-2 rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 transition"
        >
          <AlertCircle className="h-3.5 w-3.5" />
          <span>Erro no Drive</span>
        </button>
      );
    }
    return (
      <button
        onClick={handleSyncBadgeClick}
        className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition"
      >
        <CloudOff className="h-3.5 w-3.5 text-slate-400" />
        <span>{clientId ? 'Conectar Drive' : 'Modo Local'}</span>
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900/95 border-r border-slate-800/80">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 font-bold text-white shadow-lg shadow-indigo-500/20">
            L
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">Life OS</h1>
            <p className="text-[11px] text-slate-400">Sistema Pessoal</p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Global Search Trigger (Ctrl+K) */}
      <div className="px-3 pt-3">
        <button
          onClick={() => {
            setMobileOpen(false);
            onOpenSearch();
          }}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-400 hover:border-indigo-500/40 hover:text-slate-200 transition"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-indigo-400" />
            <span>Busca global...</span>
          </span>
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
            Ctrl+K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectModule(item.id);
                setMobileOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 p-4 space-y-3">
        {user ? (
          <div className="flex items-center gap-3">
            {user.picture ? (
              <img
                src={user.picture}
                alt={user.name}
                className="h-8 w-8 rounded-full border border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-300">
                {user.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-200">{user.name}</p>
              <p className="truncate text-[11px] text-slate-400">{user.email}</p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Dados salvos localmente. Conecte o Google Drive para sincronizar na nuvem.
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          {renderSyncBadge()}
          <button
            onClick={cycleTheme}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white transition"
            title={`Tema: ${theme === 'slate' ? 'Escuro' : theme === 'tokyo' ? 'Tokyo Night' : 'Claro'} (clique para alternar)`}
          >
            {theme === 'light' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : theme === 'tokyo' ? (
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-indigo-300" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Mobile topbar */}
        <header className="no-print flex items-center justify-between border-b border-slate-800/80 bg-slate-900/80 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-semibold text-white">Life OS</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenSearch}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              title="Busca global (Ctrl+K)"
            >
              <Search className="h-4 w-4" />
            </button>
            {renderSyncBadge()}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
};
