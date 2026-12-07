export type ModuleId =
  | 'dashboard'
  | 'timeline'
  | 'tasks'
  | 'habits'
  | 'notes'
  | 'goals'
  | 'journal'
  | 'finances'
  | 'people'
  | 'media'
  | 'career'
  | 'photos'
  | 'settings';

export type DataSectionKey =
  | 'tasks'
  | 'habits'
  | 'notes'
  | 'goals'
  | 'journal'
  | 'finances'
  | 'people'
  | 'media'
  | 'timeline'
  | 'career'
  | 'photos';

// 1. Tasks & Projects
export type TaskStatus = 'inbox' | 'todo' | 'doing' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Project {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  driveFileId?: string;
  dataUrl?: string;
  createdAt: string;
}

export interface TaskHistoryEntry {
  id: string;
  contentHtml: string;
  attachments?: TaskAttachment[];
  createdAt: string;
  updatedAt?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string; // Plain text or rich HTML
  status: TaskStatus;
  priority: TaskPriority;
  startDate?: string; // YYYY-MM-DD (Data de início)
  dueDate?: string; // YYYY-MM-DD (Prazo)
  completedAt?: string; // YYYY-MM-DD (Data de fim / conclusão)
  projectId?: string;
  tags: string[];
  attachments?: TaskAttachment[];
  history?: TaskHistoryEntry[];
  createdAt: string;
  updatedAt?: string;
}

export interface TasksData {
  projects: Project[];
  items: TaskItem[];
}

// 2. Habits & Routines
export interface HabitItem {
  id: string;
  name: string;
  category: string;
  color: string;
  targetPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD[]
  archived?: boolean;
  createdAt: string;
}

export interface HabitsData {
  categories: string[];
  items: HabitItem[];
}

// 3. Notes / Second Brain
export type ParaCategory = string;

export type ThemeId = 'slate' | 'tokyo' | 'light';

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: ParaCategory;
  tags: string[];
  attachments?: TaskAttachment[];
  pinned?: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface NotesData {
  categories: string[];
  items: NoteItem[];
}

// 4. Goals & Weekly Reviews
export interface GoalMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  area: string;
  timeframe: 'Trimestral' | 'Anual' | 'Longo Prazo';
  targetDate?: string;
  progress: number; // 0-100
  milestones: GoalMilestone[];
  notes?: string;
}

export interface WeeklyReview {
  id: string;
  weekOf: string; // YYYY-MM-DD
  wins: string;
  challenges: string;
  nextFocus: string;
  rating: number; // 1-5
  createdAt: string;
}

export interface GoalsData {
  categories: string[];
  goals: GoalItem[];
  reviews: WeeklyReview[];
}

// 5. Journal / Daily Reflection
export type MoodType = 'otimo' | 'bem' | 'neutro' | 'cansado' | 'estressado';

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  mood?: MoodType;
  title: string;
  content: string;
  gratitude: string[];
  highlights: string;
  updatedAt: string;
}

export interface JournalData {
  entries: JournalEntry[];
}

// 6. Financeiro
export type TransactionType = 'income' | 'expense';

export interface TransactionItem {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  category: string;
  type: TransactionType;
  amount: number;
  notes?: string;
}

export interface PayableReceivableItem {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  settledAt?: string; // YYYY-MM-DD
  category: string;
  amount: number;
  settled: boolean;
  notes?: string;
}

export interface ReserveItem {
  id: string;
  title: string;
  category: string; // Onde o valor está (ex: Caixinha Nubank, Tesouro Selic...)
  amount: number;
  updatedAt: string; // YYYY-MM-DD
  notes?: string;
}

export interface FinancesData {
  currency: string;
  categories: string[];
  reserveCategories: string[];
  transactions: TransactionItem[];
  payables: PayableReceivableItem[];
  receivables: PayableReceivableItem[];
  reserves: ReserveItem[];
}

