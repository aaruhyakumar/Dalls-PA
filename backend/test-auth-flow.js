const API_BASE_URL = 'http://localhost:5050/api/v1';

// Test credentials
const testUser = {
  email: `test_${Date.now()}@example.com`,
  username: `testuser_${Date.now()}`,
  password: 'Test123!@#',
  fullName: 'Test User'
};

let authToken = null;

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      payload?.error?.message || `Request failed: ${response.status} ${response.statusText}`
    );
  }

  return payload;
}

async function testRegister() {
  console.log('\n=== Testing Registration ===');
  console.log('Creating user:', { email: testUser.email, username: testUser.username });
  
  try {
    const result = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(testUser),
    });

    if (!result.success) {
      throw new Error('Registration failed: ' + JSON.stringify(result));
    }

    authToken = result.data.token;
    console.log('✓ Registration successful');
    console.log('  User ID:', result.data.user.id);
    console.log('  Token received:', authToken ? 'Yes' : 'No');
    return result.data.user;
  } catch (error) {
    console.error('✗ Registration failed:', error.message);
    throw error;
  }
}

async function testLogin() {
  console.log('\n=== Testing Login ===');
  console.log('Logging in with:', { email: testUser.email });
  
  authToken = null; // Clear token to test fresh login

  try {
    const result = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: testUser.email,
        password: testUser.password,
      }),
    });

    if (!result.success) {
      throw new Error('Login failed: ' + JSON.stringify(result));
    }

    authToken = result.data.token;
    console.log('✓ Login successful');
    console.log('  User ID:', result.data.user.id);
    console.log('  Token received:', authToken ? 'Yes' : 'No');
    return result.data.user;
  } catch (error) {
    console.error('✗ Login failed:', error.message);
    throw error;
  }
}

async function testGetCurrentUser() {
  console.log('\n=== Testing Get Current User ===');
  
  if (!authToken) {
    throw new Error('No auth token available');
  }

  try {
    const result = await request('/auth/me');

    if (!result.success) {
      throw new Error('Get current user failed: ' + JSON.stringify(result));
    }

    console.log('✓ Get current user successful');
    console.log('  User ID:', result.data.user.id);
    console.log('  Email:', result.data.user.email);
    console.log('  Full Name:', result.data.user.fullName);
    return result.data.user;
  } catch (error) {
    console.error('✗ Get current user failed:', error.message);
    throw error;
  }
}

async function testUpdateProfile() {
  console.log('\n=== Testing Update Profile ===');
  
  if (!authToken) {
    throw new Error('No auth token available');
  }

  try {
    const result = await request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({
        fullName: 'Updated Test User',
        timezone: 'America/New_York',
      }),
    });

    if (!result.success) {
      throw new Error('Update profile failed: ' + JSON.stringify(result));
    }

    console.log('✓ Update profile successful');
    console.log('  Full Name:', result.data.user.fullName);
    console.log('  Timezone:', result.data.user.timezone);
    return result.data.user;
  } catch (error) {
    console.error('✗ Update profile failed:', error.message);
    throw error;
  }
}

async function testUpdateSettings() {
  console.log('\n=== Testing Update Settings ===');
  
  if (!authToken) {
    throw new Error('No auth token available');
  }

  try {
    const result = await request('/auth/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        dallsTone: 2,
        theme: 'dark',
        focusDuration: 1500,
        dailyGoalTasks: 5,
        notificationEnabled: true,
        soundEnabled: false,
      }),
    });

    if (!result.success) {
      throw new Error('Update settings failed: ' + JSON.stringify(result));
    }

    console.log('✓ Update settings successful');
    console.log('  Settings updated:', Object.keys(result.data.profile).length, 'fields');
    return result.data.profile;
  } catch (error) {
    console.error('✗ Update settings failed:', error.message);
    throw error;
  }
}

async function testLogout() {
  console.log('\n=== Testing Logout ===');
  
  try {
    const result = await request('/auth/logout', {
      method: 'POST',
    });

    console.log('✓ Logout successful');
    authToken = null;
    return result;
  } catch (error) {
    console.error('✗ Logout failed:', error.message);
    throw error;
  }
}

async function testInvalidLogin() {
  console.log('\n=== Testing Invalid Login ===');
  
  try {
    await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: testUser.email,
        password: 'WrongPassword123!',
      }),
    });
    console.error('✗ Invalid login should have failed but succeeded');
    return false;
  } catch (error) {
    console.log('✓ Invalid login correctly rejected');
    console.log('  Error:', error.message);
    return true;
  }
}

async function testUnauthorizedAccess() {
  console.log('\n=== Testing Unauthorized Access ===');
  
  authToken = null; // Clear token
  
  try {
    await request('/auth/me');
    console.error('✗ Unauthorized access should have failed but succeeded');
    return false;
  } catch (error) {
    console.log('✓ Unauthorized access correctly rejected');
    console.log('  Error:', error.message);
    return true;
  }
}

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════╗');
  console.log('║   DALLS Backend - Auth Flow Integration Test        ║');
  console.log('╚══════════════════════════════════════════════════════╝');
  console.log('\nTesting against:', API_BASE_URL);
  
  let passed = 0;
  let failed = 0;

  try {
    // Test 1: Registration
    await testRegister();
    passed++;

    // Test 2: Login
    await testLogin();
    passed++;

    // Test 3: Get current user
    await testGetCurrentUser();
    passed++;

    // Test 4: Update profile
    await testUpdateProfile();
    passed++;

    // Test 5: Update settings
    await testUpdateSettings();
    passed++;

    // Test 6: Logout
    await testLogout();
    passed++;

    // Test 7: Invalid login
    if (await testInvalidLogin()) passed++;
    else failed++;

    // Test 8: Unauthorized access
    if (await testUnauthorizedAccess()) passed++;
    else failed++;

    console.log('\n╔══════════════════════════════════════════════════════╗');
    console.log('║                   Test Summary                       ║');
    console.log('╠══════════════════════════════════════════════════════╣');
    console.log(`║  Total Tests: ${passed + failed}                                       ║`);
    console.log(`║  Passed: ${passed}                                            ║`);
    console.log(`║  Failed: ${failed}                                            ║`);
    console.log('╚══════════════════════════════════════════════════════╝');

    if (failed === 0) {
      console.log('\n✓ All tests passed! Auth flow is working correctly.\n');
      process.exit(0);
    } else {
      console.log('\n✗ Some tests failed. Please review the errors above.\n');
      process.exit(1);
    }
  } catch (error) {
    console.error('\n✗ Test suite failed:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  }
}

// Run tests
runAllTests().catch(console.error);
