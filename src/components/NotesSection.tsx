import React, { useState, useEffect } from 'react';
import { NoteItem } from '../types';
import { Trash2, Plus, Sparkles, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { User } from 'firebase/auth';

const PASTEL_COLORS = [
  { name: 'Slate', value: 'slate' },
  { name: 'Amber', value: 'amber' },
  { name: 'Blue', value: 'blue' },
  { name: 'Emerald', value: 'emerald' },
  { name: 'Rose', value: 'rose' },
];

const getNoteStyle = (colorName: string) => {
  switch (colorName) {
    case 'amber':
      return 'bg-amber-50/80 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-900/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100/40';
    case 'blue':
      return 'bg-blue-50/80 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-900/40 text-blue-900 dark:text-blue-200 hover:bg-blue-100/40';
    case 'emerald':
      return 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/40';
    case 'rose':
      return 'bg-rose-50/80 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40 text-rose-900 dark:text-rose-200 hover:bg-rose-100/40';
    default:
      return 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100/40';
  }
};

const SUGGESTED_TIPS = [
  'Mulai hari dengan tugas tersulit (Eat the Frog).',
  'Lakukan peregangan 5 menit setiap 45 menit belajar.',
  'Sholat tepat waktu melatih kedisiplinan hidup.',
  'Tidur malam yang cukup (7-8 jam) adalah kunci produktivitas.',
  'Batasi distraksi gawai saat mengerjakan tugas kuliah.'
];

interface NotesSectionProps {
  user?: User | null;
  token?: string | null;
}

export default function NotesSection({ user, token }: NotesSectionProps) {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [newContent, setNewContent] = useState('');
  const [selectedColor, setSelectedColor] = useState('slate');
  const [randomTip, setRandomTip] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // States for exporting Google Doc & PDF rekap
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedDocUrl, setExportedDocUrl] = useState<string | null>(null);
  const [exportedPdfUrl, setExportedPdfUrl] = useState<string | null>(null);

  const handleExportToDocs = async () => {
    if (!token) {
      setExportError('Silakan hubungkan akun Google Anda terlebih dahulu di bagian atas jadwal dlu.');
      return;
    }
    if (notes.length === 0) {
      setExportError('Belum ada catatan kuliah untuk diekspor. Silakan ketik beberapa catatan terlebih dahulu!');
      return;
    }

    setExportLoading(true);
    setExportError(null);
    setExportedDocUrl(null);
    setExportedPdfUrl(null);

    try {
      const todayDate = new Date();
      const documentTitle = `Catatan Kuliah LUMINAPLANNER - ${todayDate.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      })}`;

      // 1. Create a Google Doc
      const createResponse = await fetch('https://docs.googleapis.com/v1/documents', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: documentTitle,
        }),
      });

      if (!createResponse.ok) {
        throw new Error('Gagal membuat file Google Docs baru.');
      }

      const docInfo = await createResponse.json();
      const documentId = docInfo.documentId;

      // 2. Format content & Build requests
      let docText = "";
      const ranges: { startIndex: number; endIndex: number; type: string; color?: string }[] = [];
      let docLength = 1; // 1-based start index in Google Docs

      const addText = (text: string, type: string, color?: string) => {
        const start = docLength;
        docText += text;
        docLength += text.length;
        ranges.push({
          startIndex: start,
          endIndex: docLength,
          type,
          color,
        });
      };

      // Header Brand
      addText("LUMINAPLANNER — REKAP CATATAN KULIAH RESMI\n", 'brand');
      addText(`Dibuat otomatis pada: ${todayDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} WIB\n`, 'meta');
      addText(`Total Catatan Kuliah: ${notes.length} item aktif\n\n`, 'meta');
      addText("========================================================================\n\n", 'divider');

      // Notes iteration in chronological order (newest first as in listings)
      notes.forEach((note, index) => {
        const itemNumber = index + 1;
        addText(`[ITEM ${itemNumber}] Catatan Tanggal: ${formatDate(note.createdAt)}\n`, 'noteHeader');
        addText(`Label Kategori: ${note.color.toUpperCase()}\n`, 'noteColor', note.color);
        addText("------------------------------------------------------------------------\n", 'divider_sub');
        addText(`${note.content}\n\n`, 'noteBody');
        
        if (index < notes.length - 1) {
          addText("========================================================================\n\n", 'divider');
        }
      });

      // Assemble requests
      const requests: any[] = [
        {
          insertText: {
            text: docText,
            location: { index: 1 },
          },
        },
      ];

      // Formulate styles to match ranges
      ranges.forEach((range) => {
        let textStyle: any = {
          fontFamily: 'Arial',
        };

        if (range.type === 'brand') {
          textStyle = {
            ...textStyle,
            bold: true,
            fontSize: { size: 16, unit: 'PT' },
            foregroundColor: {
              color: { rgbColor: { red: 0.05, green: 0.45, blue: 0.3 } }, // Deep Emerald green
            },
          };
        } else if (range.type === 'meta') {
          textStyle = {
            ...textStyle,
            italic: true,
            fontSize: { size: 10, unit: 'PT' },
            foregroundColor: {
              color: { rgbColor: { red: 0.45, green: 0.45, blue: 0.45 } },
            },
          };
        } else if (range.type === 'divider' || range.type === 'divider_sub') {
          textStyle = {
            ...textStyle,
            fontSize: { size: 9, unit: 'PT' },
            foregroundColor: {
              color: { rgbColor: { red: 0.7, green: 0.7, blue: 0.7 } },
            },
          };
        } else if (range.type === 'noteHeader') {
          textStyle = {
            ...textStyle,
            bold: true,
            fontSize: { size: 12, unit: 'PT' },
            foregroundColor: {
              color: { rgbColor: { red: 0.1, green: 0.25, blue: 0.5 } }, // Indigo Blue for visual rhythm
            },
          };
        } else if (range.type === 'noteColor') {
          let rgb = { red: 0.3, green: 0.3, blue: 0.3 };
          if (range.color === 'amber') rgb = { red: 0.75, green: 0.45, blue: 0.0 };
          if (range.color === 'blue') rgb = { red: 0.1, green: 0.4, blue: 0.85 };
          if (range.color === 'emerald') rgb = { red: 0.05, green: 0.55, blue: 0.35 };
          if (range.color === 'rose') rgb = { red: 0.85, green: 0.15, blue: 0.35 };

          textStyle = {
            ...textStyle,
            bold: true,
            fontSize: { size: 9, unit: 'PT' },
            foregroundColor: {
              color: { rgbColor: rgb },
            },
          };
        } else if (range.type === 'noteBody') {
          textStyle = {
            ...textStyle,
            fontSize: { size: 11, unit: 'PT' },
            foregroundColor: {
              color: { rgbColor: { red: 0.1, green: 0.1, blue: 0.1 } },
            },
          };
        }

        requests.push({
          updateTextStyle: {
            textStyle,
            range: {
              startIndex: range.startIndex,
              endIndex: range.endIndex,
            },
            fields: 'bold,italic,fontSize,foregroundColor,fontFamily',
          },
        });
      });

      // 3. Update the Doc content and styles
      const updateResponse = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests,
        }),
      });

      if (!updateResponse.ok) {
        throw new Error('Gagal memformat dokumen rekap catatan.');
      }

      // Format direct export URL for PDF and standard link
      const docUrl = `https://docs.google.com/document/d/${documentId}/edit`;
      const pdfUrl = `https://docs.google.com/document/d/${documentId}/export?format=pdf`;

      setExportedDocUrl(docUrl);
      setExportedPdfUrl(pdfUrl);
    } catch (err: any) {
      console.error('Docs export failed:', err);
      setExportError(err.message || 'Gagal mengekspor catatan ke Google Docs Anda.');
    } finally {
      setExportLoading(false);
    }
  };

  // Choose a random tip on load
  useEffect(() => {
    const idx = Math.floor(Math.random() * SUGGESTED_TIPS.length);
    setRandomTip(SUGGESTED_TIPS[idx]);
  }, [notes.length]);

  // Load notes from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('integrated_time_notes');
    if (saved) {
      try {
        setNotes(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse notes from storage:', e);
      }
    }
  }, []);

  // Save notes to localStorage
  const saveNotes = (updatedNotes: NoteItem[]) => {
    setNotes(updatedNotes);
    localStorage.setItem('integrated_time_notes', JSON.stringify(updatedNotes));
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    const newNote: NoteItem = {
      id: crypto.randomUUID(),
      content: newContent.trim(),
      createdAt: new Date().toISOString(),
      color: selectedColor,
    };

    const updated = [newNote, ...notes];
    saveNotes(updated);
    setNewContent('');
  };

  const handleDeleteNote = (id: string) => {
    const updated = notes.filter((n) => n.id !== id);
    saveNotes(updated);
    setDeleteConfirmId(null);
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div id="notes-section" className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col h-full text-slate-800 dark:text-white">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <span className="w-2 h-6 bg-emerald-500 rounded-full"></span>
          Catatan Cepat
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider font-mono bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-400 px-2.5 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-900/40 font-semibold shadow-3xs">
            {notes.length} Item
          </span>
          {notes.length > 0 && (
            <button
              type="button"
              onClick={handleExportToDocs}
              disabled={exportLoading}
              id="export-to-docs-btn"
              className="px-3 py-1 text-[11px] font-bold rounded-xl border border-emerald-250 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 dark:hover:bg-indigo-650 dark:hover:border-indigo-650 transition-all duration-300 flex items-center gap-1.5 cursor-pointer shadow-3xs disabled:opacity-45"
              title="Ekspor rekap catatan ini ke Google Docs"
            >
              {exportLoading ? (
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
              ) : (
                <FileText className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0 group-hover:text-white" />
              )}
              <span>{exportLoading ? 'Mengekspor...' : 'Ekspor ke Docs'}</span>
            </button>
          )}
        </div>
      </div>

      {exportedDocUrl && (
        <div className="mb-4 p-4 bg-emerald-50/75 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl animate-in fade-in zoom-in-95 duration-200">
          <div className="flex items-start gap-2.5">
            <div className="p-1 bg-emerald-500 rounded-lg text-white mt-0.5 animate-pulse">
              <FileText className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-slate-800 dark:text-white mb-0.5">Berhasil Diekspor!</h4>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-2.5 leading-relaxed">
                Kumpulan catatan kuliah Anda telah tersusun rapi di dokumen Google Drive Anda.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={exportedDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-3xs whitespace-nowrap"
                >
                  Buka Docs
                  <ExternalLink className="w-3 h-3" />
                </a>
                {exportedPdfUrl && (
                  <a
                    href={exportedPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-755 dark:text-slate-300 text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer transition-all active:scale-95 border border-slate-200/50 dark:border-slate-800 whitespace-nowrap"
                  >
                    Unduh PDF
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setExportedDocUrl(null)}
                  className="px-2 py-1.5 hover:bg-slate-150 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-350 text-[10px] font-medium transition-all"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {exportError && (
        <div className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 rounded-2xl text-rose-700 dark:text-rose-400 text-xs flex items-center justify-between gap-2">
          <p className="leading-tight font-medium">{exportError}</p>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="text-[10px] font-bold text-rose-600 hover:text-rose-800 dark:text-rose-400 uppercase tracking-wide px-1.5 py-1 whitespace-nowrap cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Form Tambah Catatan */}
      <form onSubmit={handleAddNote} className="mb-4 bg-slate-50 dark:bg-slate-800/30 p-4 border border-slate-200/50 dark:border-slate-800 rounded-2xl">
        <textarea
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Tulis ide, tugas mendadak, atau catatan penting di sini..."
          rows={3}
          id="note-textarea"
          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-sans resize-none transition-all"
        />

        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between mt-3">
          {/* Pemilih Warna Pastel */}
          <div className="flex items-center gap-1.5 self-start sm:self-center">
            <span className="text-xs text-slate-400 dark:text-slate-500">Label:</span>
            <div className="flex gap-1.5">
              {PASTEL_COLORS.map((color) => {
                const isSelected = selectedColor === color.value;
                let dotColor = 'bg-slate-400 dark:bg-slate-600';
                if (color.value === 'amber') dotColor = 'bg-amber-400';
                if (color.value === 'blue') dotColor = 'bg-blue-400';
                if (color.value === 'emerald') dotColor = 'bg-emerald-400';
                if (color.value === 'rose') dotColor = 'bg-rose-400';

                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColor(color.value)}
                    className={`w-5 h-5 rounded-full transition-all flex items-center justify-center cursor-pointer ${dotColor} ${
                      isSelected ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-110' : 'opacity-65 hover:opacity-100'
                    }`}
                    title={color.name}
                  >
                    {isSelected && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={!newContent.trim()}
            id="add-note-button"
            className="w-full sm:w-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Simpan
          </button>
        </div>
      </form>

      {/* Daftar Catatan */}
      <div className="flex-1 overflow-y-auto max-h-[280px] md:max-h-[300px] pr-1 space-y-3 custom-scrollbar">
        {notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400 dark:text-slate-600">
            <Sparkles className="w-8 h-8 stroke-1 text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Gunakan catatan lokal untuk ide cepat.</p>
            <p className="text-[10px] text-slate-400 dark:text-slate-505 mt-1">Data Anda tersimpan aman di web browser.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {notes.map((note) => (
              <div
                key={note.id}
                id={`note-${note.id}`}
                className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${getNoteStyle(note.color)} animate-in fade-in duration-200`}
              >
                <p className="text-xs leading-relaxed whitespace-pre-wrap flex-1 break-words">
                  {note.content}
                </p>
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-200/50 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono opacity-80">{formatDate(note.createdAt)}</span>
                  
                  {/* Specialized interactive inline delete confirmations for Notes */}
                  {deleteConfirmId === note.id ? (
                    <div className="flex items-center gap-1.5 bg-white/40 dark:bg-black/20 p-0.5 rounded-lg border border-slate-200/30">
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        className="text-[9px] font-extrabold text-rose-600 hover:text-rose-700 px-1.5 py-0.5 transition-all cursor-pointer"
                      >
                        Hapus
                      </button>
                      <span className="opacity-40">|</span>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(null)}
                        className="text-[9px] text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white px-1.5 py-0.5 transition-all cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(note.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer"
                      title="Hapus Catatan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dynamic Tip of the Day widget at the bottom */}
      {randomTip && (
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex gap-2 items-start text-[11px] text-slate-500 dark:text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="italic leading-normal">
            <strong className="text-slate-700 dark:text-slate-300 not-italic font-bold">Saran Hari Ini:</strong> {randomTip}
          </p>
        </div>
      )}
    </div>
  );
}