// 7. Career & Resume (CV)
export interface CareerExperience {
  id: string;
  role: string;
  company: string;
  location?: string;
  startDate: string;
  endDate: string; // or "Atual"
  description: string;
  highlights: string[];
}

export interface CareerEducation {
  id: string;
  degree: string;
  institution: string;
  period: string;
  details?: string;
}

export interface CareerLink {
  id: string;
  label: string;
  url: string;
}

export interface CareerData {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  languages: string[];
  links: CareerLink[];
  experiences: CareerExperience[];
  education: CareerEducation[];
  certifications: string[];
}

// 8. Photos & Google Photos Memories
export interface PhotoItem {
  id: string;
  title: string;
  album: string;
  date: string;
  source: 'google-photos' | 'drive-upload' | 'url';
  driveFileId?: string;
  imageUrl?: string; // data URL, remote URL, or transient picker URL
  googlePhotosId?: string;
  notes?: string;
  createdAt: string;
}

export interface PhotosData {
  albums: string[];
  items: PhotoItem[];
}

// 9. Família & Amigos (Contatos, Aniversários, Informações, Planos)
export interface PersonItem {
  id: string;
  name: string;
  category: string; // Família, Amigos, Trabalho, etc.
  relationship?: string; // Ex: Mãe, Melhor amigo, Primo
  birthday?: string; // YYYY-MM-DD
  phone?: string;
  email?: string;
  location?: string;
  giftIdeas?: string;
  notes?: string; // Informações sobre a pessoa, gostos, histórico
  lastContactDate?: string; // YYYY-MM-DD
  createdAt: string;
}

export interface SocialPlanItem {
  id: string;
  title: string;
  personIds: string[];
  date?: string; // YYYY-MM-DD
  location?: string;
  notes?: string;
  done: boolean;
  createdAt: string;
}

export interface PeopleData {
  categories: string[];
  contacts: PersonItem[];
  plans: SocialPlanItem[];
}

// 10. Rastreadores de Consumo (Livros, Filmes, Séries, Ensaios, Blogs)
export type MediaStatus = 'want' | 'in_progress' | 'done' | 'dropped';

export interface MediaItem {
  id: string;
  title: string;
  creator?: string; // Autor, Diretor, Canal, Blog
  category: string; // Livros, Filmes, Séries, Animes, Mangás, Ensaios, Blogs...
  status: MediaStatus;
  progress?: string; // Ex: "Pág. 120/300", "T2 E5", "60%"
  tags?: string[];
  coverUrl?: string;
  coverDriveFileId?: string;
  rating?: number; // legado opcional
  url?: string;
  finishedAt?: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaData {
  categories: string[];
  items: MediaItem[];
}

// 11. Linha do Tempo Pessoal (Marcos & Fases)
export interface TimelineEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD (data ou início da fase)
  endDate?: string; // YYYY-MM-DD (opcional, para fases/eras/viagens)
  category: string;
  description?: string;
  location?: string;
  personIds: string[];
  isMilestone?: boolean; // Marco Principal
  isEra?: boolean; // Fase / Era da vida
  photoDriveFileId?: string;
  photoUrl?: string;
  createdAt: string;
}

export interface TimelineData {
  categories: string[];
  events: TimelineEventItem[];
}

// Complete LifeOS Store
export interface LifeOSData {
  tasks: TasksData;
  habits: HabitsData;
  notes: NotesData;
  goals: GoalsData;
  journal: JournalData;
  finances: FinancesData;
  people: PeopleData;
  media: MediaData;
  timeline: TimelineData;
  career: CareerData;
  photos: PhotosData;
}

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture?: string;
}

export type SyncStatus = 'disconnected' | 'idle' | 'syncing' | 'synced' | 'error';

export interface SnapshotMeta {
  id: string;
  name: string;
  createdAt: string;
  source: 'drive' | 'local';
  size?: number;
}

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
  folderId: string | null;
}
