# CAMPUS360 — API Documentation

Interactive OpenAPI 3.0 documentation is served live by the backend at **`/api/docs`**.

All endpoints use base prefix `/api/v1` and return a consistent envelope:

```json
{
  "success": true,
  "message": "Success",
  "data": {}
}
```

Errors return:
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "Insufficient role permissions for this operation"
  }
}
```

### Public Endpoints
- `GET /health` — Server and MongoDB connectivity status
- `GET /public/institutions` — Non-sensitive institution/department metadata for signup
- `GET /certificates/verify/:code` — Independent certificate verification
- `GET /passport/public/:institutionalId` — Privacy-controlled public profile
- `POST /auth/register` — Provisions strictly `STUDENT` accounts
- `POST /auth/login` — Verifies bcrypt hash and returns JWT
- `POST /auth/logout` — Clears session cookie

### Authenticated Endpoints (Bearer JWT or HttpOnly Cookie)
- `GET /auth/me`, `PATCH /auth/me`, `POST /auth/deactivation-request`, `GET /privacy/export`
- `GET /dashboard` — Role-specific metrics & feeds
- `GET/POST /courses`, `GET /courses/:id`, `POST /courses/:id/enroll`
- `GET/POST /assignments`, `POST /assignments/:id/submit`, `GET /assignments/:id/submissions`, `PATCH /submissions/:submissionId/grade`
- `GET/POST /resources`
- `GET/POST /schedules`, `POST /schedules/check-conflicts`, `DELETE /schedules/:id`, `GET /deadlines`
- `GET/POST /events`, `PATCH /events/:id/approval`, `POST /events/:id/register`, `GET /events/:id/qr`, `POST /events/:id/check-in`, `POST /events/:id/feedback`, `GET /certificates/me`
- `GET /intelligence/radar`, `GET /intelligence/opportunities`, `GET /intelligence/pulse`
- `GET /passport`, `POST /passport/skills`, `DELETE /passport/skills/:id`, `POST /passport/achievements`, `GET /passport/pending-verifications`, `PATCH /passport/skills/:id/verify`, `PATCH /passport/achievements/:id/verify`
- `GET/POST /projects`, `GET /projects/:id`, `POST /projects/:id/join`, `POST /projects/:id/tasks`, `PATCH /projects/tasks/:taskId`, `POST /projects/:id/milestones`, `POST /projects/:id/comments`, `POST /projects/:id/request-mentor`
- `GET/POST /discussions`, `GET /discussions/:id`, `POST /discussions/:id/upvote`, `POST /discussions/:id/comments`, `POST /discussions/:id/report`, `PATCH /discussions/:id/moderate`
- `GET/POST /tickets`, `GET /tickets/:id`, `PATCH /tickets/:id/status`, `POST /tickets/:id/comments`, `POST /tickets/:id/feedback`
- `GET /wallet`, `POST /wallet/redeem`
- `GET/POST /queues`, `PATCH /queues/:id/status`
- `GET /rooms`
- `GET/POST /knowledge`, `POST /knowledge/ask`
- `GET/POST /feedback`, `POST /feedback/:id/vote`, `PATCH /feedback/:id/review`
- `GET/POST /emergency`, `POST /emergency/:id/acknowledge`
- `GET/POST /announcements`, `GET /notifications`, `PATCH /notifications/:id/read`, `GET /search`
- `GET/POST /departments`, `GET/PATCH /admin/institution`, `GET /admin/users`, `PATCH /admin/users/:id`, `GET /admin/audit-logs`
