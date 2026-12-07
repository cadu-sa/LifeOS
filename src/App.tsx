import React, { useEffect, useState } from 'react';
import { CommandPalette, type SearchNavigatePayload } from './components/CommandPalette';
import { Layout } from './components/Layout';
import { LifeOSProvider } from './context/LifeOSContext';
import { CareerView } from './modules/CareerView';
import { DashboardView } from './modules/DashboardView';
import { FinancesView } from './modules/FinancesView';
import { GoalsView } from './modules/GoalsView';
import { HabitsView } from './modules/HabitsView';
import { JournalView } from './modules/JournalView';
import { MediaView } from './modules/MediaView';
import { NotesView } from './modules/NotesView';
import { PeopleView } from './modules/PeopleView';
import { PhotosView } from './modules/PhotosView';
import { SettingsView } from './modules/SettingsView';
import { TasksView } from './modules/TasksView';
import { TimelineView } from './modules/TimelineView';
import type { ModuleId } from './types/lifeos';

const AppContent: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [searchOpen, setSearchOpen] = useState(false);

  // Deep-link focus tokens when jumping from Dashboard or Ctrl+K search
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [focusNoteId, setFocusNoteId] = useState<string | null>(null);
  const [focusGoalsTab, setFocusGoalsTab] = useState<'goals' | 'reviews' | null>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (payload: SearchNavigatePayload) => {
    setActiveModule(payload.module);
    setFocusTaskId(payload.taskId ?? null);
    setFocusNoteId(payload.noteId ?? null);
    setFocusGoalsTab(payload.goalsTab ?? null);
  };

  const handleSelectModule = (id: ModuleId) => {
    setActiveModule(id);
    setFocusTaskId(null);
    setFocusNoteId(null);
    setFocusGoalsTab(null);
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return (
          <DashboardView
            onNavigate={(mod, opts) =>
              handleNavigate({
                module: mod,
                taskId: opts?.taskId,
                goalsTab: opts?.goalsTab,
              })
            }
          />
        );
      case 'timeline':
        return <TimelineView onNavigate={handleNavigate} />;
      case 'tasks':
        return (
          <TasksView
            initialTaskId={focusTaskId}
            onConsumeInitialTask={() => setFocusTaskId(null)}
          />
        );
      case 'habits':
        return <HabitsView />;
      case 'notes':
        return (
          <NotesView
            initialNoteId={focusNoteId}
            onConsumeInitialNote={() => setFocusNoteId(null)}
          />
        );
      case 'goals':
        return (
          <GoalsView
            initialTab={focusGoalsTab}
            onConsumeInitialTab={() => setFocusGoalsTab(null)}
          />
        );
      case 'journal':
        return <JournalView />;
      case 'finances':
        return <FinancesView />;
      case 'people':
        return <PeopleView />;
      case 'media':
        return <MediaView />;
      case 'career':
        return <CareerView />;
      case 'photos':
        return <PhotosView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <>
      <Layout
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        onOpenSearch={() => setSearchOpen(true)}
      >
        {renderModule()}
      </Layout>
      <CommandPalette
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <LifeOSProvider>
      <AppContent />
    </LifeOSProvider>
  );
};

export default App;
