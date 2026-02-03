# TEP Store

Full-stack e-commerce platform for the Technology Empowerment Program (TEP) with multi-level agent management, BNPL financing, and educational product sales.

**🌐 Production:** [https://tepstore.africa](https://tepstore.africa)

## Overview

TEP Store is a comprehensive e-commerce solution featuring:

- **E-commerce Platform** — Products, cart, checkout, order management
- **TEP Agent Portal** — Multi-tier sales agent network (Admin → CM → TL → Agent)
- **Education Store** — Tablets and interactive boards for schools
- **BNPL Products** — D.light solar products with PAYGO financing
- **Financing Applications** — Bank and employer-based financing

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend                              │
│              Next.js 16 + TypeScript + Tailwind              │
│                   https://tepstore.africa                    │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ REST API
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                        Backend                               │
│           Django 4.2 + Django REST Framework                 │
│                 https://api.tepstore.africa                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                       Database                               │
│              SQLite (dev) / MySQL (production)               │
└─────────────────────────────────────────────────────────────┘
```

## Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- npm or yarn

### Backend Setup

```bash
cd backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Setup environment
cp .env.example .env
# Edit .env with your settings

# Run migrations
python manage.py migrate

# Start server
python manage.py runserver 8000
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Setup environment
cp .env.example .env.local
# Edit .env.local with your settings

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
tepstore/
├── backend/                 # Django REST API
│   ├── config/              # Django settings
│   ├── accounts/            # User authentication
│   ├── store/               # Main store app (products, orders, TEP)
│   ├── media/               # User uploads
│   └── requirements.txt
│
├── frontend/                # Next.js frontend
│   ├── src/
│   │   ├── app/             # App Router pages
│   │   ├── components/      # React components
│   │   └── lib/             # Utilities & context
│   └── package.json
│
└── README.md                # This file
```

## Key Features

### 🛒 E-commerce
- Product catalog with categories and brands
- Shopping cart with persistent state
- Secure checkout with affiliate tracking
- Order history and management

### 👥 TEP Agent Network
- **Admin** — Full system access, network-wide stats
- **Community Manager** — Manages Team Leaders
- **Team Leader** — Manages Agents, team stats
- **Agent** — Leads, sales, affiliate links

### 📚 Education Products
- Interactive educational boards
- Student tablets
- School fundraiser programs

### 💳 Financing
- D.light solar PAYGO applications
- Bank financing applications
- Employer BNPL programs

### 🔗 Affiliate System
- Unique affiliate codes per agent
- Referral link tracking: `https://tepstore.africa/?ref=CODE`
- Commission tracking (coming soon)

## Documentation

- [Frontend README](frontend/README.md) — Next.js setup and structure
- [Backend README](backend/README.md) — Django API documentation
- [Deployment Guide](backend/DEPLOYMENT.md) — cPanel deployment

## Environment Variables

### Backend (.env)
```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

## Development

### Running Both Servers

Terminal 1 (Backend):
```bash
cd backend && python manage.py runserver 8000
```

Terminal 2 (Frontend):
```bash
cd frontend && npm run dev
```

### Test Accounts

Create via Django admin at `http://localhost:8000/admin/`

## Deployment

- **Frontend:** Deploy to Vercel or any Node.js hosting
- **Backend:** Deploy to cPanel with Python support (see [DEPLOYMENT.md](backend/DEPLOYMENT.md))

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Django 4.2, Django REST Framework |
| Database | SQLite (dev), MySQL (prod) |
| Auth | JWT tokens |
| Hosting | Vercel (frontend), cPanel (backend) |

## License

Proprietary — TEP Store © 2024-2026

---

Built with ❤️ for TEP Digital
