# DALLS API Testing Guide

Once your backend server is running, test these endpoints using **Postman**, **Thunder Client**, or **curl**.

---

## 1. Health Check (No Auth Required)

```http
GET http://localhost:5050/health
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Server is running",
  "timestamp": "2025-01-27T10:00:00.000Z"
}
```

---

## 2. Register New User

```http
POST http://localhost:5050/api/v1/auth/register
Content-Type: application/json

{
  "email": "john@example.com",
  "username": "johndoe",
  "password": "SecurePass123",
  "fullName": "John Doe",
  "timezone": "America/New_York"
}
```

**Expected Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "cly2h3k9z0001qz8v8v8v8v8v",
      "email": "john@example.com",
      "username": "johndoe",
      "fullName": "John Doe",
      "avatarUrl": null,
      "timezone": "America/New_York",
      "emailVerified": false,
      "isActive": true,
      "createdAt": "2025-01-27T10:00:00.000Z",
      "updatedAt": "2025-01-27T10:00:00.000Z",
      "lastLoginAt": null,
      "profile": {
        "userId": "cly2h3k9z0001qz8v8v8v8v8v",
        "dallsTone": 2,
        "theme": "dark",
        "focusDuration": 1500,
        "dailyGoalTasks": 3,
        "workHoursStart": "09:00:00",
        "workHoursEnd": "17:00:00",
        "notificationEnabled": true,
        "soundEnabled": true,
        "createdAt": "2025-01-27T10:00:00.000Z",
        "updatedAt": "2025-01-27T10:00:00.000Z"
      }
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Save the token** - you'll need it for protected routes!

---

## 3. Login User

```http
POST http://localhost:5050/api/v1/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "cly2h3k9z0001qz8v8v8v8v8v",
      "email": "john@example.com",
      "username": "johndoe",
      "fullName": "John Doe",
      ...
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

## 4. Get Current User (Protected Route)

```http
GET http://localhost:5050/api/v1/auth/me
Authorization: Bearer YOUR_JWT_TOKEN
```

Replace `YOUR_JWT_TOKEN` with the token from register/login.

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "user": { ... },
    "profile": { ... }
  }
}
```

---

## 5. Update User Profile

```http
PUT http://localhost:5050/api/v1/auth/profile
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "fullName": "John Updated Doe",
  "timezone": "America/Los_Angeles"
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "fullName": "John Updated Doe",
      "timezone": "America/Los_Angeles",
      ...
    }
  }
}
```

---

## 6. Update User Settings

```http
PATCH http://localhost:5050/api/v1/auth/settings
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "dallsTone": 3,
  "theme": "light",
  "focusDuration": 2700,
  "dailyGoalTasks": 5,
  "notificationEnabled": false
}
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "profile": {
      "userId": "cly2h3k9z0001qz8v8v8v8v8v",
      "dallsTone": 3,
      "theme": "light",
      "focusDuration": 2700,
      "dailyGoalTasks": 5,
      "notificationEnabled": false,
      ...
    }
  }
}
```

---

## 7. Logout User

```http
POST http://localhost:5050/api/v1/auth/logout
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## Error Responses

### Invalid Email on Register
```json
{
  "success": false,
  "error": {
    "code": "INVALID_INPUT",
    "message": "Validation failed",
    "details": [
      {
        "type": "field",
        "value": "invalid-email",
        "msg": "Valid email is required",
        "path": "email",
        "location": "body"
      }
    ]
  }
}
```

### User Already Exists
```json
{
  "success": false,
  "error": {
    "code": "USER_EXISTS",
    "message": "User already exists"
  }
}
```

### Invalid Credentials on Login
```json
{
  "success": false,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password"
  }
}
```

### Missing Auth Token
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "No authentication token provided"
  }
}
```

### Invalid Token
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid authentication token"
  }
}
```

---

## Using Postman

1. **Create Collection**: New > Collection > "DALLS API"
2. **Add Requests**: For each endpoint above
3. **Environment Variables**: Create environment with:
   - `base_url` = `http://localhost:5050`
   - `token` = (paste token from register/login response)
4. **Use Variables**: Replace hardcoded URLs and tokens with `{{base_url}}` and `{{token}}`

---

## Using Thunder Client (VS Code)

1. Install Thunder Client extension
2. Click Thunder Client icon in sidebar
3. Create new request
4. Enter URL, method, headers, body
5. Send and see response

---

## Common Issues & Solutions

### "Can't reach database server"
- Make sure Docker containers are running
- Check: `docker ps`
- Start: `docker-compose up -d`

### "Module not found" error
- Run: `cd backend && npm install`
- Check node_modules exists

### "Invalid or expired token"
- Token may have expired (7 days)
- Get a new token by logging in again

### "Port 5000 already in use"
- Either stop the process using port 5000
- Or change PORT in .env file and restart server

---

## Next: Connect Frontend

Once these work, you can:
1. Update frontend login/register screens
2. Store JWT token in localStorage
3. Add token to all API requests
4. Build tasks management API endpoints

---

**Happy Testing! 🚀**
