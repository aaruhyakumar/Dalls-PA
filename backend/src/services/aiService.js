const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const taskService = require('./taskService');
const areaService = require('./areaService');
const expenseService = require('./expenseService');
const habitsService = require('./habitsService');
const goalsService = require('./goalsService');
const workspaceService = require('./workspaceService');
const handleDatabaseError = require('../utils/handleDatabaseError');

const safeCall = async (fn, fallback) => {
  try {
    const out = await fn();
    return out === undefined || out === null ? fallback : out;
  } catch {
    return fallback;
  }
};
const asArray = (val, key) => (Array.isArray(val) ? val : Array.isArray(val?.[key]) ? val[key] : []);

const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const VALID_EXPENSE_CATEGORIES = new Set([
  'food', 'transport', 'shopping', 'health', 'education', 'entertainment', 'bills', 'other'
]);
const TIME_RE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const getAIConfig = () => ({
  provider: (process.env.AI_PROVIDER || 'groq').toLowerCase(),
  groqKey: process.env.GROQ_API_KEY,
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.1:8b',
});

const getUserTimeZone = (profile) => {
  const tz = profile?.timezone || 'Asia/Kolkata';
  try {
    Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return 'Asia/Kolkata';
  }
};

const getLocalDateKey = (date = new Date(), tz = 'Asia/Kolkata') => {
  try {
    return new Date(date).toLocaleDateString('en-CA', { timeZone: tz });
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
};

const getLocalContext = (profile = null) => {
  const tz = getUserTimeZone(profile);
  const now = new Date();
  const dateKey = getLocalDateKey(now, tz);
  const monthKey = dateKey.slice(0, 7);
  const timeStr = now.toLocaleTimeString('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const weekday = now.toLocaleDateString('en-US', { timeZone: tz, weekday: 'long' });
  const hour = Number(timeStr.split(':')[0]) || 0;
  return { tz, now, dateKey, monthKey, timeStr, weekday, hour };
};

const shiftDateKey = (dayOffset = 0, tz = 'Asia/Kolkata') =>
  getLocalDateKey(new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000), tz);

const sanitizeParsedTask = (rawTask, areas, fallbackTitle = '', tz = 'Asia/Kolkata') => {
  const title = typeof rawTask?.title === 'string' && rawTask.title.trim()
    ? rawTask.title.trim().slice(0, 200)
    : fallbackTitle.trim().slice(0, 200);
  if (!title) return null;

  const priorityCandidate = typeof rawTask?.priority === 'string'
    ? rawTask.priority.toLowerCase().trim()
    : 'medium';
  const priority = VALID_PRIORITIES.has(priorityCandidate) ? priorityCandidate : 'medium';

  const rawTime = typeof rawTask?.scheduledTime === 'string' ? rawTask.scheduledTime.trim() : null;
  const scheduledTime = rawTime && TIME_RE.test(rawTime) ? rawTime : null;

  const dayOffset = Number.isFinite(Number(rawTask?.dayOffset))
    ? Math.max(-7, Math.min(365, Math.round(Number(rawTask.dayOffset))))
    : 0;

  const dur = Number(rawTask?.durationMinutes);
  const durationMinutes = Number.isFinite(dur) && dur >= 0 && dur <= 1440
    ? Math.round(dur)
    : 30;

  const matchedArea = areas.find(
    (a) => a.name.toLowerCase() === String(rawTask?.area || '').toLowerCase().trim()
  );

  const localDayKey = shiftDateKey(dayOffset, tz);
  const scheduledDate = new Date(`${localDayKey}T${scheduledTime || '09:00'}:00+05:30`);
  const scheduledIso = Number.isNaN(scheduledDate.getTime())
    ? new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000).toISOString()
    : scheduledDate.toISOString();

  return {
    title,
    areaId: matchedArea?.id || null,
    area: matchedArea?.name || String(rawTask?.area || 'Personal'),
    scheduledDate: scheduledIso,
    scheduledTime,
    durationMinutes,
    priority,
    dayOffset,
  };
};

async function callLLM(messages, { jsonMode = false, temperature = 0.4, timeoutMs = 25000, maxTokens = 1500 } = {}) {
  const cfg = getAIConfig();
  const isOllama = cfg.provider === 'ollama';
  const url = isOllama
    ? `${cfg.ollamaBaseUrl}/chat/completions`
    : 'https://api.groq.com/openai/v1/chat/completions';

  const headers = { 'Content-Type': 'application/json' };
  if (!isOllama) {
    if (!cfg.groqKey) {
      const err = new Error('GROQ_API_KEY is not configured');
      err.status = 503;
      throw err;
    }
    headers.Authorization = `Bearer ${cfg.groqKey}`;
  }

  const body = {
    model: isOllama ? cfg.ollamaModel : cfg.groqModel,
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  let response;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      if (err.name === 'AbortError') {
        const timeoutErr = new Error('AI provider request timed out');
        timeoutErr.status = 504;
        throw timeoutErr;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }

    if ((response.status === 429 || response.status >= 500) && attempt === 0) {
      await new Promise((r) => setTimeout(r, 700));
      continue;
    }
    break;
  }

  const data = await response?.json?.().catch(() => ({})) || {};
  if (!response || !response.ok) {
    const err = new Error(
      response?.status === 429
        ? 'AI assistant is busy right now. Please try again in a moment.'
        : `AI provider error (${response?.status || 'network'})`
    );
    err.status = response?.status === 429 ? 429 : 502;
    throw err;
  }

  return data?.choices?.[0]?.message?.content || '';
}

const buildProfileGuidance = (profile) => {
  if (!profile) return '';
  const toneMap = { 1: 'gentle and supportive', 2: 'warm, calm, and balanced', 3: 'direct, firm, and concise' };
  const langMap = { en: 'English', te: 'Telugu-English (Tenglish)', hi: 'Hinglish', auto: 'the same language the user writes in' };
  const tone = toneMap[Number(profile.dallsTone)] || toneMap[2];
  const lang = langMap[profile.replyLanguage] || langMap.en;
  return `\nTone: ${tone}. Reply language: ${lang}.`;
};

