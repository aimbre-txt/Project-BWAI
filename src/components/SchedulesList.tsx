/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ScheduleItem, ScheduleType } from '../types';
import { BookOpen, Coffee, Moon, CloudSun, Calendar, Trash2, CheckCircle2, CloudLightning, Loader2, RefreshCw } from 'lucide-react';

interface SchedulesListProps {
  schedules: ScheduleItem[];
  onDeleteSchedule: (id: string, deleteFromCalendar: boolean) => Promise<void>;
  onManualSync: (id: string) => Promise<void>;
  isSyncingItem: { [key: string]: boolean };
}

export default function SchedulesList({
  schedules,
  onDeleteSchedule,
  onManualSync,
  isSyncingItem,
}: SchedulesListProps) {
  const [filter, setFilter] = useState<'all' | ScheduleType>('all');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const getIcon = (type: ScheduleType) => {
    switch (type) {
      case 'task':
        return <BookOpen className="w-4 h-4 text-indigo-500" />;
      case 'break':
        return <Coffee className="w-4 h-4 text-rose-500" />;
      case 'sleep':
        return <Moon className="w-4 h-4 text-amber-500" />;
      case 'prayer':
        return <CloudSun className="w-4 h-4 text-emerald-500" />;
    }
  };

  const getBadgeStyle = (type: ScheduleType) => {
    switch (type) {
      case 'task':
        return 'bg-indigo-50 border-indigo-100 text-indigo-700 dark:bg-indigo-950/20 dark:border-indigo-900/50 dark:text-indigo-300';
      case 'break':
        return 'bg-rose-50 border-rose-100 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/50 dark:text-rose-300';
      case 'sleep':
        return 'bg-amber-50 border-amber-100 text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/50 dark:text-amber-300';
      case 'prayer':
        return 'bg-emerald-50 border-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:text-emerald-300';
    }
  };

  const getTypeLabel = (type: ScheduleType) => {
    switch (type) {
      case 'task': return 'Kuliah';
      case 'break': return 'Istirahat';
      case 'sleep': return 'Tidur';
      case 'prayer': return 'Ibadah';
    }
  };

  const formatDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const calculateDuration = (start: string, end: string) => {
    try {
      const startTime = new Date(start).getTime();
      const endTime = new Date(end).getTime();
      const diffMs = endTime - startTime;
      if (diffMs <= 0) return '';
      const diffMin = Math.round(diffMs / 60000);
      if (diffMin < 60) return `${diffMin} mnt`;
      const hrs = Math.floor(diffMin / 60);
      const mins = diffMin % 60;
      return mins > 0 ? `${hrs}j ${mins}m` : `${hrs}j`;
    } catch {
      return '';
    }
  };

  // Filter schedules
  const filteredSchedules = schedules
    .filter((item) => filter === 'all' || item.type === filter)
    // Sort chronological: future/current soonest first
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  return (
    <div id="schedules-list-container" className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <span className="w-2 h-6 bg-indigo-500 rounded-full"></span>
            Agenda Terdekat
          </h2>
        </div>

        {/* Filter Tab UI with bento pill styling */}
        <div className="flex p-1 bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 rounded-2xl max-w-full overflow-x-auto gap-0.5" id="schedules-filter-tabs">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              filter === 'all' 
                ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white shadow-xs border border-slate-200/20 dark:border-slate-700' 
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Semua
          </button>
          <button
            onClick={() => setFilter('task')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              filter === 'task' 
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs border border-slate-200/20 dark:border-slate-700' 
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Kuliah
          </button>
          <button
            onClick={() => setFilter('break')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              filter === 'break' 
                ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-300 shadow-xs border border-slate-200/20 dark:border-slate-700' 
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Rehat
          </button>
          <button
            onClick={() => setFilter('sleep')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              filter === 'sleep' 
                ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-xs border border-slate-200/20 dark:border-slate-700' 
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Tidur
          </button>
          <button
            onClick={() => setFilter('prayer')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              filter === 'prayer' 
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs border border-slate-200/20 dark:border-slate-700' 
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Ibadah
          </button>
        </div>
      </div>

      {/* List Area */}
      <div className="flex-1 overflow-y-auto max-h-[460px] pr-1 space-y-3 custom-scrollbar">
        {filteredSchedules.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-450 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-900/40">
            <Calendar className="w-8 h-8 stroke-1 text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">Tidak ada jadwal.</p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">Silakan tambahkan jadwal kegiatan harian baru Anda.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredSchedules.map((item) => {
              const durationStr = calculateDuration(item.startTime, item.endTime);
              const isSyncing = isSyncingItem[item.id];

              return (
                <div
                  key={item.id}
                  id={`schedule-item-${item.id}`}
                  className="p-4 border border-slate-100 dark:border-slate-800/80 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/40 dark:bg-slate-800/20 animate-in fade-in-50 duration-200"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="p-2.5 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl shrink-0 mt-0.5 shadow-3xs">
                      {getIcon(item.type)}
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 break-words max-w-full leading-snug">{item.title}</h3>
                        <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full border ${getBadgeStyle(item.type)}`}>
                          {getTypeLabel(item.type)}
                        </span>
                        {durationStr && (
                          <span className="text-[9px] bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-700 px-1.5 py-0.5 rounded-md font-mono font-medium">
                            ⏱️ {durationStr}
                          </span>
                        )}
                      </div>
                      
                      {item.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-pre-wrap leading-relaxed max-w-full break-words">
                          {item.description}
                        </p>
                      )}

                      <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-mono">{formatDateTime(item.startTime)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Sync status & Actions */}
                  <div className="flex items-center justify-between md:justify-end gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5 text-xs shrink-0">
                      {item.isSynced ? (
                        <div className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 rounded-full border border-emerald-100 dark:border-emerald-900/50 font-bold text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Synced</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-100 dark:border-amber-900/50 text-[10px] font-semibold">
                            <CloudLightning className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>Lokal</span>
                          </span>
                          <button
                            type="button"
                            disabled={isSyncing}
                            onClick={() => onManualSync(item.id)}
                            className="p-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 transition-all cursor-pointer border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                            title="Sinkronkan jadwal ini ke Google Calendar"
                          >
                            {isSyncing ? (
                              <Loader2 className="w-3 h-3 animate-spin text-indigo-505" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Highly interactive inline confirm deletes */}
                    {deleteConfirmId === item.id ? (
                      <div className="flex items-center gap-1 shrink-0 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 p-1 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteSchedule(item.id, !!(item.isSynced && item.googleEventId));
                            setDeleteConfirmId(null);
                          }}
                          className="bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer transition-all shrink-0"
                          title="Konfirmasi hapus"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(null)}
                          className="bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold px-2 py-1 rounded-lg cursor-pointer transition-all shrink-0"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(item.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-100 dark:hover:border-slate-700 rounded-xl transition-all cursor-pointer shrink-0 animate-in fade-in duration-100"
                        title="Hapus Jadwal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
