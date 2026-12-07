import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Tags,
  Pencil,
  Trash2,
  Star,
  MapPin,
  Sparkles,
  CheckSquare,
  Wallet,
  Flame,
  PenLine,
  Target,
  Briefcase,
  Users,
  BookMarked,
  Image as ImageIcon,
  BookOpen,
  Milestone,
  Calendar,
  Upload,
  History,
  ExternalLink,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import { fetchDriveImageObjectUrl, uploadImageToDrive } from '../services/googleDrive';
import type { ModuleId, TimelineEventItem } from '../types/lifeos';
import {
  formatCurrency,
  formatFullDate,
  stripHtml,
  todayISO,
  uid,
} from '../utils/helpers';

type TimelineSource =
  | 'manual'
  | 'tasks'
  | 'finances'
  | 'habits'
  | 'journal'
  | 'goals'
  | 'career'
  | 'people'
  | 'media'
  | 'photos'
  | 'notes';

interface UnifiedTimelineEntry {
  id: string;
  source: TimelineSource;
  sourceLabel: string;
  date: string; // YYYY-MM-DD (used for sorting & grouping)
  endDate?: string;
  title: string;
  subtitle?: string;
  description?: string;
  category?: string;
  location?: string;
  amountText?: string;
  amountPositive?: boolean;
  personIds?: string[];
  isMilestone?: boolean;
  isEra?: boolean;
  imageUrl?: string;
  driveFileId?: string;
  targetModule?: ModuleId;
  targetTaskId?: string;
  targetNoteId?: string;
  manualEvent?: TimelineEventItem;
}

interface TimelineViewProps {
  onNavigate?: (payload: { module: ModuleId; taskId?: string; noteId?: string }) => void;
}

const SOURCE_CONFIG: Record<
  TimelineSource,
  { label: string; badgeClass: string; dotClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  manual: {
    label: 'Marcos',
    badgeClass: 'bg-indigo-500/15 text-indigo-300',
    dotClass: 'bg-indigo-500',
    icon: Milestone,
  },
  tasks: {
    label: 'Tarefas',
    badgeClass: 'bg-blue-500/15 text-blue-300',
    dotClass: 'bg-blue-500',
    icon: CheckSquare,
  },
  finances: {
    label: 'Financeiro',
    badgeClass: 'bg-cyan-500/15 text-cyan-300',
    dotClass: 'bg-cyan-500',
    icon: Wallet,
  },
  habits: {
    label: 'Hábitos',
    badgeClass: 'bg-emerald-500/15 text-emerald-300',
    dotClass: 'bg-emerald-500',
    icon: Flame,
  },
  journal: {
    label: 'Diário',
    badgeClass: 'bg-amber-500/15 text-amber-300',
    dotClass: 'bg-amber-500',
    icon: PenLine,
  },
  goals: {
    label: 'Metas & Revisões',
    badgeClass: 'bg-violet-500/15 text-violet-300',
    dotClass: 'bg-violet-500',
    icon: Target,
  },
  career: {
    label: 'Carreira',
    badgeClass: 'bg-sky-500/15 text-sky-300',
    dotClass: 'bg-sky-500',
    icon: Briefcase,
  },
  people: {
    label: 'Família & Amigos',
    badgeClass: 'bg-pink-500/15 text-pink-300',
    dotClass: 'bg-pink-500',
    icon: Users,
  },
  media: {
    label: 'Consumo',
    badgeClass: 'bg-teal-500/15 text-teal-300',
    dotClass: 'bg-teal-500',
    icon: BookMarked,
  },
  photos: {
    label: 'Fotos',
    badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300',
    dotClass: 'bg-fuchsia-500',
    icon: ImageIcon,
  },
  notes: {
    label: 'Notas',
    badgeClass: 'bg-slate-800 text-slate-300',
    dotClass: 'bg-slate-400',
    icon: BookOpen,
  },
};

const ALL_SOURCES: TimelineSource[] = [
  'manual',
  'tasks',
  'finances',
  'habits',
  'journal',
  'goals',
  'career',
  'people',
  'media',
  'photos',
  'notes',
];