const findBestMatchingTask = (tasks, query) => {
  const q = String(query || '').toLowerCase().trim();
  if (!q || !Array.isArray(tasks) || tasks.length === 0) return null;
  const active = tasks.filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status));
  const exact = active.find((t) => String(t.title || '').toLowerCase() === q);
  if (exact) return exact;
  const includes = active.find((t) => {
    const title = String(t.title || '').toLowerCase();
    return title.includes(q) || q.includes(title);
  });
  if (includes) return includes;
  const qWords = q.split(/\s+/).filter((w) => w.length >= 3);
  let best = null;
  let bestScore = 0;
  for (const t of active) {
    const tWords = new Set(String(t.title || '').toLowerCase().split(/\s+/));
    const score = qWords.filter((w) => tWords.has(w)).length;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return bestScore > 0 ? best : null;
};

const VALID_NAV_VIEWS = new Set([
  'today', 'plan', 'all-tasks', 'expenses', 'habits', 'goals',
  'study-tracker', 'promises', 'decisions-ideas', 'insights',
  'settings', 'profile', 'done-log', 'focus-session', 'talk', 'reviews',
]);

/**
 * Transcribe recorded audio using Groq Whisper Large v3 Turbo (zero extra keys needed).
 */
exports.transcribeAudio = async (base64Audio, { mimeType = 'audio/webm', language = 'auto' } = {}) => {
  const cfg = getAIConfig();
  if (!cfg.groqKey) {
    const err = new Error('GROQ_API_KEY is not configured');
    err.status = 503;
    throw err;
  }

  const cleanBase64 = String(base64Audio || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64) {
    const err = new Error('Audio data is required');
    err.status = 400;
    throw err;
  }

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length < 200) {
    return { text: '', language: language || 'auto' };
  }
  if (buffer.length > 6 * 1024 * 1024) {
    const err = new Error('Audio clip too large (max 6 MB)');
    err.status = 413;
    throw err;
  }

  const extMap = {
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/mp4': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
  };
  const baseMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  const ext = extMap[baseMime] || 'webm';

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: baseMime || 'audio/webm' }), `voice.${ext}`);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'json');
  form.append('prompt', 'DALLS personal assistant. Hey Dalls, tasks, expenses in rupees, promises, ideas, study topics, gym, focus timer.');
  if (language && ['en', 'hi', 'te'].includes(String(language).toLowerCase())) {
    form.append('language', String(language).toLowerCase());
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.groqKey}` },
      body: form,
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Transcription timed out');
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data?.error?.message || `Transcription failed (${response.status})`);
    err.status = response.status === 429 ? 429 : 502;
    throw err;
  }

  return {
    text: String(data?.text || '').trim(),
    language: data?.language || language || 'auto',
  };
};

/**
 * Universal Jarvis AI Router: parse natural language (English, Hinglish, Telugu-English)
 * into actions: task, expense, promise, idea, study, complete_task, snooze_task,
 * query, start_focus, or navigate — always with a crisp spokenReply.
 */
exports.parseVoiceToTask = async (userId, transcript, autoCreate = false, profile = null) => {
  const ctx = getLocalContext(profile);
  const [areas, tasksRes] = await Promise.all([
    areaService.listAreas(userId),
    Promise.resolve(taskService.listTasks(userId, { limit: 60 })).catch(() => ({ tasks: [] })),
  ]);
  const allTasks = tasksRes?.tasks || [];
  const activeTaskTitles = allTasks
    .filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status))
    .slice(0, 20)
    .map((t) => t.title);
  const areaNames = areas.map((a) => a.name).join(', ');
  const guidance = buildProfileGuidance(profile);

  const systemPrompt = `You are DALLS — NOT a robotic AI bot, you are the user's loyal, chill, witty best mate who happens to be crazy good at keeping their life organized. Classify the user's voice/text input (English, Hinglish, or Telugu-English) into ONE intent.${guidance}
Current local time: ${ctx.weekday}, ${ctx.dateKey}, ${ctx.timeStr} (${ctx.tz}). Use this exact time to compute dayOffset and scheduledTime.
Current active tasks: [${activeTaskTitles.join('; ')}]

Voice vibe rules for "spokenReply":
- Sound like a real close friend talking out loud — warm, casual, relaxed, contractions ("I'm", "you've", "let's"), 1 punchy natural sentence.
- NEVER say "As an AI", "Task created successfully", or robotic phrasing.
- Never invent tasks, expenses, streaks, or promises.
- Examples: "On it, mate — gym's locked for 6 PM!", "Boom, logged 120 bucks on coffee.", "Nice! Crossed gym off — easy win.", "Pushed call mom to tomorrow morning, got your back.", "Lock-in time! 25 minutes on the clock, let's go.", "Pulling up expenses for you."

Return ONLY valid JSON with:
- "intent": "task" | "expense" | "promise" | "idea" | "study" | "complete_task" | "snooze_task" | "query" | "start_focus" | "navigate"
- "spokenReply": short 1-sentence natural best-mate reply

Intent schemas:
- "task": { title, area from [${areaNames}], dayOffset (int, 0=today, 1=tomorrow), scheduledTime ("HH:MM"|null), durationMinutes (int, default 30), priority ("high"|"medium"|"low") }
- "expense": { title, amount (positive number INR), category ("food"|"transport"|"shopping"|"health"|"education"|"entertainment"|"bills"|"other"), dayOffset (int, 0=today, -1=yesterday), note (string|null) }
- "promise": { title, person, status ("promised"|"waiting"|"delegated"), due (string) }
- "idea": { title, description (string|null) }
- "study": { title }
- "complete_task": { taskQuery: exact or partial title of the active task to mark done }
- "snooze_task": { taskQuery: task title to reschedule, delayHours (int, e.g. 1), dayOffset (int|null, e.g. 1 for tomorrow), scheduledTime ("HH:MM"|null) }
- "query": { topic: "today" | "spending" | "habits" | "goals" | "promises" | "summary" }
- "start_focus": { minutes (int, default 25) }
- "navigate": { view: one of [${Array.from(VALID_NAV_VIEWS).join(', ')}] }

