import type { LifeOSData } from '../types/lifeos';
import { ANIME_MANGA_CATEGORY, buildAnimeMangaSeedItems } from './animeMangaSeed';

const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

export const DEFAULT_HABIT_CATEGORIES = ['Saúde', 'Mente', 'Produtividade', 'Estudos', 'Finanças', 'Geral'];
export const DEFAULT_NOTE_CATEGORIES = ['Projetos', 'Áreas', 'Recursos', 'Arquivo'];
export const DEFAULT_GOAL_CATEGORIES = ['Carreira', 'Saúde & Produtividade', 'Finanças', 'Estudos', 'Pessoal'];
export const DEFAULT_FINANCE_CATEGORIES = [
  'Salário',
  'Freelance',
  'Investimentos',
  'Alimentação',
  'Moradia',
  'Transporte',
  'Contas',
  'Saúde',
  'Lazer',
  'Educação',
  'Outros',
];
export const DEFAULT_RESERVE_CATEGORIES = [
  'Caixinha Nubank',
  'Tesouro Selic',
  'CDB Liquidez Diária',
  'Poupança',
  'Corretora',
  'Dinheiro em Espécie',
];
export const DEFAULT_PEOPLE_CATEGORIES = ['Família', 'Amigos', 'Trabalho', 'Mentores', 'Outros'];
export const DEFAULT_MEDIA_CATEGORIES = [
  'Livros',
  'Filmes',
  'Séries',
  'Doramas',
  ANIME_MANGA_CATEGORY,
  'Ensaios',
  'Blogs',
  'Podcasts',
];
export const DEFAULT_TIMELINE_CATEGORIES = [
  'Conquistas',
  'Viagens',
  'Família & Relacionamentos',
  'Carreira',
  'Moradia & Mudanças',
  'Estudos',
  'Saúde & Esporte',
  'Aquisições',
  'Fases da Vida',
];

