# Healthpulse

A health and fitness management web application built with the MERN stack
(MongoDB, Express.js, React, Node.js) and Bootstrap 5.

## Roles

| Role   | What they can do |
|--------|------------------|
| User   | Create and edit a health profile, track fitness and vitals, book doctors |
| Doctor | Manage professional profile and appointment slots (after admin approval) |
| Admin  | Approve doctors, manage users and the health library |

## Project structure

```
server/   Express API (MVC: models, controllers, routes, middleware, utils)
client/   React app (Vite) with Bootstrap 5
samples/  Example files for testing the profile import feature
```

## Requirements

- Node.js 20 or newer
- MongoDB running locally on port 27017 (or change MONGO_URI)

## First-time setup

```bash
# 1. Backend
cd server
copy .env.example .env      # then edit .env: set JWT_SECRET and ADMIN_PASSWORD
npm install
npm run seed:admin          # creates the admin account from .env

# 2. Frontend
cd ../client
npm install
```

## Running the app

Open two terminals:

```bash
# Terminal 1 - API on http://localhost:5000
cd server
npm run dev

# Terminal 2 - React app on http://localhost:5173
cd client
npm run dev
```

Then open http://localhost:5173 in your browser.

## Implemented so far

- Step 0: Registration, login (JWT), roles, protected routes, admin user management
- Story 1: Health profile - register with personal info, view/edit/save profile,
  validation, unique email, import from JSON/CSV file