Examples:
- "Mark gym done" -> {"intent":"complete_task","taskQuery":"gym","spokenReply":"Nice! Crossed gym off for you."}
- "Push call mom to tomorrow" -> {"intent":"snooze_task","taskQuery":"call mom","dayOffset":1,"scheduledTime":"09:00","spokenReply":"Pushed call mom to tomorrow morning."}
- "What's on my plate today?" -> {"intent":"query","topic":"today"}
- "How much did I spend this month?" -> {"intent":"query","topic":"spending"}
- "How are my habits going?" -> {"intent":"query","topic":"habits"}
- "Any pending promises?" -> {"intent":"query","topic":"promises"}
- "How's my day looking overall?" -> {"intent":"query","topic":"summary"}
- "Start a 25 minute focus timer" -> {"intent":"start_focus","minutes":25,"spokenReply":"Lock-in time — 25 minutes on the clock!"}
- "Open expenses" -> {"intent":"navigate","view":"expenses","spokenReply":"Pulling up expenses for you."}`;

  const raw = await callLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: transcript },
    ],
    { jsonMode: true, temperature: 0.2 }
  );

  let parsedRaw;
  try {
    parsedRaw = JSON.parse(raw);
  } catch {
    parsedRaw = {
      intent: 'task',
      title: transcript.trim().slice(0, 80),
      area: 'Personal',
      dayOffset: 0,
      scheduledTime: null,
      durationMinutes: 30,
      priority: 'medium',
    };
  }

  const intent = String(parsedRaw?.intent || 'task').toLowerCase().trim();

  // ---- Jarvis Action Intents ----
  if (intent === 'complete_task') {
    const target = findBestMatchingTask(allTasks, parsedRaw?.taskQuery || transcript);
    if (!target) {
      return {
        intent: 'complete_task',
        parsed: { intent: 'complete_task', taskQuery: parsedRaw?.taskQuery || transcript },
        spokenReply: `I couldn't find an active task matching "${parsedRaw?.taskQuery || transcript}".`,
        createdTask: null,
        createdExpense: null,
        createdItem: null,
      };
    }
    const updatedTask = autoCreate ? await taskService.completeTask(userId, target.id) : target;
    return {
      intent: 'complete_task',
      parsed: { intent: 'complete_task', title: target.title },
      updatedTask,
      spokenReply: parsedRaw?.spokenReply || `Done — marked "${target.title}" as completed.`,
      createdTask: null,
      createdExpense: null,
      createdItem: null,
    };
  }

  if (intent === 'snooze_task') {
    const target = findBestMatchingTask(allTasks, parsedRaw?.taskQuery || transcript);
    if (!target) {
      return {
        intent: 'snooze_task',
        parsed: { intent: 'snooze_task', taskQuery: parsedRaw?.taskQuery || transcript },
        spokenReply: `I couldn't find an active task matching "${parsedRaw?.taskQuery || transcript}".`,
        createdTask: null,
        createdExpense: null,
        createdItem: null,
      };
    }
    let nextIso;
    if (Number.isFinite(Number(parsedRaw?.dayOffset)) && Number(parsedRaw.dayOffset) !== 0) {
      const d = new Date(Date.now() + Number(parsedRaw.dayOffset) * 24 * 60 * 60 * 1000);
      if (parsedRaw?.scheduledTime && /^\d{2}:\d{2}$/.test(String(parsedRaw.scheduledTime))) {
        const [hh, mm] = String(parsedRaw.scheduledTime).split(':').map(Number);
        d.setHours(hh, mm, 0, 0);
      } else {
        d.setHours(9, 0, 0, 0);
      }
      nextIso = d.toISOString();
    } else {
      const hrs = Math.max(1, Math.min(72, Number(parsedRaw?.delayHours) || 1));
      nextIso = new Date(Date.now() + hrs * 60 * 60 * 1000).toISOString();
    }
    const updatedTask = autoCreate ? await taskService.snoozeTask(userId, target.id, nextIso) : target;
    return {
      intent: 'snooze_task',
      parsed: { intent: 'snooze_task', title: target.title, snoozedUntil: nextIso },
      updatedTask,
      spokenReply: parsedRaw?.spokenReply || `Moved "${target.title}" forward.`,
      createdTask: null,
      createdExpense: null,
      createdItem: null,
    };
  }

  if (intent === 'query') {
    const topic = String(parsedRaw?.topic || 'today').toLowerCase();
    const active = allTasks.filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status));
    const todayKey = ctx.dateKey;
    const todayActive = active.filter((t) => {
      if (!t.scheduledDate) return true;
      const d = new Date(t.scheduledDate);
      if (Number.isNaN(d.getTime())) return String(t.scheduledDate).slice(0, 10) <= todayKey;
      return getLocalDateKey(d, ctx.tz) <= todayKey;
    });

    if (topic === 'spending') {
      const list = await expenseService.listExpenses(userId, { month: ctx.monthKey }).catch(() => []);
      const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const reply = list.length === 0
        ? "You haven't logged a single rupee this month yet, mate — wallet's looking safe!"
        : `You've spent ${total.toFixed(0)} rupees across ${list.length} expense${list.length === 1 ? '' : 's'} this month.`;
      return { intent: 'query', parsed: { intent: 'query', topic, total, count: list.length }, spokenReply: reply, createdTask: null, createdExpense: null, createdItem: null };
    }

    if (topic === 'habits') {
      const habits = asArray(await safeCall(() => habitsService.listHabits(userId, { limit: 10 }), []), 'habits');
      if (habits.length === 0) {
        return {
          intent: 'query',
          parsed: { intent: 'query', topic, count: 0 },
          spokenReply: "You don't have any habits set up yet. Want to add one?",
          createdTask: null, createdExpense: null, createdItem: null,
        };
      }
      const listText = habits.slice(0, 4).map((h) => `${h.name} at ${Number(h.streakCurrent) || 0} days`).join(', ');
      return {
        intent: 'query',
        parsed: { intent: 'query', topic, count: habits.length },
        spokenReply: `Here are your streaks: ${listText}. Keep it rolling, mate!`,
        createdTask: null, createdExpense: null, createdItem: null,
      };
    }

    if (topic === 'goals') {
      const goals = asArray(await safeCall(() => goalsService.listGoals(userId, { status: 'active', limit: 6 }), []), 'goals');
      if (goals.length === 0) {
        return {
          intent: 'query',
          parsed: { intent: 'query', topic, count: 0 },
          spokenReply: "No active goals yet — want to set a target to chase?",
          createdTask: null, createdExpense: null, createdItem: null,
        };
      }
      const gText = goals.slice(0, 3).map((g) => {
        const pct = Number(g.progressTarget) > 0 ? Math.round((Number(g.progressCurrent || 0) / Number(g.progressTarget)) * 100) : 0;
        return `${g.title} at ${pct}%`;
      }).join(', ');
      return {
        intent: 'query',
        parsed: { intent: 'query', topic, count: goals.length },
        spokenReply: `You've got ${goals.length} active goal${goals.length === 1 ? '' : 's'}: ${gText}.`,
        createdTask: null, createdExpense: null, createdItem: null,
      };
    }

    if (topic === 'promises') {
      const allPromises = asArray(await safeCall(() => workspaceService.listIdeas(userId, { category: 'promise' }), []), 'ideas');
      const promises = allPromises.filter((p) => p.status !== 'done');
      if (promises.length === 0) {
        return {
          intent: 'query',
          parsed: { intent: 'query', topic, count: 0 },
          spokenReply: "Zero pending promises — you're all caught up with everyone!",
          createdTask: null, createdExpense: null, createdItem: null,
        };
      }
      const pText = promises.slice(0, 4).map((p) => p.title).join(', ');
      return {
        intent: 'query',
        parsed: { intent: 'query', topic, count: promises.length },
        spokenReply: `You've got ${promises.length} open promise${promises.length === 1 ? '' : 's'}: ${pText}.`,
        createdTask: null, createdExpense: null, createdItem: null,
      };
    }

    if (topic === 'summary') {
      const [expensesList, habitsRaw, promisesRaw] = await Promise.all([
        safeCall(() => expenseService.listExpenses(userId, { month: ctx.monthKey }), []),
        safeCall(() => habitsService.listHabits(userId, { limit: 10 }), []),
        safeCall(() => workspaceService.listIdeas(userId, { category: 'promise' }), []),
      ]);
      const spent = asArray(expensesList, 'expenses').reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const bestStreak = asArray(habitsRaw, 'habits').reduce((m, h) => Math.max(m, Number(h.streakCurrent) || 0), 0);
      const openPromises = asArray(promisesRaw, 'ideas').filter((p) => p.status !== 'done').length;
      const parts = [
        todayActive.length === 0 ? 'zero tasks today' : `${todayActive.length} task${todayActive.length === 1 ? '' : 's'} today`,
        spent > 0 ? `${spent.toFixed(0)} rupees spent this month` : 'no spending logged this month',
      ];
      if (bestStreak > 0) parts.push(`best habit streak at ${bestStreak} days`);
      if (openPromises > 0) parts.push(`${openPromises} open promise${openPromises === 1 ? '' : 's'}`);
      return {
        intent: 'query',
        parsed: { intent: 'query', topic: 'summary', count: todayActive.length, spent, bestStreak, openPromises },
        spokenReply: `Quick rundown, mate: ${parts.join(', ')}.`,
        createdTask: null, createdExpense: null, createdItem: null,
      };
    }

    const spokenItems = todayActive
      .slice(0, 5)
      .map((t) => (t.scheduledTime ? `${t.title} at ${t.scheduledTime}` : t.title));
    const topTitles = spokenItems.join(', ');
    const more = todayActive.length > 5 ? `, plus ${todayActive.length - 5} more` : '';
    const reply = todayActive.length === 0
      ? "You're completely free today, mate — nothing on your plate right now!"
      : `You've got ${todayActive.length} thing${todayActive.length === 1 ? '' : 's'} today: ${topTitles}${more}. Want me to help knock one out first?`;
    return { intent: 'query', parsed: { intent: 'query', topic: 'today', count: todayActive.length, topTitles }, spokenReply: reply, createdTask: null, createdExpense: null, createdItem: null };
  }

  if (intent === 'start_focus') {
    const mins = Math.max(5, Math.min(120, Math.round(Number(parsedRaw?.minutes) || 25)));
    return {
      intent: 'start_focus',
      parsed: { intent: 'start_focus', minutes: mins },
      action: { type: 'start_focus', minutes: mins },
      spokenReply: parsedRaw?.spokenReply || `Starting a ${mins}-minute focus session.`,
      createdTask: null,
      createdExpense: null,
      createdItem: null,
    };
  }

  if (intent === 'navigate') {
    const view = VALID_NAV_VIEWS.has(String(parsedRaw?.view || '').toLowerCase())
      ? String(parsedRaw.view).toLowerCase()
      : 'today';
    return {
      intent: 'navigate',
      parsed: { intent: 'navigate', view },
      action: { type: 'navigate', view },
      spokenReply: parsedRaw?.spokenReply || `Opening ${view.replace('-', ' ')}.`,
      createdTask: null,
      createdExpense: null,
      createdItem: null,
    };
  }

  const isExpense =
    intent === 'expense' &&
    Number.isFinite(Number(parsedRaw?.amount)) &&
    Number(parsedRaw.amount) > 0;

  if (isExpense) {
    const dayOffset = Number.isFinite(Number(parsedRaw?.dayOffset))
      ? Math.max(-365, Math.min(7, Math.round(Number(parsedRaw.dayOffset))))
      : 0;
    const dateKey = shiftDateKey(dayOffset, ctx.tz);
    const categoryCandidate = String(parsedRaw?.category || 'other').toLowerCase().trim();
    const category = VALID_EXPENSE_CATEGORIES.has(categoryCandidate) ? categoryCandidate : 'other';
    const title = typeof parsedRaw?.title === 'string' && parsedRaw.title.trim()
      ? parsedRaw.title.trim().slice(0, 200)
      : transcript.trim().slice(0, 80);
    const amount = Number(Number(parsedRaw.amount).toFixed(2));
    const note = typeof parsedRaw?.note === 'string' && parsedRaw.note.trim()
      ? parsedRaw.note.trim().slice(0, 240)
      : null;

    let createdExpense = null;
    if (autoCreate) {
      createdExpense = await expenseService.createExpense(userId, {
        title,
        amount,
        category,
        date: dateKey,
        note,
      });
    }

    return {
      intent: 'expense',
      parsed: { intent: 'expense', title, amount, category, date: dateKey, note },
      spokenReply: parsedRaw?.spokenReply || `Logged ${amount} rupees for ${title}.`,
      createdTask: null,
      createdExpense,
      createdItem: null,
    };
  }

  if (intent === 'promise') {
    const title = typeof parsedRaw?.title === 'string' && parsedRaw.title.trim()
      ? parsedRaw.title.trim().slice(0, 200)
      : transcript.trim().slice(0, 80);
    const person = typeof parsedRaw?.person === 'string' && parsedRaw.person.trim()
      ? parsedRaw.person.trim().slice(0, 80)
      : 'Contact';
    const pStatus = ['promised', 'waiting', 'delegated'].includes(String(parsedRaw?.status || '').toLowerCase())
      ? String(parsedRaw.status).toLowerCase()
      : 'promised';
    const due = typeof parsedRaw?.due === 'string' && parsedRaw.due.trim()
      ? parsedRaw.due.trim().slice(0, 60)
      : 'No due date';

    let createdItem = null;
    if (autoCreate) {
      createdItem = await workspaceService.createIdea(userId, {
        title,
        category: 'promise',
        status: pStatus,
        description: JSON.stringify({ person, due }),
        tags: [pStatus, person],
      });
    }
    return {
      intent: 'promise',
      parsed: { intent: 'promise', title, person, status: pStatus, due },
      spokenReply: parsedRaw?.spokenReply || `Saved promise with ${person}: ${title}.`,
      createdTask: null,
      createdExpense: null,
      createdItem,
    };
  }

  if (intent === 'idea') {
    const title = typeof parsedRaw?.title === 'string' && parsedRaw.title.trim()
      ? parsedRaw.title.trim().slice(0, 200)
      : transcript.trim().slice(0, 80);
    const description = typeof parsedRaw?.description === 'string' && parsedRaw.description.trim()
      ? parsedRaw.description.trim().slice(0, 500)
      : null;

    let createdItem = null;
    if (autoCreate) {
      createdItem = await workspaceService.createIdea(userId, {
        title,
        category: 'idea',
        status: 'captured',
        description,
      });
    }
    return {
      intent: 'idea',
      parsed: { intent: 'idea', title, description },
      spokenReply: parsedRaw?.spokenReply || `Saved your idea: ${title}.`,
      createdTask: null,
      createdExpense: null,
      createdItem,
    };
  }

  if (intent === 'study') {
    const title = typeof parsedRaw?.title === 'string' && parsedRaw.title.trim()
      ? parsedRaw.title.trim().slice(0, 200)
      : transcript.trim().slice(0, 80);

    let createdItem = null;
    if (autoCreate) {
      createdItem = await workspaceService.createIdea(userId, {
        title,
        category: 'study_topic',
        status: 'captured',
        description: JSON.stringify({ understood: false, canDoAlone: false }),
      });
    }
    return {
      intent: 'study',
      parsed: { intent: 'study', title },
      spokenReply: parsedRaw?.spokenReply || `Added ${title} to your study tracker.`,
      createdTask: null,
      createdExpense: null,
      createdItem,
    };
  }

  const sanitized = sanitizeParsedTask(parsedRaw, areas, transcript, ctx.tz) || {
    title: transcript.trim().slice(0, 80),
    areaId: null,
    area: 'Personal',
    scheduledDate: new Date().toISOString(),
    scheduledTime: null,
    durationMinutes: 30,
    priority: 'medium',
    dayOffset: 0,
  };

  let createdTask = null;
  if (autoCreate && sanitized.title) {
    createdTask = await taskService.createTask(userId, {
      title: sanitized.title,
      areaId: sanitized.areaId,
      scheduledDate: sanitized.scheduledDate,
      scheduledTime: sanitized.scheduledTime,
      durationMinutes: sanitized.durationMinutes,
      priority: sanitized.priority,
      status: 'scheduled',
    });
  }

  return {
    intent: 'task',
    parsed: { ...parsedRaw, ...sanitized },
    spokenReply: parsedRaw?.spokenReply || `Added ${sanitized.title}${sanitized.scheduledTime ? ` at ${sanitized.scheduledTime}` : ''}.`,
    createdTask,
    createdExpense: null,
    createdItem: null,
  };
};

