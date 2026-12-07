import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { Modal } from './Modal';

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  categories: string[];
  onCreate: (name: string) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
  title = 'Gerenciar Categorias',
  subtitle,
  placeholder = 'Nova categoria...',
  categories,
  onCreate,
  onRename,
  onDelete,
}) => {
  const [newName, setNewName] = useState('');
  const [editingOriginal, setEditingOriginal] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    if (categories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) return;
    onCreate(cleaned);
    setNewName('');
  };

  const startEdit = (cat: string) => {
    setEditingOriginal(cat);
    setEditingValue(cat);
  };

  const cancelEdit = () => {
    setEditingOriginal(null);
    setEditingValue('');
  };

  const confirmEdit = () => {
    if (!editingOriginal) return;
    const cleaned = editingValue.trim();
    if (!cleaned || cleaned === editingOriginal) {
      cancelEdit();
      return;
    }
    if (
      categories.some(
        (c) => c !== editingOriginal && c.toLowerCase() === cleaned.toLowerCase()
      )
    ) {
      return;
    }
    onRename(editingOriginal, cleaned);
    cancelEdit();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <div className="space-y-4">
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={placeholder}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition"
          >
            <Plus className="h-4 w-4" /> Adicionar
          </button>
        </form>

        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {categories.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
              Nenhuma categoria cadastrada.
            </p>
          ) : (
            categories.map((cat) => {
              const isEditing = editingOriginal === cat;
              return (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2"
                >
                  {isEditing ? (
                    <>
                      <input
                        type="text"
                        autoFocus
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            confirmEdit();
                          } else if (e.key === 'Escape') {
                            cancelEdit();
                          }
                        }}
                        className="flex-1 rounded-lg border border-indigo-500 bg-slate-900 px-2.5 py-1 text-xs text-white outline-none"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={confirmEdit}
                          className="rounded-lg p-1 text-emerald-400 hover:bg-slate-800"
                          title="Salvar"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
                          title="Cancelar"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="truncate text-sm text-slate-200">{cat}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-indigo-300"
                          title="Editar categoria"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(cat)}
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Remover categoria"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};
