import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

export default function WelcomePermissionsScreen() {
  const {
    navigate,
    goBack,
    theme,
    dallsTone,
    setDallsTone,
    areas,
    createArea,
    isAuthenticated,
    updateSettings,
    showToast,
  } = useApp();
  const isDark = theme === 'dark';

  const [currentStep, setCurrentStep] = useState(1); // 1: Areas, 2: Routine Setup, 3: Permissions & Tone
  const [selectedAreas, setSelectedAreas] = useState(() => areas.map((a) => a.name));
  const [customArea, setCustomArea] = useState('');
  const [micGranted, setMicGranted] = useState(false);
  const [notifGranted, setNotifGranted] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (areas.length > 0 && selectedAreas.length === 0) {
      setSelectedAreas(areas.map((a) => a.name));
    }
  }, [areas, selectedAreas.length]);

  const areaSuggestions = [
    { id: 'Work', color: 'bg-lilac text-on-lilac' },
    { id: 'Personal', color: 'bg-sky text-on-sky' },
    { id: 'Study', color: 'bg-yellow text-on-yellow' },
    { id: 'Health', color: 'bg-green text-on-green' },
    { id: 'Projects', color: 'bg-orange text-on-orange' },
  ];

  const toggleArea = (id) => {
    setSelectedAreas((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const handleAddCustomArea = (e) => {
    e.preventDefault();
    const trimmed = customArea.trim();
    if (!trimmed) return;
    if (!selectedAreas.includes(trimmed)) {
      setSelectedAreas((prev) => [...prev, trimmed]);
    }
    setCustomArea('');
  };

  const syncSelectedAreas = async () => {
    if (!isAuthenticated || selectedAreas.length === 0) return;
    const existingNames = new Set(areas.map((a) => a.name.toLowerCase()));
    for (const name of selectedAreas) {
      if (!existingNames.has(name.toLowerCase())) {
        await createArea({ name });
      }
    }
  };

  const requestMicrophone = async () => {
    if (micGranted) {
      setMicGranted(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Microphone API unavailable in this browser');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicGranted(true);
      showToast('Microphone access granted');
    } catch {
      setMicGranted(false);
      showToast('Microphone permission denied');
    }
  };

  const requestNotifications = async () => {
    if (notifGranted) {
      setNotifGranted(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications unavailable');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';
      setNotifGranted(granted);
      showToast(granted ? 'Notifications enabled' : 'Notifications permission not granted');
    } catch {
      showToast('Could not request notification permission');
    }
  };

  const getToneLabel = (val) => {
    if (val === '1') return { name: 'Gentle', quote: '"Whenever you have a free 25 minutes, your next task is ready."' };
    if (val === '3') return { name: 'Firm', quote: '"Your top task is due soon and not started yet. Start a focus block now."' };
    return { name: 'Balanced', quote: '"Your top task is coming up. Want to start a 25-min focus block now?"' };
  };

  const toneInfo = getToneLabel(dallsTone || '2');

  const handleOpenRoutineSetup = async () => {
    setSaving(true);
    try {
      await syncSelectedAreas();
      navigate('routine-setup');
    } catch (err) {
      showToast(err.message || 'Could not save areas before opening Routine Setup');
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await syncSelectedAreas();
      if (isAuthenticated) {
        await updateSettings({
          dallsTone: Number(dallsTone) || 2,
          notificationEnabled: notifGranted,
        });
      }
      showToast('Setup saved');
      navigate('today');
    } catch (err) {
      showToast(err.message || 'Could not save setup preferences');
    } finally {
      setSaving(false);
    }
  };

  const containerBg = isDark ? 'bg-dark-surface text-dark-on-surface' : 'bg-light-surface text-light-on-surface';
  const cardBg = isDark ? 'bg-dark-surface-container-lowest border-dark-outline-variant' : 'bg-light-surface-container-lowest border-light-outline-variant';
  const mutedText = isDark ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant';

  return (
    <div className="app-screen w-full">
      <div className={`min-h-screen max-w-md mx-auto ${containerBg} flex flex-col justify-between px-page-margin pt-6 pb-8 gap-5`}>
        <header className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => {
              if (currentStep > 1) setCurrentStep(currentStep - 1);
              else goBack();
            }}
            className={`w-11 h-11 rounded-full ${cardBg} border flex items-center justify-center`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">arrow_back</span>
          </button>
          <span className={`px-3 py-1 rounded-full ${cardBg} border font-label text-label-sm uppercase font-bold`}>
            STEP {currentStep} OF 3
          </span>
        </header>

        {currentStep === 1 && (
          <main className="flex flex-col gap-5 flex-1 my-auto">
            <div>
              <span className="px-3 py-1 rounded-full bg-yellow text-on-yellow font-label text-label-sm uppercase font-bold">
                PERSONALIZATION
              </span>
              <h1 className="font-headline text-headline-lg mt-2 text-balance">Choose your focus areas</h1>
              <p className={`font-body text-body-md ${mutedText} mt-1`}>
                Select or add the areas of your life you want to organize.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              {areaSuggestions.map((area) => {
                const isSelected = selectedAreas.includes(area.id);
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => toggleArea(area.id)}
                    className={`min-h-12 px-4 rounded-full font-label text-label-md flex items-center gap-2 transition-all active:scale-95 ${
                      isSelected
                        ? `${area.color} border-2 border-black/30 font-bold shadow-md`
                        : `${cardBg} border opacity-75`
                    }`}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                      {isSelected ? 'check_circle' : 'add_circle'}
                    </span>
                    <span>{area.id}</span>
                  </button>
                );
              })}
              {selectedAreas
                .filter((name) => !areaSuggestions.some((s) => s.id === name))
                .map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleArea(name)}
                    className="min-h-12 px-4 rounded-full font-label text-label-md flex items-center gap-2 bg-yellow text-on-yellow border-2 border-black/30 font-bold shadow-md"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">check_circle</span>
                    <span>{name}</span>
                  </button>
                ))}
            </div>

            <form onSubmit={handleAddCustomArea} className="flex gap-2">
              <label htmlFor="custom-area-input" className="sr-only">
                Custom focus area
              </label>
              <input
                id="custom-area-input"
                type="text"
                value={customArea}
                onChange={(e) => setCustomArea(e.target.value)}
                placeholder="Add custom area..."
                className={`flex-1 min-h-11 px-4 rounded-full border font-body text-body-sm focus:outline-none ${cardBg}`}
              />
              <button
                type="submit"
                className="min-h-11 px-4 rounded-full bg-violet text-white font-label text-label-sm font-bold"
              >
                Add
              </button>
            </form>

            <div className={`p-4 rounded-2xl ${cardBg} border flex items-center gap-3 mt-2`}>
              <span className="w-10 h-10 rounded-full bg-violet text-on-violet flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">auto_awesome</span>
              </span>
              <p className={`font-body text-body-sm ${mutedText}`}>
                {selectedAreas.length} {selectedAreas.length === 1 ? 'area' : 'areas'} selected. You can add or edit areas anytime.
              </p>
            </div>
          </main>
        )}

        {currentStep === 2 && (
          <main className="flex flex-col gap-5 flex-1 my-auto">
            <div>
              <span className="px-3 py-1 rounded-full bg-lilac text-on-lilac font-label text-label-sm uppercase font-bold">
                TIMETABLE FOUNDATION
              </span>
              <h1 className="font-headline text-headline-lg mt-2 text-balance">Set up your daily routine</h1>
              <p className={`font-body text-body-md ${mutedText} mt-1`}>
                Add your recurring fixed blocks in Routine Setup so tasks schedule around your real availability.
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleOpenRoutineSetup}
              className="min-h-12 w-full rounded-2xl bg-violet text-on-violet font-label text-label-md flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-60"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">edit_calendar</span>
              <span>{saving ? 'Saving areas...' : 'Save Areas & Open Routine Setup'}</span>
            </button>
          </main>
        )}

        {currentStep === 3 && (
          <main className="flex flex-col gap-4 flex-1 overflow-y-auto">
            <div>
              <h1 className="font-headline text-headline-lg text-balance">Permissions & Tone</h1>
              <p className={`font-body text-body-md ${mutedText} mt-1`}>
                Enable voice capture, reminders, and choose how firm Dalls should be.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className={`p-4 rounded-xl ${cardBg} border flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-yellow text-on-yellow flex items-center justify-center">
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">mic</span>
                  </span>
                  <div>
                    <h3 className="font-title text-title-md">Microphone</h3>
                    <p className={`font-body text-body-sm ${mutedText}`}>Voice task capture</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={micGranted}
                  aria-label="Toggle microphone permission"
                  onClick={requestMicrophone}
                  className="min-h-11 px-2 flex items-center"
                >
                  <span
                    className={`w-12 h-7 rounded-full transition-colors flex items-center px-1 ${
                      micGranted ? 'bg-yellow justify-end' : 'bg-gray-600 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-black/80" />
                  </span>
                </button>
              </div>

              <div className={`p-4 rounded-xl ${cardBg} border flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-orange text-on-orange flex items-center justify-center">
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">notifications</span>
                  </span>
                  <div>
                    <h3 className="font-title text-title-md">Notifications</h3>
                    <p className={`font-body text-body-sm ${mutedText}`}>Reminders & nudges</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifGranted}
                  aria-label="Toggle notifications permission"
                  onClick={requestNotifications}
                  className="min-h-11 px-2 flex items-center"
                >
                  <span
                    className={`w-12 h-7 rounded-full transition-colors flex items-center px-1 ${
                      notifGranted ? 'bg-yellow justify-end' : 'bg-gray-600 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-black/80" />
                  </span>
                </button>
              </div>
            </div>

            <div className={`p-4 rounded-2xl ${cardBg} border flex flex-col gap-3 mt-1`}>
              <div className="flex items-center justify-between">
                <label htmlFor="onboarding-tone-range" className="font-label text-label-sm uppercase">
                  ADVISOR TONE
                </label>
                <span className="px-2.5 py-0.5 rounded-full bg-yellow text-on-yellow font-label text-label-sm font-bold">
                  {toneInfo.name}
                </span>
              </div>
              <input
                id="onboarding-tone-range"
                type="range"
                min="1"
                max="3"
                value={dallsTone || '2'}
                onChange={(e) => setDallsTone(e.target.value)}
                className="w-full accent-yellow cursor-pointer min-h-11"
              />
              <p className={`font-body text-body-sm italic ${mutedText}`}>
                {toneInfo.quote}
              </p>
            </div>
          </main>
        )}

        <footer>
          {currentStep < 3 ? (
            <button
              type="button"
              onClick={() => setCurrentStep(currentStep + 1)}
              className="min-h-12 w-full rounded-full bg-yellow text-on-yellow font-label text-label-lg flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <span>Continue</span>
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">arrow_forward</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="min-h-12 w-full rounded-full bg-yellow text-on-yellow font-label text-label-lg flex items-center justify-center gap-2 active:scale-95 transition-transform font-bold disabled:opacity-60"
            >
              <span>{saving ? 'Saving...' : 'Go to Today'}</span>
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">rocket_launch</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
