import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Tags,
  Pencil,
  Trash2,
  ExternalLink,
  BookMarked,
  Clock,
  CheckCircle2,
  Bookmark,
  LayoutGrid,
  List,
  Upload,
  Image as ImageIcon,
  X,
  Sparkles,
  Loader2,
  ArrowUpDown,
  FilterX,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import { fetchDriveImageObjectUrl, uploadImageToDrive } from '../services/googleDrive';
import { fetchMediaCover } from '../services/mediaCoverSearch';
import type { MediaItem, MediaStatus } from '../types/lifeos';
import { formatFullDate, todayISO, uid } from '../utils/helpers';

const STATUS_META: Record<MediaStatus, { label: string; badgeClass: string }> = {
  want: { label: 'Quero consumir', badgeClass: 'bg-slate-900/85 text-slate-200 border border-slate-700' },
  in_progress: { label: 'Consumindo', badgeClass: 'bg-cyan-600/90 text-white' },
  done: { label: 'Concluído', badgeClass: 'bg-emerald-600/90 text-white' },
  dropped: { label: 'Abandonado', badgeClass: 'bg-rose-600/90 text-white' },
};

const LIST_STATUS_BADGE: Record<MediaStatus, string> = {
  want: 'bg-slate-800 text-slate-300',
  in_progress: 'bg-cyan-500/15 text-cyan-300',
  done: 'bg-emerald-500/15 text-emerald-300',
  dropped: 'bg-rose-500/15 text-rose-300',
};

const COVER_GRADIENTS = [
  'from-indigo-600/40 via-slate-900 to-cyan-600/30',
  'from-violet-600/40 via-slate-900 to-pink-600/30',
  'from-emerald-600/40 via-slate-900 to-teal-600/30',
  'from-amber-600/35 via-slate-900 to-rose-600/30',
  'from-sky-600/40 via-slate-900 to-indigo-600/30',
];

function getPlaceholderGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % COVER_GRADIENTS.length;
  }
  return COVER_GRADIENTS[Math.abs(hash) % COVER_GRADIENTS.length];
}

type MediaSortOption =
  | 'title_asc'
  | 'title_desc'
  | 'status_recent'
  | 'updated_desc'
  | 'year_desc'
  | 'year_asc';

type CoverFilterOption = 'all' | 'with_cover' | 'without_cover';

function extractItemYear(item: MediaItem): number | null {
  const hay = `${item.creator || ''} ${item.finishedAt || ''}`;
  const match = hay.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
}

