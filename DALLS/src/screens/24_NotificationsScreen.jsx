import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { notificationsApi } from '../services/api';

export default function NotificationsScreen() {
  const { navigate, goBack, theme, showToast, tasks, completeTask, updateTask, setSelectedTask, isAuthenticated } = useApp();
  const isDark = theme === 'dark';

  const [alerts, setAlerts] = useState([]);
  const [alertTab, setAlertTab] = useState('unread'); // 'unread' | 'all'
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoadingAlerts(true);
    notificationsApi
      .list()
      .then((res) => setAlerts(res?.notifications || []))
      .catch(() => {})
      .finally(() => setLoadingAlerts(false));
  }, [isAuthenticated]);

  const upcomingTasks = (tasks || []).filter(
    (t) => !['completed', 'cancelled', 'skipped'].includes(t.status) && (t.scheduledDate || t.snoozedUntil)
  );
  const unreadAlerts = alerts.filter((a) => !a.isRead);
  const visibleAlerts = alertTab === 'unread' ? unreadAlerts : alerts;

  const handleMarkDone = async (task) => {
    if (busyId) return;
    setBusyId(task.id);
    try {
      const prevStatus = task.status || 'scheduled';
      await completeTask(task.id);
      showToast(`Done: ${task.title}`, {
        onUndo: () => updateTask(task.id, { status: prevStatus }),
      });
    } catch (err) {
      showToast(err.message || 'Could not complete task');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAlertRead = async (alertId) => {
    try {
      const res = await notificationsApi.markRead(alertId);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? res?.notification || { ...a, isRead: true } : a)));
    } catch (err) {
      showToast(err.message || 'Could not update notification');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, isRead: true })));
      showToast('All alerts marked read');
    } catch (err) {
      showToast(err.message || 'Could not mark alerts read');
    }
  };

  const handleDeleteAlert = async (alertId) => {
    try {
      await notificationsApi.remove(alertId);
      setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    } catch (err) {
      showToast(err.message || 'Could not delete notification');
    }
  };

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${
      isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'
    }`}>
      <header className="flex flex-col gap-3 pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className={`w-11 h-11 rounded-full border flex items-center justify-center ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
          </button>
          <h1 className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
            REMINDERS
          </h1>
          <div className="w-11" />
        </div>

        {alerts.length > 0 && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {['unread', 'all'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={alertTab === tab}
                  onClick={() => setAlertTab(tab)}
                  className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold capitalize ${
                    alertTab === tab
                      ? 'bg-[#5B45E8] text-white'
                      : isDark ? 'bg-[#1E1D1A] text-[#A29E93]' : 'bg-white text-[#5E5A52]'
                  }`}
                >
                  {tab === 'unread' ? `Unread (${unreadAlerts.length})` : `All (${alerts.length})`}
                </button>
              ))}
            </div>
            {unreadAlerts.length > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className={`min-h-[38px] px-3 text-xs font-bold underline ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
              >
                Mark all read
              </button>
            )}
          </div>
        )}
      </header>

      <main className="flex flex-col gap-4">
        {loadingAlerts && (
          <p className="text-xs opacity-60 text-center">Loading alerts...</p>
        )}

        {visibleAlerts.map((alert) => (
          <article
            key={alert.id}
            className={`rounded-3xl p-4 border flex items-center justify-between gap-3 ${
              isDark ? 'bg-[#1E1D1A] border-[#5B45E8]/50' : 'bg-white border-[#5B45E8]/40'
            } ${alert.isRead ? 'opacity-70' : ''}`}
          >
            <div className="min-w-0">
              <span className={`font-label text-[10px] uppercase font-bold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
                {alert.type}
              </span>
              <h2 className="font-headline font-bold text-sm truncate">{alert.title}</h2>
              {alert.message && <p className="text-xs opacity-75">{alert.message}</p>}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!alert.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkAlertRead(alert.id)}
                  className="min-h-[40px] px-3 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold"
                >
                  Got it
                </button>
              )}
              <button
                type="button"
                aria-label="Delete alert"
                onClick={() => handleDeleteAlert(alert.id)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#C7471C] dark:text-[#F2784B]"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
              </button>
            </div>
          </article>
        ))}

        {upcomingTasks.length === 0 ? (
          <div className={`rounded-3xl p-8 border text-center flex flex-col items-center gap-2 ${
            isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
          }`}>
            <span className="material-symbols-outlined text-4xl opacity-60" aria-hidden="true">notifications_none</span>
            <h2 className="font-headline font-bold text-lg">No active reminders</h2>
            <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Scheduled tasks will appear here as reminders.
            </p>
          </div>
        ) : (
          upcomingTasks.map((t) => {
            const prio = (t.priority || 'medium').toUpperCase();
            const badgeColor =
              prio === 'URGENT'
                ? 'bg-[#E5484D] text-white'
                : prio === 'HIGH'
                ? 'bg-[#F2784B] text-[#14130F]'
                : prio === 'MEDIUM'
                ? 'bg-[#FFD34D] text-[#14130F]'
                : 'bg-[#B9E6B8] text-[#14130F]';
            const timeLabel = t.status === 'snoozed'
              ? `Snoozed${t.scheduledTime ? ` · ${t.scheduledTime}` : ''}`
              : t.scheduledTime || (t.scheduledDate ? new Date(t.scheduledDate).toLocaleDateString() : 'Anytime');
            return (
              <article
                key={t.id}
                className={`rounded-3xl p-5 border flex flex-col gap-3 ${
                  isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 rounded-full font-label text-[10px] font-extrabold uppercase ${badgeColor}`}>
                    {prio}
                  </span>
                  <span className="font-mono text-xs tabular-nums opacity-60">
                    {timeLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTask(t);
                    navigate('task-detail');
                  }}
                  className="text-left"
                >
                  <h2 className="font-headline font-bold text-base">{t.title}</h2>
                  <span className={`text-[11px] font-medium opacity-75 ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                    {t.areas?.name || 'Personal'}
                  </span>
                </button>

                <div className={`grid ${prio === 'URGENT' || prio === 'HIGH' ? 'grid-cols-4' : 'grid-cols-3'} gap-2 pt-1`}>
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => handleMarkDone(t)}
                    className="min-h-[44px] rounded-full bg-[#B9E6B8] text-[#14130F] font-label text-xs font-bold active:scale-95 disabled:opacity-50"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTask(t);
                      navigate('snooze-skip');
                    }}
                    className={`min-h-[44px] rounded-full border font-label text-xs font-bold active:scale-95 ${
                      isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                    }`}
                  >
                    Snooze
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTask(t);
                      navigate('replan');
                    }}
                    className={`min-h-[44px] rounded-full border font-label text-xs font-bold active:scale-95 ${
                      isDark ? 'border-[#3A3935] text-[#A29E93]' : 'border-[#E3DAC4] text-[#5E5A52]'
                    }`}
                  >
                    Replan
                  </button>
                  {(prio === 'URGENT' || prio === 'HIGH') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTask(t);
                        navigate('urgent-reminder');
                      }}
                      className="min-h-[44px] rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold active:scale-95"
                    >
                      Focus
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}
