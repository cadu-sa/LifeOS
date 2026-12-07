import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  FolderPlus,
  LayoutGrid,
  List,
  CheckCircle2,
  Circle,
  Calendar,
  Pencil,
  Eye,
  EyeOff,
  GripVertical,
  Paperclip,
  MessageSquareText,
} from 'lucide-react';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import type { TaskItem, TaskStatus } from '../types/lifeos';
import { formatShortDate, todayISO, uid } from '../utils/helpers';
import { TaskDetailEditor } from './TaskDetailEditor';

const STATUS_COLUMNS: { id: TaskStatus; label: string; badgeClass: string }[] = [
  { id: 'inbox', label: 'Inbox', badgeClass: 'bg-slate-800 text-slate-300' },
  { id: 'todo', label: 'A Fazer', badgeClass: 'bg-indigo-500/15 text-indigo-300' },
  { id: 'doing', label: 'Em Andamento', badgeClass: 'bg-amber-500/15 text-amber-300' },
  { id: 'done', label: 'Concluído', badgeClass: 'bg-emerald-500/15 text-emerald-300' },
];

const PROJECT_COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#f43f5e'];

type TaskPageState =
  | null
  | { mode: 'create'; defaultStatus: TaskStatus }
  | { mode: 'edit'; taskId: string };

