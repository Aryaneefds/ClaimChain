# Admin Authentication Flow

## Overview

ClaimChain uses JWT-based authentication for admin users. All admin actions are recorded in the immutable event store with actor information.

## Authentication Flow

```
┌─────────────┐                    ┌─────────────────┐                    ┌─────────────────┐
│   Browser   │                    │   Express API   │                    │   PostgreSQL    │
└──────┬──────┘                    └────────┬────────┘                    └────────┬────────┘
       │                                    │                                      │
       │  POST /auth/login                  │                                      │
       │  { email, password }               │                                      │
       ├───────────────────────────────────>│                                      │
       │                                    │                                      │
       │                                    │  SELECT * FROM admins                │
       │                                    │  WHERE email = ?                     │
       │                                    ├─────────────────────────────────────>│
       │                                    │                                      │
       │                                    │  { admin record }                    │
       │                                    │<─────────────────────────────────────┤
       │                                    │                                      │
       │                                    │  bcrypt.compare(password, hash)      │
       │                                    │  ──────────────────────────────      │
       │                                    │                                      │
       │                                    │  jwt.sign({ adminId, email, ... })   │
       │                                    │  ─────────────────────────────────   │
       │                                    │                                      │
       │                                    │  UPDATE admins SET last_login_at     │
       │                                    ├─────────────────────────────────────>│
       │                                    │                                      │
       │  { success: true, token, admin }   │                                      │
       │<───────────────────────────────────┤                                      │
       │                                    │                                      │
       │  Store token in localStorage       │                                      │
       │  ────────────────────────────      │                                      │
       │                                    │                                      │
```

## Protected Request Flow

```
┌─────────────┐                    ┌─────────────────┐                    ┌─────────────────┐
│   Browser   │                    │   Express API   │                    │   PostgreSQL    │
└──────┬──────┘                    └────────┬────────┘                    └────────┬────────┘
       │                                    │                                      │
       │  POST /admin/claims                │                                      │
       │  Authorization: Bearer <token>     │                                      │
       │  { claim data }                    │                                      │
       ├───────────────────────────────────>│                                      │
       │                                    │                                      │
       │                                    │  jwt.verify(token)                   │
       │                                    │  ────────────────                    │
       │                                    │                                      │
       │                                    │  SELECT * FROM admins                │
       │                                    │  WHERE admin_id = ?                  │
       │                                    ├─────────────────────────────────────>│
       │                                    │                                      │
       │                                    │  { admin record, is_active: true }   │
       │                                    │<─────────────────────────────────────┤
       │                                    │                                      │
       │                                    │  Validate claim data (Zod)           │
       │                                    │  ──────────────────────              │
       │                                    │                                      │
       │                                    │  INSERT INTO events                  │
       │                                    │  (event_type='ClaimCreated',         │
       │                                    │   actor_type='admin',                │
       │                                    │   actor_id=<admin_id>,               │
       │                                    │   payload=<claim_data>)              │
       │                                    ├─────────────────────────────────────>│
       │                                    │                                      │
       │                                    │  ✓ Event recorded                    │
       │                                    │<─────────────────────────────────────┤
       │                                    │                                      │
       │  { success: true, claimId }        │                                      │
       │<───────────────────────────────────┤                                      │
       │                                    │                                      │
```

## Token Structure

```json
{
  "adminId": "uuid",
  "email": "admin@example.com",
  "displayName": "Admin Name",
  "iat": 1699999999,
  "exp": 1700086399
}
```

## Security Measures

### Password Storage
- Passwords are hashed using bcrypt with 12 rounds
- Raw passwords are never stored or logged

### Token Security
- JWT tokens expire after 24 hours (configurable)
- Tokens are validated on every protected request
- Admin account status (is_active) is checked on every request

### Actor Recording
- Every write operation records:
  - `actor_type`: "admin" or "system"
  - `actor_id`: The admin's UUID
- This creates a complete audit trail

### Rate Limiting
- All endpoints are rate-limited (100 requests per 15 minutes by default)
- Configurable via environment variables

## Implementation Files

| File | Purpose |
|------|---------|
| `backend/src/services/auth-service.ts` | Password hashing, token generation/verification |
| `backend/src/middleware/auth.ts` | JWT validation middleware |
| `backend/src/routes/auth.ts` | Login/verify endpoints |
| `frontend/src/stores/authStore.ts` | Client-side auth state management |
| `frontend/src/pages/admin/LoginPage.tsx` | Login form |

## Environment Variables

```env
JWT_SECRET=your-secret-key-min-32-chars
JWT_EXPIRES_IN=24h
```

## Future Enhancements

- [ ] Multi-factor authentication (TOTP)
- [ ] Password reset flow
- [ ] Session management (token revocation)
- [ ] Login attempt logging
- [ ] Account lockout after failed attempts
- [ ] Role-based access control
