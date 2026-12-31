import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { expensesApi } from '../services/api';
import { getLocalDateKey } from '../utils/dateTime';
import { loadStored, saveStored } from '../utils/storage';

const CATEGORIES = [
  { key: 'all', label: 'All', icon: 'grid_view' },
  { key: 'food', label: 'Food', icon: 'restaurant' },
  { key: 'transport', label: 'Transport', icon: 'directions_car' },
  { key: 'shopping', label: 'Shopping', icon: 'shopping_bag' },
  { key: 'health', label: 'Health', icon: 'favorite' },
  { key: 'education', label: 'Education', icon: 'school' },
  { key: 'entertainment', label: 'Fun', icon: 'sports_esports' },
  { key: 'bills', label: 'Bills', icon: 'receipt_long' },
  { key: 'other', label: 'Other', icon: 'more_horiz' },
];

const CATEGORY_COLORS = {
  food: 'bg-[#FFD34D] text-[#14130F]',
  transport: 'bg-[#BDE0F5] text-[#14130F]',
  shopping: 'bg-[#F7B2C7] text-[#14130F]',
  health: 'bg-[#B9E6B8] text-[#14130F]',
  education: 'bg-[#C9BEFF] text-[#14130F]',
  entertainment: 'bg-[#F2784B] text-[#14130F]',
  bills: 'bg-[#A29E93] text-white',
  other: 'bg-[#3A3935] text-white',
};

const getCurrentMonthKey = () => getLocalDateKey().slice(0, 7);

const formatAmount = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount);

