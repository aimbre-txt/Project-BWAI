/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ScheduleType, ScheduleItem } from '../types';
import { FolderPlus, BookOpen, Coffee, Moon, CloudSun, Calendar, Sparkles, Loader2 } from 'lucide-react';
import { User } from 'firebase/auth';

interface ScheduleFormProps {
  user: User | null;
  onAddSchedule: (schedule: Omit<ScheduleItem, 'id' | 'isSynced' | 'googleEventId'>, immediateSync: boolean) => Promise<void>;
  isSubmitting: boolean;
}

const TYPE_SUGGESTIONS: Record<ScheduleType, string[]> = {
  task: [
    'Kerjakan Tugas Kuliah',
    'Kelompokan Proyek Akhir',
    'Belajar untuk Kuis / UTS / UAS',
    'Revisi Paper & Jurnal Ilmiah',
    'Praktikum Lab Pemrograman',
    'Penyusunan Skripsi / Tugas Akhir'
  ],
  break: [
    'Istirahat Siang / Makan',
    'Peregangan Ringan & Minum',
    'Ngopi Sore / Refreshing',
    'Jalan Santai 15 Menit',
    'Mendengarkan Musik / Rileks'
  ],
  sleep: [
    'Tidur Siang Penyegar (Power Napping)',
    'Tidur Malam Utama',
    'Persiapan Istirahat Malam'
  ],
  prayer: [
    'Membaca Al-Qur\'an',
    'Sholat Sunnah Dhuha',
    'Sholat Sunnah Tahajjud',
    'Kajian Sore / Majelis',
    'Zikir Pagi & Petang'
  ]
};

