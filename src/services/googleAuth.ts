import type { GoogleUserProfile } from '../types/lifeos';

const CLIENT_ID_STORAGE_KEY = 'lifeos_google_client_id';
const TOKEN_SESSION_KEY = 'lifeos_google_token';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
];

export const PHOTOS_PICKER_SCOPE = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly';

export interface StoredToken {
  accessToken: string;
  expiresAt: number;
  scope: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: {
              access_token?: string;
              expires_in?: number;
              scope?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string; scope?: string }) => void;
          };
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export function getSavedClientId(): string {
  const saved = localStorage.getItem(CLIENT_ID_STORAGE_KEY)?.trim();
  if (saved) return saved;
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return envId || '';
}

export function saveClientId(clientId: string): void {
  const cleaned = clientId.trim();
  if (cleaned) {
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, cleaned);
  } else {
    localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
  }
}

export function getStoredToken(): StoredToken | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    // Give 60s buffer before expiry
    if (Date.now() > parsed.expiresAt - 60_000) {
      sessionStorage.removeItem(TOKEN_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearStoredToken(): void {
  sessionStorage.removeItem(TOKEN_SESSION_KEY);
}

export function hasScope(token: StoredToken | null, scope: string): boolean {
  if (!token) return false;
  return token.scope.split(/\s+/).includes(scope);
}

export async function requestGoogleToken(options?: {
  includePhotos?: boolean;
  prompt?: string;
}): Promise<StoredToken> {
  const clientId = getSavedClientId();
  if (!clientId) {
    throw new Error('Configure seu Google OAuth Client ID em Configurações antes de conectar.');
  }

  if (!window.google?.accounts?.oauth2) {
    throw new Error(
      'Biblioteca Google Identity Services ainda não carregou. Verifique sua conexão com a internet e recarregue a página.'
    );
  }

  const scopes = options?.includePhotos
    ? [...DRIVE_SCOPES, PHOTOS_PICKER_SCOPE]
    : [...DRIVE_SCOPES];

  return new Promise<StoredToken>((resolve, reject) => {
    const client = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: scopes.join(' '),
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || response.error || 'Falha na autenticação Google.'));
          return;
        }
        const token: StoredToken = {
          accessToken: response.access_token,
          expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000,
          scope: response.scope || scopes.join(' '),
        };
        sessionStorage.setItem(TOKEN_SESSION_KEY, JSON.stringify(token));
        resolve(token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || 'Popup de login fechado ou bloqueado pelo navegador.'));
      },
    });

    client.requestAccessToken({ prompt: options?.prompt ?? 'consent' });
  });
}

export async function fetchUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Não foi possível obter o perfil da conta Google.');
  }
  const data = (await res.json()) as { name?: string; email?: string; picture?: string };
  return {
    name: data.name || data.email || 'Usuário Google',
    email: data.email || '',
    picture: data.picture,
  };
}

export function revokeGoogleToken(accessToken: string): void {
  clearStoredToken();
  if (window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken);
  }
}