const formatDate = (iso) => {
  if (!iso) return '';
  const str = String(iso).slice(0, 10);
  const parts = str.split('-').map(Number);
  const d = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const makeEmptyForm = (defaultDate) => ({
  title: '',
  amount: '',
  category: 'other',
  date: defaultDate || getLocalDateKey(),
  note: '',
});

export default function ExpensesScreen() {
  const { goBack, theme, showToast, isAuthenticated, navigate } = useApp();
  const isDark = theme === 'dark';

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(() => makeEmptyForm());
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [monthlyBudget, setMonthlyBudget] = useState(() => Number(loadStored('dalls_monthly_budget', 0)) || 0);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');

  const loadExpenses = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setLoadError('');
    try {
      const data = await expensesApi.list({ month: selectedMonth });
      setExpenses(Array.isArray(data?.expenses) ? data.expenses : Array.isArray(data) ? data : []);
    } catch (err) {
      const msg = err.message || 'Could not load expenses';
      setLoadError(msg);
      showToast(msg);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, selectedMonth, showToast]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  useEffect(() => {
    if (!showForm) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeForm(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const openAdd = () => {
    setEditingId(null);
    const today = getLocalDateKey();
    const defaultDate = today.slice(0, 7) === selectedMonth ? today : `${selectedMonth}-01`;
    setForm(makeEmptyForm(defaultDate));
    setShowForm(true);
  };

  const openEdit = (exp) => {
    setEditingId(exp.id);
    setForm({
      title: exp.title || '',
      amount: String(exp.amount || ''),
      category: exp.category || 'other',
      date: exp.date ? String(exp.date).slice(0, 10) : getLocalDateKey(),
      note: exp.note || '',
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(makeEmptyForm());
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { showToast('Please enter a description'); return; }
    const amt = parseFloat(form.amount);
    if (!form.amount || isNaN(amt) || amt <= 0) { showToast('Please enter a valid amount'); return; }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        amount: amt,
        category: form.category,
        date: form.date,
        note: form.note.trim() || null,
      };
      if (editingId) {
        const updated = await expensesApi.update(editingId, payload);
        const item = updated?.expense || updated;
        if (String(item.date || '').slice(0, 7) === selectedMonth) {
          setExpenses((prev) => prev.map((e) => (e.id === editingId ? item : e)));
        } else {
          setExpenses((prev) => prev.filter((e) => e.id !== editingId));
        }
        showToast('Expense updated');
      } else {
        const created = await expensesApi.create(payload);
        const item = created?.expense || created;
        if (String(item.date || '').slice(0, 7) === selectedMonth) {
          setExpenses((prev) => [item, ...prev]);
        }
        if (activeCategory !== 'all' && activeCategory !== item.category) {
          setActiveCategory('all');
        }
        showToast('Expense added');
      }
      closeForm();
    } catch (err) {
      showToast(err.message || 'Could not save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await expensesApi.remove(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      setConfirmDeleteId(null);
      showToast('Expense deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete expense');
    }
  };

  // Filtering
  const filtered = expenses.filter((e) => activeCategory === 'all' || e.category === activeCategory);

  const handleSaveBudget = (e) => {
    e.preventDefault();
    const val = parseFloat(budgetDraft);
    if (!Number.isFinite(val) || val < 0) {
      showToast('Enter a valid budget amount');
      return;
    }
    const clean = val === 0 ? 0 : Math.round(val);
    setMonthlyBudget(clean);
    saveStored('dalls_monthly_budget', clean);
    setEditingBudget(false);
    showToast(clean > 0 ? `Monthly budget set to ${formatAmount(clean)}` : 'Monthly budget cleared');
  };

  const handleExportCsv = () => {
    if (expenses.length === 0) {
      showToast('No expenses to export for this month');
      return;
    }
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Date', 'Title', 'Category', 'Amount (INR)', 'Note'],
      ...expenses.map((e) => [String(e.date || '').slice(0, 10), e.title, e.category, Number(e.amount).toFixed(2), e.note || '']),
    ];
    const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dalls-expenses-${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${expenses.length} expenses as CSV`);
  };

  // Totals
  const totalSpent = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const budgetPct = monthlyBudget > 0 ? Math.min(100, Math.round((totalSpent / monthlyBudget) * 100)) : 0;
  const budgetOver = monthlyBudget > 0 && totalSpent > monthlyBudget;
  const categoryTotals = CATEGORIES.slice(1).map((cat) => ({
    ...cat,
    total: expenses.filter((e) => e.category === cat.key).reduce((s, e) => s + (Number(e.amount) || 0), 0),
  })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);

  // Month navigation
  const changeMonth = (dir) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + dir, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const [mYear, mNum] = selectedMonth.split('-').map(Number);
  const monthLabel = new Date(mYear, mNum - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const cardBase = `rounded-3xl border ${isDark ? 'bg-[#1E1D1A] border-[#3A3935]' : 'bg-white border-[#E3DAC4]'}`;

  return (
    <div className={`min-h-screen w-full px-4 pt-6 pb-28 ${isDark ? 'bg-[#0E0E0C] text-white' : 'bg-[#FAF5EA] text-[#14130F]'}`}>

      {/* Header */}
      <header className="flex items-center justify-between pb-4">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className={`w-11 h-11 rounded-full border flex items-center justify-center ${isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'}`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
        </button>
        <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>
          EXPENSES
        </span>
        <button
          type="button"
          onClick={openAdd}
          aria-label="Add expense"
          className="w-11 h-11 rounded-full bg-[#FFD34D] text-[#14130F] flex items-center justify-center"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">add</span>
        </button>
      </header>

      <div className="flex flex-col gap-5">

        {/* Month Selector */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
            className={`w-10 h-10 rounded-full border flex items-center justify-center ${isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'}`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_left</span>
          </button>
          <h1 className="font-headline font-extrabold text-xl tracking-tight">{monthLabel}</h1>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
            disabled={selectedMonth >= getCurrentMonthKey()}
            className={`w-10 h-10 rounded-full border flex items-center justify-center disabled:opacity-30 ${isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'}`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
          </button>
        </div>

        {/* Total Card */}
        <section className={`${cardBase} p-5 flex flex-col gap-3`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>TOTAL SPENT</span>
              <span className="font-headline font-extrabold text-3xl tabular-nums">{formatAmount(totalSpent)}</span>
              <span className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'} this month
              </span>
            </div>
            <div className="w-14 h-14 rounded-full bg-[#FFD34D] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[28px] text-[#14130F]" aria-hidden="true">account_balance_wallet</span>
            </div>
          </div>

          {monthlyBudget > 0 && !editingBudget && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-gray-500/20">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{budgetOver ? 'Over budget!' : `${budgetPct}% of ${formatAmount(monthlyBudget)}`}</span>
                <span className={`tabular-nums ${budgetOver ? 'text-[#F2784B]' : isDark ? 'text-[#B9E6B8]' : 'text-[#1F6B3B]'}`}>
                  {budgetOver ? `+${formatAmount(totalSpent - monthlyBudget)}` : `${formatAmount(monthlyBudget - totalSpent)} left`}
                </span>
              </div>
              <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#3A3935]' : 'bg-[#E3DAC4]'}`}>
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    budgetOver ? 'bg-[#F2784B]' : budgetPct >= 80 ? 'bg-[#FFD34D]' : 'bg-[#B9E6B8]'
                  }`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>
          )}

          {editingBudget ? (
            <form onSubmit={handleSaveBudget} className="flex items-center gap-2 pt-2 border-t border-gray-500/20">
              <input
                type="number"
                min="0"
                step="1"
                aria-label="Monthly budget in INR"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                placeholder="Monthly budget (0 clears)"
                className={`flex-1 min-h-[40px] px-3 rounded-xl border text-xs font-bold ${
                  isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                }`}
              />
              <button type="submit" className="min-h-[40px] px-3.5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-xs font-bold">
                Save
              </button>
              <button type="button" onClick={() => setEditingBudget(false)} className="min-h-[40px] px-2 text-xs font-bold opacity-70">
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 pt-2 border-t border-gray-500/20">
              <button
                type="button"
                onClick={() => {
                  setBudgetDraft(monthlyBudget ? String(monthlyBudget) : '');
                  setEditingBudget(true);
                }}
                className={`min-h-[38px] px-3 rounded-full border font-label text-xs font-bold ${
                  isDark ? 'border-[#3A3935] text-[#C9BEFF]' : 'border-[#E3DAC4] text-[#5B45E8]'
                }`}
              >
                {monthlyBudget > 0 ? 'Edit Budget' : 'Set Budget'}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className={`min-h-[38px] px-3 rounded-full border font-label text-xs font-bold flex items-center gap-1 ${
                  isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">download</span>
                <span>CSV</span>
              </button>
            </div>
          )}
        </section>

        {/* Category Breakdown */}
        {categoryTotals.length > 0 && (
          <section className={`${cardBase} p-4 flex flex-col gap-3`}>
            <span className={`font-label text-xs uppercase font-extrabold ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}>BY CATEGORY</span>
            <div className="flex flex-col gap-2">
              {categoryTotals.map((cat) => {
                const pct = totalSpent > 0 ? (cat.total / totalSpent) * 100 : 0;
                return (
                  <div key={cat.key} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{cat.icon}</span>
                        {cat.label}
                      </span>
                      <span className="tabular-nums">{formatAmount(cat.total)}</span>
                    </div>
                    <div className={`h-1.5 rounded-full ${isDark ? 'bg-[#3A3935]' : 'bg-[#E3DAC4]'}`}>
                      <div
                        className="h-1.5 rounded-full bg-[#5B45E8] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Category Filter Chips */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Filter by category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              aria-pressed={activeCategory === cat.key}
              className={`shrink-0 min-h-[44px] px-3.5 rounded-full font-label text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                activeCategory === cat.key
                  ? 'bg-[#5B45E8] text-white border-[#5B45E8]'
                  : isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-[#A29E93]' : 'bg-white border-[#E3DAC4] text-[#5E5A52]'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{cat.icon}</span>
              {cat.label}
            </button>
          ))}
        </div>

        {/* Expense List */}
        <section className="flex flex-col gap-2.5">
          {loading ? (
            <div className={`${cardBase} p-8 flex items-center justify-center gap-2`}>
              <span className="dot-1 w-2 h-2 rounded-full bg-[#5B45E8] inline-block" />
              <span className="dot-2 w-2 h-2 rounded-full bg-[#5B45E8] inline-block" />
              <span className="dot-3 w-2 h-2 rounded-full bg-[#5B45E8] inline-block" />
            </div>
          ) : loadError ? (
            <div className={`${cardBase} p-8 flex flex-col items-center gap-3 text-center`}>
              <span className="material-symbols-outlined text-4xl text-[#C7471C] dark:text-[#F2784B]" aria-hidden="true">error</span>
              <p className="text-sm font-semibold">{loadError}</p>
              <button
                type="button"
                onClick={loadExpenses}
                className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold"
              >
                Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className={`${cardBase} p-8 flex flex-col items-center gap-3 text-center`}>
              <span className="material-symbols-outlined text-4xl opacity-40" aria-hidden="true">receipt_long</span>
              <p className={`text-sm ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                {activeCategory === 'all' ? 'No expenses yet this month.' : `No ${activeCategory} expenses this month.`}
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                {activeCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`min-h-[44px] px-4 rounded-full border font-label text-xs font-bold ${isDark ? 'border-[#3A3935] text-white' : 'border-[#E3DAC4] text-[#14130F]'}`}
                  >
                    Show all categories
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAdd}
                  className="min-h-[44px] px-5 rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-bold"
                >
                  Add first expense
                </button>
              </div>
            </div>
          ) : (
            filtered.map((exp, idx) => {
              const colorClass = CATEGORY_COLORS[exp.category] || CATEGORY_COLORS.other;
              return (
                <motion.article
                  key={exp.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.03, 0.18), duration: 0.22 }}
                  className={`${cardBase} p-4 flex items-center gap-3`}
                >
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${colorClass}`}>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {CATEGORIES.find((c) => c.key === exp.category)?.icon || 'more_horiz'}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-headline font-bold text-sm truncate">{exp.title}</p>
                    <p className={`text-xs ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
                      {exp.category} · {formatDate(exp.date)}
                      {exp.note ? ` · ${exp.note}` : ''}
                    </p>
                  </div>
                  <span className="font-headline font-extrabold text-base tabular-nums shrink-0">
                    {formatAmount(exp.amount)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {confirmDeleteId === exp.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(exp.id)}
                          className="min-h-[44px] px-3 rounded-full bg-[#F2784B] text-[#14130F] font-label text-xs font-bold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[44px] px-2 text-xs font-bold opacity-60"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          aria-label={`Edit ${exp.title}`}
                          className={`w-11 h-11 rounded-full flex items-center justify-center ${isDark ? 'text-[#C9BEFF]' : 'text-[#5B45E8]'}`}
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(exp.id)}
                          aria-label={`Delete ${exp.title}`}
                          className="w-11 h-11 rounded-full flex items-center justify-center text-[#C7471C] dark:text-[#F2784B]"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </motion.article>
              );
            })
          )}
        </section>

        {/* Not logged in nudge */}
        {!isAuthenticated && (
          <div className={`${cardBase} p-5 flex flex-col items-center gap-3 text-center`}>
            <p className={`text-sm ${isDark ? 'text-[#A29E93]' : 'text-[#5E5A52]'}`}>
              Log in to save and sync your expenses across devices.
            </p>
            <button
              type="button"
              onClick={() => navigate('login')}
              className="min-h-[44px] px-5 rounded-full bg-[#5B45E8] text-white font-label text-sm font-bold"
            >
              Log in
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Form Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) closeForm(); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-form-title"
            className={`w-full max-w-md rounded-t-3xl border-t px-5 pt-4 pb-10 flex flex-col gap-4 shadow-2xl ${
              isDark ? 'bg-[#1E1D1A] border-[#3A3935] text-white' : 'bg-white border-[#E3DAC4] text-[#14130F]'
            }`}
          >
            {/* Drag handle */}
            <div className={`w-10 h-1.5 rounded-full mx-auto ${isDark ? 'bg-[#3A3935]' : 'bg-[#E3DAC4]'}`} aria-hidden="true" />

            <div className="flex items-center justify-between">
              <h2 id="expense-form-title" className="font-headline font-extrabold text-lg">
                {editingId ? 'Edit Expense' : 'Add Expense'}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close form"
                className={`w-10 h-10 rounded-full flex items-center justify-center ${isDark ? 'bg-[#2A2926] text-white' : 'bg-[#F3EDE0] text-[#14130F]'}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
              </button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col gap-3.5">
              {/* Description */}
              <div className="flex flex-col gap-1">
                <label htmlFor="exp-title" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Description
                </label>
                <input
                  id="exp-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Lunch at Subway"
                  className={`min-h-[48px] px-4 rounded-xl border text-sm font-medium ${
                    isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                />
              </div>

              {/* Amount + Date row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="exp-amount" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                    Amount (₹)
                  </label>
                  <input
                    id="exp-amount"
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    value={form.amount}
                    onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                    placeholder="0"
                    className={`min-h-[48px] px-4 rounded-xl border text-sm font-bold tabular-nums ${
                      isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                    }`}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="exp-date" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                    Date
                  </label>
                  <input
                    id="exp-date"
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                    className={`min-h-[48px] px-3 rounded-xl border text-sm font-bold ${
                      isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                    }`}
                  />
                </div>
              </div>

              {/* Category */}
              <div className="flex flex-col gap-1.5">
                <span className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Category
                </span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.slice(1).map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, category: cat.key }))}
                      aria-pressed={form.category === cat.key}
                      className={`min-h-[44px] px-3 rounded-full font-label text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        form.category === cat.key
                          ? 'bg-[#5B45E8] text-white'
                          : isDark ? 'bg-[#2A2926] text-[#A29E93]' : 'bg-[#F3EDE0] text-[#5E5A52]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{cat.icon}</span>
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Note (optional) */}
              <div className="flex flex-col gap-1">
                <label htmlFor="exp-note" className={`font-label text-xs uppercase font-bold ${isDark ? 'text-[#C8C3B8]' : 'text-[#5E5A52]'}`}>
                  Note (optional)
                </label>
                <input
                  id="exp-note"
                  type="text"
                  value={form.note}
                  onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                  placeholder="Any extra detail..."
                  className={`min-h-[48px] px-4 rounded-xl border text-sm ${
                    isDark ? 'bg-[#0E0E0C] border-[#3A3935] text-white' : 'bg-[#FAF5EA] border-[#E3DAC4] text-[#14130F]'
                  }`}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[52px] rounded-full bg-[#FFD34D] text-[#14130F] font-label text-sm font-extrabold flex items-center justify-center active:scale-95 transition-transform disabled:opacity-60 mt-1"
              >
                {saving ? 'Saving...' : editingId ? 'Update Expense' : 'Save Expense'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