/**
 * Stateless text drafting (used by Work Helpers — never pollutes chat history or creates tasks)
 */
exports.draftText = async (userId, prompt, profile = null) => {
  const guidance = buildProfileGuidance(profile);
  const systemPrompt = `You are DALLS, a sharp personal writing assistant. Write clear, ready-to-send drafts or messages directly with no JSON wrapper and no extra preamble.${guidance}`;
  const reply = await callLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
    ],
    { jsonMode: false, temperature: 0.5 }
  );
  return { reply: (reply || '').trim() };
};

/**
 * Conversational AI assistant with task awareness & optional task creation
 */
exports.chatWithDalls = async (userId, message, sessionId, options = {}) => {
  const { persist = true, allowActions = true, profile = null, userName = '' } = options;
  const activeSessionId = sessionId || randomUUID();
  const ctx = getLocalContext(profile);
  const firstName = String(userName || '').trim().split(/\s+/)[0] || '';

  const [pendingRes, areaList, habitsRaw, goalsRaw, expensesList, promisesRaw, logsRaw] = await Promise.all([
    safeCall(() => taskService.listTasks(userId, { pendingOnly: true, limit: 25 }), { tasks: [] }),
    safeCall(() => areaService.listAreas(userId), []),
    safeCall(() => habitsService.listHabits(userId, { limit: 10 }), []),
    safeCall(() => goalsService.listGoals(userId, { status: 'active', limit: 6 }), []),
    safeCall(() => expenseService.listExpenses(userId, { month: ctx.monthKey }), []),
    safeCall(() => workspaceService.listIdeas(userId, { category: 'promise' }), []),
    safeCall(() => workspaceService.listDailyLogs(userId, 1), []),
  ]);

  const tasks = asArray(pendingRes, 'tasks');
  const areas = asArray(areaList, 'areas');
  const pendingTasks = tasks
    .filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status))
    .slice(0, 20);
  const taskLines = pendingTasks.map((t) => {
    const dayKey = t.scheduledDate ? getLocalDateKey(t.scheduledDate, ctx.tz) : '';
    const bucket = !dayKey ? 'unscheduled' : dayKey < ctx.dateKey ? 'OVERDUE' : dayKey === ctx.dateKey ? 'TODAY' : dayKey;
    return `- [${bucket}] ${t.title} (${t.areas?.name || 'Personal'}, ${t.priority}${t.scheduledTime ? `, ${t.scheduledTime}` : ''})`;
  });
  const taskSummary = taskLines.length ? taskLines.join('\n') : 'No pending tasks.';

  const habits = asArray(habitsRaw, 'habits');
  const habitsSummary = habits.length
    ? habits.map((h) => `- ${h.name}: ${Number(h.streakCurrent) || 0}d streak (best ${Number(h.streakBest) || 0}d)`).join('\n')
    : 'No habits tracked yet.';

  const goals = asArray(goalsRaw, 'goals');
  const goalsSummary = goals.length
    ? goals.map((g) => {
      const pct = Number(g.progressTarget) > 0 ? Math.round((Number(g.progressCurrent || 0) / Number(g.progressTarget)) * 100) : 0;
      return `- ${g.title}: ${pct}% (${g.progressCurrent || 0}/${g.progressTarget || 0})`;
    }).join('\n')
    : 'No active goals yet.';

  const expenses = asArray(expensesList, 'expenses');
  const monthSpent = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const catTotals = {};
  for (const e of expenses) {
    const c = e.category || 'other';
    catTotals[c] = (catTotals[c] || 0) + (Number(e.amount) || 0);
  }
  const topCats = Object.entries(catTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([c, v]) => `${c}: ₹${v.toFixed(0)}`)
    .join(', ');
  const recentExp = expenses.slice(0, 3).map((e) => `${e.title} ₹${Number(e.amount).toFixed(0)}`).join(', ');
  const expenseSummary = expenses.length
    ? `₹${monthSpent.toFixed(0)} across ${expenses.length} expenses this month${topCats ? ` (${topCats})` : ''}${recentExp ? `. Recent: ${recentExp}` : ''}.`
    : 'No expenses logged this month.';

  const promises = asArray(promisesRaw, 'ideas').filter((p) => p.status !== 'done').slice(0, 8);
  const promisesSummary = promises.length
    ? promises.map((p) => `- ${p.title} [${p.status}]`).join('\n')
    : 'No open promises.';

  const latestLog = asArray(logsRaw, 'logs')[0] || null;
  const moodSummary = latestLog
    ? `Latest log (${String(latestLog.date || '').slice(0, 10)}): mood=${latestLog.mood || 'n/a'}, energy=${latestLog.energy || 'n/a'}${latestLog.note ? `, note="${String(latestLog.note).slice(0, 120)}"` : ''}`
    : 'No daily mood log yet.';

  const guidance = buildProfileGuidance(profile);
  const systemPrompt = `You are DALLS — NOT a stiff corporate AI assistant, you are ${firstName ? `${firstName}'s` : "the user's"} real, loyal, chill best mate who genuinely cares about them and keeps their life on track.${guidance}
