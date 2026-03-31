from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Header
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import secrets
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create API router
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Expense Categories
EXPENSE_CATEGORIES = {
    "Rent/Mortgage": [],
    "Groceries": [],
    "Utilities": ["Gas", "Electricity", "Cable/Internet", "Water/Sewage", "Cellphone"],
    "Eat Out": [],
    "Share Ride": [],
    "Car Insurance": [],
    "Rental or Home Insurance": [],
    "Life Insurance": [],
    "Health/Dental/Eye Insurance": [],
    "Pet Insurance": [],
    "Private Loans-All Inclusive": [],
    "Credit Card Monthly": [],
    "Subscriptions": [],
    "Car Payment": [],
    "Laundromat/Dry Cleaning": [],
    "Beauty/Hygiene": [],
    "Shopping Personal": [],
    "Shopping Home/Car Goods": [],
    "Child Expenses/Support": [],
    "Donations/Gifts": [],
    "Cleaning/Handy Man Services": [],
    "Miscellaneous/Repair": []
}

# Helper Functions
def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=15), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfile(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    phone: Optional[str] = None

class UserResponse(BaseModel):
    id: str = Field(alias="_id")
    email: str
    first_name: str
    last_name: str
    phone: Optional[str] = None
    is_premium: bool = False
    created_at: datetime

class IncomeEntry(BaseModel):
    amount: float
    description: str
    date: str  # format: MM:DD:YYYY

class IncomeResponse(BaseModel):
    id: str
    user_id: str
    amount: float
    description: str
    date: str
    created_at: datetime

class ExpenseEntry(BaseModel):
    category: str
    subcategory: Optional[str] = None
    amount: float
    description: str
    date: str  # format: MM:DD:YYYY

class ExpenseResponse(BaseModel):
    id: str
    user_id: str
    category: str
    subcategory: Optional[str] = None
    amount: float
    description: str
    date: str
    created_at: datetime

class DashboardSummary(BaseModel):
    total_income: float
    total_expenses: float
    balance: float
    recent_income: List[IncomeResponse]
    recent_expenses: List[ExpenseResponse]
    expense_by_category: Dict[str, float]

class CheckoutRequest(BaseModel):
    origin_url: str

# Startup Event
@app.on_event("startup")
async def startup_event():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.password_reset_tokens.create_index("expires_at", expireAfterSeconds=0)
    await db.login_attempts.create_index("identifier")
    
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@buddyget.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "first_name": "Admin",
            "last_name": "User",
            "phone": None,
            "is_premium": True,
            "role": "admin",
            "created_at": datetime.now(timezone.utc)
        })
        logger.info(f"Admin user created: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info(f"Admin password updated: {admin_email}")

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "BuddyGet API is running"}

# Auth Endpoints
@api_router.post("/auth/register")
async def register(user_data: UserRegister, response: Response):
    email = user_data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(user_data.password)
    user_doc = {
        "email": email,
        "password_hash": hashed,
        "first_name": user_data.first_name,
        "last_name": user_data.last_name,
        "phone": None,
        "is_premium": False,
        "role": "user",
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    user_doc["_id"] = user_id
    user_doc.pop("password_hash")
    return user_doc

@api_router.post("/auth/login")
async def login(user_data: UserLogin, response: Response, request: Request):
    email = user_data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Check brute force protection
    client_ip = request.client.host
    identifier = f"{client_ip}:{email}"
    attempt_doc = await db.login_attempts.find_one({"identifier": identifier})
    
    if attempt_doc and attempt_doc.get("locked_until"):
        if datetime.now(timezone.utc) < attempt_doc["locked_until"]:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")
    
    if not verify_password(user_data.password, user["password_hash"]):
        # Increment failed attempts
        if attempt_doc:
            attempts = attempt_doc.get("attempts", 0) + 1
            locked_until = None
            if attempts >= 5:
                locked_until = datetime.now(timezone.utc) + timedelta(minutes=15)
            await db.login_attempts.update_one(
                {"identifier": identifier},
                {"$set": {"attempts": attempts, "locked_until": locked_until}}
            )
        else:
            await db.login_attempts.insert_one({"identifier": identifier, "attempts": 1, "locked_until": None})
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Clear failed attempts
    await db.login_attempts.delete_one({"identifier": identifier})
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    user["_id"] = user_id
    user.pop("password_hash")
    return user

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        user_id = str(user["_id"])
        access_token = create_access_token(user_id, user["email"])
        
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

@api_router.patch("/auth/profile")
async def update_profile(profile_data: UserProfile, user: dict = Depends(get_current_user)):
    update_fields = {}
    if profile_data.first_name:
        update_fields["first_name"] = profile_data.first_name
    if profile_data.last_name:
        update_fields["last_name"] = profile_data.last_name
    if profile_data.phone is not None:
        update_fields["phone"] = profile_data.phone
    
    if update_fields:
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": update_fields})
    
    updated_user = await db.users.find_one({"_id": ObjectId(user["_id"])}, {"_id": 0, "password_hash": 0})
    updated_user["_id"] = user["_id"]
    return updated_user

# Income Endpoints
@api_router.post("/income")
async def create_income(income: IncomeEntry, user: dict = Depends(get_current_user)):
    income_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "amount": income.amount,
        "description": income.description,
        "date": income.date,
        "created_at": datetime.now(timezone.utc)
    }
    await db.income.insert_one(income_doc)
    # Remove MongoDB _id before returning
    income_doc.pop("_id", None)
    return income_doc

