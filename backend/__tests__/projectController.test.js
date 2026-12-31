const request = require('supertest');
const app = require('../src/app');
const areaService = require('../src/services/areaService');

jest.mock('../src/services/areaService');

jest.mock('../src/middleware/auth', () => ({
  authenticate: (req, res, next) => {
    req.user = { id: 'test-user-123' };
    next();
  }
}));

describe('Project Controller (via Area Service)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/projects - listProjects', () => {
    it('should return paginated projects (happy path)', async () => {
      const mockData = {
        projects: [
          { id: 'p1', name: 'Website Redesign', areaId: 'a1' },
          { id: 'p2', name: 'Mobile App', areaId: 'a1' }
        ],
        pagination: { page: 1, limit: 100, total: 2 }
      };
      areaService.listProjects.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/projects');

      expect(res.status).toBe(200);
      expect(res.body.data.projects).toHaveLength(2);
      expect(res.body.data.pagination.total).toBe(2);
    });

    it('should handle pagination', async () => {
      const mockData = {
        projects: [],
        pagination: { page: 2, limit: 15, total: 30 }
      };
      areaService.listProjects.mockResolvedValue(mockData);

      const res = await request(app).get('/api/v1/projects?page=2&limit=15');

      expect(res.status).toBe(200);
      expect(areaService.listProjects).toHaveBeenCalledWith('test-user-123', { page: '2', limit: '15' });
    });
  });

  describe('POST /api/v1/projects - createProject', () => {
    it('should create a project (happy path)', async () => {
      const newProject = { id: 'p3', name: 'New Project', areaId: 'a1' };
      areaService.createProject.mockResolvedValue(newProject);

      const res = await request(app)
        .post('/api/v1/projects')
        .send({ name: 'New Project', areaId: 'a1' });

      expect(res.status).toBe(201);
      expect(res.body.data.project.name).toBe('New Project');
    });

    it('should validate required name field', async () => {
      const res = await request(app).post('/api/v1/projects').send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('name is required');
    });

    it('should reject empty name', async () => {
      const res = await request(app).post('/api/v1/projects').send({ name: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle constraint errors (invalid areaId)', async () => {
      const error = new Error('Invalid area reference');
      error.code = 'CONSTRAINT_ERROR';
      error.status = 400;
      areaService.createProject.mockRejectedValue(error);

      const res = await request(app)
        .post('/api/v1/projects')
        .send({ name: 'Project', areaId: 'invalid-area' });

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/v1/projects/:id - updateProject', () => {
    it('should update project (happy path)', async () => {
      const updated = { id: 'p1', name: 'Updated Project Name' };
      areaService.updateProject.mockResolvedValue(updated);

      const res = await request(app)
        .put('/api/v1/projects/p1')
        .send({ name: 'Updated Project Name' });

      expect(res.status).toBe(200);
      expect(res.body.data.project.name).toBe('Updated Project Name');
    });

    it('should handle not found error', async () => {
      const error = new Error('Project not found');
      error.code = 'PROJECT_NOT_FOUND';
      error.status = 404;
      areaService.updateProject.mockRejectedValue(error);

      const res = await request(app)
        .patch('/api/v1/projects/invalid')
        .send({ name: 'Name' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/projects/:id - deleteProject', () => {
    it('should delete project (happy path)', async () => {
      areaService.deleteProject.mockResolvedValue({ deleted: true, id: 'p1' });

      const res = await request(app).delete('/api/v1/projects/p1');

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);
    });

    it('should handle not found error', async () => {
      const error = new Error('Project not found');
      error.status = 404;
      areaService.deleteProject.mockRejectedValue(error);

      const res = await request(app).delete('/api/v1/projects/invalid');

      expect(res.status).toBe(404);
    });

    it('should handle constraint error (project has tasks)', async () => {
      const error = new Error('Cannot delete project with existing tasks');
      error.code = 'CONSTRAINT_ERROR';
      error.status = 409;
      areaService.deleteProject.mockRejectedValue(error);

      const res = await request(app).delete('/api/v1/projects/p1');

      expect(res.status).toBe(409);
    });
  });
});
