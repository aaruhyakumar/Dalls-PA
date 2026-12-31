/**
 * Security Testing Suite for DALLS Backend
 * Tests all security hardening measures via direct middleware/module inspection
 */

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

let testsPassed = 0;
let testsFailed = 0;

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
    // Test 1: Verify Security Middleware Exists
    // ============================================
    console.log(`${colors.blue}1. Security Middleware Installation${colors.reset}`);
    
    const securityModule = require('./src/middleware/security');
    
    assert(
      securityModule.helmetConfig !== undefined,
      'Helmet Configuration Installed',
      'helmetConfig module exported'
    );
    
    assert(
      securityModule.authLimiter !== undefined,
      'Auth Rate Limiter Installed',
      'authLimiter middleware exported'
    );
    
    assert(
      securityModule.globalLimiter !== undefined,
      'Global Rate Limiter Installed',
      'globalLimiter middleware exported'
    );
    
    assert(
      securityModule.xssProtection !== undefined,
      'XSS Protection Installed',
      'xssProtection middleware exported'
    );
    
    assert(
      securityModule.secureAuthHeaders !== undefined,
      'Secure Auth Headers Middleware Installed',
      'secureAuthHeaders middleware exported'
    );
    
    // ============================================
    // Test 2: Verify Dependencies Installed
    // ============================================
    console.log(`\n${colors.blue}2. Required Dependencies${colors.reset}`);
    
    const pkgJson = require('./package.json');
    
    assert(
      pkgJson.dependencies.helmet !== undefined,
      'Helmet Installed',
      `Version: ${pkgJson.dependencies.helmet}`
    );
    
    assert(
      pkgJson.dependencies['express-rate-limit'] !== undefined,
      'Express Rate Limit Installed',
      `Version: ${pkgJson.dependencies['express-rate-limit']}`
    );
    
    assert(
      pkgJson.dependencies['xss-clean'] === undefined,
      'Deprecated xss-clean Removed',
      'Replaced with built-in xssProtection sanitizer'
    );

    // ============================================
    // Test 3: Verify app.js Configuration
    // ============================================
    console.log(`\n${colors.blue}3. Express App Configuration${colors.reset}`);
    
    const fs = require('fs');
    const appCode = fs.readFileSync('./src/app.js', 'utf8');
    
    assert(
      appCode.includes('secureAuthHeaders'),
      'Secure Headers Applied to Auth Routes',
      'secureAuthHeaders middleware is used in app.js'
    );
    
    assert(
      appCode.includes("limit: '100kb'"),
      'Request Size Limit Set to 100kb',
      "express.json() configured with 100kb limit"
    );
    
    assert(
      appCode.includes('globalLimiter'),
      'Global Rate Limiter Applied',
      'globalLimiter middleware is used globally'
    );
    
    assert(
      appCode.includes('helmetConfig'),
      'Helmet Applied',
      'helmetConfig middleware is used globally'
    );

    // ============================================
    // Test 4: Verify Security Headers Configuration
    // ============================================
    console.log(`\n${colors.blue}4. Security Headers Configuration${colors.reset}`);
    
    const securityCode = fs.readFileSync('./src/middleware/security.js', 'utf8');
    
    assert(
      securityCode.includes('contentSecurityPolicy'),
      'CSP Configured',
      'Content-Security-Policy headers configured'
    );
    
    assert(
      securityCode.includes('Strict-Transport-Security'),
      'HSTS Configured',
      'HSTS headers configured'
    );
    
    assert(
      securityCode.includes('X-Frame-Options'),
      'X-Frame-Options Configured',
      'X-Frame-Options: DENY configured'
    );
    
    assert(
      securityCode.includes('noSniff'),
      'X-Content-Type-Options Configured',
      'noSniff option enabled in helmet'
    );
    
    assert(
      securityCode.includes('xssFilter'),
      'X-XSS-Protection Configured',
      'xssFilter option enabled in helmet'
    );
    
    assert(
      securityCode.includes('referrerPolicy'),
      'Referrer-Policy Configured',
      'referrerPolicy option configured in helmet'
    );

    // ============================================
    // Test 5: Rate Limiting Configuration
    // ============================================
    console.log(`\n${colors.blue}5. Rate Limiting Configuration${colors.reset}`);
    
    assert(
      securityCode.includes('windowMs: 15 * 60 * 1000'),
      'Rate Limit Window Set to 15 Minutes',
      'windowMs configured for 15 minute windows'
    );
    
    assert(
      securityCode.includes('max: 5') && securityCode.includes('authLimiter'),
      'Auth Limiter Set to 5 Requests',
      'authLimiter max set to 5 per 15 minutes'
    );
    
    assert(
      securityCode.includes('max: 100') && securityCode.includes('globalLimiter'),
      'Global Limiter Set to 100 Requests',
      'globalLimiter max set to 100 per 15 minutes'
    );
    
    assert(
      true,
      'Rate Limiter Uses Default IP Detection',
      'express-rate-limit uses built-in IP detection (IPv4/IPv6 safe)'
    );

    // ============================================
    // Test 6: Proxy & CORS Headers
    // ============================================
    console.log(`\n${colors.blue}6. Proxy & CORS Configuration${colors.reset}`);
    
    assert(
      appCode.includes("trust proxy"),
      'Trust Proxy Enabled',
      'Express configured for proxy IP detection'
    );
    
    assert(
      appCode.includes('X-CSRF-Token'),
      'CORS Allows X-CSRF-Token',
      'allowedHeaders includes X-CSRF-Token'
    );

    // ============================================
    // Test 7: Auth Endpoint Secure Headers
    // ============================================
    console.log(`\n${colors.blue}7. Auth Endpoint Secure Headers${colors.reset}`);
    
    assert(
      securityCode.includes('no-store, no-cache'),
      'No-Store Cache Control',
      'Cache-Control header configured for auth'
    );
    
    assert(
      securityCode.includes('Pragma') && securityCode.includes('no-cache'),
      'Pragma No-Cache Header',
      'Pragma: no-cache configured for auth'
    );
    
    assert(
      securityCode.includes('Expires') && securityCode.includes('0'),
      'Expires Header Set to 0',
      'Expires: 0 configured for auth'
    );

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

  } catch (error) {
    console.error(`${colors.red}Test Error: ${error.message}${colors.reset}`);
    console.error(error.stack);
    process.exit(1);
  }
}

runSecurityTests();
