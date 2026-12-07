import React, { useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Trash2,
  Loader2,
  X,
  Link2,
  Sparkles,
  AlertCircle,
  Tags,
} from 'lucide-react';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { useLifeOS } from '../context/LifeOSContext';
import { fetchDriveImageObjectUrl, uploadImageToDrive } from '../services/googleDrive';
import {
  createPickerSession,
  downloadPickedPhotoBlob,
  getPickerSession,
  listPickedMediaItems,
} from '../services/googlePhotos';
import type { PhotoItem } from '../types/lifeos';
import { formatFullDate, todayISO, uid } from '../utils/helpers';

export const PhotosView: React.FC = () => {
  const { data, updateSection, token, syncState, hasPhotosPermission, connectGoogle } = useLifeOS();

  const [selectedAlbum, setSelectedAlbum] = useState<string>('Todas');
  const [albumManagerOpen, setAlbumManagerOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [showUrlForm, setShowUrlForm] = useState(false);

  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolvedDriveUrls, setResolvedDriveUrls] = useState<Record<string, string>>({});
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoItem | null>(null);

  // Load private Drive photos as Object URLs when connected
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const driveItems = data.photos.items.filter(
      (p) => p.driveFileId && !resolvedDriveUrls[p.driveFileId]
    );
    if (driveItems.length === 0) return;

    driveItems.forEach(async (item) => {
      if (!item.driveFileId) return;
      try {
        const objUrl = await fetchDriveImageObjectUrl(token.accessToken, item.driveFileId);
        if (!cancelled) {
          setResolvedDriveUrls((prev) => ({ ...prev, [item.driveFileId!]: objUrl }));
        }
      } catch (err) {
        console.warn('Erro ao carregar imagem do Drive:', err);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [data.photos.items, token, resolvedDriveUrls]);

  const filteredPhotos = data.photos.items.filter((p) =>
    selectedAlbum === 'Todas' ? true : p.album === selectedAlbum
  );

  const getPhotoSrc = (photo: PhotoItem): string | undefined => {
    if (photo.driveFileId && resolvedDriveUrls[photo.driveFileId]) {
      return resolvedDriveUrls[photo.driveFileId];
    }
    return photo.imageUrl;
  };

  const handleCreateAlbum = (name: string) => {
    updateSection('photos', (prev) => ({
      ...prev,
      albums: [...prev.albums, name],
    }));
  };

  const handleRenameAlbum = (oldName: string, newName: string) => {
    updateSection('photos', (prev) => ({
      ...prev,
      albums: prev.albums.map((a) => (a === oldName ? newName : a)),
      items: prev.items.map((p) => (p.album === oldName ? { ...p, album: newName } : p)),
    }));
    if (selectedAlbum === oldName) setSelectedAlbum(newName);
  };

  const handleDeleteAlbum = (name: string) => {
    updateSection('photos', (prev) => ({
      ...prev,
      albums: prev.albums.filter((a) => a !== name),
    }));
    if (selectedAlbum === name) setSelectedAlbum('Todas');
  };

  const handleLocalUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setBusyMessage('Enviando foto...');

    try {
      const targetAlbum = selectedAlbum === 'Todas' ? data.photos.albums[0] || 'Favoritas' : selectedAlbum;
      const added: PhotoItem[] = [];

      for (const file of Array.from(files)) {
        if (token && syncState.folderId) {
          const { fileId } = await uploadImageToDrive(
            token.accessToken,
            syncState.folderId,
            `${Date.now()}-${file.name}`,
            file
          );
          const localPreview = URL.createObjectURL(file);
          setResolvedDriveUrls((prev) => ({ ...prev, [fileId]: localPreview }));
          added.push({
            id: uid('photo'),
            title: file.name.replace(/\.[^.]+$/, ''),
            album: targetAlbum,
            date: todayISO(),
            source: 'drive-upload',
            driveFileId: fileId,
            createdAt: new Date().toISOString(),
          });
        } else {
          // Local fallback: convert to compressed data URL
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
            reader.readAsDataURL(file);
          });
          added.push({
            id: uid('photo'),
            title: file.name.replace(/\.[^.]+$/, ''),
            album: targetAlbum,
            date: todayISO(),
            source: 'drive-upload',
            imageUrl: dataUrl,
            createdAt: new Date().toISOString(),
          });
        }
      }

      updateSection('photos', (prev) => ({
        ...prev,
        items: [...added, ...prev.items],
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar foto.');
    } finally {
      setBusyMessage(null);
      e.target.value = '';
    }
  };

  const handleImportFromGooglePhotos = async () => {
    setErrorMsg(null);
    try {
      let activeToken = token;
      if (!activeToken || !hasPhotosPermission) {
        setBusyMessage('Solicitando permissão do Google Fotos Picker...');
        await connectGoogle({ includePhotos: true });
        setBusyMessage(null);
        setErrorMsg('Permissão concedida! Clique novamente em "Importar do Google Fotos" para abrir o seletor.');
        return;
      }

      setBusyMessage('Abrindo seletor do Google Fotos...');
      const session = await createPickerSession(activeToken.accessToken);

      const popup = window.open(session.pickerUri, 'google_photos_picker', 'width=960,height=720');
      if (!popup) {
        setErrorMsg('Popup bloqueado pelo navegador. Permita popups para abrir o Google Fotos.');
        setBusyMessage(null);
        return;
      }

      setBusyMessage('Selecione as fotos na janela do Google Fotos e clique em Concluído...');

      // Poll until mediaItemsSet === true or timeout (3 min)
      const deadline = Date.now() + 180_000;
      let ready = false;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 2500));
        const status = await getPickerSession(activeToken.accessToken, session.id);
        if (status.mediaItemsSet) {
          ready = true;
          break;
        }
        if (popup.closed) {
          // Check one last time
          const lastCheck = await getPickerSession(activeToken.accessToken, session.id);
          if (lastCheck.mediaItemsSet) ready = true;
          break;
        }
      }

      if (!ready) {
        setBusyMessage(null);
        return;
      }

      setBusyMessage('Importando fotos selecionadas para LifeOS/photos no seu Google Drive...');
      const picked = await listPickedMediaItems(activeToken.accessToken, session.id);
      const targetAlbum = selectedAlbum === 'Todas' ? data.photos.albums[0] || 'Favoritas' : selectedAlbum;
      const imported: PhotoItem[] = [];

      for (const item of picked) {
        if (!item.mediaFile?.baseUrl) continue;
        const blob = await downloadPickedPhotoBlob(activeToken.accessToken, item.mediaFile.baseUrl);
        const filename = item.mediaFile.filename || `gphoto-${item.id}.jpg`;

        if (syncState.folderId) {
          const { fileId } = await uploadImageToDrive(
            activeToken.accessToken,
            syncState.folderId,
            filename,
            blob
          );
          const localUrl = URL.createObjectURL(blob);
          setResolvedDriveUrls((prev) => ({ ...prev, [fileId]: localUrl }));
          imported.push({
            id: uid('photo'),
            title: filename.replace(/\.[^.]+$/, ''),
            album: targetAlbum,
            date: item.createTime ? item.createTime.slice(0, 10) : todayISO(),
            source: 'google-photos',
            driveFileId: fileId,
            googlePhotosId: item.id,
            createdAt: new Date().toISOString(),
          });
        }
      }

      if (imported.length > 0) {
        updateSection('photos', (prev) => ({
          ...prev,
          items: [...imported, ...prev.items],
        }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao importar do Google Fotos.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleAddByUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    const targetAlbum = selectedAlbum === 'Todas' ? data.photos.albums[0] || 'Favoritas' : selectedAlbum;
    updateSection('photos', (prev) => ({
      ...prev,
      items: [
        {
          id: uid('photo'),
          title: urlTitle.trim() || 'Memória',
          album: targetAlbum,
          date: todayISO(),
          source: 'url',
          imageUrl: urlInput.trim(),
          createdAt: new Date().toISOString(),
        },
        ...prev.items,
      ],
    }));
    setUrlInput('');
    setUrlTitle('');
    setShowUrlForm(false);
  };

  const deletePhoto = (id: string) => {
    updateSection('photos', (prev) => ({
      ...prev,
      items: prev.items.filter((p) => p.id !== id),
    }));
    if (lightboxPhoto?.id === id) setLightboxPhoto(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Fotos & Memórias</h2>
          <p className="text-sm text-slate-400">
            Importe fotos do Google Fotos (Picker API) ou faça upload direto para{' '}
            <code className="text-indigo-300">LifeOS/photos/</code> no seu Google Drive.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleImportFromGooglePhotos}
            disabled={Boolean(busyMessage)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:opacity-95 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" /> Importar do Google Fotos
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800">
            <Upload className="h-4 w-4" /> Upload Foto
            <input type="file" accept="image/*" multiple onChange={handleLocalUpload} className="hidden" />
          </label>

          <button
            onClick={() => setShowUrlForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Link2 className="h-4 w-4" /> URL
          </button>
        </div>
      </div>

      {busyMessage && (
        <div className="flex items-center gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>{busyMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {showUrlForm && (
        <form
          onSubmit={handleAddByUrl}
          className="flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
        >
          <input
            type="text"
            value={urlTitle}
            onChange={(e) => setUrlTitle(e.target.value)}
            placeholder="Título da foto"
            className="w-48 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://... (link direto da imagem)"
            className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Adicionar
          </button>
        </form>
      )}

      {/* Albums Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSelectedAlbum('Todas')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            selectedAlbum === 'Todas'
              ? 'bg-white text-slate-950'
              : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
          }`}
        >
          Todas ({data.photos.items.length})
        </button>
        {data.photos.albums.map((album) => {
          const count = data.photos.items.filter((p) => p.album === album).length;
          return (
            <button
              key={album}
              onClick={() => setSelectedAlbum(album)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedAlbum === album
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {album} ({count})
            </button>
          );
        })}
        <button
          onClick={() => setAlbumManagerOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white ml-1"
        >
          <Tags className="h-3.5 w-3.5" /> Gerenciar Álbuns
        </button>
      </div>

      {/* Gallery Grid */}
      {filteredPhotos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center space-y-3">
          <ImageIcon className="mx-auto h-10 w-10 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">Nenhuma foto neste álbum ainda</p>
          <p className="mx-auto max-w-md text-xs text-slate-400">
            Use <strong>Importar do Google Fotos</strong> para escolher memórias diretamente da sua conta
            Google (salvas automaticamente em <code className="text-indigo-300">LifeOS/photos/</code> no
            Drive) ou faça upload de uma imagem local.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredPhotos.map((photo) => {
            const src = getPhotoSrc(photo);
            return (
              <div
                key={photo.id}
                className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70"
              >
                <button
                  onClick={() => setLightboxPhoto(photo)}
                  className="block aspect-square w-full overflow-hidden bg-slate-950"
                >
                  {src ? (
                    <img
                      src={src}
                      alt={photo.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-slate-500 p-4 text-center">
                      <ImageIcon className="h-6 w-6" />
                      <span>{token ? 'Carregando do Drive...' : 'Conecte o Drive para ver'}</span>
                    </div>
                  )}
                </button>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">{photo.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {photo.album} • {formatFullDate(photo.date)}
                    </p>
                  </div>
                  <button
                    onClick={() => deletePhoto(photo.id)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                    title="Remover da galeria"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setLightboxPhoto(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            {getPhotoSrc(lightboxPhoto) && (
              <img
                src={getPhotoSrc(lightboxPhoto)}
                alt={lightboxPhoto.title}
                className="max-h-[75vh] w-full object-contain bg-black"
              />
            )}
            <div className="flex items-center justify-between p-4">
              <div>
                <h4 className="text-sm font-semibold text-white">{lightboxPhoto.title}</h4>
                <p className="text-xs text-slate-400">
                  {lightboxPhoto.album} • {formatFullDate(lightboxPhoto.date)}
                </p>
              </div>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-[11px] text-slate-300">
                {lightboxPhoto.source === 'google-photos'
                  ? 'Google Fotos → Drive'
                  : lightboxPhoto.source === 'drive-upload'
                  ? 'Google Drive'
                  : 'URL'}
              </span>
            </div>
          </div>
        </div>
      )}
      <CategoryManagerModal
        isOpen={albumManagerOpen}
        onClose={() => setAlbumManagerOpen(false)}
        title="Álbuns / Categorias de Fotos"
        subtitle="Crie, renomeie ou remova álbuns da sua galeria."
        placeholder="Ex: Eventos, Projetos, Pets..."
        categories={data.photos.albums}
        onCreate={handleCreateAlbum}
        onRename={handleRenameAlbum}
        onDelete={handleDeleteAlbum}
      />
    </div>
  );
};
