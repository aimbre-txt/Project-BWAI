/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { Sparkles, Calendar, Check, Loader2, MapPin } from 'lucide-react';
import { PrayerTimings } from '../types';

interface PrayerTimesSectionProps {
  user: User | null;
  onSyncEvent: (title: string, dateStr: string, timeStr: string, durationMin: number, description: string) => Promise<string | null>;
  syncLoadingState: { [key: string]: boolean };
  setSyncSuccessState: (key: string, val: boolean) => void;
  syncSuccessState: { [key: string]: boolean };
}

const INDONESIA_CITIES = [
  { name: 'Jakarta', province: 'DKI Jakarta' },
  { name: 'Bandung', province: 'Jawa Barat' },
  { name: 'Surabaya', province: 'Jawa Timur' },
  { name: 'Yogyakarta', province: 'DI Yogyakarta' },
  { name: 'Semarang', province: 'Jawa Tengah' },
  { name: 'Medan', province: 'Sumatera Utara' },
  { name: 'Makassar', province: 'Sulawesi Selatan' },
  { name: 'Denpasar', province: 'Bali' },
  { name: 'Palembang', province: 'Sumatera Selatan' },
  { name: 'Malang', province: 'Jawa Timur' },
  { name: 'Banjarmasin', province: 'Kalimantan Selatan' },
];

const PRAYER_DISPLAY_NAMES = [
  { key: 'Fajr', name: 'Subuh', color: 'bg-emerald-50/70 text-emerald-800 border-emerald-100 hover:bg-emerald-100/50' },
  { key: 'Dhuhr', name: 'Dzuhur', color: 'bg-indigo-50/70 text-indigo-800 border-indigo-100 hover:bg-indigo-100/50' },
  { key: 'Asr', name: 'Ashar', color: 'bg-amber-50/70 text-amber-800 border-amber-100 hover:bg-amber-100/50' },
  { key: 'Maghrib', name: 'Maghrib', color: 'bg-rose-50/70 text-rose-800 border-rose-100 hover:bg-rose-100/50' },
  { key: 'Isha', name: 'Isya', color: 'bg-violet-50/70 text-violet-800 border-violet-100 hover:bg-violet-100/50' },
];

