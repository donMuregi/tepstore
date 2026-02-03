# TEP Store - Frontend

E-commerce platform for TEP (Technology Empowerment Program) with agent management, BNPL financing, and educational product sales.

**Production URL:** https://tepstore.africa

## Tech Stack

- **Framework:** Next.js 16.0.7 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS 4
- **Icons:** Heroicons React
- **State Management:** React Context (see `lib/store-context.tsx`)

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Backend API running (see `/backend` folder)

### Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local

# Start development server
npm run dev
```

Open [https://tepstore.africa](https://tepstore.africa) in production or `http://localhost:3000` in development.

## Environment Variables

Create a `.env.local` file:

```env
# API Configuration
NEXT_PUBLIC_API_URL=https://api.tepstore.africa/api  # Production
# NEXT_PUBLIC_API_URL=http://localhost:8000/api      # Development
```

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── account/            # User account management
│   ├── auth/               # Login, signup flows
│   ├── bnpl/               # Buy Now Pay Later products
│   ├── cart/               # Shopping cart
│   ├── checkout/           # Checkout flow
│   ├── education/          # Educational tablets & boards
│   ├── financing/          # Financing options
│   ├── msme/               # MSME products (D.light solar)
│   ├── orders/             # Order history
│   ├── policies/           # Privacy, Terms, Returns
│   ├── shop/               # Product catalog
│   ├── tep/                # TEP Agent Portal (see below)
│   └── telco-contracts/    # Phone contracts
├── components/
│   ├── layout/             # Header, Footer, Navigation
│   └── products/           # Product cards, grids
└── lib/
    ├── api.ts              # API utilities
    └── store-context.tsx   # Global state (cart, auth)
```

## TEP Agent Portal (`/tep`)

The TEP portal is a multi-role dashboard for managing the sales agent network:

### User Roles

| Role | Description | Access Level |
|------|-------------|--------------|
| **Admin** | Full system access | All features, all users |
| **Community Manager (CM)** | Manages Team Leaders | TL/Agent management under them |
| **Team Leader (TL)** | Manages Agents | Agent management under them |
| **Agent** | Sales representative | Leads, sales, affiliate links |

### Portal Pages

- `/tep` - Role-based dashboard
- `/tep/leads` - Lead management (New, Contacted, Qualified, Closed Won)
- `/tep/leads/new` - Create new lead
- `/tep/kiosk` - Quick-entry kiosk mode for events
- `/tep/sales-stats` - Sales statistics & affiliate links
- `/tep/wallet` - Commission wallet (coming soon)
- `/tep/escalations` - Issue escalation system
- `/tep/kyc` - KYC document submission

**Management Pages (Admin/CM/TL):**
- `/tep/users` - All TEP users (Admin/CM only)
- `/tep/team-leaders` - Team Leader management
- `/tep/agents` - Agent management
- `/tep/my-agents` - TL's direct agents
- `/tep/activity` - Activity logs

**Onboarding Pages:**
- `/tep/onboard-tl` - Onboard new Team Leader
- `/tep/onboard-cm` - Onboard new Community Manager
- `/tep/onboard-admin` - Onboard new Admin
- `/tep/join/[code]` - Public agent registration via invite

## Key Features

### 1. Affiliate System
Agents get unique affiliate codes (e.g., `TEPAG477836`). Customers can:
- Use referral links: `https://tepstore.africa/?ref=TEPAG477836`
- Enter codes at checkout

### 2. Product Categories
- **Shop**: General electronics (phones, laptops)
- **Education**: Tablets and interactive boards for schools
- **BNPL**: Buy Now Pay Later products (D.light solar)
- **Telco Contracts**: Phone contracts with carriers

### 3. Financing Options
- D.light Solar PAYGO applications
- Bank financing applications
- Employer BNPL programs

## Authentication

Uses JWT tokens stored in localStorage:
- `accessToken` - Short-lived access token
- `refreshToken` - Long-lived refresh token
- `user` - User profile data

Auth context available via `useStore()` hook from `lib/store-context.tsx`.

## API Integration

All API calls go through the Django REST backend. Main endpoints:

```
/api/products/              # Product catalog
/api/orders/                # Orders
/api/cart/                  # Shopping cart
/api/tep/dashboard/         # TEP dashboard data
/api/tep/leads/             # Lead management
/api/dlight-applications/   # D.light PAYGO
/api/financing-applications/ # Bank financing
```

## Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Deployment

### Vercel (Recommended)
1. Connect GitHub repository
2. Set environment variables in Vercel dashboard
3. Deploy

### Static Export
```bash
npm run build
# Output in .next/standalone
```

## Related

- **Backend:** See `/backend/README.md` for Django API documentation
- **Deployment:** See `/backend/DEPLOYMENT.md` for cPanel deployment

## License

Proprietary - TEP Store © 2024-2026
