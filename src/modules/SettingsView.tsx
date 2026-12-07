import React, { useState } from 'react';
import {
  Cloud,
  CloudOff,
  RefreshCw,
  Download,
  Upload,
  ExternalLink,
  CheckCircle2,
  Copy,
  Check,
  RotateCcw,
  Trash2,
  Palette,
  Camera,
  History,
  Loader2,
  Eraser,
} from 'lucide-react';
import { useLifeOS } from '../context/LifeOSContext';
import type { LifeOSData, SnapshotMeta, ThemeId } from '../types/lifeos';
import { formatDateTime, formatFileSize } from '../utils/helpers';

const THEMES: { id: ThemeId; name: string; desc: string; preview: [string, string, string] }[] = [
  {
    id: 'slate',
    name: 'Escuro Padrão',
    desc: 'Equilíbrio moderno em Slate & Indigo.',
    preview: ['#020617', '#0f172a', '#6366f1'],
  },
  {
    id: 'tokyo',
    name: 'Tokyo Night',
    desc: 'Azul noturno profundo com contraste refinado.',
    preview: ['#0b0e17', '#13182b', '#06b6d4'],
  },
  {
    id: 'light',
    name: 'Claro',
    desc: 'Superfícies claras e leitura limpa para o dia.',
    preview: ['#f1f5f9', '#ffffff', '#4f46e5'],
  },
];

