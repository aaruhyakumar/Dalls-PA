const aiService = require('../src/services/aiService');
const areaService = require('../src/services/areaService');
const taskService = require('../src/services/taskService');
const expenseService = require('../src/services/expenseService');

jest.mock('../src/services/areaService');
jest.mock('../src/services/taskService');
jest.mock('../src/services/expenseService');

describe('Jarvis Voice Engine', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GROQ_API_KEY = 'test-groq-key';
    global.fetch = jest.fn();
    areaService.listAreas.mockResolvedValue([{ id: 'a1', name: 'Personal' }]);
    taskService.listTasks.mockResolvedValue({
      tasks: [
        { id: 't1', title: 'Morning Gym', status: 'scheduled', scheduledDate: new Date().toISOString() },
      ],
    });
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('transcribeAudio posts multipart FormData to Groq whisper-large-v3-turbo', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ text: 'Add gym at 6 PM', language: 'en' }),
    });
    const fakeWav = Buffer.alloc(400, 1).toString('base64');
    const res = await aiService.transcribeAudio(fakeWav, { mimeType: 'audio/webm', language: 'en' });
    expect(res).toEqual({ text: 'Add gym at 6 PM', language: 'en' });
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/audio/transcriptions',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('routes complete_task, start_focus, navigate, and spending query', async () => {
    taskService.completeTask.mockResolvedValue({ id: 't1', title: 'Morning Gym', status: 'completed' });
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ intent: 'complete_task', taskQuery: 'gym', spokenReply: 'Marked Morning Gym done.' }) } }] }),
    });
    const c = await aiService.parseVoiceToTask('u1', 'Mark gym done', true);
    expect(c.intent).toBe('complete_task');
    expect(taskService.completeTask).toHaveBeenCalledWith('u1', 't1');
    expect(c.spokenReply).toMatch(/Gym/i);

    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ intent: 'start_focus', minutes: 25 }) } }] }),
    });
    const f = await aiService.parseVoiceToTask('u1', 'Start 25 min focus', true);
    expect(f.action).toEqual({ type: 'start_focus', minutes: 25 });

    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ intent: 'navigate', view: 'expenses' }) } }] }),
    });
    const n = await aiService.parseVoiceToTask('u1', 'Open expenses', true);
    expect(n.action).toEqual({ type: 'navigate', view: 'expenses' });

    expenseService.listExpenses.mockResolvedValue([{ amount: 120 }, { amount: 80 }]);
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ intent: 'query', topic: 'spending' }) } }] }),
    });
    const q = await aiService.parseVoiceToTask('u1', 'How much did I spend?', true);
    expect(q.intent).toBe('query');
    expect(q.spokenReply).toContain('200 rupees');
  });
});
