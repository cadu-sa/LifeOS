import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ANIME_MANGA_CATEGORY, buildAnimeMangaSeedItems } from '../data/animeMangaSeed';
import { EMPTY_LIFEOS_DATA, INITIAL_LIFEOS_DATA, normalizeLifeOSData } from '../data/initialData';
import {
  clearStoredToken,
  fetchUserProfile,
  getSavedClientId,
  getStoredToken,
  hasScope,
  PHOTOS_PICKER_SCOPE,
  requestGoogleToken,
  revokeGoogleToken,
  saveClientId,
  type StoredToken,
} from '../services/googleAuth';
import {
  createDriveSnapshot,
  deleteDriveFile,
  listDriveSnapshots,
  pullLifeOSFromDrive,
  readDriveSnapshot,
  SECTION_FILES,
  upsertJsonFile,
} from '../services/googleDrive';
import type {
  DataSectionKey,
  GoogleUserProfile,
  LifeOSData,
  SnapshotMeta,
  SyncState,
  ThemeId,
} from '../types/lifeos';
import { uid } from '../utils/helpers';

const LOCAL_STORAGE_KEY = 'lifeos_data_v1';
const LOCAL_SNAPSHOTS_KEY = 'lifeos_local_snapshots_v1';
const THEME_STORAGE_KEY = 'lifeos_theme';
const ANIME_MANGA_SEED_FLAG = 'lifeos_seeded_anime_manga_v2';

interface LocalSnapshotRecord {
  id: string;
  name: string;
  createdAt: string;
  data: LifeOSData;
}

interface LifeOSContextValue {
  data: LifeOSData;
  updateSection: <K extends DataSectionKey>(
    section: K,
    updater: (prev: LifeOSData[K]) => LifeOSData[K]
  ) => void;
  importFullData: (incoming: LifeOSData) => void;
  resetDemoData: () => void;
  clearAllData: () => void;
  // Theme
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  // Snapshots
  snapshots: SnapshotMeta[];
  snapshotsLoading: boolean;
  refreshSnapshots: () => Promise<void>;
  createSnapshot: (label?: string) => Promise<void>;
  restoreSnapshot: (snapshot: SnapshotMeta) => Promise<void>;
  deleteSnapshot: (snapshot: SnapshotMeta) => Promise<void>;
  // Google Auth & Sync
  clientId: string;
  setClientId: (id: string) => void;
  token: StoredToken | null;
  user: GoogleUserProfile | null;
  hasPhotosPermission: boolean;
  syncState: SyncState;
  connectGoogle: (options?: { includePhotos?: boolean }) => Promise<void>;
  disconnectGoogle: () => void;
  syncNow: () => Promise<void>;
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null);

function mergeAnimeMangaSeed(base: LifeOSData): { next: LifeOSData; changed: boolean } {
  const seedItems = buildAnimeMangaSeedItems();
  const existingTitles = new Set(base.media.items.map((i) => i.title.trim().toLowerCase()));
  const toAdd = seedItems.filter((item) => !existingTitles.has(item.title.trim().toLowerCase()));

  // Clean up unused separate legacy "Animes"/"Mangás" if empty, and ensure "Animes & Mangás" exists
  const usedCategories = new Set(base.media.items.map((i) => i.category));
  const cleanedCats = base.media.categories.filter(
    (c) => (c !== 'Animes' && c !== 'Mangás') || usedCategories.has(c)
  );
  const nextCategories = cleanedCats.includes(ANIME_MANGA_CATEGORY)
    ? cleanedCats
    : [...cleanedCats, ANIME_MANGA_CATEGORY];

  const changed =
    toAdd.length > 0 ||
    nextCategories.length !== base.media.categories.length ||
    nextCategories.some((c, idx) => base.media.categories[idx] !== c);

  if (!changed) return { next: base, changed: false };

  return {
    changed: true,
    next: {
      ...base,
      media: {
        categories: nextCategories,
        items: [...base.media.items, ...toAdd],
      },
    },
  };
}

