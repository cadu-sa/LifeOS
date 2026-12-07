import type { DataSectionKey, LifeOSData } from '../types/lifeos';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const LIFEOS_ROOT_FOLDER = 'LifeOS';
export const LIFEOS_PHOTOS_SUBFOLDER = 'photos';
export const LIFEOS_ATTACHMENTS_SUBFOLDER = 'attachments';
export const LIFEOS_BACKUPS_SUBFOLDER = 'backups';

export const SECTION_FILES: Record<DataSectionKey, string> = {
  tasks: 'tasks.json',
  habits: 'habits.json',
  notes: 'notes.json',
  goals: 'goals.json',
  journal: 'journal.json',
  finances: 'finances.json',
  people: 'people.json',
  media: 'media.json',
  timeline: 'timeline.json',
  career: 'career.json',
  photos: 'photos.json',
};

interface DriveFileEntry {
  id: string;
  name: string;
  modifiedTime?: string;
}

async function driveFetch(accessToken: string, url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Drive API (${res.status}): ${text || res.statusText}`);
  }
  return res;
}

export async function ensureFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const parentClause = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = `mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false${parentClause}`;
  const searchUrl = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;

  const searchRes = await driveFetch(accessToken, searchUrl);
  const searchData = (await searchRes.json()) as { files?: DriveFileEntry[] };

  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await driveFetch(accessToken, `${DRIVE_API}/files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listFilesInFolder(
  accessToken: string,
  folderId: string
): Promise<Record<string, DriveFileEntry>> {
  const q = `'${folderId}' in parents and trashed=false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=100`;
  const res = await driveFetch(accessToken, url);
  const data = (await res.json()) as { files?: DriveFileEntry[] };
  const map: Record<string, DriveFileEntry> = {};
  for (const file of data.files || []) {
    map[file.name] = file;
  }
  return map;
}

export async function readJsonFile<T>(accessToken: string, fileId: string): Promise<T> {
  const res = await driveFetch(accessToken, `${DRIVE_API}/files/${fileId}?alt=media`);
  return (await res.json()) as T;
}

export async function upsertJsonFile(
  accessToken: string,
  folderId: string,
  fileName: string,
  data: unknown,
  existingFileId?: string
): Promise<string> {
  const jsonContent = JSON.stringify(data, null, 2);

  if (existingFileId) {
    await driveFetch(accessToken, `${DRIVE_UPLOAD_API}/files/${existingFileId}?uploadType=media`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: jsonContent,
    });
    return existingFileId;
  }

  const boundary = 'lifeos_boundary_' + Date.now();
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType: 'application/json',
  });

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(accessToken, `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const created = (await res.json()) as { id: string };
  return created.id;
}

export async function uploadImageToDrive(
  accessToken: string,
  rootFolderId: string,
  fileName: string,
  blob: Blob
): Promise<{ fileId: string }> {
  const photosFolderId = await ensureFolder(accessToken, LIFEOS_PHOTOS_SUBFOLDER, rootFolderId);

  const metadata = {
    name: fileName,
    parents: [photosFolderId],
    mimeType: blob.type || 'image/jpeg',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const res = await driveFetch(accessToken, `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    body: form,
  });
  const data = (await res.json()) as { id: string };
  return { fileId: data.id };
}

export async function uploadAttachmentToDrive(
  accessToken: string,
  rootFolderId: string,
  fileName: string,
  blob: Blob
): Promise<{ fileId: string }> {
  const attachmentsFolderId = await ensureFolder(accessToken, LIFEOS_ATTACHMENTS_SUBFOLDER, rootFolderId);

  const metadata = {
    name: fileName,
    parents: [attachmentsFolderId],
    mimeType: blob.type || 'application/octet-stream',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const res = await driveFetch(accessToken, `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    body: form,
  });
  const data = (await res.json()) as { id: string };
  return { fileId: data.id };
}

export async function fetchDriveImageObjectUrl(accessToken: string, fileId: string): Promise<string> {
  const res = await driveFetch(accessToken, `${DRIVE_API}/files/${fileId}?alt=media`);
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadDriveFileBlob(accessToken: string, fileId: string): Promise<Blob> {
  const res = await driveFetch(accessToken, `${DRIVE_API}/files/${fileId}?alt=media`);
  return res.blob();
}

export interface DriveSnapshotFile {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
}

export async function createDriveSnapshot(
  accessToken: string,
  rootFolderId: string,
  data: LifeOSData,
  label?: string
): Promise<DriveSnapshotFile> {
  const backupsFolderId = await ensureFolder(accessToken, LIFEOS_BACKUPS_SUBFOLDER, rootFolderId);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const safeLabel = label
    ? '-' +
      label
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 30)
    : '';
  const fileName = `snapshot-${stamp}${safeLabel}.json`;

  const fileId = await upsertJsonFile(accessToken, backupsFolderId, fileName, {
    exportedAt: new Date().toISOString(),
    label: label || 'Snapshot manual',
    data,
  });

  return {
    id: fileId,
    name: fileName,
    modifiedTime: new Date().toISOString(),
  };
}

export async function listDriveSnapshots(
  accessToken: string,
  rootFolderId: string
): Promise<DriveSnapshotFile[]> {
  const backupsFolderId = await ensureFolder(accessToken, LIFEOS_BACKUPS_SUBFOLDER, rootFolderId);
  const q = `'${backupsFolderId}' in parents and trashed=false and mimeType='application/json'`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=30`;
  const res = await driveFetch(accessToken, url);
  const payload = (await res.json()) as { files?: DriveSnapshotFile[] };
  return payload.files || [];
}

export async function readDriveSnapshot(
  accessToken: string,
  fileId: string
): Promise<LifeOSData> {
  const raw = await readJsonFile<{ data?: LifeOSData } & Partial<LifeOSData>>(accessToken, fileId);
  if (raw && raw.data && typeof raw.data === 'object') {
    return raw.data;
  }
  return raw as LifeOSData;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await driveFetch(accessToken, `${DRIVE_API}/files/${fileId}`, {
    method: 'DELETE',
  });
}

export async function pullLifeOSFromDrive(
  accessToken: string,
  fallbackData: LifeOSData
): Promise<{ folderId: string; fileIds: Partial<Record<DataSectionKey, string>>; data: LifeOSData; hadRemoteData: boolean }> {
  const folderId = await ensureFolder(accessToken, LIFEOS_ROOT_FOLDER);
  const existingFiles = await listFilesInFolder(accessToken, folderId);

  const fileIds: Partial<Record<DataSectionKey, string>> = {};
  const merged: LifeOSData = { ...fallbackData };
  let hadRemoteData = false;

  const sections = Object.keys(SECTION_FILES) as DataSectionKey[];
  await Promise.all(
    sections.map(async (section) => {
      const fileName = SECTION_FILES[section];
      const entry = existingFiles[fileName];
      if (entry) {
        hadRemoteData = true;
        fileIds[section] = entry.id;
        try {
          const remoteSection = await readJsonFile<LifeOSData[typeof section]>(accessToken, entry.id);
          if (remoteSection && typeof remoteSection === 'object') {
            (merged as Record<DataSectionKey, unknown>)[section] = remoteSection;
          }
        } catch (err) {
          console.warn(`Falha ao ler ${fileName} do Drive:`, err);
        }
      }
    })
  );

  // If folder is brand new (no files yet), initialize Drive with current local data
  if (!hadRemoteData) {
    for (const section of sections) {
      const id = await upsertJsonFile(accessToken, folderId, SECTION_FILES[section], merged[section]);
      fileIds[section] = id;
    }
  }

  return { folderId, fileIds, data: merged, hadRemoteData };
}