export const MediaView: React.FC = () => {
  const { data, updateSection, token, syncState } = useLifeOS();
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [statusFilter, setStatusFilter] = useState<'all' | MediaStatus>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [coverFilter, setCoverFilter] = useState<CoverFilterOption>('all');
  const [sortBy, setSortBy] = useState<MediaSortOption>('title_asc');
  const [search, setSearch] = useState('');
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  // Drive image preview cache
  const [resolvedCovers, setResolvedCovers] = useState<Record<string, string>>({});

  // Batch auto-cover fetching state
  const [batchCoverProgress, setBatchCoverProgress] = useState<{ current: number; total: number } | null>(null);
  const cancelBatchRef = useRef(false);
  const [searchingSingleCover, setSearchingSingleCover] = useState(false);
  const [coverSearchFeedback, setCoverSearchFeedback] = useState<string | null>(null);

  // Modal state (Create & Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<MediaStatus>('want');
  const [progress, setProgress] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverDriveFileId, setCoverDriveFileId] = useState<string | undefined>(undefined);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [url, setUrl] = useState('');
  const [finishedAt, setFinishedAt] = useState('');
  const [notes, setNotes] = useState('');

  const categories = data.media.categories;

  // Load private Drive cover images when connected
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const driveIds = Array.from(
      new Set(
        data.media.items
          .map((i) => i.coverDriveFileId)
          .filter((id): id is string => Boolean(id && !resolvedCovers[id]))
      )
    );
    if (driveIds.length === 0) return;

    driveIds.forEach(async (fileId) => {
      try {
        const objUrl = await fetchDriveImageObjectUrl(token.accessToken, fileId);
        if (!cancelled) {
          setResolvedCovers((prev) => ({ ...prev, [fileId]: objUrl }));
        }
      } catch {
        // ignore individual load failures
      }
    });

    return () => {
      cancelled = true;
    };
  }, [data.media.items, token, resolvedCovers]);

  const getCoverSrc = (item: MediaItem): string | undefined => {
    if (item.coverDriveFileId && resolvedCovers[item.coverDriveFileId]) {
      return resolvedCovers[item.coverDriveFileId];
    }
    return item.coverUrl;
  };

  // All available tags (scoped to selected category) with counts
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of data.media.items) {
      if (selectedCategory !== 'Todas' && item.category !== selectedCategory) continue;
      for (const tag of item.tags || []) {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')
    );
  }, [data.media.items, selectedCategory]);

  const toggleTagFilter = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const hasActiveFilters =
    selectedCategory !== 'Todas' ||
    statusFilter !== 'all' ||
    selectedTags.length > 0 ||
    coverFilter !== 'all' ||
    search.trim() !== '';

  const clearAllFilters = () => {
    setSelectedCategory('Todas');
    setStatusFilter('all');
    setSelectedTags([]);
    setCoverFilter('all');
    setSearch('');
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.media.items]
      .filter((item) => (selectedCategory === 'Todas' ? true : item.category === selectedCategory))
      .filter((item) => (statusFilter === 'all' ? true : item.status === statusFilter))
      .filter((item) => {
        if (selectedTags.length === 0) return true;
        const itemTags = item.tags || [];
        return selectedTags.every((t) => itemTags.includes(t));
      })
      .filter((item) => {
        if (coverFilter === 'all') return true;
        const hasCover = Boolean(item.coverUrl || item.coverDriveFileId);
        return coverFilter === 'with_cover' ? hasCover : !hasCover;
      })
      .filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          (item.creator || '').toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.tags || []).some((t) => t.toLowerCase().includes(q)) ||
          (item.notes || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        switch (sortBy) {
          case 'title_asc':
            return a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
          case 'title_desc':
            return b.title.localeCompare(a.title, 'pt-BR', { sensitivity: 'base' });
          case 'updated_desc':
            return b.updatedAt.localeCompare(a.updatedAt);
          case 'year_desc': {
            const ya = extractItemYear(a) ?? -1;
            const yb = extractItemYear(b) ?? -1;
            return yb - ya || a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
          }
          case 'year_asc': {
            const ya = extractItemYear(a) ?? 9999;
            const yb = extractItemYear(b) ?? 9999;
            return ya - yb || a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' });
          }
          case 'status_recent':
          default: {
            const order: Record<MediaStatus, number> = { in_progress: 0, want: 1, done: 2, dropped: 3 };
            return (
              order[a.status] - order[b.status] ||
              a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base' })
            );
          }
        }
      });
  }, [
    data.media.items,
    selectedCategory,
    statusFilter,
    selectedTags,
    coverFilter,
    search,
    sortBy,
  ]);

  const inProgressCount = data.media.items.filter((i) => i.status === 'in_progress').length;
  const wantCount = data.media.items.filter((i) => i.status === 'want').length;
  const doneCount = data.media.items.filter((i) => i.status === 'done').length;

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setCreator('');
    setCategory(selectedCategory === 'Todas' ? categories[0] || 'Livros' : selectedCategory);
    setStatus('want');
    setProgress('');
    setTagsText('');
    setCoverUrl('');
    setCoverDriveFileId(undefined);
    setCoverSearchFeedback(null);
    setUrl('');
    setFinishedAt('');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (item: MediaItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCreator(item.creator || '');
    setCategory(item.category);
    setStatus(item.status);
    setProgress(item.progress || '');
    setTagsText((item.tags || []).join(', '));
    setCoverUrl(item.coverUrl || '');
    setCoverDriveFileId(item.coverDriveFileId);
    setCoverSearchFeedback(null);
    setUrl(item.url || '');
    setFinishedAt(item.finishedAt || '');
    setNotes(item.notes || '');
    setModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      if (token && syncState.folderId) {
        const { fileId } = await uploadImageToDrive(
          token.accessToken,
          syncState.folderId,
          `cover-${Date.now()}-${file.name}`,
          file
        );
        const preview = URL.createObjectURL(file);
        setResolvedCovers((prev) => ({ ...prev, [fileId]: preview }));
        setCoverDriveFileId(fileId);
        setCoverUrl('');
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Falha ao ler imagem'));
          reader.readAsDataURL(file);
        });
        setCoverUrl(dataUrl);
        setCoverDriveFileId(undefined);
      }
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const resolvedFinished =
      status === 'done' ? finishedAt || todayISO() : finishedAt || undefined;
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingId) {
      updateSection('media', (prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === editingId
            ? {
                ...item,
                title: title.trim(),
                creator: creator.trim() || undefined,
                category: category || 'Livros',
                status,
                progress: progress.trim() || undefined,
                tags: tags.length > 0 ? tags : undefined,
                coverUrl: coverUrl.trim() || undefined,
                coverDriveFileId,
                url: url.trim() || undefined,
                finishedAt: resolvedFinished,
                notes: notes.trim() || undefined,
                updatedAt: now,
              }
            : item
        ),
      }));
    } else {
      updateSection('media', (prev) => ({
        ...prev,
        items: [
          {
            id: uid('med'),
            title: title.trim(),
            creator: creator.trim() || undefined,
            category: category || 'Livros',
            status,
            progress: progress.trim() || undefined,
            tags: tags.length > 0 ? tags : undefined,
            coverUrl: coverUrl.trim() || undefined,
            coverDriveFileId,
            url: url.trim() || undefined,
            finishedAt: resolvedFinished,
            notes: notes.trim() || undefined,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.items,
        ],
      }));
    }
    setModalOpen(false);
  };

  const quickStatusChange = (id: string, nextStatus: MediaStatus) => {
    updateSection('media', (prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id
          ? {
              ...item,
              status: nextStatus,
              finishedAt: nextStatus === 'done' ? item.finishedAt || todayISO() : item.finishedAt,
              updatedAt: new Date().toISOString(),
            }
          : item
      ),
    }));
  };

  const deleteItem = (id: string) => {
    updateSection('media', (prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
    }));
  };

  // Category Management
  const addCategory = (name: string) => {
    updateSection('media', (prev) => ({
      ...prev,
      categories: [...prev.categories, name],
    }));
  };

  const renameCategory = (oldName: string, newName: string) => {
    updateSection('media', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      items: prev.items.map((i) => (i.category === oldName ? { ...i, category: newName } : i)),
    }));
    if (selectedCategory === oldName) setSelectedCategory(newName);
  };

  const deleteCategory = (name: string) => {
    updateSection('media', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    if (selectedCategory === name) setSelectedCategory('Todas');
  };

  const missingCoversCount = useMemo(
    () => filteredItems.filter((i) => !i.coverUrl && !i.coverDriveFileId).length,
    [filteredItems]
  );

  const handleBatchFetchCovers = async () => {
    const targets = filteredItems.filter((i) => !i.coverUrl && !i.coverDriveFileId);
    if (targets.length === 0) return;

    cancelBatchRef.current = false;
    setBatchCoverProgress({ current: 0, total: targets.length });

    for (let idx = 0; idx < targets.length; idx++) {
      if (cancelBatchRef.current) break;
      const item = targets[idx];
      const foundUrl = await fetchMediaCover({
        title: item.title,
        category: item.category,
        creator: item.creator,
        tags: item.tags,
      });

      if (foundUrl) {
        updateSection('media', (prev) => ({
          ...prev,
          items: prev.items.map((x) => (x.id === item.id ? { ...x, coverUrl: foundUrl } : x)),
        }));
      }

      setBatchCoverProgress({ current: idx + 1, total: targets.length });
      if (idx < targets.length - 1 && !cancelBatchRef.current) {
        await new Promise((r) => setTimeout(r, 750));
      }
    }

    setBatchCoverProgress(null);
  };

  const handleFetchSingleCover = async () => {
    if (!title.trim()) return;
    setSearchingSingleCover(true);
    setCoverSearchFeedback(null);
    try {
      const parsedTags = tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const foundUrl = await fetchMediaCover({
        title: title.trim(),
        category,
        creator,
        tags: parsedTags,
      });
      if (foundUrl) {
        setCoverUrl(foundUrl);
        setCoverDriveFileId(undefined);
        setCoverSearchFeedback('Capa encontrada!');
      } else {
        setCoverSearchFeedback('Nenhuma capa encontrada automaticamente. Você pode colar uma URL ou fazer upload.');
      }
    } finally {
      setSearchingSingleCover(false);
    }
  };

  const modalCoverPreview = coverDriveFileId ? resolvedCovers[coverDriveFileId] || coverUrl : coverUrl;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Consumo & Cultura</h2>
          <p className="text-sm text-slate-400">
            Acompanhe livros, filmes, séries, animes, mangás, ensaios e blogs em cards ou lista.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
            <button
              onClick={() => setViewMode('cards')}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 ${
                viewMode === 'cards' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Cards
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

          <button
            onClick={() => setCatManagerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Tags className="h-3.5 w-3.5" /> Categorias
          </button>

          {missingCoversCount > 0 && !batchCoverProgress && (
            <button
              onClick={() => void handleBatchFetchCovers()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 transition"
              title="Buscar capas automaticamente (Livros, Filmes, Séries, Doramas, Animes e Mangás)"
            >
              <Sparkles className="h-3.5 w-3.5" /> Buscar capas ({missingCoversCount})
            </button>
          )}

          {batchCoverProgress && (
            <button
              onClick={() => {
                cancelBatchRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-300"
              title="Clique para pausar"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Buscando {batchCoverProgress.current}/{batchCoverProgress.total} (Parar)
            </button>
          )}

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
          >
            <Plus className="h-4 w-4" /> Novo Item
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Consumindo agora</p>
            <p className="mt-1 text-2xl font-bold text-cyan-400">{inProgressCount}</p>
          </div>
          <Clock className="h-6 w-6 text-cyan-400/60" />
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Na fila (Quero ver/ler)</p>
            <p className="mt-1 text-2xl font-bold text-white">{wantCount}</p>
          </div>
          <Bookmark className="h-6 w-6 text-indigo-400/60" />
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">Concluídos</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400">{doneCount}</p>
          </div>
          <CheckCircle2 className="h-6 w-6 text-emerald-400/60" />
        </div>
      </div>

      {/* Unified Search, Category, Status, Tags, Cover & Sort Filter Bar */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* Text Search */}
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, autor, ano, tag ou notas..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>

          {/* Category Filter with counts */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="lg:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
            aria-label="Filtrar por categoria"
          >
            <option value="Todas">Todas ({data.media.items.length})</option>
            {categories.map((cat) => {
              const count = data.media.items.filter((i) => i.category === cat).length;
              return (
                <option key={cat} value={cat}>
                  {cat} ({count})
                </option>
              );
            })}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | MediaStatus)}
            className="lg:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
            aria-label="Filtrar por status"
          >
            <option value="all">Todos os status</option>
            <option value="in_progress">Consumindo</option>
            <option value="want">Quero consumir</option>
            <option value="done">Concluídos</option>
            <option value="dropped">Abandonados</option>
          </select>

          {/* Tag Filter Selector (multi-tag friendly) */}
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) toggleTagFilter(e.target.value);
            }}
            className="lg:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
            aria-label="Filtrar por tag"
          >
            <option value="">
              {selectedTags.length > 0 ? `+ Tag (${selectedTags.length} ativa)` : 'Filtrar por tag...'}
            </option>
            {availableTags.map(([tag, count]) => (
              <option key={tag} value={tag}>
                {selectedTags.includes(tag) ? '✓ ' : ''}#{tag} ({count})
              </option>
            ))}
          </select>

          {/* Sort Order */}
          <div className="relative lg:col-span-2">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as MediaSortOption)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-8 pr-2.5 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
              aria-label="Ordenar por"
            >
              <option value="title_asc">Ordem A → Z</option>
              <option value="title_desc">Ordem Z → A</option>
              <option value="year_desc">Ano (mais recente)</option>
              <option value="year_asc">Ano (mais antigo)</option>
              <option value="status_recent">Por Status</option>
              <option value="updated_desc">Atualizados recentemente</option>
            </select>
          </div>
        </div>

        {/* Secondary row: Cover filter, Active Tag chips, Result count & Clear button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={coverFilter}
              onChange={(e) => setCoverFilter(e.target.value as CoverFilterOption)}
              className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300 outline-none"
              aria-label="Filtrar por capa"
            >
              <option value="all">Capa: Todas</option>
              <option value="with_cover">Apenas com capa</option>
              <option value="without_cover">Apenas sem capa</option>
            </select>

            {selectedTags.map((tag) => (
              <button
                key={tag}
                onClick={() => toggleTagFilter(tag)}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-600/20 border border-indigo-500/40 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300 hover:bg-indigo-600/30"
              >
                #{tag}
                <X className="h-3 w-3" />
              </button>
            ))}

            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/10"
              >
                <FilterX className="h-3.5 w-3.5" /> Limpar filtros
              </button>
            )}
          </div>

          <span className="text-[11px] text-slate-400">
            Exibindo <strong className="text-slate-200">{filteredItems.length}</strong> de{' '}
            {data.media.items.length} itens
          </span>
        </div>
      </div>

      {/* Empty State / Cards Grid / List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center space-y-2">
          <BookMarked className="mx-auto h-8 w-8 text-slate-600" />
          <p className="text-sm text-slate-400">Nenhum item encontrado neste filtro.</p>
        </div>
      ) : viewMode === 'cards' ? (
        /* ================= CARD MODE (POSTER / CAPA + NOME + TAGS) ================= */
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredItems.map((item) => {
            const meta = STATUS_META[item.status];
            const coverSrc = getCoverSrc(item);
            return (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 hover:border-indigo-500/40 transition"
              >
                {/* Cover Poster */}
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-950">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="block h-full w-full text-left"
                  >
                    {coverSrc ? (
                      <img
                        src={coverSrc}
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${getPlaceholderGradient(
                          item.title
                        )} p-4 text-center`}
                      >
                        <BookMarked className="h-8 w-8 text-slate-300/70 mb-2" />
                        <span className="line-clamp-3 text-xs font-semibold text-slate-200">
                          {item.title}
                        </span>
                      </div>
                    )}
                  </button>

                  {/* Status Badge */}
                  <span
                    className={`absolute left-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-semibold backdrop-blur-xs ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>

                  {/* Hover Actions */}
                  <div className="absolute right-2 top-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                    <button
                      onClick={() => openEditModal(item)}
                      className="rounded-lg bg-slate-950/80 p-1.5 text-slate-200 hover:bg-indigo-600 hover:text-white backdrop-blur-xs"
                      title="Editar"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteItem(item.id)}
                      className="rounded-lg bg-slate-950/80 p-1.5 text-slate-200 hover:bg-rose-600 hover:text-white backdrop-blur-xs"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Title + Tags */}
                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="text-left"
                    >
                      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-white hover:text-indigo-300 transition">
                        {item.title}
                      </h3>
                    </button>
                    {item.creator && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{item.creator}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                      {item.category}
                    </span>
                    {item.progress && (
                      <span className="rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                        {item.progress}
                      </span>
                    )}
                    {(item.tags || []).slice(0, 3).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTagFilter(tag)}
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] transition ${
                          selectedTags.includes(tag)
                            ? 'border-indigo-500 bg-indigo-600/25 text-indigo-200'
                            : 'border-slate-800 bg-slate-950 text-indigo-300 hover:border-indigo-500/40'
                        }`}
                        title={`Filtrar por #${tag}`}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ================= LIST MODE ================= */
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70">
          {filteredItems.map((item) => {
            const meta = STATUS_META[item.status];
            const coverSrc = getCoverSrc(item);
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-900/80 transition"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="h-14 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-950"
                  >
                    {coverSrc ? (
                      <img src={coverSrc} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div
                        className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${getPlaceholderGradient(
                          item.title
                        )}`}
                      >
                        <BookMarked className="h-4 w-4 text-slate-300/70" />
                      </div>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="truncate text-sm font-semibold text-white hover:text-indigo-300 transition text-left"
                      >
                        {item.title}
                      </button>
                      {item.creator && (
                        <span className="text-xs text-slate-400">• {item.creator}</span>
                      )}
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {item.category}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${LIST_STATUS_BADGE[item.status]}`}
                      >
                        {meta.label}
                      </span>
                      {item.progress && (
                        <span className="text-xs font-medium text-cyan-300">{item.progress}</span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      {(item.tags || []).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTagFilter(tag)}
                          className={`rounded border px-1.5 py-0.5 transition ${
                            selectedTags.includes(tag)
                              ? 'border-indigo-500 bg-indigo-600/25 text-indigo-200'
                              : 'border-slate-800 bg-slate-950 text-indigo-300 hover:border-indigo-500/40'
                          }`}
                          title={`Filtrar por #${tag}`}
                        >
                          #{tag}
                        </button>
                      ))}
                      {item.finishedAt && item.status === 'done' && (
                        <span>Concluído em {formatFullDate(item.finishedAt)}</span>
                      )}
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-indigo-400 hover:underline"
                        >
                          Abrir link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={item.status}
                    onChange={(e) => quickStatusChange(item.id, e.target.value as MediaStatus)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-300"
                  >
                    <option value="want">Quero consumir</option>
                    <option value="in_progress">Consumindo</option>
                    <option value="done">Concluído</option>
                    <option value="dropped">Abandonado</option>
                  </select>
                  <button
                    onClick={() => openEditModal(item)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                    title="Editar item"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => deleteItem(item.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                    title="Excluir item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Criar / Editar Item (sem estrelas, com Capa e Tags) */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar Item de Consumo' : 'Novo Item de Consumo'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Cover Preview + Upload/URL */}
          <div className="flex items-start gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
              {modalCoverPreview ? (
                <>
                  <img
                    src={modalCoverPreview}
                    alt="Capa"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCoverUrl('');
                      setCoverDriveFileId(undefined);
                    }}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/75 p-0.5 text-white hover:bg-rose-600"
                    title="Remover capa"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-600">
                  <ImageIcon className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="flex-1 space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                Imagem / Capa (livro, filme, série, anime, mangá...)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingCover ? 'Enviando...' : 'Upload Capa'}
                  <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => void handleFetchSingleCover()}
                  disabled={searchingSingleCover || !title.trim()}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                  title="Buscar capa automaticamente pelo título"
                >
                  {searchingSingleCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Auto
                </button>
                {(modalCoverPreview || coverUrl || coverDriveFileId) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverUrl('');
                      setCoverDriveFileId(undefined);
                      setCoverSearchFeedback('Capa removida. Clique em Salvar para confirmar.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition"
                    title="Remover imagem de capa"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover capa
                  </button>
                )}
                <input
                  type="url"
                  value={coverUrl}
                  onChange={(e) => {
                    setCoverUrl(e.target.value);
                    setCoverDriveFileId(undefined);
                  }}
                  placeholder="...ou cole URL da imagem"
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>
              {coverSearchFeedback && (
                <p className="text-[11px] text-cyan-300">{coverSearchFeedback}</p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Título *</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Duna, Vagabond, Frieren, Hábitos Atômicos..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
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
              <label className="mb-1 block text-xs font-medium text-slate-400">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MediaStatus)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="want">Quero consumir</option>
                <option value="in_progress">Consumindo</option>
                <option value="done">Concluído</option>
                <option value="dropped">Abandonado</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Autor / Diretor / Estúdio
              </label>
              <input
                type="text"
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
                placeholder="Ex: Takehiko Inoue, Nolan..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Progresso (opcional)
              </label>
              <input
                type="text"
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                placeholder="Ex: Cap. 45, Pág. 80/250, T2 E4..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Tags (separadas por vírgula)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Ex: ficção científica, fantasia, favorito, filosofia"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Link / URL (opcional)</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Data de conclusão (opcional)
              </label>
              <input
                type="date"
                value={finishedAt}
                onChange={(e) => setFinishedAt(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Notas, destaques ou citações
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Principais aprendizados, trechos marcantes ou comentários..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-indigo-500"
            />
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
              disabled={uploadingCover}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {editingId ? 'Salvar Alterações' : 'Adicionar Item'}
            </button>
          </div>
        </form>
      </Modal>

      <CategoryManagerModal
        isOpen={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        title="Categorias de Consumo"
        subtitle="Personalize os tipos de mídia (Livros, Filmes, Séries, Animes, Mangás, Ensaios, Blogs...)."
        placeholder="Ex: Cursos, Documentários, Newsletters..."
        categories={categories}
        onCreate={addCategory}
        onRename={renameCategory}
        onDelete={deleteCategory}
      />
    </div>
  );
};
