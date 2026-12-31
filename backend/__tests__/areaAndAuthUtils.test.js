const request = require('supertest');
const express = require('express');
require('express-async-errors');
const areaService = require('../src/services/areaService');
const areaController = require('../src/controllers/areaController');
const handleDatabaseError = require('../src/utils/handleDatabaseError');
const jwtUtils = require('../src/utils/jwtUtils');
const { authenticate, optionalAuth } = require('../src/middleware/auth');
const supabase = require('../src/services/supabaseClient');

jest.mock('../src/services/supabaseClient', () => ({
  from: jest.fn(),
}));

const makeChain = (res) => {
  const c = {
    select: jest.fn(() => c),
    insert: jest.fn(() => c),
    update: jest.fn(() => c),
    delete: jest.fn(() => c),
    eq: jest.fn(() => c),
    order: jest.fn(() => c),
    range: jest.fn(() => Promise.resolve(res)),
    single: jest.fn(() => Promise.resolve(res)),
    then: (resolve, reject) => Promise.resolve(res).then(resolve, reject),
  };
  return c;
};

describe('Areas, Auth Middleware, JWT & DB Error Utils', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('handleDatabaseError', () => {
    it('maps PostgreSQL codes to HTTP statuses', () => {
      expect(handleDatabaseError({ code: '23505', message: 'dup' }).status).toBe(409);
      expect(handleDatabaseError({ code: '23503', message: 'fk' }).status).toBe(404);
      expect(handleDatabaseError({ code: '23514', message: 'chk' }).status).toBe(400);
      expect(handleDatabaseError({ code: '23502', message: 'null' }).status).toBe(400);
      expect(handleDatabaseError({ message: 'unknown' }).status).toBe(500);
    });
  });

  describe('jwtUtils', () => {
    it('generates, extracts, decodes, and verifies JWT tokens', () => {
      const token = jwtUtils.generateToken('user-99');
      expect(typeof token).toBe('string');
      expect(jwtUtils.verifyToken(token).userId).toBe('user-99');
      expect(jwtUtils.decodeToken(token).userId).toBe('user-99');
      expect(() => jwtUtils.verifyToken('bad.token.here')).toThrow('Invalid or expired token');
      expect(jwtUtils.extractToken(`Bearer ${token}`)).toBe(token);
      expect(jwtUtils.extractToken('Basic abc')).toBeNull();
      expect(jwtUtils.extractToken(undefined)).toBeNull();
    });
  });

  describe('auth middleware', () => {
    const app = express();
    app.get('/protected', authenticate, (req, res) => res.json({ user: req.user }));
    app.get('/optional', optionalAuth, (req, res) => res.json({ user: req.user || null }));

    it('rejects missing/invalid token and normalizes user_profiles', async () => {
      expect((await request(app).get('/protected')).status).toBe(401);

      const token = jwtUtils.generateToken('u-1');
      supabase.from.mockReturnValueOnce(
        makeChain({ data: { id: 'u-1', isActive: true, user_profiles: [{ theme: 'dark' }] }, error: null })
      );
      const ok = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
      expect(ok.status).toBe(200);
      expect(ok.body.user.profile.theme).toBe('dark');
      expect(ok.body.user.user_profiles).toBeUndefined();

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'u-1', isActive: false }, error: null }));
      expect((await request(app).get('/protected').set('Authorization', `Bearer ${token}`)).status).toBe(401);

      expect((await request(app).get('/protected').set('Authorization', 'Bearer bad')).status).toBe(401);
    });

    it('handles optionalAuth with and without tokens', async () => {
      const noTok = await request(app).get('/optional');
      expect(noTok.status).toBe(200);
      expect(noTok.body.user).toBeNull();

      const token = jwtUtils.generateToken('u-2');
      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'u-2', isActive: true }, error: null }));
      const withTok = await request(app).get('/optional').set('Authorization', `Bearer ${token}`);
      expect(withTok.body.user.id).toBe('u-2');
    });
  });

  describe('areaService & areaController', () => {
    it('executes areaService CRUD', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'a1', name: 'Work' }], error: null }));
      expect(await areaService.listAreas('u1')).toHaveLength(1);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'a1' }, error: null }));
      expect((await areaService.getAreaById('u1', 'a1')).id).toBe('a1');

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(areaService.getAreaById('u1', 'missing')).rejects.toMatchObject({ status: 404 });

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'a2', name: 'Study' }, error: null }));
      expect((await areaService.createArea('u1', { name: 'Study' })).name).toBe('Study');

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'a2', color: '#FFD34D' }, error: null }));
      expect((await areaService.updateArea('u1', 'a2', { color: '#FFD34D' })).color).toBe('#FFD34D');

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(areaService.updateArea('u1', 'missing', {})).rejects.toMatchObject({ status: 404 });

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'a2' }], error: null }));
      expect(await areaService.deleteArea('u1', 'a2')).toEqual({ deleted: true, id: 'a2' });

      supabase.from.mockReturnValueOnce(makeChain({ data: [], error: null }));
      await expect(areaService.deleteArea('u1', 'missing')).rejects.toMatchObject({ status: 404 });
    });

    it('executes areaController endpoints', async () => {
      const areaApp = express();
      areaApp.use(express.json());
      areaApp.use((req, _res, next) => { req.user = { id: 'u1' }; next(); });
      areaApp.get('/areas', areaController.listAreas);
      areaApp.get('/areas/:id', areaController.getArea);
      areaApp.post('/areas', areaController.createArea);
      areaApp.patch('/areas/:id', areaController.updateArea);
      areaApp.delete('/areas/:id', areaController.deleteArea);

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'a1' }], error: null }));
      expect((await request(areaApp).get('/areas')).status).toBe(200);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'a1' }, error: null }));
      expect((await request(areaApp).get('/areas/a1')).status).toBe(200);

      expect((await request(areaApp).post('/areas').send({ name: '' })).status).toBe(400);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'a1', name: 'Health' }, error: null }));
      expect((await request(areaApp).post('/areas').send({ name: 'Health' })).status).toBe(201);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'a1', name: 'Fitness' }, error: null }));
      expect((await request(areaApp).patch('/areas/a1').send({ name: 'Fitness' })).status).toBe(200);

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'a1' }], error: null }));
      expect((await request(areaApp).delete('/areas/a1')).status).toBe(200);
    });

    it('executes projectService and projectController CRUD', async () => {
      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'p1', name: 'Proj' }], count: 1, error: null }));
      const list = await areaService.listProjects('u1', { areaId: 'a1', status: 'active' });
      expect(list.projects).toHaveLength(1);

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'p1', name: 'Proj' }, error: null }));
      expect((await areaService.getProjectById('u1', 'p1')).id).toBe('p1');

      supabase.from.mockReturnValueOnce(makeChain({ data: null, error: { message: 'none' } }));
      await expect(areaService.getProjectById('u1', 'missing')).rejects.toMatchObject({ status: 404 });

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'p2', name: 'NewP' }, error: null }));
      expect((await areaService.createProject('u1', { name: 'NewP', deadline: '' })).name).toBe('NewP');

      supabase.from.mockReturnValueOnce(makeChain({ data: { id: 'p2', status: 'completed' }, error: null }));
      expect((await areaService.updateProject('u1', 'p2', { status: 'completed', deadline: '' })).status).toBe('completed');

      supabase.from.mockReturnValueOnce(makeChain({ data: [{ id: 'p2' }], error: null }));
      expect(await areaService.deleteProject('u1', 'p2')).toEqual({ deleted: true, id: 'p2' });

      supabase.from.mockReturnValueOnce(makeChain({ data: [], error: null }));
      await expect(areaService.deleteProject('u1', 'missing')).rejects.toMatchObject({ status: 404 });
    });
  });
});
