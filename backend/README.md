# TEP Store - Backend API

Django REST API for TEP Store e-commerce platform with agent management, financing applications, and sales tracking.

**Production API:** https://api.tepstore.africa

## Tech Stack

- **Framework:** Django 4.2.26
- **API:** Django REST Framework
- **Database:** SQLite (dev) / MySQL (production)
- **Auth:** JWT (SimpleJWT pattern via DRF)
- **Image Processing:** Pillow
- **CORS:** django-cors-headers

## Getting Started

### Prerequisites
- Python 3.10+
- pip
- virtualenv (recommended)

### Installation

```bash
# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # macOS/Linux
# venv\Scripts\activate   # Windows

# Install dependencies
pip install -r requirements.txt

# Copy environment variables
cp .env.example .env

# Run migrations
python manage.py migrate

# Create superuser (optional)
python manage.py createsuperuser

# Start development server
python manage.py runserver 8000
```

API available at `http://localhost:8000/api/`

## Environment Variables

Create a `.env` file:

```env
# Security
SECRET_KEY=your-super-secret-key-change-in-production
DEBUG=True  # Set to False in production

# Database (SQLite for dev, MySQL for production)
ALLOWED_HOSTS=localhost,127.0.0.1,tepstore.africa,api.tepstore.africa

# Production Database (MySQL)
# DB_ENGINE=django.db.backends.mysql
# DB_NAME=tepstore_db
# DB_USER=tepstore_user
# DB_PASSWORD=your_password
# DB_HOST=localhost
# DB_PORT=3306

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:3000,https://tepstore.africa

# Email (for TEP user notifications)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
DEFAULT_FROM_EMAIL=TEP Store <noreply@tepstore.africa>
```

## Project Structure

```
backend/
├── manage.py               # Django management script
├── requirements.txt        # Python dependencies
├── passenger_wsgi.py       # cPanel Passenger entry point
├── config/                 # Project settings
│   ├── settings.py         # Development settings
│   ├── settings_production.py  # Production settings
│   ├── urls.py             # Main URL routing
│   └── wsgi.py             # WSGI application
├── accounts/               # User authentication app
│   ├── models.py           # UserProfile model
│   ├── serializers.py      # Auth serializers
│   ├── views.py            # Login, register, profile
│   └── urls.py             # Auth endpoints
├── store/                  # Main store app
│   ├── models.py           # All business models
│   ├── serializers.py      # DRF serializers
│   ├── views.py            # API viewsets
│   ├── urls.py             # Store endpoints
│   ├── admin.py            # Django admin config
│   └── management/         # Custom commands
│       └── commands/
│           ├── add_demo_products.py
│           ├── import_wc_products.py
│           └── load_demo_data.py
├── media/                  # User uploads
│   ├── products/
│   ├── education/
│   └── hero_slides/
└── logs/                   # Application logs
```

## Core Models

### Store App (`store/models.py`)

| Model | Description |
|-------|-------------|
| `Product` | E-commerce products |
| `Category`, `Brand` | Product organization |
| `Order`, `OrderItem` | Customer orders |
| `Cart`, `CartItem` | Shopping cart |
| `EducationBoard`, `EducationTablet` | Educational products |
| `DLightProduct`, `DLightApplication` | D.light solar PAYGO |
| `FinancingApplication` | Bank financing applications |
| `HeroSlide` | Homepage carousel |
| `Policy` | Privacy, Terms, Returns |

### TEP System (`store/models.py`)

| Model | Description |
|-------|-------------|
| `TepUser` | Agent network users (Admin/CM/TL/Agent) |
| `TepLead` | Sales leads with status tracking |
| `TepActivityLog` | Audit trail for all actions |
| `TepEscalation` | Issue escalation system |
| `TepInviteCode` | Agent invitation codes |
| `Employer` | BNPL employer programs |

### Accounts App (`accounts/models.py`)

| Model | Description |
|-------|-------------|
| `UserProfile` | Extended user profile linked to Django User |

## API Endpoints

### Authentication
```
POST /api/register/              # User registration
POST /api/login/                 # Login (returns tokens)
POST /api/token/refresh/         # Refresh access token
GET  /api/user/                  # Current user profile
```

### Products
```
GET  /api/products/              # Product list
GET  /api/products/{slug}/       # Product detail
GET  /api/categories/            # Categories
GET  /api/brands/                # Brands
GET  /api/hero-slides/           # Homepage slides
```

### Education
```
GET  /api/education-boards/      # Interactive boards
GET  /api/education-tablets/     # Educational tablets
POST /api/school-fundraisers/    # School fundraiser requests
```

### Cart & Orders
```
GET  /api/cart/                  # Get cart
POST /api/cart/add/              # Add to cart
POST /api/checkout/              # Create order
GET  /api/orders/                # Order history
```

### Financing
```
GET  /api/dlight-products/       # D.light products
POST /api/dlight-applications/   # Apply for D.light
POST /api/financing-applications/ # Bank financing
```

### TEP Portal
```
GET  /api/tep/dashboard/         # Role-based dashboard data
GET  /api/tep/users/             # TEP user management
POST /api/tep/users/             # Create TEP user
GET  /api/tep/leads/             # Lead management
POST /api/tep/leads/             # Create lead
GET  /api/tep/activity-log/      # Activity audit trail
POST /api/tep/escalations/       # Create escalation
POST /api/tep/generate-invite/   # Generate invite code
POST /api/tep/register-via-invite/ # Agent self-registration
```

## TEP User Roles & Permissions

| Role | Code | Permissions |
|------|------|-------------|
| Admin | `admin` | Full access to all users and data |
| Community Manager | `cm` | Manage TLs and Agents under them |
| Team Leader | `tl` | Manage Agents under them |
| Agent | `agent` | Leads, sales, affiliate tracking |

### Permission Classes

```python
IsAdmin          # Admin only
IsAdminOrCM      # Admin or Community Manager
IsCommunityManager # CM only
IsTeamLeader     # TL only
IsTepActive      # Any active TEP user
```

## Management Commands

```bash
# Add demo products
python manage.py add_demo_products

# Import from WooCommerce export
python manage.py import_wc_products wc-export.csv

# Load demo data
python manage.py load_demo_data
```

## Admin Panel

Access Django admin at `/admin/`:
- Manage all models
- View/edit orders
- Manage TEP users
- Approve financing applications

## Testing

```bash
python manage.py test
```

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for cPanel deployment instructions.

### Quick Deploy Checklist

1. Set `DEBUG=False` in environment
2. Configure MySQL database
3. Run `python manage.py collectstatic`
4. Set up CORS for production domain
5. Configure email settings for notifications

## Related

- **Frontend:** See `/frontend/README.md` for Next.js documentation
- **Deployment:** See `DEPLOYMENT.md` for detailed cPanel setup

## License

Proprietary - TEP Store © 2024-2026
