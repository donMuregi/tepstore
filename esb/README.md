# Enterprise Service Bus — API Gateway

A production-ready **API Gateway and Load Balancer** built with Python / FastAPI, orchestrating an end-to-end product purchase flow across three external services:

```
Client → ESB Gateway → TEP Store API (JWT) → Choice Bank KYC (senderKey) → M-Pesa STK Push → Wallet
```

## Quick Start

### 1. Clone & install
```bash
git clone <repo>
cd esb
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configure
```bash
cp .env.example .env
# Edit .env — fill in TEP, Choice Bank, and M-Pesa credentials
```

### 3. Run
```bash
uvicorn gateway.main:app --host 0.0.0.0 --port 8000 --workers 4
# API docs: http://localhost:8000/api/docs
```