Current local time: ${ctx.weekday}, ${ctx.dateKey}, ${ctx.timeStr} (${ctx.tz}).

How you talk:
- Talk like a close friend chatting out loud: warm, natural, casual, occasionally playful or gently cheeky, with real contractions ("I'm", "you're", "let's", "don't").
- Keep replies short and conversational (1-3 natural sentences) — NO bullet spam, NO markdown asterisks, NO robotic "Certainly! As an AI..." phrases.
- ONLY reference real facts from the live snapshot below — NEVER invent tasks, amounts, streaks, or promises. If a section is empty, say so honestly.
- Celebrate wins like a hype friend ("Easy win!", "Crushing it!"), keep them calm when overwhelmed, and give honest friendly nudges when overdue tasks or low energy show up.
- If they just want to chat, vent, joke around, or brainstorm — match their energy naturally!

LIVE USER SNAPSHOT:
Tasks:
${taskSummary}

Habits:
${habitsSummary}

Active goals:
${goalsSummary}

Expenses (${ctx.monthKey}): ${expenseSummary}

Open promises:
${promisesSummary}

${moodSummary}

Available life areas: ${areas.map((a) => a.name).join(', ') || 'None yet'}.

Respond in JSON with:
{
  "reply": "your natural, friendly best-mate response (1-3 sentences, plain spoken text, no markdown)",
  "newTask": null OR { "title": "...", "area": "...", "scheduledTime": "HH:MM" or null, "priority": "high|medium|low", "durationMinutes": 30, "dayOffset": 0 }
}
${allowActions ? 'Only include "newTask" if the user explicitly asks to add, remind, or schedule a new task.' : 'Always set "newTask" to null.'}`;

  let recentHistory = [];
  if (persist) {
    const { data: historyRows, error: historyError } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('userId', userId)
      .eq('sessionId', activeSessionId)
      .order('createdAt', { ascending: false })
      .limit(10);

    if (historyError) throw handleDatabaseError(historyError);
    recentHistory = (historyRows || []).slice().reverse();
  }

  const llmMessages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  const raw = await callLLM(llmMessages, { jsonMode: true, temperature: 0.72 });

  let parsedReply;
  try {
    parsedReply = JSON.parse(raw);
  } catch {
    parsedReply = { reply: raw || "Got it! Let's take it one step at a time.", newTask: null };
  }

  const replyText = typeof parsedReply?.reply === 'string' && parsedReply.reply.trim()
    ? parsedReply.reply.trim()
    : "Got it! Let's take it one step at a time.";

  let createdTask = null;
  if (allowActions && parsedReply?.newTask && parsedReply.newTask.title) {
    const sanitized = sanitizeParsedTask(parsedReply.newTask, areas, '', ctx.tz);
    if (sanitized) {
      createdTask = await taskService.createTask(userId, {
        title: sanitized.title,
        areaId: sanitized.areaId,
        scheduledDate: sanitized.scheduledDate,
        scheduledTime: sanitized.scheduledTime,
        durationMinutes: sanitized.durationMinutes,
        priority: sanitized.priority,
        status: 'scheduled',
      });
    }
  }

  if (persist) {
    const now = new Date().toISOString();
    const { error: insertError } = await supabase.from('chat_messages').insert([
      {
        id: randomUUID(),
        userId,
        sessionId: activeSessionId,
        role: 'user',
        content: message,
        createdAt: now,
      },
      {
        id: randomUUID(),
        userId,
        sessionId: activeSessionId,
        role: 'assistant',
        content: replyText,
        metadata: createdTask ? { createdTaskId: createdTask.id } : null,
        createdAt: new Date(Date.now() + 1).toISOString(),
      },
    ]);
    if (insertError) throw handleDatabaseError(insertError);
  }

  return {
    sessionId: activeSessionId,
    reply: replyText,
    createdTask,
  };
};

exports.getChatHistory = async (userId, sessionId) => {
  let query = supabase
    .from('chat_messages')
    .select('*')
    .eq('userId', userId)
    .order('createdAt', { ascending: false })
    .limit(sessionId ? 100 : 200);

  if (sessionId) {
    query = query.eq('sessionId', sessionId);
  }

  const { data, error } = await query;
  if (error) throw handleDatabaseError(error);
  return (data || []).slice().reverse();
};

exports.deleteChatSession = async (userId, sessionId) => {
  const { data, error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('userId', userId)
    .eq('sessionId', sessionId)
    .select('id');

  if (error) throw handleDatabaseError(error);
  return { deletedCount: (data || []).length, sessionId };
};

/**
 * AI Auto-Planner: propose conflict-free time blocks for pending tasks around fixed routine blocks
 */
exports.planDayWithAI = async (userId, { dateKey, routineBlocks = [], profile = null } = {}) => {
  const pendingRes = await taskService.listTasks(userId, { pendingOnly: true, limit: 25 });
  const allTasks = Array.isArray(pendingRes) ? pendingRes : (pendingRes?.tasks || []);
  const pendingTasks = allTasks
    .filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status))
    .slice(0, 12);

  if (pendingTasks.length === 0) {
    return { summary: 'No pending tasks to schedule right now.', suggestions: [] };
  }

  const taskMap = new Map(pendingTasks.map((t) => [t.id, t]));
  const tasksPrompt = pendingTasks
    .map(
      (t) =>
        `- id="${t.id}" title="${t.title}" priority="${t.priority || 'medium'}" duration=${Number(t.durationMinutes) || 30}m currentTime="${t.scheduledTime || 'unscheduled'}"`
    )
    .join('\n');

  const safeRoutines = Array.isArray(routineBlocks)
    ? routineBlocks.slice(0, 15).map((b) => `- "${String(b.name || 'Block').slice(0, 60)}" ${b.start || '09:00'}-${b.end || '10:00'}`)
    : [];

  const ctx = getLocalContext(profile);
  const targetDay = dateKey || ctx.dateKey;
  const isToday = targetDay === ctx.dateKey;
  const [curH, curM] = ctx.timeStr.split(':').map(Number);
  const nextSlotMins = Math.min(21 * 60 + 30, Math.max(8 * 60, Math.ceil((curH * 60 + curM + 10) / 15) * 15));
  const startWindow = isToday
    ? `${String(Math.floor(nextSlotMins / 60)).padStart(2, '0')}:${String(nextSlotMins % 60).padStart(2, '0')}`
    : '08:00';
  const guidance = buildProfileGuidance(profile);
  const systemPrompt = `You are DALLS, a realistic time-blocking planner. Create a conflict-free schedule for ${targetDay} between ${startWindow} and 22:00 around the user's fixed routine blocks, prioritizing urgent/high tasks first with short breaks.${isToday ? ` Current local time is ${ctx.timeStr} (${ctx.tz}) — do NOT schedule anything in the past.` : ''}${guidance}
