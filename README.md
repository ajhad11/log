# LogiMind AI — Smart Logistics & Automated Vehicle Allocation System

A full-stack, production-ready **Smart Logistics Management System** featuring **two separate role-based portals** (**Admin Portal** and **Customer Portal**), a **Google OR-Tools AI vehicle allocation engine**, and **Celery + Redis + Celery Beat** scheduled automation running every **30 minutes**.

---

## Architecture Overview

- **Backend**: Python 3.11, Django, Django REST Framework, SimpleJWT, Google OR-Tools (CP-SAT solver), Celery, Redis, ReportLab (PDF), PostgreSQL.
- **Frontend**: React 18, Vite, Tailwind CSS, Recharts, React Router v6, Axios, Lucide React, Leaflet + OpenStreetMap.
- **Automation & Safety**:
  - Celery Beat runs `allocations.tasks.run_scheduled_ai_allocation` every 30 minutes (`:00` and `:30`).
  - PostgreSQL transaction advisory locks (`pg_advisory_xact_lock`) + row-level `SELECT FOR UPDATE` + Redis cache locks prevent overlapping or duplicate allocations when automatic and manual runs coincide.

---

## Project Structure

```text
smart-logistics/
├── backend/
│   ├── config/          # Django settings, URLs, Celery & Beat config
│   ├── accounts/        # Custom User model, JWT auth, RBAC permissions
│   ├── customers/       # Customer profiles & management APIs
│   ├── orders/          # Locations, Orders, OrderItems, DeliveryHistory, seed_data
│   ├── vehicles/        # Drivers, Vehicles, capacity & status management
│   ├── allocations/     # OR-Tools AI optimization engine, Celery tasks, planner APIs
│   ├── analytics/       # Admin & Customer dashboards, location analytics, CSV/PDF reports
│   ├── notifications/   # In-app notifications API
│   ├── tests/           # Backend unit & API integration tests
│   ├── manage.py
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/  # StatCard, StatusBadge, ConfirmDialog, NotificationBell, LocationMap
│   │   ├── context/     # AuthContext (JWT + role session)
│   │   ├── hooks/       # useCountdown (30-min scheduler countdown)
│   │   ├── layouts/     # AdminLayout & CustomerLayout sidebars
│   │   ├── pages/
│   │   │   ├── admin/   # AdminDashboard, AdminOrders, LocationAnalytics, VehicleManagement, AIAllocationPlanner, AdminReports
│   │   │   └── customer/# CustomerLogin, CustomerRegister, CustomerDashboard, SubmitGoods, MyOrders, AllocationProgress, OrderHistory, CustomerProfile
│   │   ├── services/    # Axios client with automatic JWT refresh
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vercel.json
│   ├── netlify.toml
│   └── package.json
├── docker-compose.yml
├── render.yaml
└── README.md
```

---

## Quick Start with Docker (Recommended)

1. Ensure Docker and Docker Compose are installed.
2. From the project root:
   ```bash
   docker compose up --build
   ```
3. Access the application:
   - **Frontend**: `http://localhost:3000`
   - **Backend API**: `http://localhost:8000/api/`
   - **Health Check**: `http://localhost:8000/api/health/`

Seeded Demo Accounts:
- **Admin**: `admin` / `Admin@12345`
- **Customer**: `malabar_traders` / `Customer@123`

---

## Beginner-Friendly Local Setup (Without Docker)

### 1. Prerequisites
- Python 3.11+
- Node.js 20+ and npm
- PostgreSQL 15+ (create database `smart_logistics`)
- Redis 7+ (running on `localhost:6379`)

### 2. Backend Setup (Django + PostgreSQL)

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env with your PostgreSQL credentials

python manage.py migrate
python manage.py seed_data
python manage.py runserver 0.0.0.0:8000
```

### 3. Celery Worker & 30-Minute Scheduler (Celery Beat)

Open two additional terminals in `backend/` with the virtual environment activated:

```bash
# Terminal 2: Celery Worker
celery -A config worker -l info
# (On Windows add: --pool=solo)

# Terminal 3: Celery Beat (runs allocation every 30 minutes)
celery -A config beat -l info
```

### 4. Frontend Setup (React + Vite)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Tests

### Backend Tests
```bash
cd backend
# Uses PostgreSQL by default, or pass DB_ENGINE=sqlite for isolated fast runs:
DB_ENGINE=sqlite python manage.py test tests.test_logistics_system -v 2
```

### Frontend Tests & Build
```bash
cd frontend
npm test
npm run build
```

---

## Cloud Deployment Guide

### Backend, PostgreSQL & Redis on Render
1. Push this repository to GitHub.
2. In Render Dashboard, select **Blueprints → New Blueprint Instance** and point to `render.yaml`.
3. Render automatically provisions:
   - Managed **PostgreSQL** (`smart-logistics-db`)
   - Managed **Redis** (`smart-logistics-redis`)
   - Django API Web Service (`smart-logistics-api`)
   - Celery Worker (`smart-logistics-celery-worker`)
   - Celery Beat Scheduler (`smart-logistics-celery-beat`)
4. Update `CORS_ALLOWED_ORIGINS` on `smart-logistics-api` to include your deployed frontend URL.

### Frontend on Vercel or Netlify
1. Set the root directory to `frontend`.
2. Build command: `npm run build`
3. Output directory: `dist`
4. Environment variable:
   - `VITE_API_URL=https://your-render-backend-url.onrender.com/api`
5. `vercel.json` and `netlify.toml` are included for React Router SPA rewrites.
