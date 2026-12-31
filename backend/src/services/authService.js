const bcrypt = require('bcrypt');
const { randomUUID } = require('crypto');
const supabase = require('./supabaseClient');
const { generateToken } = require('../utils/jwtUtils');
const handleDatabaseError = require('../utils/handleDatabaseError');

const SALT_ROUNDS = 10;

const extractProfile = (user) => {
  if (!user) return undefined;
  if (user.profile !== undefined) return user.profile;
  if (user.user_profiles === undefined) return undefined;
  const rel = user.user_profiles;
  return Array.isArray(rel) ? rel[0] || null : rel || null;
};

const normalizeProfileRelation = (user) => {
  if (!user) return user;
  if (user.user_profiles !== undefined) {
    if (user.profile === undefined) {
      user.profile = extractProfile(user);
    }
    delete user.user_profiles;
  }
  return user;
};

const formatUser = (user) => {
  const { passwordHash, user_profiles, ...userWithoutPassword } = user;
  const profile = extractProfile(user);
  if (profile !== undefined) {
    userWithoutPassword.profile = profile;
  }
  return userWithoutPassword;
};

/**
 * Register new user (with rollback if profile insert fails)
 */
exports.registerUser = async (data) => {
  const { email, username, password, fullName, timezone } = data;
  const cleanEmail = String(email || '').toLowerCase().trim();
  const cleanUsername = String(username || '').toLowerCase().trim();

  if (!cleanEmail || /[,()"\s\\*]/.test(cleanEmail) || !/^[a-z0-9_-]{3,20}$/.test(cleanUsername)) {
    const err = new Error('Invalid email or username format');
    err.code = 'INVALID_INPUT';
    err.status = 400;
    throw err;
  }

  const { data: existingUsers, error: fetchError } = await supabase
    .from('users')
    .select('id, email, username')
    .or(`email.eq.${cleanEmail},username.eq.${cleanUsername}`)
    .limit(1);

  if (fetchError) throw handleDatabaseError(fetchError);
  if (existingUsers && existingUsers.length > 0) {
    const conflict = existingUsers[0];
    const isUsernameTaken = conflict.username === cleanUsername && conflict.email !== cleanEmail;
    const error = new Error(isUsernameTaken ? 'Username is already taken' : 'User already exists with this email');
    error.code = isUsernameTaken ? 'USERNAME_EXISTS' : 'USER_EXISTS';
    error.status = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const userId = randomUUID();
  const now = new Date().toISOString();

  const { data: newUser, error: createError } = await supabase
    .from('users')
    .insert([
      {
        id: userId,
        email: cleanEmail,
        username: cleanUsername,
        passwordHash,
        fullName: (fullName && String(fullName).trim()) || cleanUsername,
        timezone: timezone || 'UTC',
        isActive: true,
        createdAt: now,
        updatedAt: now
      }
    ])
    .select();

  if (createError) throw handleDatabaseError(createError);
  if (!newUser || newUser.length === 0) {
    throw new Error('Failed to create user');
  }

  const user = newUser[0];

  const { error: profileError } = await supabase
    .from('user_profiles')
    .insert([
      {
        userId: user.id,
        createdAt: now,
        updatedAt: now
      }
    ]);

  if (profileError) {
    // Roll back orphaned user row
    await supabase.from('users').delete().eq('id', user.id);
    throw handleDatabaseError(profileError);
  }

  const { data: profile, error: profileFetchError } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('userId', user.id)
    .single();

  if (profileFetchError) throw handleDatabaseError(profileFetchError);

  user.profile = profile;
  const token = generateToken(user.id);

  return {
    user: formatUser(user),
    token
  };
};

/**
 * Login user
 */
exports.loginUser = async (email, password) => {
  const cleanEmail = String(email || '').toLowerCase().trim();
  const { data: users, error: fetchError } = await supabase
    .from('users')
    .select('*, user_profiles(*)')
    .eq('email', cleanEmail)
    .single();

  if (fetchError || !users) {
    const error = new Error('Invalid email or password');
    error.code = 'INVALID_CREDENTIALS';
    error.status = 401;
    throw error;
  }

  const user = normalizeProfileRelation(users);

  if (!user.isActive) {
    const error = new Error('User account is inactive');
    error.code = 'ACCOUNT_INACTIVE';
    error.status = 403;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    const error = new Error('Invalid email or password');
    error.code = 'INVALID_CREDENTIALS';
    error.status = 401;
    throw error;
  }

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from('users')
    .update({
      lastLoginAt: now,
      updatedAt: now
    })
    .eq('id', user.id);

  if (updateError) throw handleDatabaseError(updateError);
  user.lastLoginAt = now;
  user.updatedAt = now;

  const token = generateToken(user.id);
  return {
    user: formatUser(user),
    token
  };
};

/**
 * Get user by ID
 */
exports.getUserById = async (userId) => {
  const { data: user, error } = await supabase
    .from('users')
    .select('*, user_profiles(*)')
    .eq('id', userId)
    .single();

  if (error || !user) {
    const err = new Error('User not found');
    err.code = 'NOT_FOUND';
    err.status = 404;
    throw err;
  }

  return normalizeProfileRelation(user);
};

/**
 * Update user profile (including username with uniqueness protection)
 */
exports.updateUserProfile = async (userId, data) => {
  const updateData = {
    updatedAt: new Date().toISOString()
  };
  if (data.fullName !== undefined) updateData.fullName = String(data.fullName).trim();
  if (data.username !== undefined) updateData.username = String(data.username).toLowerCase().trim();
  if (data.timezone !== undefined) updateData.timezone = String(data.timezone).trim();
  if (data.avatarUrl !== undefined) updateData.avatarUrl = data.avatarUrl;

  const { data: user, error } = await supabase
    .from('users')
    .update(updateData)
    .eq('id', userId)
    .select('*, user_profiles(*)')
    .single();

  if (error) {
    const mapped = handleDatabaseError(error);
    const detail = `${error.message || ''} ${error.details || ''}`.toLowerCase();
    if (mapped.status === 409 && detail.includes('username')) {
      mapped.message = 'Username is already taken';
      mapped.code = 'USERNAME_EXISTS';
    }
    throw mapped;
  }

  return normalizeProfileRelation(user);
};

/**
 * Update user settings
 */
exports.updateUserSettings = async (userId, data) => {
  const updateData = {
    updatedAt: new Date().toISOString()
  };
  const allowed = [
    'dallsTone', 'theme', 'focusDuration', 'dailyGoalTasks',
    'notificationEnabled', 'soundEnabled',
    'workHoursStart', 'workHoursEnd',
    'areaStrictness', 'replyLanguage',
  ];
  for (const key of allowed) {
    if (data[key] !== undefined) updateData[key] = data[key];
  }

  const { data: profile, error } = await supabase
    .from('user_profiles')
    .update(updateData)
    .eq('userId', userId)
    .select()
    .single();

  if (error) throw handleDatabaseError(error);
  return profile;
};

/**
 * Change password for authenticated user
 */
exports.changePassword = async (userId, currentPassword, newPassword) => {
  const user = await exports.getUserById(userId);
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    const err = new Error('Current password is incorrect');
    err.code = 'INVALID_CREDENTIALS';
    err.status = 400;
    throw err;
  }
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  const { error } = await supabase
    .from('users')
    .update({ passwordHash, updatedAt: new Date().toISOString() })
    .eq('id', userId);

  if (error) throw handleDatabaseError(error);
  return { updated: true };
};

/**
 * Format user for response (don't include password)
 */
exports.formatUser = (user) => formatUser(user);
exports.extractProfile = extractProfile;