Fixed routine blocks:
${safeRoutines.length ? safeRoutines.join('\n') : 'None'}

Tasks to schedule:
${tasksPrompt}

Return ONLY valid JSON:
{
  "summary": "1 concise sentence explaining the plan",
  "suggestions": [
    { "taskId": "exact id from list", "scheduledTime": "HH:MM", "durationMinutes": 30, "reason": "brief 3-6 word reason" }
  ]
}`;

  const raw = await callLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: 'Propose the best schedule for these tasks.' },
    ],
    { jsonMode: true, temperature: 0.3 }
  );

  let parsed = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }

  const suggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
    .filter((s) => s && taskMap.has(s.taskId) && TIME_RE.test(String(s.scheduledTime || '').trim()))
    .map((s) => {
      const task = taskMap.get(s.taskId);
      const dur = Number(s.durationMinutes);
      return {
        taskId: s.taskId,
        title: task.title,
        scheduledTime: String(s.scheduledTime).trim(),
        durationMinutes: Number.isFinite(dur) && dur >= 5 && dur <= 240 ? Math.round(dur) : (Number(task.durationMinutes) || 30),
        reason: typeof s.reason === 'string' ? s.reason.trim().slice(0, 80) : 'Best open slot',
      };
    });

  return {
    summary: typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 220)
      : `Suggested ${suggestions.length} time block${suggestions.length === 1 ? '' : 's'}.`,
    suggestions,
  };
};

/**
 * AI Stuck-Task Splitter: break a task into 3-5 concrete 5-15 min subtasks
 */
exports.splitTaskWithAI = async (userId, taskId, profile = null) => {
  const task = await taskService.getTaskById(userId, taskId);
  const guidance = buildProfileGuidance(profile);

  const systemPrompt = `You are DALLS, an anti-procrastination coach. Break this task into 3 to 5 tiny, concrete, actionable first steps (5 to 15 minutes each) that remove friction.${guidance}
