/**
 * Google Photos Picker API client (v1)
 * Replaces the deprecated photoslibrary.readonly scope with user-approved photo picking.
 */

const PICKER_API = 'https://photospicker.googleapis.com/v1';

export interface PickerSession {
  id: string;
  pickerUri: string;
  mediaItemsSet?: boolean;
  pollingConfig?: {
    pollInterval?: string;
    timeoutIn?: string;
  };
}

export interface PickedMediaItem {
  id: string;
  createTime?: string;
  type?: 'PHOTO' | 'VIDEO';
  mediaFile?: {
    baseUrl: string;
    mimeType?: string;
    filename?: string;
  };
}

async function pickerFetch(accessToken: string, url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Photos Picker API (${res.status}): ${text || res.statusText}`);
  }
  return res;
}

export async function createPickerSession(accessToken: string): Promise<PickerSession> {
  const res = await pickerFetch(accessToken, `${PICKER_API}/sessions`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return (await res.json()) as PickerSession;
}

export async function getPickerSession(accessToken: string, sessionId: string): Promise<PickerSession> {
  const res = await pickerFetch(accessToken, `${PICKER_API}/sessions/${sessionId}`);
  return (await res.json()) as PickerSession;
}

export async function listPickedMediaItems(
  accessToken: string,
  sessionId: string
): Promise<PickedMediaItem[]> {
  const res = await pickerFetch(
    accessToken,
    `${PICKER_API}/mediaItems?sessionId=${encodeURIComponent(sessionId)}&pageSize=50`
  );
  const data = (await res.json()) as { mediaItems?: PickedMediaItem[] };
  return data.mediaItems || [];
}

export async function downloadPickedPhotoBlob(accessToken: string, baseUrl: string): Promise<Blob> {
  const res = await fetch(`${baseUrl}=w1600-h1600`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Não foi possível baixar a imagem selecionada do Google Fotos.');
  }
  return res.blob();
}
