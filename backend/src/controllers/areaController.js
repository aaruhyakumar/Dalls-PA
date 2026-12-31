const areaService = require('../services/areaService');

exports.listAreas = async (req, res) => {
  const areas = await areaService.listAreas(req.user.id);
  res.json({ success: true, data: { areas } });
};

exports.getArea = async (req, res) => {
  const area = await areaService.getAreaById(req.user.id, req.params.id);
  res.json({ success: true, data: { area } });
};

exports.createArea = async (req, res) => {
  if (!req.body.name || !req.body.name.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Area name is required' }
    });
  }
  const area = await areaService.createArea(req.user.id, req.body);
  res.status(201).json({ success: true, data: { area } });
};

exports.updateArea = async (req, res) => {
  const area = await areaService.updateArea(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { area } });
};

exports.deleteArea = async (req, res) => {
  const result = await areaService.deleteArea(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};

exports.listProjects = async (req, res) => {
  const result = await areaService.listProjects(req.user.id, req.query);
  res.json({ success: true, data: result });
};

exports.getProject = async (req, res) => {
  const project = await areaService.getProjectById(req.user.id, req.params.id);
  res.json({ success: true, data: { project } });
};

exports.createProject = async (req, res) => {
  if (!req.body.name || !req.body.name.trim()) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Project name is required' }
    });
  }
  const project = await areaService.createProject(req.user.id, req.body);
  res.status(201).json({ success: true, data: { project } });
};

exports.updateProject = async (req, res) => {
  const project = await areaService.updateProject(req.user.id, req.params.id, req.body);
  res.json({ success: true, data: { project } });
};

exports.deleteProject = async (req, res) => {
  const result = await areaService.deleteProject(req.user.id, req.params.id);
  res.json({ success: true, data: result });
};
