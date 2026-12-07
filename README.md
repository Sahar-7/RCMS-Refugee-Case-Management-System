# RCMS – Refugee Case Management System

A full-stack case management platform for refugee resettlement organizations, with two experiences:

- **Staff portal:** dashboards, clients, households, kanban case board, tasks, programs and enrollments, appointments, document review, secure messaging, referrals, reports with CSV/PDF export, team management and an audit log.
- **Refugee self-service portal:** case progress, tasks, appointments (confirm or request changes), document upload, messages with the caseworker, programs and notifications, in **English, Dari and Pashto** (right-to-left supported).

**Live demo:** https://rcms-refugee-case-management-system.netlify.app · **API:** https://rcms-refugee-case-management-system.netlify.app/api

**Stack:** Vue 3 SPA (Vue CLI, Vue Router, Pinia, Chart.js) · Express 5 · MongoDB Atlas (Mongoose) · Netlify Functions

> All data is fictional. This is a portfolio/university project and has not had the independent legal, privacy and security review needed for real client data.

## Project structure
```
sahar_hareer_express/   REST API + MongoDB   (npm start)
sahar_hareer_vue/       Vue.js SPA           (npm run serve)
```

## Quick start
```bash
# Backend
cd sahar_hareer_express
npm install
cp .env.example .env      # add your MongoDB Atlas connection string and a JWT secret
npm start                 # http://localhost:3000/api  (sample data loads automatically on an empty database)

# Frontend (new terminal)
cd sahar_hareer_vue
npm install
npm run serve             # http://localhost:8080
```
The frontend reads the API address from `sahar_hareer_vue/.env` (`VUE_APP_API_URL`).

**Demo accounts** (password `Demo@2026`): `admin@rcms.org` (admin) · `maryam@rcms.org` (caseworker) · `viewer@rcms.org` (read-only) · `client@rcms.org` (refugee portal)

## Security highlights
- JWT sessions stored server-side, so logout and deactivation revoke access immediately; TOTP two-step verification for staff, with recovery codes
- Role-based **and** record-level authorization: caseworkers only see their own caseload, clients only see themselves, and every query is scoped to the user's organization
- bcrypt password hashing, account lockout, login rate limiting, Helmet headers, a CORS allow-list, request size limits, NoSQL-injection sanitizing and mass-assignment protection
- Private file storage (MongoDB, never a public URL), file type checks using the actual file content (magic bytes), and a 4 MB limit
- Append-only audit log; the AI feature sends no names or contact details and needs the client's consent

## Main API routes
`/api` (public, safe metadata) · `/api/auth/*` · `/api/clients` · `/api/households` · `/api/cases` · `/api/programs` · `/api/enrollments` · `/api/tasks` · `/api/appointments` · `/api/conversations` · `/api/documents` · `/api/referrals` · `/api/notifications` · `/api/reports/*` · `/api/users` · `/api/activity` · `/api/organization` · `/api/portal/*`

Author: Sahar Hareer