export const INITIAL_LIFEOS_DATA: LifeOSData = {
  tasks: {
    projects: [
      { id: 'proj-pessoal', name: 'Vida Pessoal', color: '#6366f1', description: 'Organização diária e casa' },
      { id: 'proj-carreira', name: 'Carreira & Estudos', color: '#06b6d4', description: 'Crescimento profissional e portfólio' },
      { id: 'proj-saude', name: 'Saúde & Bem-estar', color: '#10b981', description: 'Treinos, alimentação e consultas' },
    ],
    items: [
      {
        id: 'task-1',
        title: 'Configurar Google Cloud Client ID para sincronizar com o Google Drive',
        description: 'Seguir o guia em Configurações para salvar tudo automaticamente na pasta LifeOS/ do Google Drive.',
        status: 'todo',
        priority: 'high',
        dueDate: today,
        projectId: 'proj-pessoal',
        tags: ['setup', 'drive'],
        createdAt: new Date().toISOString(),
      },
      {
        id: 'task-2',
        title: 'Revisar currículo e atualizar projetos recentes',
        description: 'Usar a aba Carreira & CV para manter experiências atualizadas.',
        status: 'doing',
        priority: 'medium',
        dueDate: today,
        projectId: 'proj-carreira',
        tags: ['carreira'],
        createdAt: new Date().toISOString(),
      },
      {
        id: 'task-3',
        title: 'Organizar contas a pagar da semana',
        status: 'inbox',
        priority: 'medium',
        projectId: 'proj-pessoal',
        tags: ['financeiro'],
        createdAt: new Date().toISOString(),
      },
    ],
  },
  habits: {
    categories: [...DEFAULT_HABIT_CATEGORIES],
    items: [
      {
        id: 'hab-1',
        name: 'Beber 2L de água',
        category: 'Saúde',
        color: '#06b6d4',
        targetPerWeek: 7,
        completedDates: [twoDaysAgo, yesterday, today],
        createdAt: new Date().toISOString(),
      },
      {
        id: 'hab-2',
        name: 'Exercício físico (30 min)',
        category: 'Saúde',
        color: '#10b981',
        targetPerWeek: 5,
        completedDates: [twoDaysAgo, yesterday],
        createdAt: new Date().toISOString(),
      },
      {
        id: 'hab-3',
        name: 'Leitura (20 páginas)',
        category: 'Mente',
        color: '#8b5cf6',
        targetPerWeek: 6,
        completedDates: [yesterday, today],
        createdAt: new Date().toISOString(),
      },
    ],
  },
  notes: {
    categories: [...DEFAULT_NOTE_CATEGORIES],
    items: [
      {
        id: 'note-1',
        title: 'Bem-vindo ao seu Life OS',
        category: 'Recursos',
        tags: ['guia', 'sistema'],
        pinned: true,
        content: `# Bem-vindo ao seu Life OS 🚀

Este é o seu **Segundo Cérebro** pessoal, hospedado no GitHub Pages e sincronizado diretamente com o seu **Google Drive**.

## Como funciona a organização
- **Projetos**: iniciativas com prazo definido
- **Áreas**: responsabilidades contínuas (Saúde, Financeiro, Carreira)
- **Recursos**: referências, livros, ideias e tutoriais
- **Arquivo**: itens concluídos ou inativos

> Dica: Conecte sua conta Google em **Drive & Config.** para salvar cada módulo como um arquivo JSON legível dentro da pasta \`LifeOS/\` no seu Drive.`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  },
  goals: {
    categories: [...DEFAULT_GOAL_CATEGORIES],
    goals: [
      {
        id: 'goal-1',
        title: 'Construir rotina consistente de saúde e foco',
        area: 'Saúde & Produtividade',
        timeframe: 'Trimestral',
        targetDate: '2026-12-31',
        progress: 40,
        milestones: [
          { id: 'm-1', title: 'Estruturar Life OS no GitHub Pages', done: true },
          { id: 'm-2', title: 'Manter 80% de consistência nos hábitos por 30 dias', done: false },
          { id: 'm-3', title: 'Fazer revisão semanal por 4 semanas seguidas', done: false },
        ],
      },
    ],
    reviews: [
      {
        id: 'rev-1',
        weekOf: today,
        wins: 'Iniciei a estruturação do meu Life OS pessoal com todos os módulos integrados.',
        challenges: 'Centralizar informações que antes ficavam espalhadas em vários apps.',
        nextFocus: 'Conectar o Google Drive e criar o hábito de revisar o painel todas as manhãs.',
        rating: 4,
        createdAt: new Date().toISOString(),
      },
    ],
  },
  journal: {
    entries: [
      {
        id: 'jour-1',
        date: today,
        mood: 'otimo',
        title: 'Primeiro dia no Life OS',
        content: 'Hoje dei o primeiro passo para centralizar tarefas, hábitos, financeiro, currículo e memórias em um sistema meu, privado e sob meu controle.',
        gratitude: ['Saúde', 'Novos projetos', 'Aprendizado contínuo'],
        highlights: 'Criar a base do Life OS',
        updatedAt: new Date().toISOString(),
      },
    ],
  },
  finances: {
    currency: 'BRL',
    categories: [...DEFAULT_FINANCE_CATEGORIES],
    reserveCategories: [...DEFAULT_RESERVE_CATEGORIES],
    transactions: [
      {
        id: 'tx-1',
        date: today,
        description: 'Salário / Receita Principal',
        category: 'Salário',
        type: 'income',
        amount: 6500,
      },
      {
        id: 'tx-2',
        date: today,
        description: 'Supermercado',
        category: 'Alimentação',
        type: 'expense',
        amount: 420.5,
      },
      {
        id: 'tx-3',
        date: yesterday,
        description: 'Internet & Assinaturas',
        category: 'Contas',
        type: 'expense',
        amount: 149.9,
      },
    ],
    payables: [
      {
        id: 'pay-1',
        title: 'Aluguel / Condomínio',
        dueDate: nextWeek,
        category: 'Moradia',
        amount: 1850,
        settled: false,
      },
    ],
    receivables: [
      {
        id: 'rec-1',
        title: 'Projeto Freelance Web',
        dueDate: nextWeek,
        category: 'Freelance',
        amount: 1200,
        settled: false,
      },
    ],
    reserves: [
      {
        id: 'res-1',
        title: 'Reserva de Emergência',
        category: 'Tesouro Selic',
        amount: 12000,
        updatedAt: today,
        notes: 'Liquidez diária D+0',
      },
      {
        id: 'res-2',
        title: 'Fundo Viagem',
        category: 'Caixinha Nubank',
        amount: 3500,
        updatedAt: today,
      },
    ],
  },
  people: {
    categories: [...DEFAULT_PEOPLE_CATEGORIES],
    contacts: [
      {
        id: 'per-1',
        name: 'Maria Silva',
        category: 'Família',
        relationship: 'Mãe',
        birthday: '1970-12-15',
        phone: '+55 (11) 98888-7777',
        location: 'São Paulo, SP',
        giftIdeas: 'Livros de culinária, flores, café especial',
        notes: 'Gosta de caminhar aos domingos de manhã.',
        lastContactDate: yesterday,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'per-2',
        name: 'Lucas Pereira',
        category: 'Amigos',
        relationship: 'Amigo da faculdade',
        birthday: '1995-05-20',
        email: 'lucas@exemplo.com',
        location: 'Curitiba, PR',
        giftIdeas: 'Jogos de tabuleiro, vinho tinto',
        notes: 'Trabalha com design de produto; combinamos de tomar um café quando vier a SP.',
        lastContactDate: twoDaysAgo,
        createdAt: new Date().toISOString(),
      },
    ],
    plans: [
      {
        id: 'plan-1',
        title: 'Almoço de domingo em família',
        personIds: ['per-1'],
        date: nextWeek,
        location: 'Casa da família',
        notes: 'Levar sobremesa',
        done: false,
        createdAt: new Date().toISOString(),
      },
    ],
  },
  media: {
    categories: [...DEFAULT_MEDIA_CATEGORIES],
    items: [
      {
        id: 'med-1',
        title: 'Hábitos Atômicos',
        creator: 'James Clear',
        category: 'Livros',
        status: 'in_progress',
        progress: 'Pág. 140/320',
        tags: ['produtividade', 'hábitos'],
        notes: 'Regra dos 1% ao dia e empilhamento de hábitos.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'med-2',
        title: 'Interestelar',
        creator: 'Christopher Nolan',
        category: 'Filmes',
        status: 'done',
        tags: ['ficção científica', 'clássico'],
        finishedAt: yesterday,
        notes: 'Trilha sonora impecável.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'med-3',
        title: 'How to Do Great Work',
        creator: 'Paul Graham',
        category: 'Ensaios',
        status: 'want',
        tags: ['carreira', 'ensaios'],
        url: 'https://paulgraham.com/greatwork.html',
        notes: 'Ensaio longo para ler no fim de semana.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ...buildAnimeMangaSeedItems(),
    ],
  },
  timeline: {
    categories: [...DEFAULT_TIMELINE_CATEGORIES],
    events: [
      {
        id: 'tl-1',
        title: 'Início do meu Life OS pessoal',
        date: today,
        category: 'Conquistas',
        description: 'Centralizei tarefas, financeiro, hábitos, família, consumo e memórias em um sistema próprio sincronizado com o Google Drive.',
        location: 'Brasil',
        personIds: [],
        isMilestone: true,
        isEra: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'tl-2',
        title: 'Fase: Construção de Carreira em Tecnologia',
        date: '2023-01-01',
        category: 'Fases da Vida',
        description: 'Período focado em evolução técnica, novos projetos e independência.',
        personIds: [],
        isMilestone: true,
        isEra: true,
        createdAt: new Date().toISOString(),
      },
    ],
  },
  career: {
    fullName: 'Seu Nome Completo',
    headline: 'Engenheiro de Software | Produto & Tecnologia',
    email: 'seuemail@exemplo.com',
    phone: '+55 (11) 99999-9999',
    location: 'São Paulo, Brasil',
    summary:
      'Profissional apaixonado por construir produtos digitais eficientes, com foco em qualidade de código, arquitetura escalável e experiência do usuário.',
    skills: ['TypeScript', 'React', 'Node.js', 'SQL', 'Git', 'Arquitetura Web'],
    languages: ['Português (Nativo)', 'Inglês (Avançado)'],
    links: [
      { id: 'link-1', label: 'LinkedIn', url: 'https://linkedin.com/in/seu-perfil' },
      { id: 'link-2', label: 'GitHub', url: 'https://github.com/seu-usuario' },
    ],
    experiences: [
      {
        id: 'exp-1',
        role: 'Desenvolvedor Full Stack',
        company: 'Empresa Exemplo',
        location: 'Remoto',
        startDate: '2023-01',
        endDate: 'Atual',
        description: 'Desenvolvimento de aplicações web modernas com foco em performance e usabilidade.',
        highlights: [
          'Liderança técnica em entregas críticas de produto',
          'Redução de 35% no tempo de carregamento das páginas principais',
        ],
      },
    ],
    education: [
      {
        id: 'edu-1',
        degree: 'Bacharelado em Ciência da Computação',
        institution: 'Universidade Exemplo',
        period: '2018 - 2022',
        details: 'Ênfase em Engenharia de Software e Sistemas Distribuídos.',
      },
    ],
    certifications: ['AWS Certified Cloud Practitioner'],
  },
  photos: {
    albums: ['Favoritas', 'Viagens', 'Família & Amigos', 'Conquistas'],
    items: [],
  },
};

export const EMPTY_LIFEOS_DATA: LifeOSData = {
  tasks: {
    projects: [],
    items: [],
  },
  habits: {
    categories: [...DEFAULT_HABIT_CATEGORIES],
    items: [],
  },
  notes: {
    categories: [...DEFAULT_NOTE_CATEGORIES],
    items: [],
  },
  goals: {
    categories: [...DEFAULT_GOAL_CATEGORIES],
    goals: [],
    reviews: [],
  },
  journal: {
    entries: [],
  },
  finances: {
    currency: 'BRL',
    categories: [...DEFAULT_FINANCE_CATEGORIES],
    reserveCategories: [...DEFAULT_RESERVE_CATEGORIES],
    transactions: [],
    payables: [],
    receivables: [],
    reserves: [],
  },
  people: {
    categories: [...DEFAULT_PEOPLE_CATEGORIES],
    contacts: [],
    plans: [],
  },
  media: {
    categories: [...DEFAULT_MEDIA_CATEGORIES],
    items: [],
  },
  timeline: {
    categories: [...DEFAULT_TIMELINE_CATEGORIES],
    events: [],
  },
  career: {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    summary: '',
    skills: [],
    languages: [],
    links: [],
    experiences: [],
    education: [],
    certifications: [],
  },
  photos: {
    albums: ['Favoritas'],
    items: [],
  },
};

/**
 * Safely merges older saved LifeOS snapshots (localStorage or Google Drive)
 * with new schema fields so existing user data never breaks.
 */
export function normalizeLifeOSData(raw: Partial<LifeOSData> | null | undefined): LifeOSData {
  if (!raw) return INITIAL_LIFEOS_DATA;

  const habits = raw.habits ?? INITIAL_LIFEOS_DATA.habits;
  const notes = raw.notes ?? INITIAL_LIFEOS_DATA.notes;
  const goals = raw.goals ?? INITIAL_LIFEOS_DATA.goals;
  const finances = raw.finances ?? INITIAL_LIFEOS_DATA.finances;
  const people = raw.people ?? INITIAL_LIFEOS_DATA.people;
  const media = raw.media ?? INITIAL_LIFEOS_DATA.media;
  const timeline = raw.timeline ?? INITIAL_LIFEOS_DATA.timeline;

  return {
    tasks: raw.tasks ?? INITIAL_LIFEOS_DATA.tasks,
    habits: {
      categories:
        Array.isArray(habits.categories) && habits.categories.length > 0
          ? habits.categories
          : [...DEFAULT_HABIT_CATEGORIES],
      items: Array.isArray(habits.items) ? habits.items : [],
    },
    notes: {
      categories:
        Array.isArray(notes.categories) && notes.categories.length > 0
          ? notes.categories
          : [...DEFAULT_NOTE_CATEGORIES],
      items: Array.isArray(notes.items) ? notes.items : [],
    },
    goals: {
      categories:
        Array.isArray(goals.categories) && goals.categories.length > 0
          ? goals.categories
          : [...DEFAULT_GOAL_CATEGORIES],
      goals: Array.isArray(goals.goals) ? goals.goals : [],
      reviews: Array.isArray(goals.reviews) ? goals.reviews : [],
    },
    journal: raw.journal ?? INITIAL_LIFEOS_DATA.journal,
    finances: {
      currency: finances.currency || 'BRL',
      categories:
        Array.isArray(finances.categories) && finances.categories.length > 0
          ? finances.categories
          : [...DEFAULT_FINANCE_CATEGORIES],
      reserveCategories:
        Array.isArray(finances.reserveCategories) && finances.reserveCategories.length > 0
          ? finances.reserveCategories
          : [...DEFAULT_RESERVE_CATEGORIES],
      transactions: Array.isArray(finances.transactions) ? finances.transactions : [],
      payables: Array.isArray(finances.payables) ? finances.payables : [],
      receivables: Array.isArray(finances.receivables) ? finances.receivables : [],
      reserves: Array.isArray(finances.reserves) ? finances.reserves : [],
    },
    people: {
      categories:
        Array.isArray(people.categories) && people.categories.length > 0
          ? people.categories
          : [...DEFAULT_PEOPLE_CATEGORIES],
      contacts: Array.isArray(people.contacts) ? people.contacts : [],
      plans: Array.isArray(people.plans) ? people.plans : [],
    },
    media: {
      categories:
        Array.isArray(media.categories) && media.categories.length > 0
          ? media.categories
          : [...DEFAULT_MEDIA_CATEGORIES],
      items: Array.isArray(media.items) ? media.items : [],
    },
    timeline: {
      categories:
        Array.isArray(timeline.categories) && timeline.categories.length > 0
          ? timeline.categories
          : [...DEFAULT_TIMELINE_CATEGORIES],
      events: Array.isArray(timeline.events) ? timeline.events : [],
    },
    career: raw.career ?? INITIAL_LIFEOS_DATA.career,
    photos: raw.photos ?? INITIAL_LIFEOS_DATA.photos,
  };
}
