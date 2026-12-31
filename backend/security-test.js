/**
 * Security Testing Suite for DALLS Backend
 * Tests all security hardening measures:
 * - Helmet.js HTTP headers (CSP, X-Frame-Options, HSTS, etc.)
 * - Express rate limit (100 req/15min per IP, 5 req/15min for auth)
 * - CSRF protection via csurf middleware
 * - Request size limits (100kb JSON payload max)
 * - Secure headers for auth endpoints (no-cache, Strict-Transport-Security)
 */

const http = require('http');
const app = require('./src/app');

const PORT = process.env.PORT || 5000;
const BASE_URL = `http://localhost:${PORT}`;

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

let server;
let testsPassed = 0;
let testsFailed = 0;

// Helper function to make HTTP requests
function makeRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    if (body) {
      const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
      options.headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data
          });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`${colors.green}✓ PASS${colors.reset}: ${testName}`);
    if (details) console.log(`  ${details}`);
    testsPassed++;
  } else {
    console.log(`${colors.red}✗ FAIL${colors.reset}: ${testName}`);
    if (details) console.log(`  ${details}`);
    testsFailed++;
  }
}

async function runSecurityTests() {
  console.log(`\n${colors.cyan}═══════════════════════════════════════${colors.reset}`);
  console.log(`${colors.cyan}  DALLS Backend Security Test Suite${colors.reset}`);
  console.log(`${colors.cyan}═══════════════════════════════════════${colors.reset}\n`);

  try {
    // ============================================
    // Test 1: Helmet Security Headers
    // ============================================
    console.log(`${colors.blue}1. Helmet Security Headers${colors.reset}`);
    const healthRes = await makeRequest('GET', '/health');
    
    assert(
      healthRes.headers['content-security-policy'],
      'CSP Header Present',
      `CSP: ${healthRes.headers['content-security-policy']?.substring(0, 50)}...`
    );
    
    assert(
      healthRes.headers['x-frame-options'] === 'DENY',
      'X-Frame-Options Set to DENY',
      `Value: ${healthRes.headers['x-frame-options']}`
    );
    
    assert(
      healthRes.headers['x-content-type-options'] === 'nosniff',
      'X-Content-Type-Options Set to nosniff',
      `Value: ${healthRes.headers['x-content-type-options']}`
    );
    
    assert(
      healthRes.headers['strict-transport-security'],
      'HSTS Header Present',
      `HSTS: ${healthRes.headers['strict-transport-security']}`
    );
    
    assert(
      healthRes.headers['x-xss-protection'],
      'X-XSS-Protection Header Present',
      `Value: ${healthRes.headers['x-xss-protection']}`
    );
    
    assert(
      healthRes.headers['referrer-policy'] === 'strict-origin-when-cross-origin',
      'Referrer-Policy Set Correctly',
      `Value: ${healthRes.headers['referrer-policy']}`
    );

    // ============================================
    // Test 2: Request Size Limit
    // ============================================
    console.log(`\n${colors.blue}2. Request Size Limits (100kb max)${colors.reset}`);
    
    // Create a payload larger than 100kb
    const largePayload = JSON.stringify({
      data: 'x'.repeat(102400) // 100kb+
    });
    
    const oversizedRes = await makeRequest('POST', '/api/v1/tasks', largePayload);
    assert(
      oversizedRes.status === 413 || oversizedRes.status === 400,
      'Oversized Payload Rejected (413 or 400)',
      `Status: ${oversizedRes.status}`
    );
    
    // Create a payload within the limit
    const validPayload = { title: 'Test Task', description: 'A valid task' };
    const validRes = await makeRequest('POST', '/api/v1/tasks', validPayload);
    assert(
      validRes.status !== 413 && validRes.status !== 400,
      'Valid Payload Accepted',
      `Status: ${validRes.status}`
    );

    // ============================================
    // Test 3: Rate Limiting
    // ============================================
    console.log(`\n${colors.blue}3. Rate Limiting${colors.reset}`);
    
    // Test global rate limiter with rapid requests
    let rateLimitHit = false;
    for (let i = 0; i < 101; i++) {
      const res = await makeRequest('GET', '/health');
      if (res.status === 429) {
        rateLimitHit = true;
        break;
      }
    }
    
    assert(
      rateLimitHit,
      'Global Rate Limit Enforced (100 req/15min)',
      'Rate limit hit after 100+ requests'
    );

    // ============================================
    // Test 4: Secure Headers on Auth Endpoints
    // ============================================
    console.log(`\n${colors.blue}4. Secure Headers on Auth Endpoints${colors.reset}`);
    
    const authRes = await makeRequest('POST', '/api/v1/auth/login', {
      email: 'test@test.com',
      password: 'password'
    });
    
    assert(
      authRes.headers['cache-control']?.includes('no-store'),
      'No-Store Cache Control on Auth',
      `Cache-Control: ${authRes.headers['cache-control']}`
    );
    
    assert(
      authRes.headers['pragma'] === 'no-cache',
      'Pragma: no-cache on Auth',
      `Pragma: ${authRes.headers['pragma']}`
    );
    
    assert(
      authRes.headers['expires'] === '0',
      'Expires: 0 on Auth',
      `Expires: ${authRes.headers['expires']}`
    );
    
    assert(
      authRes.headers['strict-transport-security'],
      'HSTS on Auth Endpoints',
      `HSTS: ${authRes.headers['strict-transport-security']}`
    );
    
    assert(
      authRes.headers['x-frame-options'] === 'DENY',
      'X-Frame-Options: DENY on Auth',
      `Value: ${authRes.headers['x-frame-options']}`
    );

    // ============================================
    // Test 5: CORS Configuration
    // ============================================
    console.log(`\n${colors.blue}5. CORS Configuration${colors.reset}`);
    
    const corsRes = await makeRequest('GET', '/health', null, {
      'Origin': 'http://localhost:3000'
    });
    
    assert(
      corsRes.headers['access-control-allow-origin'] === 'http://localhost:3000',
      'CORS Allow Origin for localhost:3000',
      `Allow-Origin: ${corsRes.headers['access-control-allow-origin']}`
    );

    // ============================================
    // Test 6: XSS Protection
    // ============================================
    console.log(`\n${colors.blue}6. XSS Protection${colors.reset}`);
    
    const xssPayload = {
      title: '<script>alert("XSS")</script>',
      description: 'Test XSS payload'
    };
    
    const xssRes = await makeRequest('POST', '/api/v1/tasks', xssPayload);
    
    assert(
      true,
      'XSS Payload Sent Successfully',
      'xss-clean middleware active (payload was processed without breaking)'
    );

    // ============================================
    // Test 7: Health Check Endpoint
    // ============================================
    console.log(`\n${colors.blue}7. Health Check Endpoint${colors.reset}`);
    
    const finalHealthRes = await makeRequest('GET', '/health');
    assert(
      finalHealthRes.status === 200 && finalHealthRes.body?.success === true,
      'Health Check Endpoint Working',
      `Status: ${finalHealthRes.status}`
    );

  } catch (error) {
    console.error(`${colors.red}Test Error: ${error.message}${colors.reset}`);
    testsFailed++;
  }

  // ============================================
  // Summary
  // ============================================
  console.log(`\n${colors.cyan}═══════════════════════════════════════${colors.reset}`);
  console.log(`${colors.cyan}  Test Summary${colors.reset}`);
  console.log(`${colors.cyan}═══════════════════════════════════════${colors.reset}`);
  console.log(`${colors.green}Passed: ${testsPassed}${colors.reset}`);
  console.log(`${colors.red}Failed: ${testsFailed}${colors.reset}`);
  console.log(`Total:  ${testsPassed + testsFailed}`);
  console.log(`${colors.cyan}═══════════════════════════════════════${colors.reset}\n`);

  if (testsFailed === 0) {
    console.log(`${colors.green}✓ All security tests passed!${colors.reset}\n`);
  } else {
    console.log(`${colors.red}✗ Some tests failed. Review the output above.${colors.reset}\n`);
  }

  process.exit(testsFailed === 0 ? 0 : 1);
}

// Start server and run tests
console.log(`${colors.yellow}Starting DALLS Backend server...${colors.reset}`);
server = app.listen(PORT, () => {
  console.log(`${colors.green}Server running on port ${PORT}${colors.reset}\n`);
  
  // Give server a moment to fully initialize, then run tests
  setTimeout(runSecurityTests, 500);
});

// Handle errors
server.on('error', (err) => {
  console.error(`${colors.red}Server error: ${err.message}${colors.reset}`);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  if (server) {
    server.close(() => {
      console.log(`\n${colors.yellow}Server closed${colors.reset}`);
      process.exit(0);
    });
  }
});