function normalizePartialDate(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
  const yearMatch = trimmed.match(/\b(19|20)\d{2}\b/);
  if (yearMatch) return `${yearMatch[0]}-01-01`;
  return null;
}

export const TimelineView: React.FC<TimelineViewProps> = ({ onNavigate }) => {
  const { data, updateSection, token, syncState } = useLifeOS();
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  // Filters
  const [enabledSources, setEnabledSources] = useState<Set<TimelineSource>>(
    () =>
      new Set([
        'manual',
        'tasks',
        'finances',
        'habits',
        'journal',
        'goals',
        'career',
        'people',
        'media',
        'photos',
      ])
  );
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [personFilter, setPersonFilter] = useState<string>('all');
  const [onlyMilestones, setOnlyMilestones] = useState(false);

  // Modal state (Create & Edit Manual Event / Era)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayISO());
  const [evEndDate, setEvEndDate] = useState('');
  const [evCategory, setEvCategory] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evDescription, setEvDescription] = useState('');
  const [evPersonIds, setEvPersonIds] = useState<string[]>([]);
  const [evIsMilestone, setEvIsMilestone] = useState(true);
  const [evIsEra, setEvIsEra] = useState(false);
  const [evPhotoUrl, setEvPhotoUrl] = useState('');
  const [evPhotoDriveId, setEvPhotoDriveId] = useState<string | undefined>(undefined);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Resolved Drive image object URLs
  const [resolvedImages, setResolvedImages] = useState<Record<string, string>>({});

  const categories = data.timeline.categories;
  const currency = data.finances.currency;
  const today = todayISO();

  // Build unified entries from ALL modules
  const allEntries = useMemo<UnifiedTimelineEntry[]>(() => {
    const list: UnifiedTimelineEntry[] = [];

    // 1. Manual Milestones & Eras
    for (const ev of data.timeline.events) {
      list.push({
        id: `manual-${ev.id}`,
        source: 'manual',
        sourceLabel: ev.isEra ? 'Fase da Vida' : 'Marco Pessoal',
        date: ev.date,
        endDate: ev.endDate,
        title: ev.title,
        description: ev.description,
        category: ev.category,
        location: ev.location,
        personIds: ev.personIds,
        isMilestone: ev.isMilestone,
        isEra: ev.isEra,
        imageUrl: ev.photoUrl,
        driveFileId: ev.photoDriveFileId,
        manualEvent: ev,
      });
    }

    // 2. Tasks with startDate, completedAt, or done status
    for (const t of data.tasks.items) {
      const hasExplicitRange = Boolean(t.startDate || t.completedAt);
      const isDone = t.status === 'done';
      if (!hasExplicitRange && !isDone) continue;

      const proj = data.tasks.projects.find((p) => p.id === t.projectId);
      const displayDate =
        t.completedAt ||
        (isDone ? (t.updatedAt || t.createdAt).slice(0, 10) : t.startDate) ||
        t.createdAt.slice(0, 10);

      let subtitle = isDone ? 'Tarefa concluída' : 'Tarefa em andamento';
      if (t.startDate && t.completedAt) {
        subtitle = `Início ${formatFullDate(t.startDate)} → Fim ${formatFullDate(t.completedAt)}`;
      } else if (t.startDate && !t.completedAt) {
        subtitle = `Iniciada em ${formatFullDate(t.startDate)}`;
      } else if (t.completedAt) {
        subtitle = `Concluída em ${formatFullDate(t.completedAt)}`;
      }

      list.push({
        id: `task-${t.id}`,
        source: 'tasks',
        sourceLabel: isDone ? 'Tarefa concluída' : 'Tarefa iniciada',
        date: displayDate,
        endDate: t.startDate && t.completedAt && t.startDate !== t.completedAt ? t.completedAt : undefined,
        title: t.title,
        subtitle,
        description: stripHtml(t.description).slice(0, 160) || undefined,
        category: proj?.name || 'Tarefas',
        targetModule: 'tasks',
        targetTaskId: t.id,
      });
    }

    // 3. Financeiro (Lançamentos, Contas pagas, Valores recebidos, Reservas)
    for (const tx of data.finances.transactions) {
      list.push({
        id: `tx-${tx.id}`,
        source: 'finances',
        sourceLabel: tx.type === 'income' ? 'Valor recebido' : 'Conta / gasto pago',
        date: tx.date,
        title: tx.description,
        subtitle: tx.notes,
        category: tx.category,
        amountText: `${tx.type === 'income' ? '+' : '-'} ${formatCurrency(tx.amount, currency)}`,
        amountPositive: tx.type === 'income',
        targetModule: 'finances',
      });
    }

    for (const pay of data.finances.payables) {
      if (!pay.settled) continue;
      list.push({
        id: `pay-${pay.id}`,
        source: 'finances',
        sourceLabel: 'Conta paga',
        date: pay.settledAt || pay.dueDate,
        title: pay.title,
        subtitle: `Vencimento: ${formatFullDate(pay.dueDate)}${pay.notes ? ` • ${pay.notes}` : ''}`,
        category: pay.category,
        amountText: `- ${formatCurrency(pay.amount, currency)}`,
        amountPositive: false,
        targetModule: 'finances',
      });
    }

    for (const rec of data.finances.receivables) {
      if (!rec.settled) continue;
      list.push({
        id: `rec-${rec.id}`,
        source: 'finances',
        sourceLabel: 'Recebimento confirmado',
        date: rec.settledAt || rec.dueDate,
        title: rec.title,
        subtitle: `Previsão: ${formatFullDate(rec.dueDate)}${rec.notes ? ` • ${rec.notes}` : ''}`,
        category: rec.category,
        amountText: `+ ${formatCurrency(rec.amount, currency)}`,
        amountPositive: true,
        targetModule: 'finances',
      });
    }

    for (const res of data.finances.reserves) {
      if (!res.updatedAt) continue;
      list.push({
        id: `res-${res.id}`,
        source: 'finances',
        sourceLabel: 'Reserva atualizada',
        date: res.updatedAt,
        title: res.title,
        subtitle: res.notes ? `Onde está: ${res.category} • ${res.notes}` : `Onde está: ${res.category}`,
        category: res.category,
        amountText: formatCurrency(res.amount, currency),
        amountPositive: true,
        targetModule: 'finances',
      });
    }

    // 4. Habits (grouped by completion date so days stay super clean)
    const habitsByDate: Record<string, string[]> = {};
    for (const hab of data.habits.items) {
      for (const d of hab.completedDates) {
        if (!habitsByDate[d]) habitsByDate[d] = [];
        habitsByDate[d].push(hab.name);
      }
    }
    for (const [dateKey, habitNames] of Object.entries(habitsByDate)) {
      list.push({
        id: `hab-day-${dateKey}`,
        source: 'habits',
        sourceLabel: 'Hábitos realizados',
        date: dateKey,
        title: `${habitNames.length} hábito(s) cumprido(s)`,
        description: habitNames.join(' • '),
        category: 'Rotina',
        targetModule: 'habits',
      });
    }

    // 5. Journal entries
    for (const entry of data.journal.entries) {
      list.push({
        id: `jour-${entry.id}`,
        source: 'journal',
        sourceLabel: 'Diário',
        date: entry.date,
        title: entry.title,
        subtitle: entry.highlights ? `Destaque: ${entry.highlights}` : undefined,
        description: entry.content.slice(0, 200),
        isMilestone: Boolean(entry.highlights),
        targetModule: 'journal',
      });
    }

    // 6. Goals (100% completed) & Weekly Reviews
    for (const goal of data.goals.goals) {
      if (goal.progress < 100) continue;
      list.push({
        id: `goal-${goal.id}`,
        source: 'goals',
        sourceLabel: 'Meta alcançada',
        date: goal.targetDate || today,
        title: goal.title,
        description: goal.notes,
        category: goal.area,
        isMilestone: true,
        targetModule: 'goals',
      });
    }

    for (const rev of data.goals.reviews) {
      list.push({
        id: `rev-${rev.id}`,
        source: 'goals',
        sourceLabel: `Revisão Semanal (${rev.rating}/5)`,
        date: rev.weekOf,
        title: `Revisão da semana de ${formatFullDate(rev.weekOf)}`,
        description: rev.wins || rev.nextFocus,
        targetModule: 'goals',
      });
    }

    // 7. Career (Experiences & Education)
    for (const exp of data.career.experiences) {
      const normalizedStart = normalizePartialDate(exp.startDate);
      if (!normalizedStart) continue;
      const normalizedEnd =
        exp.endDate && exp.endDate.toLowerCase() !== 'atual'
          ? normalizePartialDate(exp.endDate) || undefined
          : undefined;
      list.push({
        id: `exp-${exp.id}`,
        source: 'career',
        sourceLabel: 'Experiência Profissional',
        date: normalizedStart,
        endDate: normalizedEnd,
        title: `${exp.role} — ${exp.company}`,
        subtitle: `${exp.startDate} → ${exp.endDate}`,
        description: exp.description,
        location: exp.location,
        category: 'Carreira',
        isMilestone: true,
        isEra: true,
        targetModule: 'career',
      });
    }

    for (const edu of data.career.education) {
      const normalizedStart = normalizePartialDate(edu.period);
      if (!normalizedStart) continue;
      list.push({
        id: `edu-${edu.id}`,
        source: 'career',
        sourceLabel: 'Formação Acadêmica',
        date: normalizedStart,
        title: `${edu.degree} — ${edu.institution}`,
        subtitle: edu.period,
        description: edu.details,
        category: 'Estudos',
        isMilestone: true,
        isEra: true,
        targetModule: 'career',
      });
    }

    // 8. Família & Amigos (Completed Plans + Last Contact dates)
    for (const plan of data.people.plans) {
      if (!plan.done || !plan.date) continue;
      list.push({
        id: `plan-${plan.id}`,
        source: 'people',
        sourceLabel: 'Encontro realizado',
        date: plan.date,
        title: plan.title,
        description: plan.notes,
        location: plan.location,
        personIds: plan.personIds,
        isMilestone: true,
        targetModule: 'people',
      });
    }

    for (const person of data.people.contacts) {
      if (!person.lastContactDate) continue;
      list.push({
        id: `contact-${person.id}-${person.lastContactDate}`,
        source: 'people',
        sourceLabel: 'Contato registrado',
        date: person.lastContactDate,
        title: `Conversa com ${person.name}`,
        subtitle: person.relationship ? `${person.category} • ${person.relationship}` : person.category,
        personIds: [person.id],
        targetModule: 'people',
      });
    }

    // 9. Consumo & Cultura (Finished Books, Movies, Series, Animes, Mangás, Essays, Blogs)
    for (const item of data.media.items) {
      if (item.status !== 'done' || !item.finishedAt) continue;
      list.push({
        id: `media-${item.id}`,
        source: 'media',
        sourceLabel: `${item.category} concluído`,
        date: item.finishedAt,
        title: item.title,
        subtitle: [
          item.creator,
          item.tags && item.tags.length > 0 ? item.tags.map((t) => `#${t}`).join(' ') : null,
        ]
          .filter(Boolean)
          .join(' • '),
        description: item.notes,
        category: item.category,
        imageUrl: item.coverUrl,
        driveFileId: item.coverDriveFileId,
        targetModule: 'media',
      });
    }

    // 10. Photos & Memories
    for (const photo of data.photos.items) {
      if (!photo.date) continue;
      list.push({
        id: `photo-${photo.id}`,
        source: 'photos',
        sourceLabel: 'Foto / Memória',
        date: photo.date,
        title: photo.title,
        category: photo.album,
        description: photo.notes,
        imageUrl: photo.imageUrl,
        driveFileId: photo.driveFileId,
        isMilestone: true,
        targetModule: 'photos',
      });
    }

    // 11. Notes created
    for (const note of data.notes.items) {
      const createdDate = (note.createdAt || note.updatedAt).slice(0, 10);
      list.push({
        id: `note-${note.id}`,
        source: 'notes',
        sourceLabel: 'Nota criada',
        date: createdDate,
        title: note.title || 'Sem título',
        category: note.category,
        description: stripHtml(note.content).slice(0, 150) || undefined,
        targetModule: 'notes',
        targetNoteId: note.id,
      });
    }

    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [data, currency, today]);

  // Load private Drive thumbnails for timeline photos
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const driveIds = Array.from(
      new Set(
        allEntries
          .map((e) => e.driveFileId)
          .filter((id): id is string => Boolean(id && !resolvedImages[id]))
      )
    );
    if (driveIds.length === 0) return;

    driveIds.forEach(async (fileId) => {
      try {
        const url = await fetchDriveImageObjectUrl(token.accessToken, fileId);
        if (!cancelled) {
          setResolvedImages((prev) => ({ ...prev, [fileId]: url }));
        }
      } catch {
        // ignore individual load failures
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allEntries, token, resolvedImages]);

  // Eras strip (Manual Eras + Career periods)
  const eras = useMemo(() => {
    return allEntries.filter((e) => e.isEra).sort((a, b) => b.date.localeCompare(a.date));
  }, [allEntries]);

  // "On This Day" (same MM-DD in previous years)
  const onThisDayItems = useMemo(() => {
    const todayMonthDay = today.slice(5, 10);
    const currentYear = today.slice(0, 4);
    return allEntries.filter(
      (e) => e.date.slice(5, 10) === todayMonthDay && e.date.slice(0, 4) < currentYear
    );
  }, [allEntries, today]);

  // Available years for quick jump
  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const e of allEntries) {
      if (e.date && e.date.length >= 4) {
        set.add(e.date.slice(0, 4));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allEntries]);

  // Apply active filters
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (!enabledSources.has(entry.source)) return false;
      if (onlyMilestones && !entry.isMilestone) return false;
      if (yearFilter !== 'all' && !entry.date.startsWith(yearFilter)) return false;
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (personFilter !== 'all' && !(entry.personIds || []).includes(personFilter)) return false;
      if (q) {
        const peopleNames = (entry.personIds || [])
          .map((id) => data.people.contacts.find((c) => c.id === id)?.name || '')
          .join(' ')
          .toLowerCase();
        const hay = [
          entry.title,
          entry.subtitle,
          entry.description,
          entry.category,
          entry.location,
          entry.sourceLabel,
          entry.amountText,
          peopleNames,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allEntries,
    enabledSources,
    onlyMilestones,
    yearFilter,
    categoryFilter,
    personFilter,
    search,
    data.people.contacts,
  ]);

  // Group filtered entries by Year
  const groupedByYear = useMemo(() => {
    const map = new Map<string, UnifiedTimelineEntry[]>();
    for (const entry of filteredEntries) {
      const year = entry.date.slice(0, 4) || 'Sem data';
      const arr = map.get(year) || [];
      arr.push(entry);
      map.set(year, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const toggleSource = (src: TimelineSource) => {
    setEnabledSources((prev) => {
      const next = new Set(prev);
      if (next.has(src)) {
        next.delete(src);
      } else {
        next.add(src);
      }
      return next;
    });
  };

  // --- Modal CRUD for Manual Milestones & Eras ---
  const openCreateModal = () => {
    setEditingId(null);
    setEvTitle('');
    setEvDate(todayISO());
    setEvEndDate('');
    setEvCategory(categories[0] || 'Conquistas');
    setEvLocation('');
    setEvDescription('');
    setEvPersonIds([]);
    setEvIsMilestone(true);
    setEvIsEra(false);
    setEvPhotoUrl('');
    setEvPhotoDriveId(undefined);
    setModalOpen(true);
  };

  const openEditModal = (ev: TimelineEventItem) => {
    setEditingId(ev.id);
    setEvTitle(ev.title);
    setEvDate(ev.date);
    setEvEndDate(ev.endDate || '');
    setEvCategory(ev.category);
    setEvLocation(ev.location || '');
    setEvDescription(ev.description || '');
    setEvPersonIds(ev.personIds || []);
    setEvIsMilestone(Boolean(ev.isMilestone));
    setEvIsEra(Boolean(ev.isEra));
    setEvPhotoUrl(ev.photoUrl || '');
    setEvPhotoDriveId(ev.photoDriveFileId);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      if (token && syncState.folderId) {
        const { fileId } = await uploadImageToDrive(
          token.accessToken,
          syncState.folderId,
          `timeline-${Date.now()}-${file.name}`,
          file
        );
        const preview = URL.createObjectURL(file);
        setResolvedImages((prev) => ({ ...prev, [fileId]: preview }));
        setEvPhotoDriveId(fileId);
        setEvPhotoUrl('');
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Falha ao ler imagem'));
          reader.readAsDataURL(file);
        });
        setEvPhotoUrl(dataUrl);
        setEvPhotoDriveId(undefined);
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDate) return;

    if (editingId) {
      updateSection('timeline', (prev) => ({
        ...prev,
        events: prev.events.map((ev) =>
          ev.id === editingId
            ? {
                ...ev,
                title: evTitle.trim(),
                date: evDate,
                endDate: evEndDate || undefined,
                category: evCategory || 'Conquistas',
                location: evLocation.trim() || undefined,
                description: evDescription.trim() || undefined,
                personIds: evPersonIds,
                isMilestone: evIsMilestone,
                isEra: evIsEra,
                photoUrl: evPhotoUrl.trim() || undefined,
                photoDriveFileId: evPhotoDriveId,
              }
            : ev
        ),
      }));
    } else {
      updateSection('timeline', (prev) => ({
        ...prev,
        events: [
          {
            id: uid('tl'),
            title: evTitle.trim(),
            date: evDate,
            endDate: evEndDate || undefined,
            category: evCategory || 'Conquistas',
            location: evLocation.trim() || undefined,
            description: evDescription.trim() || undefined,
            personIds: evPersonIds,
            isMilestone: evIsMilestone,
            isEra: evIsEra,
            photoUrl: evPhotoUrl.trim() || undefined,
            photoDriveFileId: evPhotoDriveId,
            createdAt: new Date().toISOString(),
          },
          ...prev.events,
        ],
      }));
    }
    setModalOpen(false);
  };

  const deleteManualEvent = (id: string) => {
    updateSection('timeline', (prev) => ({
      ...prev,
      events: prev.events.filter((ev) => ev.id !== id),
    }));
  };

  // Category CRUD
  const addCategory = (name: string) => {
    updateSection('timeline', (prev) => ({
      ...prev,
      categories: [...prev.categories, name],
    }));
  };

  const renameCategory = (oldName: string, newName: string) => {
    updateSection('timeline', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      events: prev.events.map((ev) => (ev.category === oldName ? { ...ev, category: newName } : ev)),
    }));
    if (categoryFilter === oldName) setCategoryFilter(newName);
  };

  const deleteCategory = (name: string) => {
    updateSection('timeline', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    if (categoryFilter === name) setCategoryFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Linha do Tempo Pessoal</h2>
          <p className="text-sm text-slate-400">
            Sua história completa: marcos, fases da vida, tarefas, financeiro, hábitos, diário, carreira, família e consumo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            onClick={() => setCatManagerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Tags className="h-3.5 w-3.5" /> Categorias
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
          >
            <Plus className="h-4 w-4" /> Novo Marco / Fase
          </button>
        </div>
      </div>

      {/* "On This Day" Banner */}
      {onThisDayItems.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-4 w-4" /> Neste dia na sua história ({today.slice(8, 10)}/{today.slice(5, 7)})
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {onThisDayItems.slice(0, 4).map((item) => (
              <div
                key={`otd-${item.id}`}
                className="rounded-xl border border-amber-500/20 bg-slate-950/70 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-amber-300">{item.date.slice(0, 4)}</span>
                <span className="mx-1.5 text-slate-500">•</span>
                <span className="font-medium text-white">{item.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Life Phases / Eras Strip */}
      {eras.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <History className="h-3.5 w-3.5 text-indigo-400" /> Fases & Capítulos da Vida
          </p>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {eras.map((era) => (
              <div
                key={`era-${era.id}`}
                className="min-w-[220px] shrink-0 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-2.5"
              >
                <p className="text-[11px] font-semibold text-indigo-300">
                  {era.date.slice(0, 4)} — {era.endDate ? era.endDate.slice(0, 4) : 'Atual'}
                </p>
                <p className="mt-0.5 truncate text-xs font-semibold text-white">{era.title}</p>
                {era.category && <p className="text-[11px] text-slate-400">{era.category}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Source Layer Toggles */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">
            Fontes exibidas ({filteredEntries.length} registros)
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                setEnabledSources(new Set(ALL_SOURCES));
                setOnlyMilestones(false);
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
            >
              Mostrar tudo
            </button>
            <button
              onClick={() => setOnlyMilestones((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                onlyMilestones
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Star className="h-3 w-3" /> Só Marcos Principais
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALL_SOURCES.map((src) => {
            const cfg = SOURCE_CONFIG[src];
            const Icon = cfg.icon;
            const active = enabledSources.has(src);
            return (
              <button
                key={src}
                onClick={() => toggleSource(src)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                    : 'border-slate-800 bg-slate-950 text-slate-500 hover:text-slate-300'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{cfg.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Year + Category + Person Filters */}
        <div className="grid gap-2.5 pt-2 border-t border-slate-800/80 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar na linha do tempo (título, valor, local, pessoa)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">Todos os anos</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">Todas categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
            className="sm:col-span-3 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">Todas as pessoas</option>
            {data.people.contacts.map((p) => (
              <option key={p.id} value={p.id}>
                Com: {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Vertical Timeline Grouped by Year */}
      {groupedByYear.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center text-sm text-slate-400">
          Nenhum evento encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByYear.map(([year, entries]) => (
            <section key={year} className="space-y-4">
              <div className="sticky top-0 z-10 flex items-center gap-3 bg-slate-950/90 py-1.5 backdrop-blur-xs">
                <span className="rounded-xl bg-indigo-600 px-3.5 py-1 text-sm font-bold text-white shadow-sm">
                  {year}
                </span>
                <span className="text-xs text-slate-400">{entries.length} registro(s)</span>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <div className="relative ml-3 border-l-2 border-slate-800 pl-6 space-y-4">
                {entries.map((entry) => {
                  const cfg = SOURCE_CONFIG[entry.source];
                  const Icon = cfg.icon;
                  const imgSrc = entry.driveFileId
                    ? resolvedImages[entry.driveFileId] || entry.imageUrl
                    : entry.imageUrl;
                  const linkedPeople = (entry.personIds || [])
                    .map((id) => data.people.contacts.find((c) => c.id === id)?.name)
                    .filter(Boolean) as string[];

                  return (
                    <div
                      key={entry.id}
                      className={`relative rounded-2xl border p-4 transition ${
                        entry.isMilestone
                          ? 'border-indigo-500/35 bg-slate-900/80'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      {/* Timeline Node Dot */}
                      <span
                        className={`absolute -left-[33px] top-5 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-slate-950 ${cfg.dotClass}`}
                      />

                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {/* Top Meta Strip */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-300">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {formatFullDate(entry.date)}
                              {entry.endDate ? ` → ${formatFullDate(entry.endDate)}` : ''}
                            </span>
                            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${cfg.badgeClass}`}>
                              <Icon className="h-3 w-3" />
                              {entry.sourceLabel}
                            </span>
                            {entry.category && (
                              <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 text-slate-300">
                                {entry.category}
                              </span>
                            )}
                            {entry.isMilestone && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-300">
                                <Star className="h-3 w-3 fill-current" /> Marco
                              </span>
                            )}
                          </div>

                          {/* Title + Amount */}
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="text-sm font-semibold text-white">{entry.title}</h3>
                            {entry.amountText && (
                              <span
                                className={`text-sm font-bold ${
                                  entry.amountPositive ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {entry.amountText}
                              </span>
                            )}
                          </div>

                          {entry.subtitle && (
                            <p className="text-xs text-slate-400">{entry.subtitle}</p>
                          )}

                          {entry.description && (
                            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                              {entry.description}
                            </p>
                          )}

                          {/* Location & People */}
                          {(entry.location || linkedPeople.length > 0) && (
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-400">
                              {entry.location && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3 text-indigo-400" /> {entry.location}
                                </span>
                              )}
                              {linkedPeople.map((name, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1 rounded-full border border-pink-500/20 bg-pink-500/10 px-2 py-0.5 text-pink-300"
                                >
                                  <Users className="h-2.5 w-2.5" /> {name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Photo Thumbnail & Actions */}
                        <div className="flex items-start gap-2 shrink-0">
                          {imgSrc && (
                            <img
                              src={imgSrc}
                              alt={entry.title}
                              className="h-16 w-16 rounded-xl border border-slate-800 object-cover"
                            />
                          )}

                          {entry.manualEvent ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => openEditModal(entry.manualEvent!)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                                title="Editar marco"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => deleteManualEvent(entry.manualEvent!.id)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                                title="Excluir marco"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            entry.targetModule &&
                            onNavigate && (
                              <button
                                onClick={() =>
                                  onNavigate({
                                    module: entry.targetModule!,
                                    taskId: entry.targetTaskId,
                                    noteId: entry.targetNoteId,
                                  })
                                }
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                                title={`Abrir em ${cfg.label}`}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modal: Criar / Editar Marco ou Fase */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar Marco / Fase' : 'Novo Marco / Fase da Vida'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Título *</label>
            <input
              type="text"
              required
              autoFocus
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Ex: Viagem para o Japão, Mudança de casa, Primeira meia maratona..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data (ou Início) *</label>
              <input
                type="date"
                required
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Data de Fim (opcional, p/ fases)
              </label>
              <input
                type="date"
                value={evEndDate}
                onChange={(e) => setEvEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Categoria</label>
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
              >
                {!categories.includes(evCategory) && evCategory && (
                  <option value={evCategory}>{evCategory}</option>
                )}
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Local (opcional)</label>
              <input
                type="text"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Ex: Florianópolis, SC"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={evIsMilestone}
                onChange={(e) => setEvIsMilestone(e.target.checked)}
                className="accent-amber-500"
              />
              Destacar como Marco Principal
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={evIsEra}
                onChange={(e) => setEvIsEra(e.target.checked)}
                className="accent-indigo-500"
              />
              É uma Fase / Era da Vida (aparece na barra de capítulos)
            </label>
          </div>

          {data.people.contacts.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">
                Pessoas envolvidas
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {data.people.contacts.map((p) => {
                  const selected = evPersonIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setEvPersonIds((prev) =>
                          prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                        )
                      }
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        selected
                          ? 'bg-pink-600 text-white'
                          : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Relato / História</label>
            <textarea
              rows={3}
              value={evDescription}
              onChange={(e) => setEvDescription(e.target.value)}
              placeholder="O que aconteceu, como foi e o que você aprendeu..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              {uploadingPhoto ? 'Enviando foto...' : 'Anexar foto'}
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
            <input
              type="url"
              value={evPhotoUrl}
              onChange={(e) => {
                setEvPhotoUrl(e.target.value);
                setEvPhotoDriveId(undefined);
              }}
              placeholder="...ou cole URL da foto (opcional)"
              className="flex-1 min-w-[180px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none"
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
              disabled={uploadingPhoto}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {editingId ? 'Salvar Alterações' : 'Adicionar à Linha do Tempo'}
            </button>
          </div>
        </form>
      </Modal>

      <CategoryManagerModal
        isOpen={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        title="Categorias da Linha do Tempo"
        subtitle="Personalize as categorias dos seus marcos e fases de vida."
        placeholder="Ex: Projetos Pessoais, Esporte, Espiritualidade..."
        categories={categories}
        onCreate={addCategory}
        onRename={renameCategory}
        onDelete={deleteCategory}
      />
    </div>
  );
};