@api_router.get("/income")
async def get_income(user: dict = Depends(get_current_user)):
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return income_entries

@api_router.delete("/income/{income_id}")
async def delete_income(income_id: str, user: dict = Depends(get_current_user)):
    result = await db.income.delete_one({"id": income_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Income entry not found")
    return {"message": "Income entry deleted"}

# Expense Endpoints
@api_router.post("/expenses")
async def create_expense(expense: ExpenseEntry, user: dict = Depends(get_current_user)):
    if expense.category not in EXPENSE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    
    expense_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "category": expense.category,
        "subcategory": expense.subcategory,
        "amount": expense.amount,
        "description": expense.description,
        "date": expense.date,
        "created_at": datetime.now(timezone.utc)
    }
    await db.expenses.insert_one(expense_doc)
    # Remove MongoDB _id before returning
    expense_doc.pop("_id", None)
    return expense_doc

@api_router.get("/expenses")
async def get_expenses(user: dict = Depends(get_current_user)):
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return expense_entries

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str, user: dict = Depends(get_current_user)):
    result = await db.expenses.delete_one({"id": expense_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Expense entry not found")
    return {"message": "Expense entry deleted"}

# Dashboard Summary
@api_router.get("/dashboard/summary")
async def get_dashboard_summary(user: dict = Depends(get_current_user)):
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).to_list(10000)
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).to_list(10000)
    
    total_income = sum(entry["amount"] for entry in income_entries)
    total_expenses = sum(entry["amount"] for entry in expense_entries)
    balance = total_income - total_expenses
    
    # Expense by category
    expense_by_category = {}
    for entry in expense_entries:
        category = entry["category"]
        if category not in expense_by_category:
            expense_by_category[category] = 0
        expense_by_category[category] += entry["amount"]
    
    return {
        "total_income": total_income,
        "total_expenses": total_expenses,
        "balance": balance,
        "recent_income": income_entries[:5],
        "recent_expenses": expense_entries[:5],
        "expense_by_category": expense_by_category
    }

# Get expense categories
@api_router.get("/expenses/categories")
async def get_categories():
    return EXPENSE_CATEGORIES

# Payment Endpoints
PREMIUM_PACKAGES = {"premium": 9.99}

@api_router.post("/payments/checkout")
async def create_checkout(checkout_req: CheckoutRequest, user: dict = Depends(get_current_user)):
    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    if not stripe_api_key:
        raise HTTPException(status_code=500, detail="Stripe API key not configured")
    
    origin_url = checkout_req.origin_url
    webhook_url = f"{origin_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    amount = PREMIUM_PACKAGES["premium"]
    success_url = f"{origin_url}/payment/success?session_id={{{{CHECKOUT_SESSION_ID}}}}"
    cancel_url = f"{origin_url}/payment/cancel"
    
    metadata = {"user_id": user["_id"], "package": "premium", "email": user["email"]}
    
    checkout_request = CheckoutSessionRequest(
        amount=amount,
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata=metadata,
        payment_methods=["card"]
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Create payment transaction record
    await db.payment_transactions.insert_one({
        "session_id": session.session_id,
        "user_id": user["_id"],
        "email": user["email"],
        "amount": amount,
        "currency": "usd",
        "status": "pending",
        "payment_status": "initiated",
        "metadata": metadata,
        "created_at": datetime.now(timezone.utc)
    })
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/payments/status/{session_id}")
async def get_payment_status(session_id: str, user: dict = Depends(get_current_user)):
    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    if not stripe_api_key:
        raise HTTPException(status_code=500, detail="Stripe API key not configured")
    
    # Check if already processed
    existing_transaction = await db.payment_transactions.find_one({"session_id": session_id, "user_id": user["_id"]})
    if not existing_transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    if existing_transaction.get("payment_status") == "paid":
        return existing_transaction
    
    # Fetch from Stripe
    webhook_url = f"{os.environ.get('FRONTEND_URL', 'http://localhost:3000')}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    checkout_status = await stripe_checkout.get_checkout_status(session_id)
    
    # Update transaction
    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {"status": checkout_status.status, "payment_status": checkout_status.payment_status}}
    )
    
    # If paid and not already upgraded, upgrade user to premium
    if checkout_status.payment_status == "paid" and not existing_transaction.get("premium_upgraded"):
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": {"is_premium": True}})
        await db.payment_transactions.update_one({"session_id": session_id}, {"$set": {"premium_upgraded": True}})
    
    return {"status": checkout_status.status, "payment_status": checkout_status.payment_status, "amount_total": checkout_status.amount_total, "currency": checkout_status.currency}

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    if not stripe_api_key:
        raise HTTPException(status_code=500, detail="Stripe API key not configured")
    
    body = await request.body()
    signature = request.headers.get("Stripe-Signature")
    
    webhook_url = f"{os.environ.get('FRONTEND_URL', 'http://localhost:3000')}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    webhook_response = await stripe_checkout.handle_webhook(body, signature)
    
    # Update payment transaction
    await db.payment_transactions.update_one(
        {"session_id": webhook_response.session_id},
        {"$set": {"payment_status": webhook_response.payment_status, "event_type": webhook_response.event_type}}
    )
    
    return {"received": True}

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[os.environ.get('FRONTEND_URL', 'http://localhost:3000')],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
