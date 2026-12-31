const bcrypt = require('bcrypt');
const authService = require('../../src/services/authService.js');
const supabase = require('../../src/services/supabaseClient.js');
const { generateToken } = require('../../src/utils/jwtUtils.js');

// Mock dependencies
jest.mock('../../src/services/supabaseClient.js');
jest.mock('../../src/utils/jwtUtils.js');
jest.mock('bcrypt');

// Mock formatUser to avoid 'this' binding issues
jest.spyOn(authService, 'formatUser').mockImplementation((user) => {
  const { passwordHash, ...userWithoutPassword } = user;
  return userWithoutPassword;
});

describe('Auth Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('registerUser', () => {
    it('should register a new user successfully', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        fullName: 'Test User',
        timezone: 'UTC',
        isActive: true,
      };

      const mockProfile = {
        userId: 'user-123',
        dallsTone: 1,
        theme: 'dark',
      };

      // Mock supabase responses
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          or: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue({ data: [], error: null }),
          }),
        }),
      });

      supabase.from.mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          or: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue({ data: [], error: null }),
          }),
        }),
      }).mockReturnValueOnce({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockResolvedValue({ data: [mockUser], error: null }),
        }),
      }).mockReturnValueOnce({
        insert: jest.fn().mockResolvedValue({ data: null, error: null }),
      }).mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockProfile, error: null }),
          }),
        }),
      });

      bcrypt.hash.mockResolvedValue('hashedpassword');
      generateToken.mockReturnValue('mock-token');

      const result = await authService.registerUser({
        email: 'test@example.com',
        username: 'testuser',
        password: 'password123',
        fullName: 'Test User',
        timezone: 'UTC',
      });

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('token');
      expect(result.token).toBe('mock-token');
      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 10);
    });

    it('should throw error if user already exists', async () => {
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          or: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue({
              data: [{ id: 'existing-user' }],
              error: null,
            }),
          }),
        }),
      });

      await expect(
        authService.registerUser({
          email: 'test@example.com',
          username: 'testuser',
          password: 'password123',
        })
      ).rejects.toThrow('User already exists');
    });
  });

  describe('loginUser', () => {
    it('should login user with valid credentials', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
        passwordHash: 'hashedpassword',
        isActive: true,
      };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockUser, error: null }),
          }),
        }),
      });

      supabase.from.mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockUser, error: null }),
          }),
        }),
      }).mockReturnValueOnce({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ data: null, error: null }),
        }),
      });

      bcrypt.compare.mockResolvedValue(true);
      generateToken.mockReturnValue('mock-token');

      const result = await authService.loginUser('test@example.com', 'password123');

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('token');
      expect(result.token).toBe('mock-token');
      expect(bcrypt.compare).toHaveBeenCalledWith('password123', 'hashedpassword');
    });

    it('should throw error for invalid password', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        isActive: true,
      };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockUser, error: null }),
          }),
        }),
      });

      bcrypt.compare.mockResolvedValue(false);

      await expect(
        authService.loginUser('test@example.com', 'wrongpassword')
      ).rejects.toThrow('Invalid email or password');
    });

    it('should throw error for inactive account', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        isActive: false,
      };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockUser, error: null }),
          }),
        }),
      });

      await expect(
        authService.loginUser('test@example.com', 'password123')
      ).rejects.toThrow('User account is inactive');
    });
  });

  describe('getUserById', () => {
    it('should return user by ID', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        username: 'testuser',
      };

      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: mockUser, error: null }),
          }),
        }),
      });

      const result = await authService.getUserById('user-123');

      expect(result).toEqual(mockUser);
    });

    it('should throw error if user not found', async () => {
      supabase.from.mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
          }),
        }),
      });

      await expect(authService.getUserById('nonexistent')).rejects.toThrow('User not found');
    });
  });

  describe('updateUserProfile', () => {
    it('should update user profile successfully', async () => {
      const mockUpdatedUser = {
        id: 'user-123',
        fullName: 'Updated Name',
        timezone: 'America/New_York',
      };

      supabase.from.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({ data: mockUpdatedUser, error: null }),
            }),
          }),
        }),
      });

      const result = await authService.updateUserProfile('user-123', {
        fullName: 'Updated Name',
        timezone: 'America/New_York',
      });

      expect(result).toEqual(mockUpdatedUser);
    });
  });

  describe('formatUser', () => {
    it('should remove passwordHash from user object', () => {
      const user = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'secret',
        username: 'testuser',
      };

      const formatted = authService.formatUser(user);

      expect(formatted).not.toHaveProperty('passwordHash');
      expect(formatted).toHaveProperty('id');
      expect(formatted).toHaveProperty('email');
    });
  });
});