export default function ScheduleForm({ user, onAddSchedule, isSubmitting }: ScheduleFormProps) {
  const [type, setType] = useState<ScheduleType>('task');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [duration, setDuration] = useState('60'); // Minutes
  const [description, setDescription] = useState('');
  const [syncToCalendar, setSyncToCalendar] = useState(true);

  // Set default date/time on load
  useEffect(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    setStartDate(`${year}-${month}-${day}`);

    const hours = String(now.getHours() + 1).padStart(2, '0'); // Default to next hour
    setStartTime(`${hours}:00`);
  }, []);

  const applySuggestion = (sug: string) => {
    setTitle(sug);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate || !startTime) {
      alert('Harap isi judul, tanggal, dan waktu mulai.');
      return;
    }

    // Compute end time State
    try {
      const startDateTimeStr = `${startDate}T${startTime}`;
      const startDateObj = new Date(startDateTimeStr);
      if (isNaN(startDateObj.getTime())) {
        alert('Format tanggal atau waktu tidak valid.');
        return;
      }

      const endDateObj = new Date(startDateObj.getTime() + parseInt(duration) * 60 * 1000);
      
      const formatToISOString = (dt: Date) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        const h = String(dt.getHours()).padStart(2, '0');
        const min = String(dt.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${d}T${h}:${min}`;
      };

      const endDateTimeStr = formatToISOString(endDateObj);

      onAddSchedule({
        title: title.trim(),
        type,
        startTime: startDateTimeStr,
        endTime: endDateTimeStr,
        description: description.trim(),
      }, syncToCalendar);

      // Reset state
      setTitle('');
      setDescription('');
    } catch (err) {
      console.error(err);
      alert('Gagal membuat jadwal.');
    }
  };

  return (
    <div id="schedule-form-container" className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm h-full flex flex-col justify-between">
      <div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
          <span className="w-2 h-6 bg-indigo-500 rounded-full"></span>
          Input Jadwal Baru
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Pemilih Tipe Jadwal */}
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">Tipe Kegiatan</label>
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => { setType('task'); setTitle(''); }}
                id="type-task-button"
                className={`py-2 px-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  type === 'task'
                    ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-500/50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 font-semibold ring-2 ring-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/10 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none mt-1">Kuliah</span>
              </button>

              <button
                type="button"
                onClick={() => { setType('break'); setTitle(''); }}
                id="type-break-button"
                className={`py-2 px-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  type === 'break'
                    ? 'border-rose-400 bg-rose-50/50 dark:border-rose-500/50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 font-semibold ring-2 ring-rose-500/10'
                    : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/10 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Coffee className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none mt-1">Rehat</span>
              </button>

              <button
                type="button"
                onClick={() => { setType('sleep'); setTitle(''); }}
                id="type-sleep-button"
                className={`py-2 px-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  type === 'sleep'
                    ? 'border-amber-400 bg-amber-50/50 dark:border-amber-500/50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 font-semibold ring-2 ring-amber-500/10'
                    : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/10 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none mt-1">Tidur</span>
              </button>

              <button
                type="button"
                onClick={() => { setType('prayer'); setTitle(''); }}
                id="type-prayer-button"
                className={`py-2 px-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  type === 'prayer'
                    ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-500/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-semibold ring-2 ring-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 dark:bg-slate-800/10 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <CloudSun className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none mt-1">Ibadah</span>
              </button>
            </div>
          </div>

          {/* Kolom Judul & Saran */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="schedule-title" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Nama Kegiatan
              </label>
              <span className="text-[10px] text-indigo-500 dark:text-indigo-400 font-medium flex items-center gap-0.5">
                <Sparkles className="w-3 h-3 animate-pulse" />
                Rekomendasi Pintar
              </span>
            </div>
            
            <input
              type="text"
              id="schedule-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Tugas Kalkulus II, Tidur Siang"
              className="w-full bg-slate-50 dark:bg-slate-950/20 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-sans text-slate-800 dark:text-white placeholder-slate-405 dark:placeholder-slate-500"
              required
            />

            {/* Smart Suggestions with proper responsive truncation preventing word overflow */}
            <div className="flex flex-wrap gap-1 mt-2">
              {TYPE_SUGGESTIONS[type].slice(0, 3).map((item, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => applySuggestion(item)}
                  className="max-w-[120px] sm:max-w-none truncate text-[10px] bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100/60 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-lg border border-indigo-100/30 dark:border-indigo-900/10 transition-all cursor-pointer font-medium"
                  title={item}
                >
                  + {item}
                </button>
              ))}
            </div>
          </div>

          {/* Row Tanggal & Waktu Mulai */}
          <div className="grid grid-cols-2 gap-3 pb-1">
            <div>
              <label htmlFor="schedule-date" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Tanggal</label>
              <input
                type="date"
                id="schedule-date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/20 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono cursor-pointer text-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="schedule-time" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Waktu Mulai</label>
              <input
                type="time"
                id="schedule-time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/20 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono cursor-pointer text-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Durasi */}
          <div>
            <label htmlFor="schedule-duration" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Durasi Kegiatan</label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              id="schedule-duration"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/20 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer font-sans text-slate-800 dark:text-white"
            >
              <option value="15">15 Menit (Ideal untuk Peregangan/Break singkat)</option>
              <option value="30">30 Menit (Ideal untuk Istirahat Kopi & Refresh)</option>
              <option value="60">1 Jam (Ideal untuk Belajar / Kelas)</option>
              <option value="120">2 Jam (Ideal untuk Proyek / Kerja Fokus)</option>
              <option value="180">3 Jam (Ideal untuk Kelas praktikum mendalam)</option>
              <option value="480">8 Jam (Ideal untuk Istirahat Tidur Utama)</option>
            </select>
          </div>

          {/* Deskripsi */}
          <div>
            <label htmlFor="schedule-description" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">Catatan Tambahan (Opsional)</label>
            <textarea
              id="schedule-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail pendukung..."
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/20 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none font-sans text-slate-800 dark:text-white placeholder-slate-400"
            />
          </div>

          {/* Sync To Calendar Toggle */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/10 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Calendar Sync</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Kirim ke Google Calendar</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={syncToCalendar}
                onChange={(e) => setSyncToCalendar(e.target.checked)}
                className="sr-only peer"
                id="sync-toggle-checkbox"
              />
              <div className="w-10 h-5 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
        </form>
      </div>

      <div className="mt-5 space-y-3">
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          id="btn-submit-schedule"
          className="w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-2xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98] shadow-sm text-xs"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin text-white" />
          ) : (
            <Calendar className="w-4 h-4" />
          )}
          <span>{isSubmitting ? 'Menyimpan Agenda...' : 'Simpan Agenda'}</span>
        </button>

        {!user && syncToCalendar && (
          <p className="text-[10px] text-amber-500 text-center font-semibold">
            ⚠️ Sesi Google belum terhubung. Agenda tersimpan luring lokal.
          </p>
        )}
      </div>
    </div>
  );
}
