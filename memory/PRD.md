# Budget Fast - Product Requirements Document

## App Name
Budget Fast (formerly BuddyGet)

## Original Problem Statement
Build a budget tool app with:
- Track income and expenses (customizable categories and subcategories)
- Tier 1 (Free): Basic tracking via email signup (First Name, Last Name)
- Tier 2 (Paid $2.99/mo): Tallying, spending graphs, fixed vs variable costs, financial forecasting (dollar and percentage inputs), up to 10 categories, 2FA phone storage
- Annual option: $1.99/mo billed annually with all Tier 2 features
- Payment: Stripe, Apple Pay, Google Pay
- Design: Financial colors (green, blue, white, grey)
- Date inputs: Calendar picker
- Tallying: Ignore expenses logged before income dates

## Tech Stack
- Frontend: React + TailwindCSS + Recharts
- Backend: FastAPI (Python)
- Database: MongoDB
- Payments: Stripe
- Auth: JWT

## Core Architecture
```
/app/
├── backend/
│   ├── server.py (all routes, models, auth, Stripe)
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── App.js, App.css, index.js, index.css
│   │   ├── contexts/AuthContext.js
│   │   ├── components/ProtectedRoute.js
│   │   └── pages/ (LandingPage, Login, Register, Dashboard, Profile, Premium, Tier2Features, Tier3Forecasting, PaymentSuccess, PaymentCancel)
│   ├── package.json
│   └── eslint.config.js
```

## DB Schema
- `users`: email, password_hash, first_name, last_name, phone, subscription_tier, subscription_status
- `incomes`: user_id, amount, category, description, date
- `expenses`: user_id, amount, category, description, date, cost_type
- `goals`: user_id, name, target_amount, current_amount, deadline

## What's Been Implemented (Completed)
- [x] Full-stack React + FastAPI + MongoDB scaffold
- [x] JWT Authentication (register, login, protected routes)
- [x] Dashboard with income/expense tracking, date pickers, charts
- [x] Tier 2 features (spending analysis, 10-category limit, goals)
- [x] Tier 3 forecasting (dollar + percentage inputs)
- [x] Stripe integration (Free, $2.99/mo, $1.99/mo annual)
- [x] Color coding (green income, red expense, blue balance)
- [x] Deployment blockers fixed (ESLint, DB limits, bare except)
- [x] App renamed from BuddyGet to Budget Fast (2026-04-01)
- [x] Month-by-month budgeting — All Time / Monthly toggle with prev/next navigation (2026-04-02)
- [x] Edit/Delete for Income AND Expenses — edit icon opens pre-filled modal (2026-04-02)
- [x] Monthly/Quarterly/Yearly forecasting views in Financial Forecasting page (2026-04-02)

- [x] Budget limit per category per month with visual warnings (progress bars, color-coded ok/warning/exceeded) (2026-04-02)
- [x] Cost type required as Fixed or Variable (removed "unspecified") — toggle buttons in expense modal (2026-04-02)

## Key API Endpoints
- POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
- POST /api/income, GET /api/income, PUT /api/income/{id}, DELETE /api/income/{id}
- POST /api/expenses, GET /api/expenses, PUT /api/expenses/{id}, DELETE /api/expenses/{id}
- GET /api/dashboard/summary (supports ?month=&year= params)
- GET /api/tier2/spending-analysis, POST /api/tier2/tallying/categories
- POST /api/tier3/goals, POST /api/tier3/forecast, GET /api/tier3/current-spending
- POST /api/budget-limits, GET /api/budget-limits?month=, DELETE /api/budget-limits?category=&month=
- POST /api/payments/checkout

## Pending Items

### P0 - Forgot Password Flow
- Backend: /api/auth/forgot-password, /api/auth/reset-password
- Frontend: ForgotPasswordPage, ResetPasswordPage
- Integration: Resend email service (needs API key from user)
- Status: NOT STARTED

### P1 - Phone 2FA Implementation
- Currently: Phone number stored but not verified
- Needed: SMS verification via Twilio or similar
- Status: NOT STARTED

### P1 - Print/Export Functionality (Phase 2)
- Dashboard & Forecasting PDF export
- Must avoid React Router auth refresh issue (window.print() broken)
- Solution: react-to-print or jspdf library
- Status: DEFERRED

### P2 - Backend Refactoring
- Split server.py into modular route files
- Status: BACKLOG

## Production URL
https://budget-buddy-4934.emergent.host
