import { useState, useEffect } from 'react';
import { Sparkles, Star, Loader2, BrainCircuit } from 'lucide-react';
import Markdown from 'react-markdown';
import { ScheduleItem } from '../types';

interface MoodTrackerProps {
  schedules: ScheduleItem[];
  darkMode?: boolean;
}

interface MoodEntry {
  stars: number;
  label: string;
  emoji: string;
  notes: string;
  date: string;
  recommendation?: string;
}

const ENERGIES = [
  { stars: 1, label: 'Kelelahan Ekstrim', emoji: '😴', desc: 'Sangat rendah & lelah. Butuh banyak tidur & istirahat.' },
  { stars: 2, label: 'Kurang Semangat', emoji: '😟', desc: 'Energi rendah. Kurangi beban belajar berat.' },
  { stars: 3, label: 'Biasa Saja', emoji: '😐', desc: 'Kondisi netral. Jalankan rutinitas standar.' },
  { stars: 4, label: 'Cukup Berenergi', emoji: '🙂', desc: 'Fokus baik. Bagus untuk menyelesaikan tugas penting.' },
  { stars: 5, label: 'Luar Biasa Produktif', emoji: '🌟', desc: 'Sangat bersemangat! Waktu terbaik untuk ujian/tantangan!' },
];

export default function MoodTracker({ schedules }: MoodTrackerProps) {
  const [selectedStars, setSelectedStars] = useState<number>(3);
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [recommendation, setRecommendation] = useState<string>('');
  const [savedEntry, setSavedEntry] = useState<MoodEntry | null>(null);

  const todayYMD = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const storageKey = `luminaplanner_mood_${new Date().toISOString().split('T')[0]}`;

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed: MoodEntry = JSON.parse(saved);
        setSavedEntry(parsed);
        setSelectedStars(parsed.stars);
        setNotes(parsed.notes);
        if (parsed.recommendation) {
          setRecommendation(parsed.recommendation);
        }
      } catch (e) {
        console.error('Failed to load mood storage', e);
      }
    }
  }, [storageKey]);

  const handleSaveMoodAndGetAI = async () => {
    setLoading(true);
    const chosen = ENERGIES.find(e => e.stars === selectedStars) || ENERGIES[2];
    
    // Get routines of today to feed the AI
    const todayISO = new Date().toISOString().split('T')[0];
    const todayRoutines = schedules.filter(item => item.startTime.startsWith(todayISO));

    try {
      const response = await fetch('/api/mood-recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          stars: selectedStars,
          label: chosen.label,
          routines: todayRoutines.map(r => ({
            title: r.title,
            startTime: r.startTime,
            endTime: r.endTime,
            type: r.type
          }))
        })
      });

      const resJson = await response.json();
      const aiResponse = resJson.recommendation || 'Gagal menghasilkan rekomendasi kecerdasan buatan.';
      
      const newEntry: MoodEntry = {
        stars: selectedStars,
        label: chosen.label,
        emoji: chosen.emoji,
        notes: notes,
        date: todayISO,
        recommendation: aiResponse
      };

      localStorage.setItem(storageKey, JSON.stringify(newEntry));
      setSavedEntry(newEntry);
      setRecommendation(aiResponse);
    } catch (e) {
      console.error(e);
      setRecommendation('### ⚠️ Gagal Terhubung\n\nJaringan atau server sedang sibuk. Rekomendasi gagal dimuat.');
    } finally {
      setLoading(false);
    }
  };

  const currentSelection = ENERGIES.find(e => e.stars === selectedStars) || ENERGIES[2];

  return (
    <div id="mood-tracker-container" className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800/80 p-6 shadow-sm flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl text-indigo-600 dark:text-indigo-400">
            <BrainCircuit className="w-5 h-5 animate-pulse" />
          </div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            Pelacak Mood & Energi Harian
          </h2>
        </div>
        <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
          Sinkronisasi tingkat kesehatan mental dan beban tugas menggunakan asisten AI.
        </p>
      </div>

      {savedEntry ? (
        <div className="space-y-4">
          <div className="p-4 bg-indigo-50/50 dark:bg-slate-800/40 border border-indigo-100/50 dark:border-slate-800 rounded-2xl flex items-center gap-4">
            <span className="text-4xl">{savedEntry.emoji}</span>
            <div className="space-y-1">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Mood Hari Ini ({todayYMD})</p>
              <h4 className="text-sm font-bold text-slate-800 dark:text-white">{savedEntry.label}</h4>
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star 
                    key={star} 
                    className={`w-3.5 h-3.5 ${star <= savedEntry.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-700'}`} 
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="bg-emerald-50/40 dark:bg-slate-800/40 border border-emerald-100/40 dark:border-slate-800 rounded-2xl p-5 relative overflow-hidden">
            <h3 className="text-xs font-bold text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5 mb-2.5">
              <Sparkles className="w-3.5 h-3.5" />
              Rekomendasi Beban AI Coach
            </h3>
            
            <div className="markdown-body text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-2 prose max-w-none">
              <Markdown>{recommendation}</Markdown>
            </div>

            <button
              onClick={() => {
                localStorage.removeItem(storageKey);
                setSavedEntry(null);
                setRecommendation('');
              }}
              className="mt-4 text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
            >
              Ubah evaluasi hari ini
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-400">Bagaimana tingkat energi Anda pagi ini?</p>
          
          <div className="grid grid-cols-5 gap-2">
            {ENERGIES.map((item) => {
              const isActive = selectedStars === item.stars;
              return (
                <button
                  key={item.stars}
                  onClick={() => setSelectedStars(item.stars)}
                  id={`mood-star-btn-${item.stars}`}
                  className={`flex flex-col items-center justify-center p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isActive 
                      ? 'bg-indigo-500 border-indigo-500 text-white shadow-xs' 
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-300'
                  }`}
                  title={item.label}
                >
                  <span className="text-xl sm:text-2xl mb-1">{item.emoji}</span>
                  <div className="flex items-center gap-0.5 justify-center">
                    <Star 
                      className={`w-3 h-3 shrink-0 ${
                        isActive ? 'text-amber-300 fill-amber-300' : 'text-amber-500 fill-amber-500'
                      }`} 
                    />
                    <span className="text-[10px] font-mono font-bold leading-none">{item.stars}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/20 border border-slate-150 dark:border-slate-800/60 rounded-2xl">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <span>{currentSelection.emoji}</span>
              {currentSelection.label}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {currentSelection.desc}
            </p>
          </div>

          {/* Optional notes */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Ada hal ekstra yang dirasakan? (Opsional):</label>
            <input 
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Kurang tidur karena tugas, atau baru minum kopi..."
              className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
            />
          </div>

          <button
            onClick={handleSaveMoodAndGetAI}
            disabled={loading}
            id="get-ai-analysis-btn"
            className="w-full px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-2xl flex items-center justify-center gap-2.5 transition-all cursor-pointer active:scale-98 shadow-sm text-center leading-normal"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                <span>AI sedang mencocokkan jadwal...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 shrink-0 text-amber-300 fill-amber-300" />
                <span>Simpan & Analisis Energi dengan AI Coach</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
