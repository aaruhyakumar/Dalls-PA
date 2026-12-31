import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { authApi } from '../services/api';
import { validatePassword } from '../services/validation';

export default function ProfileScreen() {
  const {
    navigate,
    goBack,
    theme,
    showToast,
    user,
    profile,
    areas,
    tasks,
    projects,
    goals,
    habits,
    updateProfile,
    logout,
    isAuthenticated,
  } = useApp();
  const isDark = theme === 'dark';

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [saving, setSaving] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast('Enter your current password');
      return;
    }
    if (!validatePassword(newPassword)) {
      showToast('New password needs 8+ chars with upper, lower, and a number');
      return;
    }
    setChangingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setShowPasswordForm(false);
      showToast('Password updated successfully');
    } catch (err) {
      showToast(err.message || 'Could not update password');
    } finally {
      setChangingPassword(false);
    }
  };

  const palette = [
    'bg-[#C9BEFF] text-[#14130F]',
    'bg-[#FFD34D] text-[#14130F]',
    'bg-[#F7B2C7] text-[#14130F]',
    'bg-[#B9E6B8] text-[#14130F]',
    'bg-[#BDE0F5] text-[#14130F]',
  ];

  const displayName = user?.fullName || user?.username || 'Guest';
  const initial = displayName.charAt(0).toUpperCase();
  const bestStreak = (habits || []).reduce(
    (max, h) => Math.max(max, Number(h.streakBest) || Number(h.streakCurrent) || 0),
    0
  );

  const openEditor = () => {
    setFullName(user?.fullName || '');
    setUsername(user?.username || '');
    setEditing(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('Full name is required');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        ...(username.trim() ? { username: username.trim() } : {}),
      });
      setEditing(false);
      showToast('Profile updated');
    } catch (err) {
      showToast(err.message || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      user,
      profile,
      areas,
      projects,
      tasks,
      goals,
      habits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dalls-profile-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Core data exported as JSON');
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex items-center justify-between pb-4">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>
        <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          PROFILE
        </span>
        <button
          type="button"
          aria-label="Open Settings"
          onClick={() => navigate('settings')}
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">settings</span>
        </button>
      </header>

      <main className="flex flex-col gap-6">
        <section className={`p-6 rounded-3xl border flex flex-col gap-4 ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
        }`}>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#B9E6B8] text-[#14130F] flex items-center justify-center font-headline font-extrabold text-2xl shrink-0">
              {initial}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-headline font-extrabold text-xl truncate">{displayName}</h1>
                {isAuthenticated && !editing && (
                  <button
                    type="button"
                    aria-label="Edit profile"
                    onClick={openEditor}
                    className={`min-h-[44px] px-3 text-xs font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
                  >
                    Edit
                  </button>
                )}
              </div>
              {user?.email && (
                <span className={`text-xs truncate ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  {user.email}
                </span>
              )}
              <div className="flex items-center gap-2 mt-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-[10px] font-bold">
                  {bestStreak}-Day Best Streak
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#5B45E8] text-white font-label text-[10px] font-bold">
                  {(tasks || []).filter((t) => t.status === 'completed').length} Done
                </span>
              </div>
            </div>
          </div>

          {editing && (
            <form onSubmit={handleSaveProfile} className="pt-3 border-t border-gray-500/20 flex flex-col gap-2.5">
              <input
                type="text"
                required
                aria-label="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className={`min-h-[44px] px-3 rounded-xl border text-sm ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <input
                type="text"
                aria-label="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (3-20 chars)"
                className={`min-h-[44px] px-3 rounded-xl border text-sm ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 min-h-[44px] rounded-full bg-[#5B45E8] text-white font-label text-xs font-bold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className={`min-h-[44px] px-4 rounded-full border font-label text-xs font-bold ${
                    isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="flex flex-col gap-2.5">
          <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
            ACTIVE AREAS
          </span>
          {areas.length === 0 ? (
            <div className={`p-4 rounded-2xl border text-xs ${isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#C8C3B8]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'}`}>
              No areas created yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {areas.map((a, idx) => {
                const count = (tasks || []).filter(
                  (t) => t.status !== 'completed' && (t.areaId === a.id || t.areas?.id === a.id)
                ).length;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigate('areas')}
                    className={`p-3.5 rounded-2xl ${palette[idx % palette.length]} flex flex-col justify-between text-left min-h-[72px]`}
                  >
                    <span className="font-headline font-bold text-sm truncate w-full">{a.name}</span>
                    <span className="text-[11px] font-semibold opacity-90">{count} active</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className={`rounded-3xl border divide-y overflow-hidden ${
          isDark ? 'bg-[#1E1D1A] border-[#3A3935] divide-[#3A3935]' : 'bg-white border-[#E3DAC4] divide-[#E3DAC4]'
        }`}>
          <button
            type="button"
            onClick={() => navigate('done-log')}
            className="w-full min-h-[52px] p-4 flex items-center justify-between text-left hover:bg-black/5 dark:hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[#5B45E8]">history_edu</span>
              <span className="font-headline font-bold text-sm">Done Log &amp; Proof of Work</span>
            </div>
            <span className="material-symbols-outlined text-[18px] opacity-60">chevron_right</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('goals')}
            className="w-full min-h-[52px] p-4 flex items-center justify-between text-left hover:bg-black/5 dark:hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[#9A6B00] dark:text-[#FFD34D]">flag</span>
              <span className="font-headline font-bold text-sm">Goals</span>
            </div>
            <span className="material-symbols-outlined text-[18px] opacity-60">chevron_right</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('routine-setup')}
            className="w-full min-h-[52px] p-4 flex items-center justify-between text-left hover:bg-black/5 dark:hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[#1F6B3B] dark:text-[#B9E6B8]">schedule</span>
              <span className="font-headline font-bold text-sm">Routine Setup</span>
            </div>
            <span className="material-symbols-outlined text-[18px] opacity-60">chevron_right</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('settings')}
            className="w-full min-h-[52px] p-4 flex items-center justify-between text-left hover:bg-black/5 dark:hover:bg-white/5"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[#B33A63] dark:text-[#F7B2C7]">tune</span>
              <span className="font-headline font-bold text-sm">Settings</span>
            </div>
            <span className="material-symbols-outlined text-[18px] opacity-60">chevron_right</span>
          </button>
        </section>

        {isAuthenticated && (
          showPasswordForm ? (
            <form
              onSubmit={handleChangePassword}
              className={`rounded-3xl p-4 border flex flex-col gap-2.5 ${
                isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
              }`}
            >
              <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
                Change Password
              </span>
              <input
                type="password"
                aria-label="Current password"
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <input
                type="password"
                aria-label="New password"
                placeholder="New password (8+ chars, Aa1)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="flex-1 min-h-[44px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold disabled:opacity-50"
                >
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm(false);
                    setCurrentPassword('');
                    setNewPassword('');
                  }}
                  className={`min-h-[44px] px-4 rounded-full border font-label text-xs font-bold ${
                    isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                  }`}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowPasswordForm(true)}
              className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 ${
                isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">lock</span>
              <span>Change Password</span>
            </button>
          )
        )}

        <button
          type="button"
          onClick={handleExport}
          className={`w-full min-h-[44px] rounded-full border font-label text-xs font-bold flex items-center justify-center gap-1.5 ${
            isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">download</span>
          <span>Export All Data (JSON)</span>
        </button>

        {isAuthenticated && (
          confirmLogout ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={logout}
                className="flex-1 min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
                <span>Confirm Log Out</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className={`flex-1 min-h-[44px] rounded-full border font-label text-xs font-bold ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="w-full min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              <span>Log out</span>
            </button>
          )
        )}
      </main>
    </div>
  );
}
