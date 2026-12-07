import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Pin,
  Tags,
  Download,
  Paperclip,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { RichTextEditor } from '../components/RichTextEditor';
import { useLifeOS } from '../context/LifeOSContext';
import { downloadDriveFileBlob, uploadAttachmentToDrive } from '../services/googleDrive';
import type { NoteItem, TaskAttachment } from '../types/lifeos';
import {
  formatFileSize,
  htmlToMarkdown,
  sanitizeRichHtml,
  slugifyFilename,
  stripHtml,
  uid,
} from '../utils/helpers';

interface NotesViewProps {
  initialNoteId?: string | null;
  onConsumeInitialNote?: () => void;
}

function legacyMarkdownToHtml(content: string): string {
  if (!content) return '';
  if (/<[a-z][\s\S]*>/i.test(content)) return content;
  return content
    .split('\n')
    .map((line) => {
      const escaped = line
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      if (escaped.startsWith('### ')) return `<h3><b>${escaped.slice(4)}</b></h3>`;
      if (escaped.startsWith('## ')) return `<h2><b>${escaped.slice(3)}</b></h2>`;
      if (escaped.startsWith('# ')) return `<h1><b>${escaped.slice(2)}</b></h1>`;
      if (!escaped.trim()) return '<br />';
      return `<p>${escaped.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`;
    })
    .join('');
}

