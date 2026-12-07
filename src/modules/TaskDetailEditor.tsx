import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  Trash2,
  Paperclip,
  Download,
  FileText,
  Image as ImageIcon,
  Clock,
  Send,
  Pencil,
  Check,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { RichTextEditor } from '../components/RichTextEditor';
import { useLifeOS } from '../context/LifeOSContext';
import { downloadDriveFileBlob, uploadAttachmentToDrive } from '../services/googleDrive';
import type {
  TaskAttachment,
  TaskHistoryEntry,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/lifeos';
import {
  formatDateTime,
  formatFileSize,
  sanitizeRichHtml,
  stripHtml,
  todayISO,
  uid,
} from '../utils/helpers';

interface TaskDetailEditorProps {
  task: TaskItem | null; // null => creating new task
  defaultStatus?: TaskStatus;
  defaultProjectId?: string;
  onSave: (savedTask: TaskItem, isNew: boolean) => void;
  onDelete?: (taskId: string) => void;
  onBack: () => void;
}

const STATUS_OPTIONS: { id: TaskStatus; label: string }[] = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'todo', label: 'A Fazer' },
  { id: 'doing', label: 'Em Andamento' },
  { id: 'done', label: 'Concluído' },
];

export const TaskDetailEditor: React.FC<TaskDetailEditorProps> = ({
  task,
  defaultStatus = 'todo',
  defaultProjectId = '',
  onSave,
  onDelete,
  onBack,
}) => {
  const { data, token, syncState } = useLifeOS();
  const isNew = !task;

  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState<TaskStatus>(task?.status || defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority || 'medium');
  const [startDate, setStartDate] = useState(task?.startDate || '');
  const [dueDate, setDueDate] = useState(task?.dueDate || '');
  const [completedAt, setCompletedAt] = useState(task?.completedAt || '');
  const [projectId, setProjectId] = useState(task?.projectId ?? defaultProjectId);
  const [tagsText, setTagsText] = useState((task?.tags || []).join(', '));
  const [attachments, setAttachments] = useState<TaskAttachment[]>(task?.attachments || []);
  const [history, setHistory] = useState<TaskHistoryEntry[]>(task?.history || []);

  // New history entry composer
  const [newHistoryHtml, setNewHistoryHtml] = useState('');
  const [newHistoryAttachments, setNewHistoryAttachments] = useState<TaskAttachment[]>([]);

  // Editing an existing history entry
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null);
  const [editingHistoryHtml, setEditingHistoryHtml] = useState('');

  // Upload feedback
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const processFiles = async (files: FileList): Promise<TaskAttachment[]> => {
    setUploadError(null);
    setUploading(true);
    const created: TaskAttachment[] = [];

    try {
      for (const file of Array.from(files)) {
        if (token && syncState.folderId) {
          const { fileId } = await uploadAttachmentToDrive(
            token.accessToken,
            syncState.folderId,
            `${Date.now()}-${file.name}`,
            file
          );
          created.push({
            id: uid('att'),
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            driveFileId: fileId,
            createdAt: new Date().toISOString(),
          });
        } else {
          if (file.size > 2.5 * 1024 * 1024) {
            setUploadError(
              `O arquivo "${file.name}" passa de 2.5 MB no modo local. Conecte o Google Drive para anexar arquivos maiores.`
            );
            continue;
          }
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`Falha ao ler ${file.name}`));
            reader.readAsDataURL(file);
          });
          created.push({
            id: uid('att'),
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            dataUrl,
            createdAt: new Date().toISOString(),
          });
        }
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao anexar arquivo.');
    } finally {
      setUploading(false);
    }

    return created;
  };

  const handleAttachToTask = async (files: FileList) => {
    const added = await processFiles(files);
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
  };

  const handleAttachToNewHistory = async (files: FileList) => {
    const added = await processFiles(files);
    if (added.length > 0) {
      setNewHistoryAttachments((prev) => [...prev, ...added]);
    }
  };

  const handleOpenAttachment = async (att: TaskAttachment) => {
    try {
      let url = att.dataUrl;
      let revokeAfter = false;

      if (!url && att.driveFileId) {
        if (!token) {
          setUploadError('Conecte sua conta Google Drive em "Drive & Config." para baixar este anexo.');
          return;
        }
        const blob = await downloadDriveFileBlob(token.accessToken, att.driveFileId);
        url = URL.createObjectURL(blob);
        revokeAfter = true;
      }

      if (!url) return;

      const a = document.createElement('a');
      a.href = url;
      a.download = att.name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();

      if (revokeAfter) {
        setTimeout(() => URL.revokeObjectURL(url!), 10_000);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Não foi possível abrir o anexo.');
    }
  };

  const handleAddHistoryEntry = () => {
    const plain = stripHtml(newHistoryHtml);
    if (!plain && newHistoryAttachments.length === 0) return;

    const entry: TaskHistoryEntry = {
      id: uid('hist'),
      contentHtml: sanitizeRichHtml(newHistoryHtml),
      attachments: newHistoryAttachments.length > 0 ? [...newHistoryAttachments] : undefined,
      createdAt: new Date().toISOString(),
    };

    setHistory((prev) => [entry, ...prev]);
    setNewHistoryHtml('');
    setNewHistoryAttachments([]);
  };

  const handleSaveEditedHistory = (id: string) => {
    setHistory((prev) =>
      prev.map((h) =>
        h.id === id
          ? {
              ...h,
              contentHtml: sanitizeRichHtml(editingHistoryHtml),
              updatedAt: new Date().toISOString(),
            }
          : h
      )
    );
    setEditingHistoryId(null);
    setEditingHistoryHtml('');
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    // Also include any unsent history draft automatically so nothing is lost on Save
    let finalHistory = history;
    if (stripHtml(newHistoryHtml) || newHistoryAttachments.length > 0) {
      finalHistory = [
        {
          id: uid('hist'),
          contentHtml: sanitizeRichHtml(newHistoryHtml),
          attachments: newHistoryAttachments.length > 0 ? [...newHistoryAttachments] : undefined,
          createdAt: new Date().toISOString(),
        },
        ...history,
      ];
    }

    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const now = new Date().toISOString();
    const resolvedCompletedAt =
      status === 'done' ? completedAt || todayISO() : completedAt || undefined;

    const payload: TaskItem = {
      id: task?.id || uid('task'),
      title: title.trim(),
      description: stripHtml(description) ? sanitizeRichHtml(description) : undefined,
      status,
      priority,
      startDate: startDate || undefined,
      dueDate: dueDate || undefined,
      completedAt: resolvedCompletedAt,
      projectId: projectId || undefined,
      tags,
      attachments: attachments.length > 0 ? attachments : undefined,
      history: finalHistory.length > 0 ? finalHistory : undefined,
      createdAt: task?.createdAt || now,
      updatedAt: now,
    };

    onSave(payload, isNew);
  };

  const renderAttachmentChip = (att: TaskAttachment, onRemove?: () => void) => {
    const isImage = att.mimeType.startsWith('image/');
    return (
      <div
        key={att.id}
        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs"
      >
        <button
          type="button"
          onClick={() => handleOpenAttachment(att)}
          className="flex items-center gap-2 min-w-0 text-left hover:text-indigo-300 transition"
          title="Abrir / baixar anexo"
        >
          {isImage ? (
            <ImageIcon className="h-4 w-4 shrink-0 text-cyan-400" />
          ) : (
            <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
          )}
          <span className="truncate font-medium text-slate-200">{att.name}</span>
          <span className="shrink-0 text-[11px] text-slate-500">({formatFileSize(att.size)})</span>
          <Download className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
            title="Remover anexo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar para Tarefas
          </button>
          <span className="text-sm font-medium text-slate-400">
            {isNew ? 'Nova Tarefa' : 'Detalhes & Histórico da Tarefa'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isNew && onDelete && task && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Excluir esta tarefa permanentemente?')) {
                  onDelete(task.id);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
          >
            <Save className="h-4 w-4" /> {isNew ? 'Criar Tarefa' : 'Salvar Alterações'}
          </button>
        </div>
      </div>

      {uploading && (
        <div className="flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Processando e enviando anexo...</span>
        </div>
      )}

      {uploadError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
          <button type="button" onClick={() => setUploadError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Title */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Título da Tarefa *</label>
              <input
                type="text"
                required
                autoFocus={isNew}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Digite o título da tarefa..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base font-semibold text-white outline-none focus:border-indigo-500"
              />
            </div>

            {/* Rich Description */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">
                Descrição & Detalhes (suporta negrito, itálico, cores, fontes, listas e hiperlinks)
              </label>
              <RichTextEditor
                value={description}
                onChange={setDescription}
                placeholder="Descreva os detalhes, requisitos, links de referência ou checklist desta tarefa..."
                minHeightClass="min-h-[160px]"
                onAttachFiles={handleAttachToTask}
                attachLabel="Anexar arquivo"
              />
            </div>

            {/* Task Attachments */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Paperclip className="h-3.5 w-3.5 text-indigo-400" />
                  Anexos ({attachments.length})
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800">
                  <Paperclip className="h-3.5 w-3.5" /> Adicionar arquivo
                  <input
                    type="file"
                    multiple
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        void handleAttachToTask(e.target.files);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {attachments.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {attachments.map((att) =>
                    renderAttachmentChip(att, () =>
                      setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Progress History Section */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-400" />
                <h3 className="text-base font-semibold text-white">
                  Histórico de Andamento ({history.length})
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                Registre evoluções, decisões, links e arquivos ao longo da tarefa
              </span>
            </div>

            {/* New History Update Composer */}
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
              <RichTextEditor
                value={newHistoryHtml}
                onChange={setNewHistoryHtml}
                placeholder="Escreva uma atualização sobre o andamento desta tarefa..."
                minHeightClass="min-h-[110px]"
                onAttachFiles={handleAttachToNewHistory}
                attachLabel="Anexar ao registro"
              />

              {newHistoryAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {newHistoryAttachments.map((att) =>
                    renderAttachmentChip(att, () =>
                      setNewHistoryAttachments((prev) => prev.filter((a) => a.id !== att.id))
                    )
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddHistoryEntry}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 transition"
                >
                  <Send className="h-3.5 w-3.5" /> Registrar no Histórico
                </button>
              </div>
            </div>

            {/* History Timeline */}
            <div className="space-y-3">
              {history.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                  Nenhum registro no histórico ainda. Use o campo acima para anotar o progresso.
                </p>
              ) : (
                history.map((entry) => {
                  const isEditing = editingHistoryId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Clock className="h-3.5 w-3.5 text-cyan-400" />
                          <span>{formatDateTime(entry.createdAt)}</span>
                          {entry.updatedAt && (
                            <span className="text-[11px] text-slate-500">(editado)</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHistoryId(entry.id);
                                setEditingHistoryHtml(entry.contentHtml);
                              }}
                              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                              title="Editar registro"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteHistory(entry.id)}
                            className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                            title="Excluir registro"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <RichTextEditor
                            value={editingHistoryHtml}
                            onChange={setEditingHistoryHtml}
                            minHeightClass="min-h-[90px]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingHistoryId(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                            >
                              <X className="h-3.5 w-3.5" /> Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditedHistory(entry.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                            >
                              <Check className="h-3.5 w-3.5" /> Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className="rich-content text-sm leading-relaxed text-slate-200"
                          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(entry.contentHtml) }}
                        />
                      )}

                      {entry.attachments && entry.attachments.length > 0 && (
                        <div className="grid gap-2 pt-1 sm:grid-cols-2">
                          {entry.attachments.map((att) => renderAttachmentChip(att))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Task Properties */}
        <div className="lg:col-span-4 space-y-4">
          <div className="sticky top-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Propriedades</h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Projeto</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="">Sem projeto</option>
                {data.tasks.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data de início</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Prazo</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data de fim / conclusão</label>
              <input
                type="date"
                value={completedAt}
                onChange={(e) => setCompletedAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Tags (separadas por vírgula)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Ex: urgente, trabalho, revisão"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            {task && (
              <div className="border-t border-slate-800 pt-3 text-[11px] text-slate-500 space-y-1">
                <p>Criada em: {formatDateTime(task.createdAt)}</p>
                {task.updatedAt && <p>Atualizada em: {formatDateTime(task.updatedAt)}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
};
