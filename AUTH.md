# AI Resume Analyzer Authentication & Tokens Documentation

This document describes the authentication mechanisms, API routes, token systems, and configuration variables used in the **AI Resume Analyzer** Django backend with **MongoDB Atlas**.

---

## 1. Authentication Mechanisms

The project implements a custom JWT authentication system alongside `bcrypt` password hashing (fully compatible with existing `bcryptjs` hashes in MongoDB Atlas) and a secure Password Reset mechanism utilizing One-Time Passwords (OTP).

### Flow Architecture

1. **User Registration & Login**:
   - Passwords are hashed using `bcrypt` (`rounds=10`) and stored in the MongoDB Atlas `users` and `admins` collections.
   - Upon successful verification, a **JSON Web Token (JWT)** signed with `PyJWT` (`HS256`) is issued to the client.
2. **Session Persistence**:
   - The token is stored in the browser's `localStorage` (via React context) and injected into Axios headers:
     ```javascript
     Authorization: Bearer <token>
     ```
3. **Route Protection & Guest Mode**:
   - [analyzer/views.py](file:///Users/alok/Desktop/ai-resume-analyzer/backend/analyzer/views.py) and [placement_p06/views.py](file:///Users/alok/Desktop/ai-resume-analyzer/backend/placement_p06/views.py) validate the Bearer JWT using `get_request_user`, `verify_student_or_admin`, and `verify_admin_request`.
   - `/api/analyze` supports optional authentication (links report to `userId` in `analyses` if signed in, or runs as guest).
   - `/api/history` requires a valid JWT and returns `401 Unauthorized` otherwise.

---

## 2. API Authentication Endpoints

| Endpoint | Method | Protected? | Description |
| :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | No | Registers a new student user (`role: 'user'`) in MongoDB `users`. Returns a JWT token. |
| `/api/auth/login` | `POST` | No | Authenticates student or Placement Authority (`loginAsRole: 'admin'`) against MongoDB `admins` / `users`. |
| `/api/auth/forgot-password` | `POST` | No | Generates a 6-digit OTP, stores its bcrypt hash and 10-minute expiry in MongoDB, and emails it via Django SMTP. |
| `/api/auth/reset-password` | `POST` | No | Validates the OTP and updates the bcrypt password in MongoDB. |

---

## 3. Tokens & Environment Keys (`backend/.env`)

* `DJANGO_SECRET_KEY`: Django cryptographic signing key.
* `MONGODB_URI`: Connection string to your existing MongoDB Atlas cluster (`users`, `admins`, `analyses` collections).
* `JWT_SECRET`: Secret key used by `PyJWT` to sign and verify Bearer tokens.
* `GEMINI_API_KEY` & `GEMINI_MODEL`: Google Gemini AI credentials (`gemini-2.5-flash`).
* `EMAIL_USER` & `EMAIL_PASS`: Gmail SMTP credentials (`smtp.gmail.com:587`) for OTP password resets.
