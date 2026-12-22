# Healthpulse

A health and fitness management web application built with the MERN stack
(MongoDB, Express.js, React, Node.js) and Bootstrap 5.

## Roles

| Role   | What they can do |
|--------|------------------|
| User   | Create and edit a health profile, track fitness and vitals, book doctors |
| Doctor | Manage professional profile and appointment slots (after admin approval) |
| Admin  | Approve doctors, manage users and the health library |

## Data models

Patients and doctors are stored in **separate collections**:

| Model | Collection | Who |
|-------|------------|-----|
| `User` (server/models/User.js) | users | Patients (role `user`) and the admin (role `admin`) |
| `Doctor` (server/models/Doctor.js) | doctors | Doctors, with their professional details and approval status |

An email address can only be used once across both collections.
Login looks in both, so users and doctors use the same login page.

**Upgrading an older database** (where doctors were stored in `users`): run this once in the server folder.

```bash
npm run migrate:doctors
```

It moves each doctor to the `doctors` collection with the same id and password,
so their slots, appointments and messages keep working.

## Project structure

```
server/   Express API (MVC: models, controllers, routes, middleware, utils)
client/   React app (Vite) with Bootstrap 5
samples/  Example files for testing the profile and vital-sign import features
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

## Features (all 7 user stories)

| Story | Feature | Main pages |
|-------|---------|------------|
| 0 | Registration, JWT login, three roles, protected routes, admin approves doctors and manages users | /login, /register, /admin/users |
| 1 | Health profile: personal info, edit/save, validation, unique email, import from JSON/CSV | /profile |
| 2 | Fitness tracking: workouts with automatic calories, goals with progress, history with filters and charts, friends and family sharing | /fitness, /goals, /friends |
| 3 | Vital signs: blood pressure, heart rate, weight, blood sugar, cholesterol; out-of-range alerts; graphs; CSV/JSON import; reminders | /vitals, /notifications |
| 4 | Personalised recommendations (only with the user's consent), by category and priority, mark completed or ignored | /recommendations |
| 5 | Doctors open time slots, users book only open slots, live chat and video call (Socket.io + WebRTC), share records and documents, doctor notes, reviews, reminders | /doctors, /appointments, /messages, /records, /doctor/slots, /doctor/patients |
| 6 | Health library (articles, videos, podcasts) with search and filters, reading list, ratings, recommended resources, community forum; admin manages content and moderates | /library, /reading-list, /forum, /admin/library |
| 7 | Customisable single-page dashboard: profile, fitness, vitals, goals, recommendations, appointments, alerts, progress graphs, news/friends feed, badges and points | /dashboard |

## Notes

- Live features (chat, notifications, video-call signalling) use Socket.io on the same port as the API.
- Video calls connect browsers directly (WebRTC). They work on the same computer or local network.
- Uploaded files are stored in server/uploads (not committed to Git).
- The health library starts empty. Log in as the admin and use **Manage library** to add content.