export const SettingsView: React.FC = () => {
  const {
    data,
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
    syncState,
    connectGoogle,
    disconnectGoogle,
    syncNow,
  } = useLifeOS();

  const [inputClientId, setInputClientId] = useState(clientId);
  const [savedToast, setSavedToast] = useState(false);
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [snapshotLabel, setSnapshotLabel] = useState('');

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const handleSaveClientId = (e: React.FormEvent) => {
    e.preventDefault();
    setClientId(inputClientId);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopiedOrigin(true);
      setTimeout(() => setCopiedOrigin(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleConnect = async () => {
    setStatusMessage(null);
    if (inputClientId.trim() !== clientId) {
      setClientId(inputClientId);
    }
    try {
      await connectGoogle({ includePhotos: true });
      setStatusMessage('Conectado ao Google Drive com sucesso!');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Erro ao conectar.');
    }
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    try {
      await createSnapshot(snapshotLabel.trim() || undefined);
      setSnapshotLabel('');
      setStatusMessage(
        token
          ? 'Snapshot salvo em Meu Drive/LifeOS/backups/!'
          : 'Snapshot salvo localmente no navegador!'
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Erro ao criar snapshot.');
    }
  };

  const handleRestoreSnapshot = async (snap: SnapshotMeta) => {
    if (
      !window.confirm(
        `Restaurar o snapshot "${snap.name}"? Isso substituirá seus dados atuais (recomendamos criar um snapshot atual antes se tiver dúvidas).`
      )
    ) {
      return;
    }
    setStatusMessage(null);
    try {
      await restoreSnapshot(snap);
      setStatusMessage(`Snapshot "${snap.name}" restaurado com sucesso!`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Erro ao restaurar snapshot.');
    }
  };

  const handleDeleteSnapshot = async (snap: SnapshotMeta) => {
    if (!window.confirm(`Excluir o snapshot "${snap.name}"?`)) return;
    try {
      await deleteSnapshot(snap);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Erro ao excluir snapshot.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LifeOSData;
        if (!parsed.tasks || !parsed.habits || !parsed.notes) {
          throw new Error('Arquivo JSON não parece ser um backup válido do Life OS.');
        }
        importFullData(parsed);
        setStatusMessage('Backup importado com sucesso!');
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : 'Erro ao importar backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Google Drive & Configurações</h2>
        <p className="text-sm text-slate-400">
          Sincronize com <code className="text-indigo-300">Meu Drive/LifeOS/</code>, personalize o tema
          e gerencie seus snapshots de backup.
        </p>
      </div>

      {/* Connection Status Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                token ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-800 text-slate-400'
              }`}
            >
              {token ? <Cloud className="h-6 w-6" /> : <CloudOff className="h-6 w-6" />}
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">
                {token ? `Conectado como ${user?.name || 'Usuário Google'}` : 'Google Drive desconectado'}
              </h3>
              <p className="text-xs text-slate-400">
                {token
                  ? syncState.lastSyncedAt
                    ? `Última sincronização: ${new Date(syncState.lastSyncedAt).toLocaleString('pt-BR')}`
                    : 'Pronto para sincronizar'
                  : 'Seus dados estão salvos localmente no navegador até você conectar o Drive.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {token ? (
              <>
                <button
                  onClick={syncNow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`} />
                  Sincronizar agora
                </button>
                {syncState.folderId && (
                  <a
                    href={`https://drive.google.com/drive/folders/${syncState.folderId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Abrir pasta no Drive <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  onClick={disconnectGoogle}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  Desconectar
                </button>
              </>
            ) : (
              <button
                onClick={handleConnect}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
              >
                <Cloud className="h-4 w-4" /> Conectar Google Drive & Fotos
              </button>
            )}
          </div>
        </div>

        {(syncState.error || statusMessage) && (
          <div className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-xs text-amber-300">
            {syncState.error || statusMessage}
          </div>
        )}

        {/* OAuth Client ID Input */}
        <form onSubmit={handleSaveClientId} className="border-t border-slate-800 pt-5 space-y-3">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Google OAuth 2.0 Client ID (Web Application)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={inputClientId}
              onChange={(e) => setInputClientId(e.target.value)}
              placeholder="Ex: 1234567890-abcdefg.apps.googleusercontent.com"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              {savedToast ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : null}
              {savedToast ? 'Salvo!' : 'Salvar Client ID'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Origem JavaScript atual para autorizar no Google Cloud:</span>
            <code className="rounded bg-slate-950 px-2 py-0.5 text-indigo-300 border border-slate-800">
              {currentOrigin}
            </code>
            <button
              type="button"
              onClick={handleCopyOrigin}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
            >
              {copiedOrigin ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copiedOrigin ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </form>
      </div>

      {/* Visual Themes */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-indigo-400" />
          <h3 className="text-base font-semibold text-white">Tema Visual</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {THEMES.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {t.preview.map((hex, i) => (
                      <span
                        key={i}
                        className="h-4 w-4 rounded-full border border-slate-600"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  {active && <CheckCircle2 className="h-4 w-4 text-indigo-400" />}
                </div>
                <p className="mt-3 text-sm font-semibold text-white">{t.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">{t.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Snapshots / Backup History */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="inline-flex items-center gap-2 text-base font-semibold text-white">
              <History className="h-4 w-4 text-cyan-400" />
              Snapshots / Histórico de Backup
            </h3>
            <p className="text-xs text-slate-400">
              {token
                ? 'Pontos de restauração salvos em Meu Drive/LifeOS/backups/.'
                : 'No modo offline os snapshots ficam no navegador; ao conectar o Drive, eles são salvos em LifeOS/backups/.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshSnapshots()}
            disabled={snapshotsLoading}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${snapshotsLoading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>

        <form onSubmit={handleCreateSnapshot} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            placeholder="Rótulo opcional (ex: fechamento-mes, antes-revisao)..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={snapshotsLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            {snapshotsLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            Criar Snapshot agora
          </button>
        </form>

        <div className="space-y-2">
          {snapshots.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-400">
              Nenhum snapshot criado ainda. Crie o primeiro ponto de restauração acima.
            </p>
          ) : (
            snapshots.map((snap) => (
              <div
                key={`${snap.source}-${snap.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-xs font-medium text-white">{snap.name}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        snap.source === 'drive'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {snap.source === 'drive' ? 'Google Drive' : 'Local'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateTime(snap.createdAt)}
                    {snap.size ? ` • ${formatFileSize(snap.size)}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleRestoreSnapshot(snap)}
                    disabled={snapshotsLoading}
                    className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
                  >
                    Restaurar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSnapshot(snap)}
                    disabled={snapshotsLoading}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                    title="Excluir snapshot"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Local Backup & Reset Actions */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">Backup JSON & Reinicialização</h3>
        <p className="text-xs text-slate-400">
          Exporte ou importe todos os seus dados em JSON, comece do zero limpando os dados de exemplo, ou restaure o estado de demonstração.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Exportar Backup (.json)
          </button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800">
            <Upload className="h-4 w-4" /> Importar Backup (.json)
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            onClick={() => {
              if (
                window.confirm(
                  'Começar do zero? Isso limpará todas as tarefas, hábitos, notas, metas, diário, financeiro, currículo e fotos (mantendo apenas as categorias padrão).'
                )
              ) {
                clearAllData();
                setStatusMessage('Dados limpos com sucesso! Seu Life OS está pronto para começar do zero.');
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
          >
            <Eraser className="h-4 w-4" /> Começar do zero (limpar dados demo)
          </button>
          <button
            onClick={() => {
              if (window.confirm('Restaurar os dados de exemplo iniciais? Isso substituirá seus dados atuais.')) {
                resetDemoData();
                setStatusMessage('Dados de demonstração restaurados.');
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            <RotateCcw className="h-4 w-4" /> Restaurar Dados Demo
          </button>
        </div>
      </div>

      {/* Step-by-step Google Cloud Setup Guide */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">
          Passo a passo: Como criar seu Client ID no Google Cloud (100% gratuito)
        </h3>
        <ol className="list-decimal space-y-2.5 pl-5 text-sm text-slate-300 leading-relaxed">
          <li>
            Acesse o{' '}
            <a
              href="https://console.cloud.google.com/"
              target="_blank"
              rel="noreferrer"
              className="text-indigo-400 underline hover:text-indigo-300"
            >
              Google Cloud Console
            </a>{' '}
            e crie um novo projeto (ex: <strong>Meu Life OS</strong>).
          </li>
          <li>
            Em <strong>APIs e serviços → Biblioteca</strong>, ative as APIs:{' '}
            <strong>Google Drive API</strong> e <strong>Google Photos Picker API</strong>.
          </li>
          <li>
            Em <strong>Google Auth Platform / Tela de permissão OAuth</strong>, escolha{' '}
            <strong>Externo</strong>, preencha o nome do app e adicione o seu e-mail em{' '}
            <strong>Usuários de teste</strong> (enquanto o app ficar em modo de teste, só você acessa — perfeito para um Life OS pessoal e dispensa verificação pública do Google!).
          </li>
          <li>
            Em <strong>Credenciais → Criar credenciais → ID do cliente OAuth</strong>, escolha{' '}
            <strong>Aplicativo da Web</strong>.
          </li>
          <li>
            Em <strong>Origens JavaScript autorizadas</strong>, adicione:{' '}
            <code className="text-indigo-300">http://localhost:5173</code> (para testes locais) e a URL do
            seu GitHub Pages (ex: <code className="text-indigo-300">https://SEU-USUARIO.github.io</code>).
          </li>
          <li>
            Copie o <strong>Client ID</strong> gerado, cole no campo acima, salve e clique em{' '}
            <strong>Conectar Google Drive & Fotos</strong>.
          </li>
        </ol>
      </div>
    </div>
  );
};
