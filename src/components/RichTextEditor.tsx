import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Link2,
  Palette,
  Highlighter,
  RemoveFormatting,
  Paperclip,
  Check,
  X,
} from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  onAttachFiles?: (files: FileList) => void;
  attachLabel?: string;
}

const TEXT_COLORS = [
  '#f8fafc',
  '#94a3b8',
  '#818cf8',
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#c084fc',
];

const HIGHLIGHT_COLORS = [
  'transparent',
  '#312e81',
  '#164e63',
  '#064e3b',
  '#78350f',
  '#881337',
  '#581c87',
];

const FONTS = [
  { label: 'Padrão (Sans)', value: 'Inter, system-ui, sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Monospace', value: 'Courier New, monospace' },
];

const SIZES = [
  { label: 'Pequeno', value: '2' },
  { label: 'Normal', value: '3' },
  { label: 'Médio', value: '4' },
  { label: 'Grande', value: '5' },
  { label: 'Título', value: '6' },
];

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'Escreva aqui...',
  minHeightClass = 'min-h-[160px]',
  onAttachFiles,
  attachLabel = 'Anexar',
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastHtmlRef = useRef<string>(value);

  const [showColorMenu, setShowColorMenu] = useState(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState(false);
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkText, setLinkText] = useState('');

  // Sync external value changes (e.g. switching tasks or resetting after adding a history item)
  useEffect(() => {
    if (editorRef.current && value !== lastHtmlRef.current) {
      editorRef.current.innerHTML = value || '';
      lastHtmlRef.current = value;
    }
  }, [value]);

  // Initial mount content
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = value || '';
      lastHtmlRef.current = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emitChange = () => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    lastHtmlRef.current = html;
    onChange(html);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const exec = (command: string, commandValue?: string) => {
    restoreSelection();
    document.execCommand(command, false, commandValue);
    emitChange();
    saveSelection();
  };

  const openLinkBar = () => {
    saveSelection();
    const selectedText = savedRangeRef.current?.toString() || '';
    setLinkText(selectedText);
    setLinkUrl('https://');
    setShowColorMenu(false);
    setShowHighlightMenu(false);
    setShowLinkBar((prev) => !prev);
  };

  const insertLink = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl || rawUrl === 'https://') {
      setShowLinkBar(false);
      return;
    }
    const finalUrl = /^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('mailto:') ? rawUrl : `https://${rawUrl}`;
    const display = linkText.trim() || finalUrl;

    restoreSelection();
    const safeHtml = `<a href="${finalUrl.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${display
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</a>&nbsp;`;
    document.execCommand('insertHTML', false, safeHtml);
    emitChange();
    setShowLinkBar(false);
  };

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-950 overflow-hidden focus-within:border-indigo-500 transition">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 bg-slate-900/90 px-2.5 py-2">
        {/* Font Family */}
        <select
          aria-label="Fonte"
          defaultValue=""
          onMouseDown={saveSelection}
          onChange={(e) => {
            if (e.target.value) exec('fontName', e.target.value);
            e.target.value = '';
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 outline-none"
          title="Tipo de fonte"
        >
          <option value="" disabled>
            Fonte
          </option>
          {FONTS.map((f) => (
            <option key={f.label} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>

        {/* Font Size */}
        <select
          aria-label="Tamanho da fonte"
          defaultValue=""
          onMouseDown={saveSelection}
          onChange={(e) => {
            if (e.target.value) exec('fontSize', e.target.value);
            e.target.value = '';
          }}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 outline-none"
          title="Tamanho da fonte"
        >
          <option value="" disabled>
            Tamanho
          </option>
          {SIZES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <span className="mx-1 h-4 w-px bg-slate-800" />

        {/* Basic formatting */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('bold');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Negrito (Ctrl+B)"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('italic');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Itálico (Ctrl+I)"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('underline');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Sublinhado (Ctrl+U)"
        >
          <Underline className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('strikeThrough');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Tachado"
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-slate-800" />

        {/* Text Color */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
              setShowHighlightMenu(false);
              setShowColorMenu((p) => !p);
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Cor do texto"
          >
            <Palette className="h-3.5 w-3.5" />
          </button>
          {showColorMenu && (
            <div className="absolute left-0 top-full z-20 mt-1 flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    exec('foreColor', c);
                    setShowColorMenu(false);
                  }}
                  className="h-5 w-5 rounded-full border border-slate-600 hover:scale-110 transition"
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
              <input
                type="color"
                aria-label="Cor personalizada"
                onChange={(e) => {
                  exec('foreColor', e.target.value);
                  setShowColorMenu(false);
                }}
                className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                title="Escolher outra cor"
              />
            </div>
          )}
        </div>

        {/* Highlight Color */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
              setShowColorMenu(false);
              setShowHighlightMenu((p) => !p);
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Cor de fundo / marca-texto"
          >
            <Highlighter className="h-3.5 w-3.5" />
          </button>
          {showHighlightMenu && (
            <div className="absolute left-0 top-full z-20 mt-1 flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    exec('hiliteColor', c);
                    setShowHighlightMenu(false);
                  }}
                  className="h-5 w-5 rounded-md border border-slate-600 hover:scale-110 transition"
                  style={{ backgroundColor: c === 'transparent' ? '#0f172a' : c }}
                  title={c === 'transparent' ? 'Sem destaque' : c}
                />
              ))}
            </div>
          )}
        </div>

        <span className="mx-1 h-4 w-px bg-slate-800" />

        {/* Lists */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertUnorderedList');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Lista com marcadores"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertOrderedList');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Lista numerada"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        {/* Hyperlink */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            openLinkBar();
          }}
          className={`rounded-lg p-1.5 transition ${
            showLinkBar
              ? 'bg-indigo-600 text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
          title="Inserir hiperlink"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>

        {/* Clear formatting */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec('removeFormat');
          }}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          title="Limpar formatação"
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </button>

        {/* Optional Attach Files button */}
        {onAttachFiles && (
          <>
            <span className="mx-1 h-4 w-px bg-slate-800" />
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800">
              <Paperclip className="h-3.5 w-3.5 text-indigo-400" />
              <span>{attachLabel}</span>
              <input
                type="file"
                multiple
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onAttachFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />
            </label>
          </>
        )}
      </div>

      {/* Inline Hyperlink Bar */}
      {showLinkBar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-slate-900/60 px-3 py-2">
          <input
            type="text"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder="Texto do link (opcional)"
            className="w-44 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white outline-none focus:border-indigo-500"
          />
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                insertLink();
              }
            }}
            placeholder="https://exemplo.com"
            className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={insertLink}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Check className="h-3.5 w-3.5" /> Inserir
          </button>
          <button
            type="button"
            onClick={() => setShowLinkBar(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Editable Content Area */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        onBlur={saveSelection}
        className={`rich-content ${minHeightClass} w-full p-3.5 text-sm leading-relaxed text-slate-100 outline-none`}
      />
    </div>
  );
};
