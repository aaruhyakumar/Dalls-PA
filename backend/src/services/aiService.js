const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const taskService = require('./taskService');
const areaService = require('./areaService');
const expenseService = require('./expenseService');
const workspaceService = require('./workspaceService');
const handleDatabaseError = require('../utils/handleDatabaseError');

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

const sanitizeParsedTask = (rawTask, areas, fallbackTitle = '') => {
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

  const scheduledDate = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000).toISOString();

  return {
    title,
    areaId: matchedArea?.id || null,
    area: matchedArea?.name || String(rawTask?.area || 'Personal'),
    scheduledDate,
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

/**
 * Universal AI Router: parse natural language (English, Hinglish, Telugu-English)
 * into a structured task, expense, promise/waiting-on, idea, OR study topic.
 */
exports.parseVoiceToTask = async (userId, transcript, autoCreate = false, profile = null) => {
  const areas = await areaService.listAreas(userId);
  const areaNames = areas.map((a) => a.name).join(', ');
  const guidance = buildProfileGuidance(profile);

  const systemPrompt = `You are DALLS, a calm personal assistant. Classify the user's voice/text input (English, Hinglish, or Telugu-English like "Repu sponsor ki 4 ki call cheyyali", "Spent 180 on lunch", "Promised Sai slides Friday", "Idea: build dark theme", "Study graphs before Friday") into ONE intent.${guidance}
Return ONLY valid JSON with:
- "intent": "task" | "expense" | "promise" | "idea" | "study"

If "intent" is "task":
- "title": concise actionable task title (string)
- "area": best matching area from [${areaNames}] (string)
- "dayOffset": 0 for today, 1 for tomorrow, etc. (integer)
- "scheduledTime": 24h "HH:MM" if mentioned, else null (string|null)
- "durationMinutes": estimated minutes, default 30 (integer)
- "priority": "high" | "medium" | "low" (string)

If "intent" is "expense":
- "title": concise expense description (string)
- "amount": positive number in INR (number)
- "category": one of ["food","transport","shopping","health","education","entertainment","bills","other"]
- "dayOffset": 0 for today, -1 for yesterday, etc. (integer)
- "note": optional short note or null (string|null)

If "intent" is "promise" (a commitment made to someone, waiting on someone, or delegated to someone):
- "title": what was promised/waiting/delegated (string)
- "person": name of the other person (string)
- "status": "promised" | "waiting" | "delegated" (string)
- "due": short timeframe string like "Friday", "Tomorrow", or "No due date" (string)

If "intent" is "idea" (a brainstorming thought, note, or someday idea):
- "title": concise idea title (string)
- "description": optional extra detail or null (string|null)

If "intent" is "study" (a topic/chapter/concept to learn or revise):
- "title": concise study topic title (string)`;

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

  const isExpense =
    intent === 'expense' &&
    Number.isFinite(Number(parsedRaw?.amount)) &&
    Number(parsedRaw.amount) > 0;

  if (isExpense) {
    const dayOffset = Number.isFinite(Number(parsedRaw?.dayOffset))
      ? Math.max(-365, Math.min(7, Math.round(Number(parsedRaw.dayOffset))))
      : 0;
    const dateKey = new Date(Date.now() + dayOffset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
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
      createdTask: null,
      createdExpense: null,
      createdItem,
    };
  }

  const sanitized = sanitizeParsedTask(parsedRaw, areas, transcript) || {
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

  return { intent: 'task', parsed: { ...parsedRaw, ...sanitized }, createdTask, createdExpense: null, createdItem: null };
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
  const { persist = true, allowActions = true, profile = null } = options;
  const activeSessionId = sessionId || randomUUID();

  const [pendingRes, areaList] = await Promise.all([
    taskService.listTasks(userId, { pendingOnly: true, limit: 15 }),
    areaService.listAreas(userId),
  ]);

  const tasks = Array.isArray(pendingRes) ? pendingRes : (pendingRes?.tasks || []);
  const areas = Array.isArray(areaList) ? areaList : [];
  const pendingTasks = tasks
    .filter((t) => !['completed', 'cancelled', 'skipped'].includes(t.status))
    .slice(0, 15);
  const taskSummary = pendingTasks.length
    ? pendingTasks
        .map(
          (t) =>
            `- ${t.title} [${t.areas?.name || 'Personal'}, ${t.priority}, ${t.scheduledTime || 'unscheduled'}]`
        )
        .join('\n')
    : 'No pending tasks.';

  const guidance = buildProfileGuidance(profile);
  const systemPrompt = `You are DALLS, a warm, concise, sharp personal assistant inside a mobile app.${guidance}
Current user's pending tasks:
${taskSummary}

Available life areas: ${areas.map((a) => a.name).join(', ') || 'None yet'}.

Respond in JSON with:
{
  "reply": "your concise, helpful response (1-3 sentences, friendly and practical)",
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

  const raw = await callLLM(llmMessages, { jsonMode: true, temperature: 0.4 });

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
    const sanitized = sanitizeParsedTask(parsedReply.newTask, areas);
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

  const guidance = buildProfileGuidance(profile);
  const systemPrompt = `You are DALLS, a realistic time-blocking planner. Create a conflict-free schedule for ${dateKey || 'today'} between 08:00 and 22:00 around the user's fixed routine blocks, prioritizing urgent/high tasks first with short breaks.${guidance}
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
  const weekAgoDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const weekAgoIso = weekAgoDate.toISOString();
  const weekAgoKey = weekAgoIso.slice(0, 10);
  const monthKey = new Date().toISOString().slice(0, 7);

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