export default function PrayerTimesSection({
  user,
  onSyncEvent,
  syncLoadingState,
  syncSuccessState,
  setSyncSuccessState,
}: PrayerTimesSectionProps) {
  const [selectedCity, setSelectedCity] = useState(() => {
    return localStorage.getItem('integrated_selected_city') || 'Jakarta';
  });
  const [timings, setTimings] = useState<PrayerTimings | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePrayer, setActivePrayer] = useState<string | null>(null);
  const [confirmSyncAll, setConfirmSyncAll] = useState(false);

  // Sync state in LocalStorage for added sholat days
  const [syncedPrayersToday, setSyncedPrayersToday] = useState<{ [key: string]: boolean }>(() => {
    const saved = localStorage.getItem('integrated_synced_prayers_today');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return {};
      }
    }
    return {};
  });

  useEffect(() => {
    localStorage.setItem('integrated_synced_prayers_today', JSON.stringify(syncedPrayersToday));
  }, [syncedPrayersToday]);

  const fetchPrayerTimes = async (city: string) => {
    setLoading(true);
    setError(null);
    try {
      const today = new Date();
      // Aladhan API for Indonesian cities
      const response = await fetch(
        `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=Indonesia&method=2`
      );
      if (!response.ok) {
        throw new Error('Gagal mengambil data jadwal sholat dari server.');
      }
      const json = await response.json();
      if (json && json.data && json.data.timings) {
        const t = json.data.timings;
        setTimings({
          Fajr: t.Fajr,
          Dhuhr: t.Dhuhr,
          Asr: t.Asr,
          Maghrib: t.Maghrib,
          Isha: t.Isha,
          readableDate: json.data.date.readable,
          timezone: json.data.meta.timezone,
          city: city,
        });
        localStorage.setItem('integrated_selected_city', city);
      } else {
        throw new Error('Format data tidak sesuai.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Gagal query jadwal sholat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrayerTimes(selectedCity);
  }, [selectedCity]);

  // Determine which is the upcoming prayer
  useEffect(() => {
    if (!timings) return;

    const parseTimeToMinutes = (timeString: string) => {
      if (!timeString) return 0;
      const cleanTime = timeString.split(' ')[0]; // Strip timezone or suffixes if any
      const parts = cleanTime.split(':');
      return parseInt(parts[0]) * 60 + parseInt(parts[1]);
    };

    const updateActivePrayer = () => {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      
      let nextKey = 'Fajr';
      let minDiff = Infinity;
      let foundFuture = false;
      
      for (const item of PRAYER_DISPLAY_NAMES) {
        const pTime = (timings as any)[item.key];
        if (pTime) {
          const pMinutes = parseTimeToMinutes(pTime);
          const diff = pMinutes - currentMinutes;
          if (diff > 0 && diff < minDiff) {
            minDiff = diff;
            nextKey = item.key;
            foundFuture = true;
          }
        }
      }
      // If all prayers are past, then Fajr is next
      if (!foundFuture) {
        setActivePrayer('Fajr');
      } else {
        setActivePrayer(nextKey);
      }
    };

    updateActivePrayer();
    const interval = setInterval(updateActivePrayer, 60000);
    return () => clearInterval(interval);
  }, [timings]);

  const handleSyncPrayer = async (prayerKey: string, displayName: string, timeStr: string) => {
    if (!user) {
      alert('Silakan Masuk dengan Google terlebih dahulu untuk sinkronisasi Google Calendar!');
      return;
    }

    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const todayYMD = `${year}-${month}-${day}`;

    const loadingKey = `sholat-${prayerKey}`;
    setSyncSuccessState(loadingKey, false);

    const description = `Pengingat Ibadah Sholat ${displayName} pada waktu setempat (${timeStr}) di kota ${selectedCity}. Dibuat secara otomatis oleh planner.`;
    
    // sholat standard durations (e.g., 20 minutes)
    const eventId = await onSyncEvent(
      `Sholat ${displayName}`,
      todayYMD,
      timeStr,
      20,
      description
    );

    if (eventId) {
      setSyncedPrayersToday(prev => ({
        ...prev,
        [`${todayYMD}-${selectedCity}-${prayerKey}`]: true,
      }));
      setSyncSuccessState(loadingKey, true);
    }
  };

  const handleSyncAllPrayers = async () => {
    if (!timings) return;
    if (!user) {
      alert('Silakan Masuk dengan Google terlebih dahulu untuk sinkronisasi Google Calendar!');
      return;
    }

    for (const item of PRAYER_DISPLAY_NAMES) {
      const timeStr = (timings as any)[item.key];
      const todayYMD = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
      const stateKey = `${todayYMD}-${selectedCity}-${item.key}`;
      
      if (!syncedPrayersToday[stateKey]) {
        await handleSyncPrayer(item.key, item.name, timeStr);
      }
    }
    setConfirmSyncAll(false);
  };

  return (
    <div id="prayer-times-section" className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <span className="w-2 h-6 bg-emerald-500 rounded-full"></span>
          Waktu Sholat
        </h2>

        {/* Pemilihan Kota */}
        <select
          value={selectedCity}
          onChange={(e) => setSelectedCity(e.target.value)}
          id="city-selector"
          className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer text-ellipsis w-full sm:w-auto"
        >
          {INDONESIA_CITIES.map((city) => (
            <option key={city.name} value={city.name}>
              {city.name} ({city.province})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mb-2" />
          <p className="text-xs font-medium">Menghubungkan ke layanan waktu sholat...</p>
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/50 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex flex-col gap-2 items-center text-center">
          <p className="font-semibold">{error}</p>
          <button
            onClick={() => fetchPrayerTimes(selectedCity)}
            className="px-3 py-1 bg-rose-600 text-white rounded-lg hover:bg-rose-700 text-xs font-semibold cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : timings ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {PRAYER_DISPLAY_NAMES.map((item) => {
              const timeVal = (timings as any)[item.key];
              const todayYMD = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
              const stateKey = `${todayYMD}-${selectedCity}-${item.key}`;
              const isAlreadySynced = syncedPrayersToday[stateKey];
              const isLoading = syncLoadingState[`sholat-${item.key}`];
              const isSuccess = syncSuccessState[`sholat-${item.key}`];
              const isNext = activePrayer === item.key;

              return (
                <div
                  key={item.key}
                  id={`prayer-card-${item.key}`}
                  className={`flex flex-col justify-between p-3 rounded-2xl border transition-all relative ${
                    isNext 
                      ? 'border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/15 bg-emerald-50/60 dark:bg-emerald-950/20 shadow-xs' 
                      : `${item.color} dark:bg-slate-800/40 dark:border-slate-800 dark:text-slate-300`
                  }`}
                >
                  {isNext && (
                    <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3 animate-in zoom-in-50">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                  )}
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-[10px] uppercase tracking-wider font-extrabold opacity-80">{item.name}</span>
                    <span className="text-lg font-bold tracking-tight font-mono break-words">{timeVal}</span>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/20 dark:border-slate-800">
                    {isAlreadySynced || isSuccess ? (
                      <div className="flex items-center gap-1.5 text-[9px] text-emerald-700 dark:text-emerald-400 bg-white/40 dark:bg-emerald-950/20 px-1 py-0.5 rounded-md justify-center font-bold">
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Synced</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleSyncPrayer(item.key, item.name, timeVal)}
                        className="w-full text-center text-[10px] py-1 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-center gap-0.5 cursor-pointer transition-all disabled:opacity-50"
                        title="Sync to Google Calendar"
                      >
                        {isLoading ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin text-slate-400" />
                        ) : (
                          <Calendar className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                        )}
                        <span>Sync</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal text-left">
                Sinkronisasikan seluruh jadwal sholat 5 waktu hari ini langsung ke Google Calendar Anda.
              </p>
            </div>

            {/* Highly customized interactive inline sync all confirmation */}
            {confirmSyncAll ? (
              <div className="flex items-center gap-1.5 bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-1.5 rounded-xl shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleSyncAllPrayers}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition-all shrink-0 w-full sm:w-auto text-center"
                >
                  Ya, Kirim ke Google
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSyncAll(false)}
                  className="bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-750 dark:text-slate-300 text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition-all shrink-0 text-center"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSyncAll(true)}
                id="sync-all-prayers-button"
                className="w-full sm:w-auto px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shrink-0 shadow-xs shadow-emerald-100/50"
              >
                <Calendar className="w-3.5 h-3.5" />
                Sinkronkan 5 Waktu
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
