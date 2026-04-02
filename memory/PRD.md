# Budget Fast - Product Requirements Document

## App Name
Budget Fast (formerly BuddyGet)

## Original Problem Statement
Build a budget tool app with:
- Track income and expenses (customizable categories and subcategories)
- Tier 1 (Free): Basic tracking via email signup (First Name, Last Name)
- Tier 2 (Paid $2.99/mo): Tallying, spending graphs, fixed vs variable costs, financial forecasting, up to 10 categories, 2FA phone storage
- Annual option: $1.99/mo billed annually with all Tier 2 features
- Payment: Stripe, Apple Pay, Google Pay
- Design: Financial colors (green, blue, white, grey)
- Date inputs: Calendar picker
- Tallying: Ignore expenses logged before income dates

## Tech Stack
- Frontend: React + TailwindCSS + Recharts + jsPDF
- Backend: FastAPI (Python)
- Database: MongoDB
- Payments: Stripe
- Auth: JWT

## Core Architecture
```
/app/
├── backend/
│   ├── server.py
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── App.js, App.css, index.js, index.css
│   │   ├── contexts/AuthContext.js
│   │   ├── components/ProtectedRoute.js
│   │   └── pages/
│   │       ├── LandingPage.js, LoginPage.js, RegisterPage.js
│   │       ├── ForgotPasswordPage.js, ResetPasswordPage.js
│   │       ├── Dashboard.js, ProfilePage.js, PremiumPage.js
│   │       ├── Tier2Features.js, Tier3Forecasting.js
│   │       └── PaymentSuccess.js, PaymentCancel.js
│   ├── package.json
│   └── eslint.config.js
```

## DB Schema
- `users`: email, password_hash, first_name, last_name, phone, phone_verified, subscription_tier, subscription_status
- `incomes`: user_id, amount, category, description, date
- `expenses`: user_id, amount, category, description, date, cost_type (fixed/variable), recurring_id
- `goals`: user_id, name, target_amount, current_amount, deadline
- `budget_limits`: user_id, category, monthly_limit, month
- `recurring_expenses`: user_id, category, amount, description, cost_type, day_of_month, is_active
- `password_resets`: email, token, created_at, expires_at
- `phone_verifications`: user_id, phone, code, created_at, expires_at, verified

## What's Been Implemented (All Complete)
- [x] Full-stack React + FastAPI + MongoDB scaffold
- [x] JWT Authentication (register, login, protected routes)
- [x] Dashboard with income/expense tracking, date pickers, charts
- [x] Month-by-month budgeting (All Time / Monthly toggle with navigation)
- [x] Edit/Delete for Income AND Expenses
- [x] Tier 2 features (spending analysis, 10-category limit, goals)
- [x] Tier 3 forecasting (dollar + percentage inputs, monthly/quarterly/yearly views)
- [x] Stripe integration (Free, $2.99/mo, $1.99/mo annual)
- [x] Color coding (green income, red expense, blue balance)
- [x] Budget limits per category per month with visual warnings
- [x] Fixed/Variable cost type required (no "unspecified")
- [x] Forgot Password flow (token-based, link shown on screen - MOCKED email)
- [x] Phone 2FA verification (code shown on screen - MOCKED SMS)
- [x] Export PDF (jsPDF - income, expenses, budget limits)
- [x] Recurring Expenses (CRUD + apply to specific months with duplicate prevention)
- [x] App renamed from BuddyGet to Budget Fast
- [x] Deployment blockers fixed

- [x] Savings Goals edit/delete (2026-04-02)
- [x] PDF export fixed for mobile/all devices using blob URL approach (2026-04-02)

- [x] Mass Apply — copy income & fixed expenses to past/future months with one click (2026-04-02)

## Key API Endpoints
- POST /api/auth/register, POST /api/auth/login, GET /api/auth/me, POST /api/auth/logout
- POST /api/auth/forgot-password, POST /api/auth/reset-password
- POST /api/auth/send-verification-code, POST /api/auth/verify-phone-code, GET /api/auth/phone-status
- POST /api/income, GET /api/income, PUT /api/income/{id}, DELETE /api/income/{id}
- POST /api/expenses, GET /api/expenses, PUT /api/expenses/{id}, DELETE /api/expenses/{id}
- GET /api/dashboard/summary (supports ?month=&year= params)
- POST /api/budget/mass-apply (copy income + fixed expenses across months)
- POST /api/budget-limits, GET /api/budget-limits, DELETE /api/budget-limits
- POST /api/recurring-expenses, GET /api/recurring-expenses, PUT /api/recurring-expenses/{id}, DELETE /api/recurring-expenses/{id}
- POST /api/recurring-expenses/apply/{month}
- GET /api/tier2/spending-analysis, POST /api/tier2/tallying/categories
- POST /api/tier3/goals, PUT /api/tier3/goals/{id}, DELETE /api/tier3/goals/{id}, POST /api/tier3/forecast, GET /api/tier3/current-spending
- POST /api/payments/checkout

## MOCKED Services (swap API key when ready)
- Email (Resend): Forgot password reset links shown on screen
- SMS (Twilio): 2FA codes shown on screen/toast

## Pending Items
### P2 - Backend Refactoring
- Split server.py into modular route files
- Status: BACKLOG

## Production URL
https://budget-buddy-4934.emergent.host
