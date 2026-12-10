# EventHub: Event Management & Registration Platform

Organizations sign up, create events, build a no-code landing page and registration form for each event, publish it at a public link, and manage registrations from a dashboard. All registrations are free.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React + Vite, React Router, Axios | Fast dev server, simple SPA routing, an interceptor attaches the JWT to every request |
| Styling | Tailwind CSS | Responsive layouts quickly; small shared components in `src/components/ui.jsx` |
| Backend | Python + FastAPI + Pydantic | Request validation from type hints, automatic API docs at `/docs` |
| Auth | JWT (PyJWT) + bcrypt | Stateless tokens; passwords stored only as bcrypt hashes |
| Database | SQLite | Relational integrity for orgs → events → tickets → registrations with no database server to install, **plus JSON columns** for data whose shape is designed per event (landing page config, form schema, participant answers) |
| ORM / migrations | SQLAlchemy 2.0 + Alembic | Typed models, versioned and reproducible schema changes |

## Project structure

```
backend/
  app/
    main.py        FastAPI app, CORS, static /uploads, routers
    config.py      settings from .env
    database.py    engine, session, Base
    models.py      all tables
    schemas.py     request/response models (validation)
    security.py    bcrypt hashing, JWT create/decode
    page_config.py landing page document: themes, sections, validation
    deps.py        auth dependencies + per-org access control
    uploads.py     image upload validation and storage
    slugs.py       readable unique event URLs
    routers/       auth.py, dashboard.py, events.py
  alembic/         migrations
frontend/
  src/
    api/client.js          axios instance + error helper
    context/AuthContext.jsx
    components/            ui.jsx, ProtectedRoute, DashboardLayout
      builder/             landing page editor
      landing/             draws a landing page (preview now, public page later)
    pages/                 Login, Signup, Dashboard, CreateEvent, PageBuilder, NotFound
```

## Running locally

Requirements: Python 3.12+ and Node 20+. SQLite comes with Python.

**1. Backend** (in `backend/`)

```bash
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # then set JWT_SECRET
alembic upgrade head            # creates eventhub.db
fastapi dev app/main.py         # http://localhost:8000, docs at /docs
```

**2. Frontend** (in `frontend/`)

```bash
npm install
cp .env.example .env
npm run dev                     # http://localhost:5173
```

## Database schema

```mermaid
erDiagram
    ORGANIZATION ||--o{ EVENT : owns
    EVENT ||--o{ TICKET_CATEGORY : has
    EVENT ||--o{ REGISTRATION : receives
    TICKET_CATEGORY ||--o{ REGISTRATION : "chosen in"

    ORGANIZATION {
        int id PK
        string email UK
        string name
        string phone
        string password_hash
        string logo_url
        bool is_active
    }
    EVENT {
        int id PK
        int org_id FK
        string slug UK
        string name
        date event_date
        time start_time
        time end_time
        string mode
        string status
        int max_capacity
        datetime reg_start
        datetime reg_end
        json page_config
        json form_schema
    }
    TICKET_CATEGORY {
        int id PK
        int event_id FK
        string name
        int quantity
        int sold_count
    }
    REGISTRATION {
        int id PK
        string reg_code UK
        int event_id FK
        int ticket_category_id FK
        string name
        string email
        string phone
        json answers
    }
```

`ADMIN(id, email, password_hash)` is a separate table for the platform owner.

Design notes:
- **JSON columns for builder output.** Every event has a different page layout and form, so `page_config` and `form_schema` are JSON documents rather than many sparse tables. Data that is searched, filtered or counted (event dates, status, seats, participant name/email/phone) stays in normal columns.
- **`sold_count` on ticket categories**, kept in sync inside the registration transaction, plus a `CHECK (sold_count <= quantity)` constraint so the database itself refuses overselling.
- **Access control.** Organizer routes depend on `get_current_org` (from the JWT), and single-event routes on `get_owned_event`, which queries by `id AND org_id`. Other orgs' events return 404.

- **SQLite specifics.** Foreign keys are switched on for every connection, and datetimes are stored as UTC because SQLite drops time zones.

## Test credentials

_TODO: add after seeding._

## Features

Completed so far:
- Organization sign-up, login and per-organization access control
- Dashboard: totals, upcoming and past events, recent registrations
- Step-by-step event creation with banner and logo
- Landing page builder: two templates, colors, fonts, images, highlights, eight section types, reordering, live preview

_TODO: remaining modules, skipped features, known issues._

## Assumptions

- An event happens on a single day (date + start time + end time).
- For online events, the venue field holds the meeting link.
- Images are stored on local disk; production would use Cloudinary or S3 (only `app/uploads.py` changes).
- The JWT is kept in `localStorage` for simplicity; an httpOnly cookie would resist XSS better.
- SQLite suits a demo with one server. Hosts with temporary disks erase the file on redeploy, so a deployment needs a persistent disk or a hosted database.
