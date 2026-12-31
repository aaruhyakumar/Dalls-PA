const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const handleDatabaseError = require('../utils/handleDatabaseError');
const { parsePagination, assertOwnedRecord } = require('../utils/ownership');

/**
 * List areas for user
 */
exports.listAreas = async (userId) => {
  const { data: areas, error } = await supabase
    .from('areas')
    .select('*')
    .eq('userId', userId)
    .order('sortOrder', { ascending: true });

  if (error) throw handleDatabaseError(error);
  return areas || [];
};

exports.getAreaById = async (userId, areaId) => {
  const { data, error } = await supabase
    .from('areas')
    .select('*')
    .eq('id', areaId)
    .eq('userId', userId)
    .single();

  if (error || !data) {
    const err = new Error('Area not found');
    err.code = 'AREA_NOT_FOUND';
    err.status = 404;
    throw err;
  }
  return data;
};

exports.createArea = async (userId, payload) => {
  try {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('areas')
      .insert([{
        id: randomUUID(),
        userId,
        name: String(payload.name || '').trim(),
        color: payload.color || '#D4CCFF',
        icon: payload.icon || 'folder',
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
        sortOrder: payload.sortOrder || 0,
        createdAt: now,
        updatedAt: now
      }])
      .select('*')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.updateArea = async (userId, areaId, payload) => {
  try {
    const updates = { updatedAt: new Date().toISOString() };
    for (const field of ['name', 'color', 'icon', 'isActive', 'sortOrder']) {
      if (payload[field] !== undefined) {
        if (field === 'name' && typeof payload[field] === 'string') {
          const trimmed = payload[field].trim();
          if (!trimmed) {
            const err = new Error('Area name cannot be empty');
            err.code = 'VALIDATION_ERROR';
            err.status = 400;
            throw err;
          }
          updates[field] = trimmed;
        } else {
          updates[field] = payload[field];
        }
      }
    }

    const { data, error } = await supabase
      .from('areas')
      .update(updates)
      .eq('id', areaId)
      .eq('userId', userId)
      .select('*')
      .single();

    if (error && error.code && error.code !== 'PGRST116') {
      throw handleDatabaseError(error);
    }
    if (error || !data) {
      const err = new Error('Area not found');
      err.code = 'AREA_NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.deleteArea = async (userId, areaId) => {
  try {
    const { data, error } = await supabase
      .from('areas')
      .delete()
      .eq('id', areaId)
      .eq('userId', userId)
      .select('id');

    if (error) throw handleDatabaseError(error);
    if (!data || data.length === 0) {
      const err = new Error('Area not found');
      err.code = 'AREA_NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return { deleted: true, id: areaId };
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

/**
 * Projects
 */
exports.listProjects = async (userId, filters = {}) => {
  let query = supabase
    .from('projects')
    .select('*, areas(id, name, color)', { count: 'exact' })
    .eq('userId', userId)
    .order('createdAt', { ascending: false });

  if (filters.areaId) query = query.eq('areaId', filters.areaId);
  if (filters.status) query = query.eq('status', filters.status);

  const { page, limit, offset } = parsePagination(filters);
  query = query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) throw handleDatabaseError(error);

  return {
    projects: data || [],
    pagination: {
      page,
      limit,
      total: count || 0
    }
  };
};

exports.getProjectById = async (userId, projectId) => {
  const { data, error } = await supabase
    .from('projects')
    .select('*, areas(id, name, color)')
    .eq('id', projectId)
    .eq('userId', userId)
    .single();

  if (error || !data) {
    const err = new Error('Project not found');
    err.code = 'PROJECT_NOT_FOUND';
    err.status = 404;
    throw err;
  }
  return data;
};

exports.createProject = async (userId, payload) => {
  try {
    if (payload.areaId) await assertOwnedRecord('areas', payload.areaId, userId, 'Area');

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('projects')
      .insert([{
        id: randomUUID(),
        userId,
        areaId: payload.areaId || null,
        name: String(payload.name || '').trim(),
        description: payload.description || null,
        status: payload.status || 'active',
        deadline: payload.deadline || null,
        color: payload.color || null,
        createdAt: now,
        updatedAt: now
      }])
      .select('*, areas(id, name, color)')
      .single();

    if (error) throw handleDatabaseError(error);
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.updateProject = async (userId, projectId, payload) => {
  try {
    if (payload.areaId) await assertOwnedRecord('areas', payload.areaId, userId, 'Area');

    const updates = { updatedAt: new Date().toISOString() };
    const nullableProjectFields = new Set(['description', 'areaId', 'deadline', 'color']);
    for (const field of ['name', 'description', 'areaId', 'status', 'deadline', 'color']) {
      if (payload[field] !== undefined) {
        if (field === 'name' && typeof payload[field] === 'string') {
          const trimmed = payload[field].trim();
          if (!trimmed) {
            const err = new Error('Project name cannot be empty');
            err.code = 'VALIDATION_ERROR';
            err.status = 400;
            throw err;
          }
          updates[field] = trimmed;
        } else {
          updates[field] = nullableProjectFields.has(field) && payload[field] === '' ? null : payload[field];
        }
      }
    }
    if (updates.status === 'completed') {
      updates.completedAt = new Date().toISOString();
    } else if (updates.status && updates.status !== 'completed') {
      updates.completedAt = null;
    }

    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', projectId)
      .eq('userId', userId)
      .select('*, areas(id, name, color)')
      .single();

    if (error || !data) {
      if (error && error.code && error.code !== 'PGRST116') throw handleDatabaseError(error);
      const err = new Error('Project not found');
      err.code = 'PROJECT_NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};

exports.deleteProject = async (userId, projectId) => {
  try {
    const { data, error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('userId', userId)
      .select('id');

    if (error) throw handleDatabaseError(error);
    if (!data || data.length === 0) {
      const err = new Error('Project not found');
      err.code = 'PROJECT_NOT_FOUND';
      err.status = 404;
      throw err;
    }
    return { deleted: true, id: projectId };
  } catch (error) {
    if (error.status) throw error;
    throw handleDatabaseError(error);
  }
};