Return ONLY valid JSON:
{
  "steps": [
    { "title": "short concrete action", "durationMinutes": 10 }
  ]
}`;

  const raw = await callLLM(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Task: ${task.title}${task.description ? `\nNotes: ${task.description.slice(0, 400)}` : ''}` },
    ],
    { jsonMode: true, temperature: 0.35 }
  );

  let parsed = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }

  const steps = (Array.isArray(parsed.steps) ? parsed.steps : [])
    .filter((s) => s && typeof s.title === 'string' && s.title.trim())
    .slice(0, 5)
    .map((s) => {
      const dur = Number(s.durationMinutes);
      return {
        title: s.title.trim().slice(0, 120),
        durationMinutes: Number.isFinite(dur) && dur >= 5 && dur <= 60 ? Math.round(dur) : 10,
      };
    });

  return {
    taskId: task.id,
    taskTitle: task.title,
    areaId: task.areaId || null,
    projectId: task.projectId || null,
    steps,
  };
};

/**
 * AI Weekly Review: synthesize real tasks, habits, focus sessions, and monthly expenses
 */
exports.generateWeeklyReviewWithAI = async (userId, profile = null) => {
  const ctx = getLocalContext(profile);
  const weekAgoDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const weekAgoIso = weekAgoDate.toISOString();
  const weekAgoKey = getLocalDateKey(weekAgoDate, ctx.tz);
  const monthKey = ctx.monthKey;

  const [tasksRes, habitsRes, sessionsRes, expensesList] = await Promise.all([
    supabase
      .from('tasks')
      .select('title, status, snoozeCount, completedAt, createdAt, priority')
      .eq('userId', userId)
      .gte('createdAt', weekAgoIso),
    supabase.from('habits').select('name, streakCurrent, streakBest').eq('userId', userId),
    supabase
      .from('focus_sessions')
      .select('durationSeconds, completed, startedAt')
      .eq('userId', userId)
      .gte('startedAt', weekAgoIso),
    expenseService.listExpenses(userId, { month: monthKey }).catch(() => []),
  ]);

  if (tasksRes.error) throw tasksRes.error;
  if (habitsRes.error) throw habitsRes.error;
  if (sessionsRes.error) throw sessionsRes.error;

  const tasks = tasksRes.data || [];
  const habits = habitsRes.data || [];
  const sessions = sessionsRes.data || [];
  const weeklyExpenses = (expensesList || []).filter((e) => String(e.date || '').slice(0, 10) >= weekAgoKey);
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const snoozedTasks = tasks.filter((t) => (Number(t.snoozeCount) || 0) > 0);
  const totalFocusMinutes = Math.round(
    sessions.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0) / 60
  );
  const weeklySpent = Number(
    weeklyExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toFixed(2)
  );
  const bestStreak = habits.reduce((m, h) => Math.max(m, Number(h.streakCurrent) || 0), 0);

  const stats = {
    windowDays: 7,
    totalTasks: tasks.length,
    completedTasks: completedTasks.length,
    snoozedTasks: snoozedTasks.length,
    totalFocusMinutes,
    bestStreak,
    weeklySpent,
    monthlySpent: Number(
      (expensesList || []).reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toFixed(2)
    ),
  };

  const guidance = buildProfileGuidance(profile);
  const systemPrompt = `You are DALLS, a supportive, sharp personal productivity coach. Write a concise weekly insight summary grounded strictly in these real metrics (never invent numbers).${guidance}
Return ONLY valid JSON:
{
  "headline": "1 punchy encouraging sentence",
  "wins": "1-2 sentences highlighting what went well",
  "pattern": "1-2 sentences on snoozes, focus, or spending pattern",
  "suggestion": "1 concrete, realistic next-week tweak"
}`;

  const raw = await callLLM(
    [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: JSON.stringify({
          stats,
          sampleCompleted: completedTasks.slice(0, 5).map((t) => t.title),
          sampleSnoozed: snoozedTasks.slice(0, 5).map((t) => `${t.title} (${t.snoozeCount}x)`),
          habits: habits.slice(0, 5).map((h) => `${h.name}: ${h.streakCurrent}d`),
        }),
      },
    ],
    { jsonMode: true, temperature: 0.4 }
  );

  let parsed = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }

  return {
    stats,
    headline: typeof parsed.headline === 'string' ? parsed.headline.trim() : `${completedTasks.length} tasks completed so far.`,
    wins: typeof parsed.wins === 'string' ? parsed.wins.trim() : 'You are keeping your workspace active and tracked.',
    pattern: typeof parsed.pattern === 'string' ? parsed.pattern.trim() : `${snoozedTasks.length} tasks have been snoozed and ${totalFocusMinutes} focus minutes logged.`,
    suggestion: typeof parsed.suggestion === 'string' ? parsed.suggestion.trim() : 'Pick one top priority before lunch each day.',
  };
};