function loadLocalData(): LifeOSData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ANIME_MANGA_SEED_FLAG, 'done');
      return INITIAL_LIFEOS_DATA;
    }
    const parsed = JSON.parse(raw) as Partial<LifeOSData>;
    const normalized = normalizeLifeOSData(parsed);
    if (localStorage.getItem(ANIME_MANGA_SEED_FLAG) !== 'done') {
      const { next } = mergeAnimeMangaSeed(normalized);
      return next;
    }
    return normalized;
  } catch {
    return INITIAL_LIFEOS_DATA;
  }
}

function loadLocalSnapshots(): LocalSnapshotRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalSnapshotRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSnapshots(list: LocalSnapshotRecord[]): void {
  try {
    localStorage.setItem(LOCAL_SNAPSHOTS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch (err) {
    console.warn('Erro ao salvar snapshots locais:', err);
  }
}

function loadSavedTheme(): ThemeId {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'slate' || saved === 'tokyo' || saved === 'light') {
    return saved;
  }
  return 'slate';
}

export const LifeOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<LifeOSData>(loadLocalData);
  const [theme, setThemeState] = useState<ThemeId>(loadSavedTheme);
  const [clientId, setClientIdState] = useState<string>(getSavedClientId);
  const [token, setToken] = useState<StoredToken | null>(getStoredToken);
  const [user, setUser] = useState<GoogleUserProfile | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>({
    status: getStoredToken() ? 'idle' : 'disconnected',
    lastSyncedAt: null,
    error: null,
    folderId: null,
  });

  const fileIdsRef = useRef<Partial<Record<DataSectionKey, string>>>({});
  const folderIdRef = useRef<string | null>(null);
  const debounceTimersRef = useRef<Partial<Record<DataSectionKey, number>>>({});
  const dataRef = useRef<LifeOSData>(data);
  dataRef.current = data;

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
  }, []);

  // Persist locally on every change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn('Erro ao salvar no localStorage:', err);
    }
  }, [data]);

  const setClientId = useCallback((id: string) => {
    saveClientId(id);
    setClientIdState(id.trim());
  }, []);

  const refreshSnapshots = useCallback(async () => {
    setSnapshotsLoading(true);
    try {
      const localList: SnapshotMeta[] = loadLocalSnapshots().map((s) => ({
        id: s.id,
        name: s.name,
        createdAt: s.createdAt,
        source: 'local',
      }));

      if (token && folderIdRef.current) {
        const driveFiles = await listDriveSnapshots(token.accessToken, folderIdRef.current);
        const driveList: SnapshotMeta[] = driveFiles.map((f) => ({
          id: f.id,
          name: f.name,
          createdAt: f.modifiedTime || new Date().toISOString(),
          source: 'drive',
          size: f.size ? Number(f.size) : undefined,
        }));
        setSnapshots([...driveList, ...localList]);
      } else {
        setSnapshots(localList);
      }
    } catch (err) {
      console.warn('Erro ao listar snapshots:', err);
    } finally {
      setSnapshotsLoading(false);
    }
  }, [token]);

  const syncWithDrive = useCallback(async (activeToken: StoredToken) => {
    setSyncState((prev) => ({ ...prev, status: 'syncing', error: null }));
    try {
      const [profile, pulled] = await Promise.all([
        fetchUserProfile(activeToken.accessToken).catch(() => null),
        pullLifeOSFromDrive(activeToken.accessToken, dataRef.current),
      ]);

      if (profile) setUser(profile);
      folderIdRef.current = pulled.folderId;
      fileIdsRef.current = pulled.fileIds;

      let nextData = normalizeLifeOSData(pulled.data);
      if (localStorage.getItem(ANIME_MANGA_SEED_FLAG) !== 'done') {
        const merged = mergeAnimeMangaSeed(nextData);
        nextData = merged.next;
        localStorage.setItem(ANIME_MANGA_SEED_FLAG, 'done');
        if (merged.changed) {
          const mediaFileId = await upsertJsonFile(
            activeToken.accessToken,
            pulled.folderId,
            SECTION_FILES.media,
            nextData.media,
            pulled.fileIds.media
          );
          fileIdsRef.current.media = mediaFileId;
        }
      }
      setData(nextData);

      setSyncState({
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        error: null,
        folderId: pulled.folderId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao sincronizar com o Google Drive.';
      if (message.includes('(401)')) {
        clearStoredToken();
        setToken(null);
        setUser(null);
        setSyncState({
          status: 'disconnected',
          lastSyncedAt: null,
          error: 'Sessão expirada. Conecte novamente.',
          folderId: null,
        });
      } else {
        setSyncState((prev) => ({ ...prev, status: 'error', error: message }));
      }
    }
  }, []);

  // Auto-restore session if token exists in sessionStorage
  useEffect(() => {
    if (token && !folderIdRef.current) {
      void syncWithDrive(token);
    }
  }, [token, syncWithDrive]);

  // Refresh snapshots when sync completes or on mount
  useEffect(() => {
    void refreshSnapshots();
  }, [syncState.folderId, refreshSnapshots]);

  const scheduleSectionPush = useCallback(
    (section: DataSectionKey, nextSectionData: unknown) => {
      if (!token || !folderIdRef.current) return;

      const existingTimer = debounceTimersRef.current[section];
      if (existingTimer) window.clearTimeout(existingTimer);

      setSyncState((prev) => ({ ...prev, status: 'syncing', error: null }));

      debounceTimersRef.current[section] = window.setTimeout(async () => {
        if (!token || !folderIdRef.current) return;
        try {
          const id = await upsertJsonFile(
            token.accessToken,
            folderIdRef.current,
            SECTION_FILES[section],
            nextSectionData,
            fileIdsRef.current[section]
          );
          fileIdsRef.current[section] = id;
          setSyncState((prev) => ({
            ...prev,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
            error: null,
          }));
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Erro ao salvar no Drive.';
          setSyncState((prev) => ({ ...prev, status: 'error', error: message }));
        }
      }, 1000);
    },
    [token]
  );

  // Apply one-time Anime & Mangá seed even during HMR / active sessions
  useEffect(() => {
    if (localStorage.getItem(ANIME_MANGA_SEED_FLAG) === 'done') return;
    if (token && !folderIdRef.current) return; // Wait for Drive sync to merge cleanly
    const { next, changed } = mergeAnimeMangaSeed(dataRef.current);
    localStorage.setItem(ANIME_MANGA_SEED_FLAG, 'done');
    if (changed) {
      setData(next);
      scheduleSectionPush('media', next.media);
    }
  }, [token, scheduleSectionPush]);

  const updateSection = useCallback(
    <K extends DataSectionKey>(section: K, updater: (prev: LifeOSData[K]) => LifeOSData[K]) => {
      setData((prev) => {
        const nextSection = updater(prev[section]);
        const next = { ...prev, [section]: nextSection };
        scheduleSectionPush(section, nextSection);
        return next;
      });
    },
    [scheduleSectionPush]
  );

  const pushAllSections = useCallback(
    async (fullData: LifeOSData) => {
      if (!token || !folderIdRef.current) return;
      setSyncState((prev) => ({ ...prev, status: 'syncing', error: null }));
      try {
        const sections = Object.keys(SECTION_FILES) as DataSectionKey[];
        for (const section of sections) {
          const id = await upsertJsonFile(
            token.accessToken,
            folderIdRef.current,
            SECTION_FILES[section],
            fullData[section],
            fileIdsRef.current[section]
          );
          fileIdsRef.current[section] = id;
        }
        setSyncState((prev) => ({
          ...prev,
          status: 'synced',
          lastSyncedAt: new Date().toISOString(),
          error: null,
        }));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao enviar dados para o Drive.';
        setSyncState((prev) => ({ ...prev, status: 'error', error: message }));
      }
    },
    [token]
  );

  const importFullData = useCallback(
    (incoming: LifeOSData) => {
      const normalized = normalizeLifeOSData(incoming);
      setData(normalized);
      void pushAllSections(normalized);
    },
    [pushAllSections]
  );

  const resetDemoData = useCallback(() => {
    setData(INITIAL_LIFEOS_DATA);
    void pushAllSections(INITIAL_LIFEOS_DATA);
  }, [pushAllSections]);

  const clearAllData = useCallback(() => {
    setData(EMPTY_LIFEOS_DATA);
    void pushAllSections(EMPTY_LIFEOS_DATA);
  }, [pushAllSections]);

  const createSnapshot = useCallback(
    async (label?: string) => {
      setSnapshotsLoading(true);
      try {
        if (token && folderIdRef.current) {
          await createDriveSnapshot(token.accessToken, folderIdRef.current, dataRef.current, label);
        } else {
          const existing = loadLocalSnapshots();
          const now = new Date().toISOString();
          const stamp = now.slice(0, 16).replace('T', ' ');
          const name = label?.trim() ? `${label.trim()} (${stamp})` : `Snapshot local (${stamp})`;
          saveLocalSnapshots([
            { id: uid('snap'), name, createdAt: now, data: dataRef.current },
            ...existing,
          ]);
        }
        await refreshSnapshots();
      } finally {
        setSnapshotsLoading(false);
      }
    },
    [token, refreshSnapshots]
  );

  const restoreSnapshot = useCallback(
    async (snapshot: SnapshotMeta) => {
      setSnapshotsLoading(true);
      try {
        if (snapshot.source === 'drive') {
          if (!token) throw new Error('Conecte o Google Drive para restaurar este snapshot.');
          const restored = await readDriveSnapshot(token.accessToken, snapshot.id);
          importFullData(restored);
        } else {
          const found = loadLocalSnapshots().find((s) => s.id === snapshot.id);
          if (!found) throw new Error('Snapshot local não encontrado.');
          importFullData(found.data);
        }
      } finally {
        setSnapshotsLoading(false);
      }
    },
    [token, importFullData]
  );

  const deleteSnapshot = useCallback(
    async (snapshot: SnapshotMeta) => {
      setSnapshotsLoading(true);
      try {
        if (snapshot.source === 'drive') {
          if (!token) throw new Error('Conecte o Google Drive para excluir este snapshot.');
          await deleteDriveFile(token.accessToken, snapshot.id);
        } else {
          const next = loadLocalSnapshots().filter((s) => s.id !== snapshot.id);
          saveLocalSnapshots(next);
        }
        await refreshSnapshots();
      } finally {
        setSnapshotsLoading(false);
      }
    },
    [token, refreshSnapshots]
  );

  const connectGoogle = useCallback(
    async (options?: { includePhotos?: boolean }) => {
      setSyncState((prev) => ({ ...prev, status: 'syncing', error: null }));
      try {
        const newToken = await requestGoogleToken({
          includePhotos: options?.includePhotos ?? true,
          prompt: 'consent',
        });
        setToken(newToken);
        await syncWithDrive(newToken);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Falha ao conectar com o Google.';
        setSyncState((prev) => ({ ...prev, status: 'error', error: message }));
        throw err;
      }
    },
    [syncWithDrive]
  );

  const disconnectGoogle = useCallback(() => {
    if (token) {
      revokeGoogleToken(token.accessToken);
    }
    setToken(null);
    setUser(null);
    folderIdRef.current = null;
    fileIdsRef.current = {};
    setSyncState({ status: 'disconnected', lastSyncedAt: null, error: null, folderId: null });
  }, [token]);

  const syncNow = useCallback(async () => {
    if (!token) return;
    await syncWithDrive(token);
  }, [token, syncWithDrive]);

  const hasPhotosPermission = hasScope(token, PHOTOS_PICKER_SCOPE);

  return (
    <LifeOSContext.Provider
      value={{
        data,
        updateSection,
        importFullData,
        resetDemoData,
        clearAllData,
        theme,
        setTheme,
        snapshots,
        snapshotsLoading,
        refreshSnapshots,
        createSnapshot,
        restoreSnapshot,
        deleteSnapshot,
        clientId,
        setClientId,
        token,
        user,
        hasPhotosPermission,
        syncState,
        connectGoogle,
        disconnectGoogle,
        syncNow,
      }}
    >
      {children}
    </LifeOSContext.Provider>
  );
};

export function useLifeOS(): LifeOSContextValue {
  const ctx = useContext(LifeOSContext);
  if (!ctx) throw new Error('useLifeOS deve ser usado dentro de LifeOSProvider');
  return ctx;
}
