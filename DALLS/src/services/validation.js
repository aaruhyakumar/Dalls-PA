/**
 * Input Validation and Sanitization Utilities
 * Protects against XSS, injection attacks, and malicious input
 */

// Max lengths for common fields
const MAX_LENGTHS = {
  email: 255,
  password: 128,
  username: 20,
  fullName: 100,
  taskTitle: 500,
  taskDescription: 2000,
  projectName: 200,
  areaName: 100,
  message: 4000,
};

/**
 * Strip script tags and dangerous URI schemes without corrupting plain user text
 */
export const stripScripts = (input) => {
  if (typeof input !== 'string') return input;
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/(?:javascript|vbscript):/gi, '');
};

/**
 * Validate and sanitize email
 */
export const validateEmail = (email) => {
  if (!email || typeof email !== 'string') return null;
  const trimmed = email.trim();
  if (trimmed.length > MAX_LENGTHS.email) return null;
  
  // RFC 5322 simplified regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(trimmed) ? trimmed : null;
};

/**
 * Validate password strength
 */
export const validatePassword = (password) => {
  if (!password || typeof password !== 'string') return false;
  if (password.length < 8 || password.length > MAX_LENGTHS.password) return false;
  // At least one uppercase, one lowercase, one number
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  return hasUpper && hasLower && hasNumber;
};

/**
 * Sanitize text input (remove scripts, limit length)
 */
export const sanitizeText = (input, maxLength = 100, allowLineBreaks = false) => {
  if (input === null || input === undefined) return '';
  if (typeof input !== 'string') return '';
  
  let sanitized = input.trim();
  
  // Strip dangerous content
  sanitized = stripScripts(sanitized);
  
  // Remove control characters except newlines if allowed
  if (allowLineBreaks) {
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  } else {
    sanitized = sanitized.replace(/[\x00-\x1F\x7F]/g, '');
  }
  
  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }
  
  return sanitized;
};

/**
 * Validate and sanitize username
 */
export const sanitizeUsername = (username) => {
  if (!username || typeof username !== 'string') return null;
  const sanitized = sanitizeText(username, MAX_LENGTHS.username);
  if (!sanitized) return null;
  // Allow only alphanumeric, underscore, hyphen
  if (!/^[a-zA-Z0-9_-]+$/.test(sanitized)) return null;
  return sanitized;
};

/**
 * Validate and sanitize full name
 */
export const sanitizeName = (name) => {
  if (!name || typeof name !== 'string') return '';
  const sanitized = sanitizeText(name, MAX_LENGTHS.fullName);
  // Remove extra whitespace
  return sanitized.replace(/\s+/g, ' ').trim();
};

/**
 * Validate form submission data
 */
export const validateFormData = (data, schema) => {
  const errors = {};
  
  for (const [key, rules] of Object.entries(schema)) {
    let value = data[key];
    
    // Required check
    if (rules.required && (value === undefined || value === null || (typeof value === 'string' && value.trim() === ''))) {
      errors[key] = `${rules.label || key} is required`;
      continue;
    }
    
    if (value === undefined || value === null || value === '') continue;
    
    // Type check
    if (rules.type === 'email') {
      if (!validateEmail(value)) {
        errors[key] = 'Invalid email address';
      }
    } else if (rules.type === 'password') {
      if (!validatePassword(value)) {
        errors[key] = 'Password must be 8-128 characters with uppercase, lowercase, and numbers';
      }
    } else if (rules.type === 'text') {
      if (typeof value !== 'string' || value.length > rules.maxLength) {
        errors[key] = `${rules.label || key} exceeds maximum length`;
      }
    }
    
    // Min length check
    if (rules.minLength && value.toString().length < rules.minLength) {
      errors[key] = `${rules.label || key} must be at least ${rules.minLength} characters`;
    }
    
    // Max length check
    if (rules.maxLength && value.toString().length > rules.maxLength) {
      errors[key] = `${rules.label || key} must not exceed ${rules.maxLength} characters`;
    }
    
    // Custom validation
    if (rules.validate && !rules.validate(value)) {
      errors[key] = rules.errorMessage || `${rules.label || key} is invalid`;
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

/**
 * Sanitize authentication form data
 */
export const sanitizeAuthForm = (data) => {
  return {
    email: validateEmail(data.email),
    password: data.password, // Keep password as-is for transmission (don't sanitize)
    fullName: data.fullName ? sanitizeName(data.fullName) : undefined,
    username: data.username ? sanitizeUsername(data.username) : undefined,
  };
};

/**
 * Sanitize task data
 */
export const sanitizeTaskData = (data) => {
  return {
    title: sanitizeText(data.title, MAX_LENGTHS.taskTitle),
    description: sanitizeText(data.description, MAX_LENGTHS.taskDescription, true),
    areaId: data.areaId, // Keep IDs as-is
    projectId: data.projectId,
    priority: ['low', 'medium', 'high', 'urgent'].includes(data.priority) ? data.priority : 'medium',
    dueDate: data.dueDate, // ISO date string
  };
};

/**
 * Sanitize project data
 */
export const sanitizeProjectData = (data) => {
  return {
    name: sanitizeText(data.name, MAX_LENGTHS.projectName),
    description: sanitizeText(data.description, MAX_LENGTHS.taskDescription, true),
    areaId: data.areaId,
  };
};

/**
 * Sanitize area data
 */
export const sanitizeAreaData = (data) => {
  return {
    name: sanitizeText(data.name, MAX_LENGTHS.areaName),
    color: /^#[0-9A-F]{6}$/i.test(data.color) ? data.color : '#808080',
  };
};