export const NotesView: React.FC<NotesViewProps> = ({
  initialNoteId,
  onConsumeInitialNote,
}) => {
  const { data, updateSection, token, syncState } = useLifeOS();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [selectedId, setSelectedId] = useState<string>(data.notes.items[0]?.id || '');
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (initialNoteId) {
      setSelectedId(initialNoteId);
      setCategoryFilter('Todas');
      setSearch('');
      onConsumeInitialNote?.();
    }
  }, [initialNoteId, onConsumeInitialNote]);

  const categories = data.notes.categories;

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.notes.items]
      .filter((n) => (categoryFilter === 'Todas' ? true : n.category === categoryFilter))
      .filter((n) => {
        if (!q) return true;
        const plain = stripHtml(n.content).toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          plain.includes(q) ||
          n.category.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [data.notes.items, search, categoryFilter]);

  const activeNote: NoteItem | undefined =
    data.notes.items.find((n) => n.id === selectedId) || filteredNotes[0];

  const createNote = () => {
    const id = uid('note');
    const now = new Date().toISOString();
    const newNote: NoteItem = {
      id,
      title: 'Nova Nota',
      content: '',
      category: categoryFilter === 'Todas' ? categories[0] || 'Recursos' : categoryFilter,
      tags: [],
      createdAt: now,
      updatedAt: now,
    };
    updateSection('notes', (prev) => ({ ...prev, items: [newNote, ...prev.items] }));
    setSelectedId(id);
  };

  const updateNote = (id: string, patch: Partial<NoteItem>) => {
    updateSection('notes', (prev) => ({
      ...prev,
      items: prev.items.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
  };

  const deleteNote = (id: string) => {
    updateSection('notes', (prev) => ({
      ...prev,
      items: prev.items.filter((n) => n.id !== id),
    }));
    if (selectedId === id) {
      setSelectedId('');
    }
  };

  const handleAttachFiles = async (files: FileList) => {
    if (!activeNote) return;
    setUploadError(null);
    setUploading(true);
    const added: TaskAttachment[] = [];

    try {
      for (const file of Array.from(files)) {
        if (token && syncState.folderId) {
          const { fileId } = await uploadAttachmentToDrive(
            token.accessToken,
            syncState.folderId,
            `${Date.now()}-${file.name}`,
            file
          );
          added.push({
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
              `O arquivo "${file.name}" passa de 2.5 MB no modo local. Conecte o Google Drive para anexos maiores.`
            );
            continue;
          }
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`Falha ao ler ${file.name}`));
            reader.readAsDataURL(file);
          });
          added.push({
            id: uid('att'),
            name: file.name,
            mimeType: file.type || 'application/octet-stream',
            size: file.size,
            dataUrl,
            createdAt: new Date().toISOString(),
          });
        }
      }

      if (added.length > 0) {
        updateNote(activeNote.id, {
          attachments: [...(activeNote.attachments || []), ...added],
        });
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao anexar arquivo.');
    } finally {
      setUploading(false);
    }
  };

  const handleOpenAttachment = async (att: TaskAttachment) => {
    try {
      let url = att.dataUrl;
      let revokeAfter = false;

      if (!url && att.driveFileId) {
        if (!token) {
          setUploadError('Conecte o Google Drive em "Drive & Config." para abrir este anexo.');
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
      setUploadError(err instanceof Error ? err.message : 'Erro ao abrir anexo.');
    }
  };

  const handleExportMarkdown = (note: NoteItem) => {
    const mdBody = htmlToMarkdown(note.content);
    const frontmatter = [
      `# ${note.title || 'Sem título'}`,
      '',
      `- **Categoria:** ${note.category}`,
      note.tags.length > 0 ? `- **Tags:** ${note.tags.map((t) => `#${t}`).join(' ')}` : null,
      `- **Atualizado em:** ${new Date(note.updatedAt).toLocaleString('pt-BR')}`,
      '',
      '---',
      '',
      mdBody,
    ]
      .filter((line) => line !== null)
      .join('\n');

    const blob = new Blob([frontmatter], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyFilename(note.title || 'nota')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addCategory = (name: string) => {
    updateSection('notes', (prev) => ({
      ...prev,
      categories: [...prev.categories, name],
    }));
  };

  const renameCategory = (oldName: string, newName: string) => {
    updateSection('notes', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      items: prev.items.map((n) => (n.category === oldName ? { ...n, category: newName } : n)),
    }));
    if (categoryFilter === oldName) setCategoryFilter(newName);
  };

  const deleteCategory = (name: string) => {
    updateSection('notes', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    if (categoryFilter === name) setCategoryFilter('Todas');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Notas / Segundo Cérebro</h2>
          <p className="text-sm text-slate-400">
            Editor rico com formatação, hiperlinks, anexos e exportação em Markdown (.md).
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            onClick={() => setCatManagerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Tags className="h-3.5 w-3.5" /> Categorias
          </button>
          <button
            onClick={createNote}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" /> Nova Nota
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar notas por título, conteúdo ou tag..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['Todas', ...categories].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Editor */}
      <div className="grid gap-5 lg:grid-cols-12 min-h-[540px]">
        <div className="lg:col-span-4 space-y-2 max-h-[640px] overflow-y-auto pr-1">
          {filteredNotes.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
              Nenhuma nota encontrada.
            </p>
          ) : (
            filteredNotes.map((note) => {
              const active = activeNote?.id === note.id;
              const previewText = stripHtml(note.content).replace(/[#>*`-]/g, '').slice(0, 100);
              const attCount = note.attachments?.length || 0;
              return (
                <button
                  key={note.id}
                  onClick={() => setSelectedId(note.id)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-indigo-500/50 bg-indigo-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-white">{note.title || 'Sem título'}</p>
                    {note.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">{previewText || 'Nota vazia'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">{note.category}</span>
                    {attCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Paperclip className="h-3 w-3" /> {attCount}
                      </span>
                    )}
                    {note.tags.slice(0, 2).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col space-y-4">
          {activeNote ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                  className="flex-1 min-w-[200px] bg-transparent text-lg font-bold text-white outline-none"
                  placeholder="Título da nota"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeNote.category}
                    onChange={(e) => updateNote(activeNote.id, { category: e.target.value })}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {!categories.includes(activeNote.category) && (
                      <option value={activeNote.category}>{activeNote.category}</option>
                    )}
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                    className={`rounded-lg p-1.5 border ${
                      activeNote.pinned
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-slate-700 text-slate-400 hover:text-white'
                    }`}
                    title="Fixar nota"
                  >
                    <Pin className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleExportMarkdown(activeNote)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    title="Baixar nota como arquivo Markdown (.md)"
                  >
                    <Download className="h-3.5 w-3.5 text-cyan-400" /> Exportar .md
                  </button>
                  <button
                    onClick={() => deleteNote(activeNote.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                    title="Excluir nota"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={activeNote.tags.join(', ')}
                onChange={(e) =>
                  updateNote(activeNote.id, {
                    tags: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Tags separadas por vírgula (ex: estudo, ideias, livros)"
                className="w-full rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-300 outline-none focus:border-indigo-500"
              />

              {uploading && (
                <div className="flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Anexando arquivo...
                </div>
              )}

              {uploadError && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {uploadError}
                  </span>
                  <button onClick={() => setUploadError(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="flex-1">
                <RichTextEditor
                  key={activeNote.id}
                  value={legacyMarkdownToHtml(activeNote.content)}
                  onChange={(html) => updateNote(activeNote.id, { content: sanitizeRichHtml(html) })}
                  placeholder="Escreva suas notas com negrito, itálico, cores, listas e links..."
                  minHeightClass="min-h-[300px]"
                  onAttachFiles={handleAttachFiles}
                  attachLabel="Anexar arquivo"
                />
              </div>

              {activeNote.attachments && activeNote.attachments.length > 0 && (
                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Paperclip className="h-3.5 w-3.5 text-indigo-400" />
                    Anexos ({activeNote.attachments.length})
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeNote.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenAttachment(att)}
                          className="flex items-center gap-2 min-w-0 text-left hover:text-indigo-300"
                        >
                          {att.mimeType.startsWith('image/') ? (
                            <ImageIcon className="h-4 w-4 shrink-0 text-cyan-400" />
                          ) : (
                            <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
                          )}
                          <span className="truncate font-medium text-slate-200">{att.name}</span>
                          <span className="shrink-0 text-[11px] text-slate-500">
                            ({formatFileSize(att.size)})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateNote(activeNote.id, {
                              attachments: (activeNote.attachments || []).filter((a) => a.id !== att.id),
                            })
                          }
                          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Remover anexo"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              Selecione ou crie uma nota para começar.
            </div>
          )}
        </div>
      </div>

      <CategoryManagerModal
        isOpen={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        title="Categorias de Notas"
        subtitle="Personalize as categorias do seu Segundo Cérebro."
        placeholder="Ex: Livros, Ideias, Trabalho..."
        categories={categories}
        onCreate={addCategory}
        onRename={renameCategory}
        onDelete={deleteCategory}
      />
    </div>
  );
};
