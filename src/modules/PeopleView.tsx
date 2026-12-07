import React, { useMemo, useState } from 'react';
import {
  Users,
  Cake,
  CalendarHeart,
  Plus,
  Search,
  Tags,
  Pencil,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Gift,
  CheckCircle2,
  Circle,
  MessageCircle,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { Modal } from '../components/Modal';
import { useLifeOS } from '../context/LifeOSContext';
import type { PersonItem, SocialPlanItem } from '../types/lifeos';
import { formatFullDate, getBirthdayCountdown, todayISO, uid } from '../utils/helpers';

type PeopleTab = 'contacts' | 'birthdays' | 'plans';

export const PeopleView: React.FC = () => {
  const { data, updateSection } = useLifeOS();
  const [activeTab, setActiveTab] = useState<PeopleTab>('contacts');
  const [catManagerOpen, setCatManagerOpen] = useState(false);

  // Per-tab search & filters
  const [contactSearch, setContactSearch] = useState('');
  const [contactCategoryFilter, setContactCategoryFilter] = useState('all');

  const [birthdaySearch, setBirthdaySearch] = useState('');

  const [planSearch, setPlanSearch] = useState('');
  const [planStatusFilter, setPlanStatusFilter] = useState<'all' | 'pending' | 'done'>('all');

  // Person Modal (Create & Edit)
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState('');
  const [pRelationship, setPRelationship] = useState('');
  const [pBirthday, setPBirthday] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pLocation, setPLocation] = useState('');
  const [pGiftIdeas, setPGiftIdeas] = useState('');
  const [pNotes, setPNotes] = useState('');
  const [pLastContact, setPLastContact] = useState('');

  // Plan Modal (Create & Edit)
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [plTitle, setPlTitle] = useState('');
  const [plDate, setPlDate] = useState('');
  const [plLocation, setPlLocation] = useState('');
  const [plNotes, setPlNotes] = useState('');
  const [plPersonIds, setPlPersonIds] = useState<string[]>([]);
  const [plDone, setPlDone] = useState(false);

  const categories = data.people.categories;

  // --- Category Management ---
  const addCategory = (name: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      categories: [...prev.categories, name],
    }));
  };

  const renameCategory = (oldName: string, newName: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c === oldName ? newName : c)),
      contacts: prev.contacts.map((p) => (p.category === oldName ? { ...p, category: newName } : p)),
    }));
    if (contactCategoryFilter === oldName) setContactCategoryFilter(newName);
  };

  const deleteCategory = (name: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    if (contactCategoryFilter === name) setContactCategoryFilter('all');
  };

  // --- Filtered Lists ---
  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    return [...data.people.contacts]
      .filter((p) => (contactCategoryFilter === 'all' ? true : p.category === contactCategoryFilter))
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.relationship || '').toLowerCase().includes(q) ||
          (p.notes || '').toLowerCase().includes(q) ||
          (p.giftIdeas || '').toLowerCase().includes(q) ||
          (p.location || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data.people.contacts, contactSearch, contactCategoryFilter]);

  const upcomingBirthdays = useMemo(() => {
    const q = birthdaySearch.trim().toLowerCase();
    return data.people.contacts
      .map((person) => ({
        person,
        info: getBirthdayCountdown(person.birthday),
      }))
      .filter((x): x is { person: PersonItem; info: NonNullable<ReturnType<typeof getBirthdayCountdown>> } =>
        Boolean(x.info)
      )
      .filter(
        ({ person }) =>
          !q ||
          person.name.toLowerCase().includes(q) ||
          (person.relationship || '').toLowerCase().includes(q) ||
          (person.giftIdeas || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.info.daysUntil - b.info.daysUntil);
  }, [data.people.contacts, birthdaySearch]);

  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    return [...data.people.plans]
      .filter((pl) =>
        planStatusFilter === 'all'
          ? true
          : planStatusFilter === 'done'
          ? pl.done
          : !pl.done
      )
      .filter((pl) => {
        if (!q) return true;
        const linkedNames = pl.personIds
          .map((id) => data.people.contacts.find((c) => c.id === id)?.name || '')
          .join(' ')
          .toLowerCase();
        return (
          pl.title.toLowerCase().includes(q) ||
          (pl.location || '').toLowerCase().includes(q) ||
          (pl.notes || '').toLowerCase().includes(q) ||
          linkedNames.includes(q)
        );
      })
      .sort((a, b) => Number(a.done) - Number(b.done) || (a.date || '9999').localeCompare(b.date || '9999'));
  }, [data.people.plans, data.people.contacts, planSearch, planStatusFilter]);

  // --- CRUD: Person ---
  const openCreatePersonModal = () => {
    setEditingPersonId(null);
    setPName('');
    setPCategory(categories[0] || 'Amigos');
    setPRelationship('');
    setPBirthday('');
    setPPhone('');
    setPEmail('');
    setPLocation('');
    setPGiftIdeas('');
    setPNotes('');
    setPLastContact('');
    setPersonModalOpen(true);
  };

  const openEditPersonModal = (person: PersonItem) => {
    setEditingPersonId(person.id);
    setPName(person.name);
    setPCategory(person.category);
    setPRelationship(person.relationship || '');
    setPBirthday(person.birthday || '');
    setPPhone(person.phone || '');
    setPEmail(person.email || '');
    setPLocation(person.location || '');
    setPGiftIdeas(person.giftIdeas || '');
    setPNotes(person.notes || '');
    setPLastContact(person.lastContactDate || '');
    setPersonModalOpen(true);
  };

  const handleSavePerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;

    if (editingPersonId) {
      updateSection('people', (prev) => ({
        ...prev,
        contacts: prev.contacts.map((p) =>
          p.id === editingPersonId
            ? {
                ...p,
                name: pName.trim(),
                category: pCategory || 'Amigos',
                relationship: pRelationship.trim() || undefined,
                birthday: pBirthday || undefined,
                phone: pPhone.trim() || undefined,
                email: pEmail.trim() || undefined,
                location: pLocation.trim() || undefined,
                giftIdeas: pGiftIdeas.trim() || undefined,
                notes: pNotes.trim() || undefined,
                lastContactDate: pLastContact || undefined,
              }
            : p
        ),
      }));
    } else {
      updateSection('people', (prev) => ({
        ...prev,
        contacts: [
          {
            id: uid('per'),
            name: pName.trim(),
            category: pCategory || 'Amigos',
            relationship: pRelationship.trim() || undefined,
            birthday: pBirthday || undefined,
            phone: pPhone.trim() || undefined,
            email: pEmail.trim() || undefined,
            location: pLocation.trim() || undefined,
            giftIdeas: pGiftIdeas.trim() || undefined,
            notes: pNotes.trim() || undefined,
            lastContactDate: pLastContact || undefined,
            createdAt: new Date().toISOString(),
          },
          ...prev.contacts,
        ],
      }));
    }
    setPersonModalOpen(false);
  };

  const markContactToday = (personId: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      contacts: prev.contacts.map((p) =>
        p.id === personId ? { ...p, lastContactDate: todayISO() } : p
      ),
    }));
  };

  const deletePerson = (personId: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      contacts: prev.contacts.filter((p) => p.id !== personId),
      plans: prev.plans.map((pl) => ({
        ...pl,
        personIds: pl.personIds.filter((id) => id !== personId),
      })),
    }));
  };

  // --- CRUD: Plans ---
  const openCreatePlanModal = () => {
    setEditingPlanId(null);
    setPlTitle('');
    setPlDate('');
    setPlLocation('');
    setPlNotes('');
    setPlPersonIds([]);
    setPlDone(false);
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (plan: SocialPlanItem) => {
    setEditingPlanId(plan.id);
    setPlTitle(plan.title);
    setPlDate(plan.date || '');
    setPlLocation(plan.location || '');
    setPlNotes(plan.notes || '');
    setPlPersonIds(plan.personIds);
    setPlDone(plan.done);
    setPlanModalOpen(true);
  };

  const togglePlanPerson = (id: string) => {
    setPlPersonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plTitle.trim()) return;

    if (editingPlanId) {
      updateSection('people', (prev) => ({
        ...prev,
        plans: prev.plans.map((pl) =>
          pl.id === editingPlanId
            ? {
                ...pl,
                title: plTitle.trim(),
                date: plDate || undefined,
                location: plLocation.trim() || undefined,
                notes: plNotes.trim() || undefined,
                personIds: plPersonIds,
                done: plDone,
              }
            : pl
        ),
      }));
    } else {
      updateSection('people', (prev) => ({
        ...prev,
        plans: [
          {
            id: uid('plan'),
            title: plTitle.trim(),
            date: plDate || undefined,
            location: plLocation.trim() || undefined,
            notes: plNotes.trim() || undefined,
            personIds: plPersonIds,
            done: plDone,
            createdAt: new Date().toISOString(),
          },
          ...prev.plans,
        ],
      }));
    }
    setPlanModalOpen(false);
  };

  const togglePlanDone = (planId: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      plans: prev.plans.map((pl) => (pl.id === planId ? { ...pl, done: !pl.done } : pl)),
    }));
  };

  const deletePlan = (planId: string) => {
    updateSection('people', (prev) => ({
      ...prev,
      plans: prev.plans.filter((pl) => pl.id !== planId),
    }));
  };

  const TABS: { id: PeopleTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'contacts', label: 'Contatos', count: data.people.contacts.length, icon: Users },
    { id: 'birthdays', label: 'Aniversários', count: upcomingBirthdays.length, icon: Cake },
    { id: 'plans', label: 'Planos & Encontros', count: data.people.plans.filter((p) => !p.done).length, icon: CalendarHeart },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Família & Amigos</h2>
          <p className="text-sm text-slate-400">
            Contatos, aniversários, ideias de presente, informações pessoais e planos juntos.
          </p>
        </div>

        <div className="flex flex-wrap rounded-xl border border-slate-800 bg-slate-900 p-1 gap-1 self-start">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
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

      {/* ================= TAB 1: CONTATOS ================= */}
      {activeTab === 'contacts' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Buscar por nome, relação, cidade, presentes ou notas..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={contactCategoryFilter}
                onChange={(e) => setContactCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todas categorias</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCatManagerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Tags className="h-3.5 w-3.5" /> Categorias
              </button>

              <button
                onClick={openCreatePersonModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" /> Nova Pessoa
              </button>
            </div>
          </div>

          {filteredContacts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 p-10 text-center text-sm text-slate-400">
              Nenhum contato encontrado.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredContacts.map((person) => {
                const bday = getBirthdayCountdown(person.birthday);
                return (
                  <div
                    key={person.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-sm font-bold text-indigo-300">
                          {person.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-semibold text-white">{person.name}</h3>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
                              {person.category}
                            </span>
                            {person.relationship && <span>• {person.relationship}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEditPersonModal(person)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                          title="Editar pessoa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deletePerson(person.id)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Remover pessoa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
                      {bday && (
                        <span className="inline-flex items-center gap-1.5 text-pink-300">
                          <Cake className="h-3.5 w-3.5" />
                          {bday.dayMonth}
                          {bday.daysUntil === 0
                            ? ' (Hoje!)'
                            : bday.daysUntil <= 30
                            ? ` (em ${bday.daysUntil}d)`
                            : ''}
                        </span>
                      )}
                      {person.phone && (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Phone className="h-3.5 w-3.5" /> {person.phone}
                        </span>
                      )}
                      {person.email && (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Mail className="h-3.5 w-3.5" /> {person.email}
                        </span>
                      )}
                      {person.location && (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <MapPin className="h-3.5 w-3.5" /> {person.location}
                        </span>
                      )}
                    </div>

                    {person.notes && (
                      <p className="text-xs leading-relaxed text-slate-300 bg-slate-950/60 rounded-xl p-3 border border-slate-800/80">
                        {person.notes}
                      </p>
                    )}

                    {person.giftIdeas && (
                      <p className="inline-flex items-start gap-1.5 text-xs text-amber-300">
                        <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong>Ideias de presente:</strong> {person.giftIdeas}
                        </span>
                      </p>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                      <span>
                        Último contato:{' '}
                        {person.lastContactDate ? formatFullDate(person.lastContactDate) : 'Não registrado'}
                      </span>
                      <button
                        onClick={() => markContactToday(person.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                      >
                        <MessageCircle className="h-3 w-3 text-emerald-400" /> Falei hoje
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: ANIVERSÁRIOS ================= */}
      {activeTab === 'birthdays' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={birthdaySearch}
                onChange={(e) => setBirthdaySearch(e.target.value)}
                placeholder="Buscar aniversariantes ou ideias de presente..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-pink-500"
              />
            </div>
            <button
              onClick={openCreatePersonModal}
              className="inline-flex items-center gap-1.5 self-start rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" /> Adicionar Pessoa
            </button>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70">
            {upcomingBirthdays.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">
                Nenhum aniversário cadastrado ainda. Edite ou adicione um contato com data de nascimento.
              </p>
            ) : (
              upcomingBirthdays.map(({ person, info }) => {
                const isSoon = info.daysUntil <= 14;
                return (
                  <div
                    key={person.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border text-xs font-bold ${
                          info.daysUntil === 0
                            ? 'border-pink-500 bg-pink-500/20 text-pink-300'
                            : isSoon
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-slate-950 text-slate-300'
                        }`}
                      >
                        <Cake className="h-4 w-4" />
                        <span className="text-[10px]">{info.dayMonth}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">{person.name}</span>
                          {person.relationship && (
                            <span className="text-xs text-slate-400">({person.relationship})</span>
                          )}
                          {info.turningAge && (
                            <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
                              fará {info.turningAge} anos
                            </span>
                          )}
                        </div>
                        {person.giftIdeas && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs text-amber-300">
                            <Gift className="h-3 w-3 shrink-0" /> {person.giftIdeas}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          info.daysUntil === 0
                            ? 'bg-pink-500/20 text-pink-300'
                            : info.daysUntil <= 7
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {info.daysUntil === 0
                          ? 'Hoje! 🎉'
                          : info.daysUntil === 1
                          ? 'Amanhã'
                          : `Em ${info.daysUntil} dias`}
                      </span>
                      <button
                        onClick={() => openEditPersonModal(person)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 3: PLANOS & ENCONTROS ================= */}
      {activeTab === 'plans' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={planSearch}
                onChange={(e) => setPlanSearch(e.target.value)}
                placeholder="Buscar planos, viagens, encontros ou pessoas..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={planStatusFilter}
                onChange={(e) => setPlanStatusFilter(e.target.value as 'all' | 'pending' | 'done')}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">Todos os planos</option>
                <option value="pending">Pendentes</option>
                <option value="done">Realizados</option>
              </select>

              <button
                onClick={openCreatePlanModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" /> Novo Plano
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 divide-y divide-slate-800/70">
            {filteredPlans.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">
                Nenhum plano ou encontro cadastrado.
              </p>
            ) : (
              filteredPlans.map((plan) => {
                const peopleNames = plan.personIds
                  .map((id) => data.people.contacts.find((c) => c.id === id)?.name)
                  .filter(Boolean) as string[];
                return (
                  <div
                    key={plan.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => togglePlanDone(plan.id)}
                        className={`mt-0.5 ${
                          plan.done ? 'text-emerald-400' : 'text-slate-500 hover:text-indigo-400'
                        }`}
                      >
                        {plan.done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span
                            className={`text-sm font-medium ${
                              plan.done ? 'line-through text-slate-500' : 'text-white'
                            }`}
                          >
                            {plan.title}
                          </span>
                          {plan.date && (
                            <span className="text-xs text-indigo-300">{formatFullDate(plan.date)}</span>
                          )}
                          {plan.location && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                              <MapPin className="h-3 w-3" /> {plan.location}
                            </span>
                          )}
                        </div>
                        {peopleNames.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {peopleNames.map((n, i) => (
                              <span
                                key={i}
                                className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 text-[11px] text-slate-300"
                              >
                                {n}
                              </span>
                            ))}
                          </div>
                        )}
                        {plan.notes && <p className="mt-1 text-xs text-slate-400">{plan.notes}</p>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditPlanModal(plan)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                        title="Editar plano"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deletePlan(plan.id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        title="Excluir plano"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Modal: Criar / Editar Pessoa */}
      <Modal
        isOpen={personModalOpen}
        onClose={() => setPersonModalOpen(false)}
        title={editingPersonId ? 'Editar Pessoa' : 'Nova Pessoa'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSavePerson} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Nome *</label>
              <input
                type="text"
                required
                autoFocus
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Nome completo ou apelido"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Categoria / Grupo</label>
              <select
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
              >
                {!categories.includes(pCategory) && pCategory && (
                  <option value={pCategory}>{pCategory}</option>
                )}
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Relação</label>
              <input
                type="text"
                value={pRelationship}
                onChange={(e) => setPRelationship(e.target.value)}
                placeholder="Ex: Irmã, Melhor amigo, Colega..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Aniversário</label>
              <input
                type="date"
                value={pBirthday}
                onChange={(e) => setPBirthday(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Telefone / WhatsApp</label>
              <input
                type="text"
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
                placeholder="+55 (11) 99999-9999"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">E-mail</label>
              <input
                type="email"
                value={pEmail}
                onChange={(e) => setPEmail(e.target.value)}
                placeholder="email@exemplo.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Cidade / Local</label>
              <input
                type="text"
                value={pLocation}
                onChange={(e) => setPLocation(e.target.value)}
                placeholder="Ex: São Paulo, SP"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Último contato</label>
              <input
                type="date"
                value={pLastContact}
                onChange={(e) => setPLastContact(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Ideias de presente</label>
            <input
              type="text"
              value={pGiftIdeas}
              onChange={(e) => setPGiftIdeas(e.target.value)}
              placeholder="Livros, hobbies, café, roupas..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Informações sobre a pessoa (gostos, trabalho, família, assuntos)
            </label>
            <textarea
              rows={3}
              value={pNotes}
              onChange={(e) => setPNotes(e.target.value)}
              placeholder="Detalhes importantes para lembrar..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPersonModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              {editingPersonId ? 'Salvar Alterações' : 'Adicionar Pessoa'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Criar / Editar Plano */}
      <Modal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlanId ? 'Editar Plano / Encontro' : 'Novo Plano / Encontro'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Título do Plano *</label>
            <input
              type="text"
              required
              autoFocus
              value={plTitle}
              onChange={(e) => setPlTitle(e.target.value)}
              placeholder="Ex: Jantar de aniversário, Viagem para a praia..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Data (opcional)</label>
              <input
                type="date"
                value={plDate}
                onChange={(e) => setPlDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Local (opcional)</label>
              <input
                type="text"
                value={plLocation}
                onChange={(e) => setPlLocation(e.target.value)}
                placeholder="Ex: Restaurante, Casa..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>
          </div>

          {data.people.contacts.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Com quem?</label>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {data.people.contacts.map((c) => {
                  const selected = plPersonIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => togglePlanPerson(c.id)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        selected
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">Detalhes / Observações</label>
            <textarea
              rows={3}
              value={plNotes}
              onChange={(e) => setPlNotes(e.target.value)}
              placeholder="O que levar, horário, ideias..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              {editingPlanId ? 'Salvar Alterações' : 'Criar Plano'}
            </button>
          </div>
        </form>
      </Modal>

      <CategoryManagerModal
        isOpen={catManagerOpen}
        onClose={() => setCatManagerOpen(false)}
        title="Categorias de Contatos"
        subtitle="Organize pessoas por círculo (Família, Amigos, Trabalho, etc.)."
        placeholder="Ex: Vizinhos, Faculdade, Comunidade..."
        categories={categories}
        onCreate={addCategory}
        onRename={renameCategory}
        onDelete={deleteCategory}
      />
    </div>
  );
};