interface TasksViewProps {
  initialTaskId?: string | null;
  onConsumeInitialTask?: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  initialTaskId,
  onConsumeInitialTask,
}) => {
  const { data, updateSection } = useLifeOS();
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [hideCompleted, setHideCompleted] = useState<boolean>(false);

  // Full-page task editor state (Create or Edit)
  const [taskPage, setTaskPage] = useState<TaskPageState>(null);

  useEffect(() => {
    if (initialTaskId) {
      setTaskPage({ mode: 'edit', taskId: initialTaskId });
      onConsumeInitialTask?.();
    }
  }, [initialTaskId, onConsumeInitialTask]);

  // Drag-and-drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  // Project Modal state (Create, Edit, Delete)
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [newProjectColor, setNewProjectColor] = useState(PROJECT_COLORS[0]);

  const handleSaveTaskPage = (savedTask: TaskItem, isNew: boolean) => {
    updateSection('tasks', (prev) => ({
      ...prev,
      items: isNew
        ? [savedTask, ...prev.items]
        : prev.items.map((t) => (t.id === savedTask.id ? savedTask : t)),
    }));
    setTaskPage(null);
  };

  const handleDeleteTask = (taskId: string) => {
    updateSection('tasks', (prev) => ({
      ...prev,
      items: prev.items.filter((t) => t.id !== taskId),
    }));
    if (taskPage?.mode === 'edit' && taskPage.taskId === taskId) {
      setTaskPage(null);
    }
  };

  // If creating or editing a task, show full dedicated page instead of a modal
  if (taskPage) {
    const editingTask =
      taskPage.mode === 'edit'
        ? data.tasks.items.find((t) => t.id === taskPage.taskId) || null
        : null;

    return (
      <TaskDetailEditor
        key={taskPage.mode === 'edit' ? taskPage.taskId : `new-${taskPage.defaultStatus}`}
        task={editingTask}
        defaultStatus={taskPage.mode === 'create' ? taskPage.defaultStatus : 'todo'}
        defaultProjectId={selectedProject !== 'all' ? selectedProject : data.tasks.projects[0]?.id || ''}
        onSave={handleSaveTaskPage}
        onDelete={handleDeleteTask}
        onBack={() => setTaskPage(null)}
      />
    );
  }

  const openProjectModal = () => {
    setEditingProjectId(null);
    setNewProjectName('');
    setNewProjectDesc('');
    setNewProjectColor(PROJECT_COLORS[data.tasks.projects.length % PROJECT_COLORS.length]);
    setProjectModalOpen(true);
  };

  const startEditProject = (proj: { id: string; name: string; color: string; description?: string }) => {
    setEditingProjectId(proj.id);
    setNewProjectName(proj.name);
    setNewProjectDesc(proj.description || '');
    setNewProjectColor(proj.color);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    if (editingProjectId) {
      updateSection('tasks', (prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === editingProjectId
            ? {
                ...p,
                name: newProjectName.trim(),
                color: newProjectColor,
                description: newProjectDesc.trim() || undefined,
              }
            : p
        ),
      }));
    } else {
      const id = uid('proj');
      updateSection('tasks', (prev) => ({
        ...prev,
        projects: [
          ...prev.projects,
          {
            id,
            name: newProjectName.trim(),
            color: newProjectColor,
            description: newProjectDesc.trim() || undefined,
          },
        ],
      }));
    }
    setEditingProjectId(null);
    setNewProjectName('');
    setNewProjectDesc('');
    setNewProjectColor(PROJECT_COLORS[(data.tasks.projects.length + 1) % PROJECT_COLORS.length]);
  };

  const deleteProject = (projId: string) => {
    updateSection('tasks', (prev) => ({
      projects: prev.projects.filter((p) => p.id !== projId),
      items: prev.items.map((t) => (t.projectId === projId ? { ...t, projectId: undefined } : t)),
    }));
    if (selectedProject === projId) setSelectedProject('all');
    if (editingProjectId === projId) {
      setEditingProjectId(null);
      setNewProjectName('');
      setNewProjectDesc('');
    }
  };

  const moveTask = (taskId: string, nextStatus: TaskStatus) => {
    const today = todayISO();
    updateSection('tasks', (prev) => ({
      ...prev,
      items: prev.items.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          status: nextStatus,
          startDate: nextStatus === 'doing' && !t.startDate ? today : t.startDate,
          completedAt: nextStatus === 'done' ? t.completedAt || today : t.completedAt,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  // Drag-and-drop handlers
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragOverColumn = (e: React.DragEvent, colId: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
  };

  const handleDropOnColumn = (e: React.DragEvent, colId: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId) {
      moveTask(taskId, colId);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const filteredByProject = data.tasks.items.filter((t) =>
    selectedProject === 'all' ? true : t.projectId === selectedProject
  );

  const visibleTasks = hideCompleted
    ? filteredByProject.filter((t) => t.status !== 'done')
    : filteredByProject;

  const visibleColumns = hideCompleted
    ? STATUS_COLUMNS.filter((c) => c.id !== 'done')
    : STATUS_COLUMNS;

  const getProject = (id?: string) => data.tasks.projects.find((p) => p.id === id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Tarefas & Projetos</h2>
          <p className="text-sm text-slate-400">
            Arraste os cards no Kanban ou clique em uma tarefa para abrir os detalhes e o histórico.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTaskPage({ mode: 'create', defaultStatus: 'todo' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
          >
            <Plus className="h-4 w-4" /> Nova Tarefa
          </button>

          <button
            onClick={openProjectModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
          >
            <FolderPlus className="h-4 w-4" /> Projetos
          </button>

          <button
            onClick={() => setHideCompleted((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              hideCompleted
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Ocultar ou mostrar tarefas concluídas"
          >
            {hideCompleted ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            {hideCompleted ? 'Mostrar concluídas' : 'Ocultar concluídas'}
          </button>

          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setViewMode('kanban')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 ${
                viewMode === 'kanban' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Kanban
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 ${
                viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Lista
            </button>
          </div>
        </div>
      </div>

      {/* Project Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedProject('all')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            selectedProject === 'all'
              ? 'bg-white text-slate-950'
              : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
          }`}
        >
          Todos ({data.tasks.items.filter((t) => (hideCompleted ? t.status !== 'done' : true)).length})
        </button>
        {data.tasks.projects.map((proj) => {
          const count = data.tasks.items.filter(
            (t) => t.projectId === proj.id && (hideCompleted ? t.status !== 'done' : true)
          ).length;
          const active = selectedProject === proj.id;
          return (
            <button
              key={proj.id}
              onClick={() => setSelectedProject(proj.id)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: proj.color }} />
              {proj.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Kanban or List View */}
      {viewMode === 'kanban' ? (
        <div
          className={`grid gap-4 md:grid-cols-2 ${
            visibleColumns.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
          }`}
        >
          {visibleColumns.map((col) => {
            const colTasks = visibleTasks.filter((t) => t.status === col.id);
            const isOver = dragOverColumn === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => handleDragOverColumn(e, col.id)}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverColumn === col.id) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={(e) => handleDropOnColumn(e, col.id)}
                className={`flex min-h-[280px] flex-col rounded-2xl border p-3.5 transition ${
                  isOver
                    ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/30'
                    : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${col.badgeClass}`}>
                      {col.label}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{colTasks.length}</span>
                  </div>
                  <button
                    onClick={() => setTaskPage({ mode: 'create', defaultStatus: col.id })}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                    title={`Adicionar tarefa em ${col.label}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2.5 flex-1">
                  {colTasks.map((task) => {
                    const proj = getProject(task.projectId);
                    const isDragging = draggedTaskId === task.id;
                    const attCount = task.attachments?.length || 0;
                    const histCount = task.history?.length || 0;
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onDragEnd={handleDragEnd}
                        className={`group cursor-grab active:cursor-grabbing rounded-xl border border-slate-800 bg-slate-950/85 p-3 space-y-2.5 hover:border-slate-600 transition ${
                          isDragging ? 'opacity-40 scale-[0.98]' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-slate-600 group-hover:text-slate-400" />
                          <button
                            type="button"
                            onClick={() => setTaskPage({ mode: 'edit', taskId: task.id })}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p
                              className={`text-sm font-medium leading-snug hover:text-indigo-300 transition ${
                                task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-100'
                              }`}
                            >
                              {task.title}
                            </p>
                          </button>
                          <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition shrink-0">
                            <button
                              onClick={() => setTaskPage({ mode: 'edit', taskId: task.id })}
                              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                              title="Editar tarefa"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteTask(task.id)}
                              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                              title="Excluir tarefa"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pl-6 text-[11px]">
                          {proj && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-slate-300 border border-slate-800">
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: proj.color }}
                              />
                              {proj.name}
                            </span>
                          )}
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-medium ${
                              task.priority === 'high'
                                ? 'bg-rose-500/15 text-rose-300'
                                : task.priority === 'medium'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Média' : 'Baixa'}
                          </span>
                          {task.dueDate && (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Calendar className="h-3 w-3" />
                              {formatShortDate(task.dueDate)}
                            </span>
                          )}
                          {attCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-slate-400" title="Anexos">
                              <Paperclip className="h-3 w-3" /> {attCount}
                            </span>
                          )}
                          {histCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-cyan-400" title="Registros no histórico">
                              <MessageSquareText className="h-3 w-3" /> {histCount}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <button
                      onClick={() => setTaskPage({ mode: 'create', defaultStatus: col.id })}
                      className={`w-full rounded-xl border border-dashed py-8 text-xs transition ${
                        isOver
                          ? 'border-indigo-400 text-indigo-300 bg-indigo-500/10'
                          : 'border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-400'
                      }`}
                    >
                      {isOver ? 'Soltar tarefa aqui' : 'Arraste uma tarefa ou clique para criar'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/80">
          {visibleTasks.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">Nenhuma tarefa encontrada.</p>
          ) : (
            visibleTasks.map((task) => {
              const proj = getProject(task.projectId);
              const isDone = task.status === 'done';
              const attCount = task.attachments?.length || 0;
              const histCount = task.history?.length || 0;
              return (
                <div key={task.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => moveTask(task.id, isDone ? 'todo' : 'done')}
                      className={isDone ? 'text-emerald-400' : 'text-slate-500 hover:text-indigo-400'}
                    >
                      {isDone ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskPage({ mode: 'edit', taskId: task.id })}
                      className="min-w-0 text-left"
                    >
                      <p
                        className={`truncate text-sm font-medium hover:text-indigo-300 transition ${
                          isDone ? 'line-through text-slate-500' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        {proj && (
                          <span className="inline-flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: proj.color }} />
                            {proj.name}
                          </span>
                        )}
                        {task.dueDate && <span>• Prazo {formatShortDate(task.dueDate)}</span>}
                        {attCount > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            • <Paperclip className="h-3 w-3" /> {attCount}
                          </span>
                        )}
                        {histCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-cyan-400">
                            • <MessageSquareText className="h-3 w-3" /> {histCount}
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={task.status}
                      onChange={(e) => moveTask(task.id, e.target.value as TaskStatus)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300"
                    >
                      {STATUS_COLUMNS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setTaskPage({ mode: 'edit', taskId: task.id })}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                      title="Editar tarefa"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      title="Excluir tarefa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Modal: Gerenciar Projetos (Criar, Editar, Remover) */}
      <Modal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        title="Gerenciar Projetos"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-5">
          <form onSubmit={handleSaveProject} className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="text-xs font-semibold text-indigo-300">
              {editingProjectId ? 'Editar Projeto' : 'Criar Novo Projeto'}
            </p>
            <div>
              <input
                type="text"
                required
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Nome do projeto (ex: Pós-graduação, Reforma...)"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <input
                type="text"
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
                placeholder="Descrição (opcional)"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                {PROJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewProjectColor(c)}
                    className={`h-6 w-6 rounded-full transition ${
                      newProjectColor === c
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-950 scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {editingProjectId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProjectId(null);
                      setNewProjectName('');
                      setNewProjectDesc('');
                    }}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  {editingProjectId ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </div>
          </form>

          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {data.tasks.projects.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">Nenhum projeto criado.</p>
            ) : (
              data.tasks.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: proj.color }} />
                    <div className="min-w-0">
                      <p className="truncate text-sm text-slate-200">{proj.name}</p>
                      {proj.description && (
                        <p className="truncate text-[11px] text-slate-500">{proj.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditProject(proj)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                      title="Editar projeto"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProject(proj.id)}
                      className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      title="Remover projeto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};
