import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout } from './firebase';
import { ScheduleItem } from './types';
import ScheduleForm from './components/ScheduleForm';
import PrayerTimesSection from './components/PrayerTimesSection';
import SchedulesList from './components/SchedulesList';
import NotesSection from './components/NotesSection';
import MoodTracker from './components/MoodTracker';
import { 
  Calendar, 
  User2, 
  LogOut, 
  CheckCircle, 
  Loader2, 
  Sparkles, 
  Sun, 
  Moon, 
  Clock, 
  RefreshCw,
  AlertCircle
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Custom modal dialog states to replace raw window.confirm & alerts
  const [alertState, setAlertState] = useState<{ isOpen: boolean; title: string; message: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Tab Navigation state: 'home' | 'schedules' | 'prayer' | 'mood' | 'notes'
  const [activeTab, setActiveTab] = useState<'home' | 'schedules' | 'prayer' | 'mood' | 'notes'>('home');

  // Dark Mode state
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('luminaplanner_theme') === 'dark';
  });

  // Schedules state
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Apply Theme effects
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('luminaplanner_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('luminaplanner_theme', 'light');
    }
  }, [isDarkMode]);

  // Load schedules from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('integrated_time_schedules');
    if (saved) {
      try {
        setSchedules(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse schedules from storage:', e);
      }
    }
  }, []);

  // Save schedules to state & LocalStorage
  const saveSchedules = (updated: ScheduleItem[]) => {
    setSchedules(updated);
    localStorage.setItem('integrated_time_schedules', JSON.stringify(updated));
  };

  // Tracking individual calendar sync statuses for the UI
  const [syncLoadingState, setSyncLoadingState] = useState<{ [key: string]: boolean }>({});
  const [syncSuccessState, setSyncSuccessState] = useState<{ [key: string]: boolean }>({});

  const setSyncSuccess = (key: string, val: boolean) => {
    setSyncSuccessState(prev => ({ ...prev, [key]: val }));
  };

  // Utility to fire clean state alerts
  const launchCustomAlert = (title: string, message: string) => {
    setAlertState({ isOpen: true, title, message });
  };

  // Google Calendar Integration callback
  const syncEventToGoogle = async (
    title: string,
    startDateStr: string, // YYYY-MM-DD
    timeStr: string,      // HH:mm
    durationMin: number,
    description: string,
    isPrayerEvent: boolean = false
  ): Promise<string | null> => {
    if (!token) {
      console.warn('OAuth Token is not available, cannot sync with Google Calendar.');
      return null;
    }

    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
      const startDateTimeStr = `${startDateStr}T${timeStr}:00`;
      
      // Calculate end datetime based on duration minutes
      const startDt = new Date(startDateTimeStr);
      const endDt = new Date(startDt.getTime() + durationMin * 60 * 1000);
      
      const formatToISO = (dt: Date) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        const h = String(dt.getHours()).padStart(2, '0');
        const min = String(dt.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${d}T${h}:${min}:00`;
      };
      
      const endDateTimeStr = formatToISO(endDt);

      // Explicit pop-up notifications configuration (0 minutes for prayers, 10 min for tasks)
      const popupMinutes = isPrayerEvent ? 0 : 10;

      const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: title,
          description: description,
          start: {
            dateTime: startDateTimeStr,
            timeZone: timezone,
          },
          end: {
            dateTime: endDateTimeStr,
            timeZone: timezone,
          },
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'popup', minutes: popupMinutes },
              { method: 'popup', minutes: 15 } // secondary warnings
            ]
          }
        }),
      });

      if (!response.ok) {
        const errJson = await response.json();
        console.error('Google Calendar error response:', errJson);
        throw new Error(errJson.error?.message || 'Gagal menyimpan ke Google Calendar.');
      }

      const eventData = await response.json();
      return eventData.id || 'google-sync-success';
    } catch (err: any) {
      console.error('Error syncing event:', err);
      launchCustomAlert('Koneksi Kalender Gagal', `Gagal mengirim agenda ke Google Calendar: ${err.message || 'Coba hubungkan ulang.'}`);
      return null;
    }
  };

  // Google Calendar Delete callback
  const deleteEventFromGoogle = async (eventId: string): Promise<boolean> => {
    if (!token) {
      console.warn('OAuth token not found, cannot delete from Google Calendar.');
      return false;
    }

    try {
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 404) {
          return true;
        }
        throw new Error('Gagal menghapus event di Google Calendar.');
      }
      return true;
    } catch (err: any) {
      console.error('Error deleting event:', err);
      return false;
    }
  };

  // Initialize Auth state on load (with robust in-memory Token persistence fallback)
  useEffect(() => {
    const unsubscribe = initAuth((currentUser, accessToken) => {
      setUser(currentUser);
      setToken(accessToken);
      setAuthChecking(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
      }
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      launchCustomAlert('Gagal Masuk', 'Gagal menyelaraskan akun Google Anda. Pastikan koneksi internet aktif.');
    }
  };

  const handleLogout = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Keluar Akun Google',
      message: 'Apakah Anda yakin ingin keluar dari akun Google? Sinkronisasi kalender akan dinonaktifkan.',
      onConfirm: async () => {
        try {
          await logout();
          setUser(null);
          setToken(null);
        } catch (err) {
          console.error('Sign-out failed:', err);
        }
      }
    });
  };

  // Save new schedule in database / localStorage and sync
  const handleAddSchedule = async (
    newScheduleData: Omit<ScheduleItem, 'id' | 'isSynced' | 'googleEventId'>,
    immediateSync: boolean
  ) => {
    setFormSubmitting(true);
    let googleEventId: string | undefined = undefined;
    let isSynced = false;

    // Check if immediate sync with Google Calendar is requested
    if (immediateSync) {
      if (!token) {
        launchCustomAlert('Simpan Lokal', 'Agenda baru berhasil disimpan ke memori luring lokal. Untuk menyelaraskan otomatis dengan Google Calendar, silakan masuk dengan Google.');
      } else {
        const start = new Date(newScheduleData.startTime).getTime();
        const end = new Date(newScheduleData.endTime).getTime();
        const durationMin = Math.round((end - start) / 60000);

        const dateOnly = newScheduleData.startTime.split('T')[0];
        const timeOnly = newScheduleData.startTime.split('T')[1];

        const syncedId = await syncEventToGoogle(
          newScheduleData.title,
          dateOnly,
          timeOnly,
          durationMin,
          newScheduleData.description || `Jadwal dibuat via aplikasi LUMINAPLANNER.`,
          newScheduleData.type === 'prayer'
        );

        if (syncedId) {
          googleEventId = syncedId;
          isSynced = true;
        }
      }
    }

    const newItem: ScheduleItem = {
      ...newScheduleData,
      id: crypto.randomUUID(),
      isSynced,
      googleEventId,
    };

    saveSchedules([newItem, ...schedules]);
    setFormSubmitting(false);
  };

  // Deleting local schedule with nested Google Calendar removals
  const handleDeleteSchedule = async (id: string, deleteFromCalendar: boolean) => {
    const targetItem = schedules.find(item => item.id === id);
    if (!targetItem) return;

    if (deleteFromCalendar && targetItem.googleEventId) {
      const removed = await deleteEventFromGoogle(targetItem.googleEventId);
      if (!removed) {
        // Fallback info if calendar sync fails but allow local deletion
        console.warn('Could not remove calendar event, removing locally anyway.');
      }
    }

    const updated = schedules.filter(item => item.id !== id);
    saveSchedules(updated);
  };

  // Manual synchronization from local database to google calendar
  const handleManualSync = async (id: string) => {
    if (!token) {
      launchCustomAlert('Koneksi Dibutuhkan', 'Gagal mendaftarkan agenda. Hubungkan Google Calendar Anda via tombol di atas terlebih dahulu.');
      return;
    }

    setSyncLoadingState(prev => ({ ...prev, [id]: true }));

    const targetItem = schedules.find(item => item.id === id);
    if (!targetItem) return;

    const start = new Date(targetItem.startTime).getTime();
    const end = new Date(targetItem.endTime).getTime();
    const durationMin = Math.round((end - start) / 60000);

    const dateOnly = targetItem.startTime.split('T')[0];
    const timeOnly = targetItem.startTime.split('T')[1];

    const syncedId = await syncEventToGoogle(
      targetItem.title,
      dateOnly,
      timeOnly,
      durationMin,
      targetItem.description || 'Jadwal disinkronkan dari LUMINAPLANNER.',
      targetItem.type === 'prayer'
    );

    if (syncedId) {
      const updated = schedules.map(item => {
        if (item.id === id) {
          return { ...item, isSynced: true, googleEventId: syncedId };
        }
        return item;
      });
      saveSchedules(updated);
    }

    setSyncLoadingState(prev => ({ ...prev, [id]: false }));
  };

  const [currentDateString, setCurrentDateString] = useState('');
  const [currentTimeString, setCurrentTimeString] = useState('');

  // Extract date-time dynamically
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentDateString(now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }));
      setCurrentTimeString(now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Compute stats based on active schedules
  const getTodayStats = () => {
    const today = new Date();
    const todayYMD = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    let sleepMin = 0;
    let breakMin = 0;

    schedules.forEach(item => {
      const datePart = item.startTime.split('T')[0];
      if (datePart === todayYMD) {
        const start = new Date(item.startTime).getTime();
        const end = new Date(item.endTime).getTime();
        const diff = Math.round((end - start) / 60000);
        if (item.type === 'sleep') {
          sleepMin += diff;
        } else if (item.type === 'break') {
          breakMin += diff;
        }
      }
    });

    const sleepHr = (sleepMin / 60).toFixed(1);

    return {
      sleepText: sleepMin > 0 ? `${sleepHr}j` : '8.0j',
      breakText: breakMin > 0 ? `${breakMin}m` : '30m',
    };
  };

  const todayStats = getTodayStats();

  return (
    <div id="main-container" className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between selection:bg-indigo-100 dark:selection:bg-slate-800 selection:text-indigo-900 transition-colors duration-200 font-sans text-slate-800 dark:text-slate-100">
      
      {/* HEADER NAVBAR BAR */}
      <header className="bg-white/80 dark:bg-slate-900/85 border-b border-slate-200 dark:border-slate-800/85 py-3.5 px-6 sticky top-0 z-30 shadow-xs backdrop-blur-md transition-colors duration-200">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="p-2.5 bg-indigo-500 rounded-2xl text-white shrink-0">
              <Calendar className="w-5.5 h-5.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/40 font-extrabold uppercase px-2.5 py-0.5 rounded-full tracking-wider">
                  LUMINAPLANNER
                </span>
                <span className="text-slate-200 dark:text-slate-800 font-light">|</span>
                <span className="text-[9px] bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/40 font-extrabold uppercase px-2 py-0.5 rounded-full tracking-wider flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  WIB (GMT+7)
                </span>
              </div>
              <h1 className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 tracking-tight mt-0.5 break-words">
                Asisten Pembelajaran Luring, Ruang Ibadah & Evaluasi Mood AI
              </h1>
            </div>
          </div>

          {/* Navigation Controls & Themes Toggle */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            
            {/* Dark & Light Theme Switcher with pure functional Tailwind implementation */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              id="theme-toggle-btn"
              className="p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-705 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-650 dark:text-amber-300 rounded-xl transition-all cursor-pointer"
              title={isDarkMode ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Google Authentication persistence & Sync control status */}
            <div className="shrink-0 flex items-center">
              {authChecking ? (
                <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                </div>
              ) : user ? (
                <div className="flex items-center gap-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-2xl">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Google'}
                      referrerPolicy="no-referrer"
                      className="w-5.5 h-5.5 rounded-full border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div className="p-1 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-full border border-indigo-150">
                      <User2 className="w-3.5 h-3.5" />
                    </div>
                  )}
                  
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate max-w-[80px] sm:max-w-[120px] leading-tight">
                      {user.displayName}
                    </span>
                    <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 leading-none mt-0.5">
                      {token ? 'Google Terhubung' : 'Lokal (Sesi Habis)'}
                    </span>
                  </div>

                  {!token ? (
                    <button
                      onClick={handleLogin}
                      className="p-1 px-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 border border-indigo-100/50 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 rounded-md transition-all cursor-pointer"
                      title="Hubungkan Kembali Google Calendar"
                    >
                      Hubung
                    </button>
                  ) : null}

                  <button
                    onClick={handleLogout}
                    id="sign-out-navbar-btn"
                    className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-rose-600 transition-all cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  id="gsi-sign-in-btn"
                  className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 hover:border-slate-350 dark:hover:border-slate-600 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-3xs cursor-pointer transition-all active:scale-95"
                >
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-3.5 h-3.5 block shrink-0">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                  <span>Mulai Hubungkan</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* SUB-HEADER / RUNNING TIME TICKER AND PAGE ROUTING CONTROLS */}
      <div className="bg-slate-100/50 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800/50 py-2.5 px-6 transition-colors duration-200">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* LUMINAPLANNER Tabs Router */}
          <nav className="flex items-center gap-1 p-1 bg-white/70 dark:bg-slate-900 rounded-2xl border border-slate-205 dark:border-slate-800 w-full md:w-auto overflow-x-auto custom-scrollbar" id="bento-navigation-tabs">
            <button
              onClick={() => setActiveTab('home')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'home' 
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              🏠 Beranda
            </button>
            <button
              onClick={() => setActiveTab('schedules')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'schedules' 
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              📅 Penjadwalan
            </button>
            <button
              onClick={() => setActiveTab('prayer')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'prayer' 
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              🕌 Waktu Sholat
            </button>
            <button
              onClick={() => setActiveTab('mood')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'mood' 
                  ? 'bg-indigo-600 text-white dark:bg-indigo-500 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              🧠 Mood AI
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'notes' 
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              📝 Catatan
            </button>
          </nav>

          {/* Time and Date Widget */}
          <div className="flex items-center gap-3 shrink-0 text-slate-500 dark:text-slate-400 text-xs font-semibold bg-white/40 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl">
            <span className="font-sans text-slate-500 dark:text-slate-400">{currentDateString}</span>
            <span className="text-slate-200 dark:text-slate-800 font-light">|</span>
            <div className="flex items-center gap-1.5 text-slate-800 dark:text-white font-mono font-bold tracking-widest text-[13px]">
              <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>{currentTimeString}</span>
            </div>
          </div>

        </div>
      </div>

      {/* CORE CONTENT LAYOUT SWITCHER */}
      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 flex-1 min-w-0">
        
        {/* VIEW 1: HOME PAGE (The entire Bento Grid layout) */}
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-in fade-in duration-300">
            
            {/* COLUMN 1: INTERACTIVE INPUTS (lg:col-span-4) */}
            <div className="lg:col-span-4 flex flex-col gap-5 min-w-0">
              <ScheduleForm
                user={user}
                onAddSchedule={handleAddSchedule}
                isSubmitting={formSubmitting}
              />

              {/* Health stats panel row */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Metrik Kesehatan</span>
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100/10 px-2.5 py-0.5 rounded-full">Optimal</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100/30 dark:border-blue-900/30 rounded-2xl flex flex-col items-center justify-center p-3 animate-in fade-in-50">
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider">Tidur</span>
                    <span className="font-extrabold text-blue-900 dark:text-blue-200 text-lg mt-1">{todayStats.sleepText}</span>
                  </div>
                  <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100/30 dark:border-amber-900/30 rounded-2xl flex flex-col items-center justify-center p-3 animate-in fade-in-50">
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider">Rehat</span>
                    <span className="font-extrabold text-amber-900 dark:text-amber-200 text-lg mt-1">{todayStats.breakText}</span>
                  </div>
                </div>
              </div>

              {/* Productivity visualization widgets */}
              <div className="bg-indigo-600 dark:bg-indigo-950 rounded-3xl p-6 text-white flex flex-col justify-between shadow-xs relative overflow-hidden">
                <div className="absolute -right-16 -top-16 w-32 h-32 bg-indigo-500/30 dark:bg-indigo-900/30 rounded-full blur-xl animate-pulse" />
                <div>
                  <h3 className="text-xs font-bold text-indigo-100 dark:text-indigo-300 uppercase tracking-widest">Rencana Belajar</h3>
                  <p className="text-xl font-black mt-1">+12% Lebih Konsisten</p>
                  <p className="text-[10px] text-indigo-200 dark:text-indigo-400 leading-normal mt-0.5">berdasarkan siklus sholat & belajar hari ini</p>
                </div>
                <div className="flex items-end justify-between h-14 gap-1.5 mt-5">
                  <div className="w-full bg-white/20 hover:bg-white/40 rounded-md h-[40%] transition-all" title="Senin"></div>
                  <div className="w-full bg-white/25 hover:bg-white/40 rounded-md h-[60%] transition-all" title="Selasa"></div>
                  <div className="w-full bg-white/20 hover:bg-white/40 rounded-md h-[50%] transition-all" title="Rabu"></div>
                  <div className="w-full bg-white/35 hover:bg-white/40 rounded-md h-[75%] transition-all" title="Kamis"></div>
                  <div className="w-full bg-white dark:bg-slate-200 hover:opacity-90 rounded-md h-[95%] transition-all" title="Jumat"></div>
                </div>
              </div>
            </div>

            {/* COLUMN 2: ACTIVE WIDGETS & CALENDAR LIST (lg:col-span-5) */}
            <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
              <PrayerTimesSection
                user={user}
                onSyncEvent={syncEventToGoogle}
                syncLoadingState={syncLoadingState}
                syncSuccessState={syncSuccessState}
                setSyncSuccessState={setSyncSuccess}
              />
              
              <div className="flex-1">
                <SchedulesList
                  schedules={schedules}
                  onDeleteSchedule={handleDeleteSchedule}
                  onManualSync={handleManualSync}
                  isSyncingItem={syncLoadingState}
                />
              </div>
            </div>

            {/* COLUMN 3: MOOD AND NOTES PANEL (lg:col-span-3) */}
            <div className="lg:col-span-3 flex flex-col gap-5 min-w-0">
              <MoodTracker schedules={schedules} />
              <div className="flex-1">
                <NotesSection user={user} token={token} />
              </div>
            </div>

          </div>
        )}

        {/* VIEW 2: SCHEDULES ONLY PAGE */}
        {activeTab === 'schedules' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-in fade-in duration-300">
            <div className="lg:col-span-5 min-w-0">
              <ScheduleForm
                user={user}
                onAddSchedule={handleAddSchedule}
                isSubmitting={formSubmitting}
              />
            </div>
            <div className="lg:col-span-7 min-w-0">
              <SchedulesList
                schedules={schedules}
                onDeleteSchedule={handleDeleteSchedule}
                onManualSync={handleManualSync}
                isSyncingItem={syncLoadingState}
              />
            </div>
          </div>
        )}

        {/* VIEW 3: PRAYER ONLY PAGE */}
        {activeTab === 'prayer' && (
          <div className="max-w-4xl mx-auto min-w-0 animate-in fade-in duration-300">
            <PrayerTimesSection
              user={user}
              onSyncEvent={syncEventToGoogle}
              syncLoadingState={syncLoadingState}
              syncSuccessState={syncSuccessState}
              setSyncSuccessState={setSyncSuccess}
            />
          </div>
        )}

        {/* VIEW 4: MOOD AI ONLY PAGE */}
        {activeTab === 'mood' && (
          <div className="max-w-3xl mx-auto min-w-0 animate-in fade-in duration-300">
            <MoodTracker schedules={schedules} />
          </div>
        )}

        {/* VIEW 5: NOTES ONLY PAGE */}
        {activeTab === 'notes' && (
          <div className="max-w-3xl mx-auto min-w-0 h-[600px] animate-in fade-in duration-300">
            <NotesSection user={user} token={token} />
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/80 py-5 px-6 mt-12 text-center text-[11px] text-slate-405 dark:text-slate-500 transition-colors duration-200">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 font-mono">
          <p>© 2026 LUMINAPLANNER. Semua data disinkronkan secara aman dalam browser.</p>
          <div className="flex items-center gap-1.5 text-slate-450 dark:text-slate-400 font-bold">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 animate-pulse" />
            <span>Waktu Adalah Amanah - Kelola Dengan Bijak.</span>
          </div>
        </div>
      </footer>

      {/* STATE-DRIVEN NOTIFICATION ALERTS & MODALS (Extremely solid & beautiful iframe solutions) */}
      
      {/* Alert Backdrop modal overlay */}
      {alertState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200 text-left">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-3 block">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">{alertState.title}</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-6">{alertState.message}</p>
            <div className="flex justify-end">
              <button
                onClick={() => setAlertState(null)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer transition-all"
              >
                Dipahami
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Backdrop modal overlay */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200 text-left">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-6">{confirmDialog.message}</p>
            <div className="flex items-center justify-end gap-2 text-right">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer transition-all"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className="px-4 py-2 bg-indigo-605 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer transition-all"
              >
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
