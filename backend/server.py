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
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import letter
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
import io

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

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class PhoneVerifyRequest(BaseModel):
    phone: str

class PhoneVerifyCode(BaseModel):
    code: str

class RecurringExpenseEntry(BaseModel):
    category: str
    subcategory: Optional[str] = None
    amount: float
    description: Optional[str] = ""
    cost_type: str = "fixed"
    day_of_month: int  # 1-28
    is_active: bool = True

class MassApplyRequest(BaseModel):
    source_month: str  # YYYY-MM
    target_months: List[str]  # list of YYYY-MM
    apply_income: bool = True
    apply_fixed_expenses: bool = True

class SubscriptionTier(BaseModel):
    tier: str  # free, tier2, tier3, annual
    price: float
    features: List[str]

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
    description: Optional[str] = ""
    date: str  # format: YYYY-MM-DD (from date picker)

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
    description: Optional[str] = ""
    date: str  # format: YYYY-MM-DD (from date picker)
    cost_type: str = "fixed"  # fixed or variable (required)

class ExpenseResponse(BaseModel):
    id: str
    user_id: str
    category: str
    subcategory: Optional[str] = None
    amount: float
    description: str
    date: str
    cost_type: str = "fixed"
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
    tier: str  # tier2, tier3, annual

class SavingsGoal(BaseModel):
    goal_type: str  # emergency, travel, education, home, investment, other
    custom_name: Optional[str] = None
    target_amount: float
    timeframe_months: int
    current_saved: float = 0.0

class CuttingSuggestion(BaseModel):
    category: str
    current_amount: float
    suggested_cut: float
    new_amount: float

class ForecastRequest(BaseModel):
    goal_id: str
    cutting_preferences: Dict[str, float]  # category: amount to cut

class CategoryPreference(BaseModel):
    selected_categories: List[str]  # Max 10 categories for Tier 2 tallying

class BudgetLimitEntry(BaseModel):
    category: str
    monthly_limit: float
    month: str  # format: YYYY-MM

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
            "subscription_tier": "annual",
            "subscription_status": "active",
            "subscription_end_date": None,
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
    return {"message": "Budget Fast API is running"}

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
        "subscription_tier": "free",
        "subscription_status": "active",
        "subscription_end_date": None,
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

# Forgot Password
@api_router.post("/auth/forgot-password")
async def forgot_password(request_data: ForgotPasswordRequest):
    email = request_data.email.lower()
    user = await db.users.find_one({"email": email})
    
    # Always return success to prevent email enumeration
    if not user:
        return {"message": "If this email exists, a reset link has been generated", "reset_link": None}
    
    # Generate reset token
    reset_token = secrets.token_urlsafe(32)
    await db.password_resets.delete_many({"email": email})
    await db.password_resets.insert_one({
        "email": email,
        "token": reset_token,
        "created_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=1)
    })
    
    # TODO: When you have Resend/SendGrid API key, send email here instead
    # For now, return the reset link directly (visible on frontend)
    reset_link = f"/reset-password?token={reset_token}"
    logger.info(f"Password reset requested for {email}, token: {reset_token}")
    
    return {
        "message": "If this email exists, a reset link has been generated",
        "reset_link": reset_link
    }

@api_router.post("/auth/reset-password")
async def reset_password(request_data: ResetPasswordRequest):
    reset_doc = await db.password_resets.find_one({"token": request_data.token})
    if not reset_doc:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    
    # Handle timezone-naive datetime from MongoDB
    expires_at = reset_doc["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if datetime.now(timezone.utc) > expires_at:
        await db.password_resets.delete_one({"token": request_data.token})
        raise HTTPException(status_code=400, detail="Reset token has expired")
    
    if len(request_data.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    
    hashed = hash_password(request_data.new_password)
    await db.users.update_one({"email": reset_doc["email"]}, {"$set": {"password_hash": hashed}})
    await db.password_resets.delete_many({"email": reset_doc["email"]})
    
    return {"message": "Password reset successfully"}

# Phone 2FA
@api_router.post("/auth/send-verification-code")
async def send_verification_code(request_data: PhoneVerifyRequest, user: dict = Depends(get_current_user)):
    phone = request_data.phone.strip()
    if not phone or len(phone) < 7:
        raise HTTPException(status_code=400, detail="Invalid phone number")
    
    # Generate 6-digit code
    code = str(secrets.randbelow(900000) + 100000)
    
    await db.phone_verifications.delete_many({"user_id": user["_id"]})
    await db.phone_verifications.insert_one({
        "user_id": user["_id"],
        "phone": phone,
        "code": code,
        "created_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=10),
        "verified": False
    })
    
    # TODO: When you have Twilio API key, send SMS here instead
    # For now, return the code directly (visible on frontend as toast)
    logger.info(f"2FA code for user {user['_id']}: {code}")
    
    return {
        "message": "Verification code sent",
        "code_for_testing": code
    }

@api_router.post("/auth/verify-phone-code")
async def verify_phone_code(request_data: PhoneVerifyCode, user: dict = Depends(get_current_user)):
    verification = await db.phone_verifications.find_one({
        "user_id": user["_id"],
        "verified": False
    })
    
    if not verification:
        raise HTTPException(status_code=400, detail="No pending verification. Request a new code.")
    
    # Handle timezone-naive datetime from MongoDB
    expires_at = verification["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if datetime.now(timezone.utc) > expires_at:
        await db.phone_verifications.delete_one({"_id": verification["_id"]})
        raise HTTPException(status_code=400, detail="Verification code expired. Request a new one.")
    
    if verification["code"] != request_data.code:
        raise HTTPException(status_code=400, detail="Invalid verification code")
    
    # Mark phone as verified
    await db.phone_verifications.update_one({"_id": verification["_id"]}, {"$set": {"verified": True}})
    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$set": {"phone": verification["phone"], "phone_verified": True}}
    )
    
    return {"message": "Phone number verified successfully", "phone": verification["phone"]}

@api_router.get("/auth/phone-status")
async def get_phone_status(user: dict = Depends(get_current_user)):
    return {
        "phone": user.get("phone"),
        "phone_verified": user.get("phone_verified", False)
    }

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
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return income_entries

@api_router.put("/income/{income_id}")
async def update_income(income_id: str, income: IncomeEntry, user: dict = Depends(get_current_user)):
    result = await db.income.update_one(
        {"id": income_id, "user_id": user["_id"]},
        {"$set": {"amount": income.amount, "description": income.description, "date": income.date}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Income entry not found")
    updated = await db.income.find_one({"id": income_id}, {"_id": 0})
    return updated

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
    if expense.cost_type not in ["fixed", "variable"]:
        raise HTTPException(status_code=400, detail="Cost type must be 'fixed' or 'variable'")
    
    expense_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "category": expense.category,
        "subcategory": expense.subcategory,
        "amount": expense.amount,
        "description": expense.description,
        "date": expense.date,
        "cost_type": expense.cost_type,
        "created_at": datetime.now(timezone.utc)
    }
    await db.expenses.insert_one(expense_doc)
    expense_doc.pop("_id", None)
    return expense_doc

@api_router.get("/expenses")
async def get_expenses(user: dict = Depends(get_current_user)):
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return expense_entries

@api_router.put("/expenses/{expense_id}")
async def update_expense(expense_id: str, expense: ExpenseEntry, user: dict = Depends(get_current_user)):
    if expense.category not in EXPENSE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    if expense.cost_type not in ["fixed", "variable"]:
        raise HTTPException(status_code=400, detail="Cost type must be 'fixed' or 'variable'")
    result = await db.expenses.update_one(
        {"id": expense_id, "user_id": user["_id"]},
        {"$set": {
            "category": expense.category,
            "subcategory": expense.subcategory,
            "amount": expense.amount,
            "description": expense.description,
            "date": expense.date,
            "cost_type": expense.cost_type
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Expense entry not found")
    updated = await db.expenses.find_one({"id": expense_id}, {"_id": 0})
    return updated

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str, user: dict = Depends(get_current_user)):
    result = await db.expenses.delete_one({"id": expense_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Expense entry not found")
    return {"message": "Expense entry deleted"}

# Recurring Expenses
@api_router.post("/recurring-expenses")
async def create_recurring_expense(expense: RecurringExpenseEntry, user: dict = Depends(get_current_user)):
    if expense.category not in EXPENSE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    if expense.cost_type not in ["fixed", "variable"]:
        raise HTTPException(status_code=400, detail="Cost type must be 'fixed' or 'variable'")
    if expense.day_of_month < 1 or expense.day_of_month > 28:
        raise HTTPException(status_code=400, detail="Day of month must be between 1 and 28")
    
    recurring_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "category": expense.category,
        "subcategory": expense.subcategory,
        "amount": expense.amount,
        "description": expense.description,
        "cost_type": expense.cost_type,
        "day_of_month": expense.day_of_month,
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    }
    await db.recurring_expenses.insert_one(recurring_doc)
    recurring_doc.pop("_id", None)
    return recurring_doc

@api_router.get("/recurring-expenses")
async def get_recurring_expenses(user: dict = Depends(get_current_user)):
    items = await db.recurring_expenses.find({"user_id": user["_id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return items

@api_router.put("/recurring-expenses/{recurring_id}")
async def update_recurring_expense(recurring_id: str, expense: RecurringExpenseEntry, user: dict = Depends(get_current_user)):
    if expense.category not in EXPENSE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    if expense.cost_type not in ["fixed", "variable"]:
        raise HTTPException(status_code=400, detail="Cost type must be 'fixed' or 'variable'")
    result = await db.recurring_expenses.update_one(
        {"id": recurring_id, "user_id": user["_id"]},
        {"$set": {
            "category": expense.category, "subcategory": expense.subcategory,
            "amount": expense.amount, "description": expense.description,
            "cost_type": expense.cost_type, "day_of_month": expense.day_of_month,
            "is_active": expense.is_active
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Recurring expense not found")
    updated = await db.recurring_expenses.find_one({"id": recurring_id}, {"_id": 0})
    return updated

@api_router.delete("/recurring-expenses/{recurring_id}")
async def delete_recurring_expense(recurring_id: str, user: dict = Depends(get_current_user)):
    result = await db.recurring_expenses.delete_one({"id": recurring_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Recurring expense not found")
    return {"message": "Recurring expense deleted"}

@api_router.post("/recurring-expenses/apply/{month}")
async def apply_recurring_expenses(month: str, user: dict = Depends(get_current_user)):
    """Apply all active recurring expenses for a given month (YYYY-MM format)"""
    recurring = await db.recurring_expenses.find({"user_id": user["_id"], "is_active": True}, {"_id": 0}).to_list(100)
    
    applied = 0
    for r in recurring:
        day = r["day_of_month"]
        date_str = f"{month}-{day:02d}"
        
        # Check if already applied for this month
        existing = await db.expenses.find_one({
            "user_id": user["_id"],
            "recurring_id": r["id"],
            "date": {"$regex": f"^{month}"}
        })
        if existing:
            continue
        
        expense_doc = {
            "id": str(uuid.uuid4()),
            "user_id": user["_id"],
            "category": r["category"],
            "subcategory": r.get("subcategory"),
            "amount": r["amount"],
            "description": r.get("description", "") + " (Recurring)",
            "date": date_str,
            "cost_type": r["cost_type"],
            "recurring_id": r["id"],
            "created_at": datetime.now(timezone.utc)
        }
        await db.expenses.insert_one(expense_doc)
        applied += 1
    
    return {"message": f"Applied {applied} recurring expenses for {month}", "applied_count": applied}

# Mass Apply - copy income & fixed expenses from one month to multiple others
@api_router.post("/budget/mass-apply")
async def mass_apply(request: MassApplyRequest, user: dict = Depends(get_current_user)):
    source = request.source_month
    results = {"income_copied": 0, "expenses_copied": 0, "months_processed": 0, "skipped": 0}
    
    # Get source month data
    source_income = []
    source_fixed = []
    
    if request.apply_income:
        all_income = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).to_list(5000)
        source_income = [e for e in all_income if e["date"].startswith(source)]
    
    if request.apply_fixed_expenses:
        all_expenses = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).to_list(5000)
        source_fixed = [e for e in all_expenses if e["date"].startswith(source) and e.get("cost_type") == "fixed"]
    
    if not source_income and not source_fixed:
        return {"message": "No income or fixed expenses found in source month", **results}
    
    for target_month in request.target_months:
        if target_month == source:
            results["skipped"] += 1
            continue
        
        # Copy income entries
        if request.apply_income:
            for inc in source_income:
                # Extract day from source date, build target date
                day = inc["date"].split("-")[2] if len(inc["date"].split("-")) == 3 else "01"
                target_date = f"{target_month}-{day}"
                
                # Check for duplicate (same amount, same description, same day in target month)
                existing = await db.income.find_one({
                    "user_id": user["_id"],
                    "amount": inc["amount"],
                    "date": {"$regex": f"^{target_month}"}
                })
                if existing:
                    results["skipped"] += 1
                    continue
                
                new_doc = {
                    "id": str(uuid.uuid4()),
                    "user_id": user["_id"],
                    "amount": inc["amount"],
                    "description": inc.get("description", ""),
                    "date": target_date,
                    "mass_applied_from": source,
                    "created_at": datetime.now(timezone.utc)
                }
                await db.income.insert_one(new_doc)
                results["income_copied"] += 1
        
        # Copy fixed expenses
        if request.apply_fixed_expenses:
            for exp in source_fixed:
                day = exp["date"].split("-")[2] if len(exp["date"].split("-")) == 3 else "01"
                target_date = f"{target_month}-{day}"
                
                # Check for duplicate
                existing = await db.expenses.find_one({
                    "user_id": user["_id"],
                    "category": exp["category"],
                    "amount": exp["amount"],
                    "date": {"$regex": f"^{target_month}"}
                })
                if existing:
                    results["skipped"] += 1
                    continue
                
                new_doc = {
                    "id": str(uuid.uuid4()),
                    "user_id": user["_id"],
                    "category": exp["category"],
                    "subcategory": exp.get("subcategory"),
                    "amount": exp["amount"],
                    "description": exp.get("description", ""),
                    "date": target_date,
                    "cost_type": "fixed",
                    "mass_applied_from": source,
                    "created_at": datetime.now(timezone.utc)
                }
                await db.expenses.insert_one(new_doc)
                results["expenses_copied"] += 1
        
        results["months_processed"] += 1
    
    total = results["income_copied"] + results["expenses_copied"]
    return {
        "message": f"Copied {total} entries across {results['months_processed']} month(s)",
        **results
    }

# Dashboard Summary
@api_router.get("/dashboard/summary")
async def get_dashboard_summary(user: dict = Depends(get_current_user), month: Optional[int] = None, year: Optional[int] = None):
    # Fetch all entries
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(1000)
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(1000)
    
    # If month/year specified, filter to that month
    if month and year:
        month_prefix = f"{year}-{month:02d}"
        filtered_income = [e for e in income_entries if e["date"].startswith(month_prefix)]
        filtered_expenses = [e for e in expense_entries if e["date"].startswith(month_prefix)]
    else:
        filtered_income = income_entries
        filtered_expenses = expense_entries
    
    # Get earliest income date to filter expenses (from all-time data)
    earliest_income_date = None
    if income_entries:
        earliest_income_date = income_entries[0]["date"]
    
    # Filter expenses: only include if date >= earliest income date
    valid_expenses = []
    if earliest_income_date:
        for expense in filtered_expenses:
            if expense["date"] >= earliest_income_date:
                valid_expenses.append(expense)
    
    total_income = sum(entry["amount"] for entry in filtered_income)
    total_expenses = sum(entry["amount"] for entry in valid_expenses)
    balance = total_income - total_expenses
    
    # Expense by category (only valid expenses)
    expense_by_category = {}
    for entry in valid_expenses:
        category = entry["category"]
        if category not in expense_by_category:
            expense_by_category[category] = 0
        expense_by_category[category] += entry["amount"]
    
    # Collect all months that have data (for month navigation)
    all_months = set()
    for e in income_entries:
        try:
            all_months.add(e["date"][:7])
        except (KeyError, IndexError):
            pass
    for e in expense_entries:
        try:
            all_months.add(e["date"][:7])
        except (KeyError, IndexError):
            pass
    
    # Budget limit warnings (check current month spending vs limits)
    budget_warnings = []
    if month and year:
        current_month_str = f"{year}-{month:02d}"
    else:
        current_month_str = datetime.now(timezone.utc).strftime("%Y-%m")
    
    budget_limits = await db.budget_limits.find({"user_id": user["_id"], "month": current_month_str}, {"_id": 0}).to_list(100)
    for bl in budget_limits:
        cat = bl["category"]
        spent = expense_by_category.get(cat, 0)
        limit_amt = bl["monthly_limit"]
        pct = (spent / limit_amt * 100) if limit_amt > 0 else 0
        status = "ok"
        if pct >= 100:
            status = "exceeded"
        elif pct >= 80:
            status = "warning"
        budget_warnings.append({
            "category": cat,
            "limit": limit_amt,
            "spent": spent,
            "remaining": max(0, limit_amt - spent),
            "percentage": round(pct, 1),
            "status": status
        })
    
    return {
        "total_income": total_income,
        "total_expenses": total_expenses,
        "balance": balance,
        "recent_income": filtered_income[-10:][::-1] if filtered_income else [],
        "recent_expenses": filtered_expenses[-10:][::-1] if filtered_expenses else [],
        "expense_by_category": expense_by_category,
        "has_income": len(filtered_income) > 0,
        "available_months": sorted(list(all_months)),
        "budget_warnings": budget_warnings
    }

# Monthly Budget Summary Report
@api_router.get("/dashboard/monthly-summary/{year}/{month}")
async def get_monthly_summary(year: int, month: int, user: dict = Depends(get_current_user)):
    month_prefix = f"{year}-{month:02d}"
    prev_month = month - 1 if month > 1 else 12
    prev_year = year if month > 1 else year - 1
    prev_prefix = f"{prev_year}-{prev_month:02d}"
    
    # Current month data
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(5000)
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(5000)
    
    cur_income = [e for e in income_entries if e["date"].startswith(month_prefix)]
    cur_expenses = [e for e in expense_entries if e["date"].startswith(month_prefix)]
    prev_income = [e for e in income_entries if e["date"].startswith(prev_prefix)]
    prev_expenses = [e for e in expense_entries if e["date"].startswith(prev_prefix)]
    
    cur_total_income = sum(e["amount"] for e in cur_income)
    cur_total_expenses = sum(e["amount"] for e in cur_expenses)
    prev_total_income = sum(e["amount"] for e in prev_income)
    prev_total_expenses = sum(e["amount"] for e in prev_expenses)
    
    # Category breakdown
    cat_breakdown = {}
    for e in cur_expenses:
        cat = e.get("category", "Other")
        cat_breakdown[cat] = cat_breakdown.get(cat, 0) + e["amount"]
    
    top_categories = sorted(cat_breakdown.items(), key=lambda x: x[1], reverse=True)[:5]
    
    # Fixed vs variable
    fixed_total = sum(e["amount"] for e in cur_expenses if e.get("cost_type") == "fixed")
    variable_total = sum(e["amount"] for e in cur_expenses if e.get("cost_type") == "variable")
    
    # Budget limit status
    budget_limits = await db.budget_limits.find({"user_id": user["_id"], "month": month_prefix}, {"_id": 0}).to_list(100)
    limit_summary = []
    for bl in budget_limits:
        spent = cat_breakdown.get(bl["category"], 0)
        limit_amt = bl["monthly_limit"]
        pct = (spent / limit_amt * 100) if limit_amt > 0 else 0
        status = "exceeded" if pct >= 100 else ("warning" if pct >= 80 else "on_track")
        limit_summary.append({
            "category": bl["category"],
            "limit": limit_amt,
            "spent": spent,
            "percentage": round(pct, 1),
            "status": status
        })
    
    # Month-over-month change
    income_change = cur_total_income - prev_total_income
    expense_change = cur_total_expenses - prev_total_expenses
    income_change_pct = round((income_change / prev_total_income * 100), 1) if prev_total_income > 0 else 0
    expense_change_pct = round((expense_change / prev_total_expenses * 100), 1) if prev_total_expenses > 0 else 0
    
    # Savings rate
    savings_rate = round(((cur_total_income - cur_total_expenses) / cur_total_income * 100), 1) if cur_total_income > 0 else 0
    
    # Insights
    insights = []
    if savings_rate >= 20:
        insights.append({"type": "positive", "text": f"Great job! You saved {savings_rate}% of your income this month."})
    elif savings_rate > 0:
        insights.append({"type": "neutral", "text": f"You saved {savings_rate}% of your income. Aim for 20% to build a solid buffer."})
    else:
        insights.append({"type": "negative", "text": "You spent more than you earned this month. Consider reducing variable expenses."})
    
    if expense_change > 0 and prev_total_expenses > 0:
        insights.append({"type": "warning", "text": f"Expenses increased by ${expense_change:.2f} ({expense_change_pct}%) compared to last month."})
    elif expense_change < 0 and prev_total_expenses > 0:
        insights.append({"type": "positive", "text": f"Expenses decreased by ${abs(expense_change):.2f} ({abs(expense_change_pct)}%) compared to last month."})
    
    exceeded = [bl for bl in limit_summary if bl["status"] == "exceeded"]
    if exceeded:
        cats = ", ".join([bl["category"] for bl in exceeded])
        insights.append({"type": "warning", "text": f"Budget exceeded in: {cats}. Review these categories for next month."})
    
    on_track = [bl for bl in limit_summary if bl["status"] == "on_track"]
    if on_track:
        insights.append({"type": "positive", "text": f"{len(on_track)} budget limit(s) stayed on track this month."})
    
    if top_categories:
        insights.append({"type": "info", "text": f"Your biggest expense category was {top_categories[0][0]} at ${top_categories[0][1]:.2f}."})
    
    month_names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    
    return {
        "month_label": f"{month_names[month - 1]} {year}",
        "prev_month_label": f"{month_names[prev_month - 1]} {prev_year}",
        "income": {
            "current": cur_total_income,
            "previous": prev_total_income,
            "change": income_change,
            "change_pct": income_change_pct
        },
        "expenses": {
            "current": cur_total_expenses,
            "previous": prev_total_expenses,
            "change": expense_change,
            "change_pct": expense_change_pct
        },
        "balance": cur_total_income - cur_total_expenses,
        "savings_rate": savings_rate,
        "fixed_expenses": fixed_total,
        "variable_expenses": variable_total,
        "top_categories": [{"category": c, "amount": a} for c, a in top_categories],
        "budget_limits": limit_summary,
        "insights": insights,
        "transaction_count": {
            "income": len(cur_income),
            "expenses": len(cur_expenses)
        }
    }

# Get expense categories
@api_router.get("/expenses/categories")
async def get_categories():
    return EXPENSE_CATEGORIES


# Helper function to check subscription tier
def check_tier_access(user: dict, required_tier: str) -> bool:
    user_tier = user.get("subscription_tier", "free")
    
    # Tier 2 (premium) or annual has access to everything
    if user_tier in ["tier2", "tier3", "annual"]:
        return True
    
    return False

# PDF Export - generates real downloadable PDF on server
@api_router.get("/dashboard/export-pdf")
async def export_pdf(user: dict = Depends(get_current_user), month: Optional[int] = None, year: Optional[int] = None):
    month_names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    
    # Fetch data
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(5000)
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).sort("date", 1).to_list(5000)
    
    if month and year:
        prefix = f"{year}-{month:02d}"
        label = f"{month_names[month - 1]} {year}"
        filtered_income = [e for e in income_entries if e["date"].startswith(prefix)]
        filtered_expenses = [e for e in expense_entries if e["date"].startswith(prefix)]
    else:
        label = "All Time"
        filtered_income = income_entries
        filtered_expenses = expense_entries
    
    total_income = sum(e["amount"] for e in filtered_income)
    total_expenses = sum(e["amount"] for e in filtered_expenses)
    balance = total_income - total_expenses
    
    # Category breakdown
    cat_breakdown = {}
    for e in filtered_expenses:
        cat = e.get("category", "Other")
        cat_breakdown[cat] = cat_breakdown.get(cat, 0) + e["amount"]
    
    # Budget limits
    budget_month = f"{year}-{month:02d}" if month and year else datetime.now(timezone.utc).strftime("%Y-%m")
    budget_limits = await db.budget_limits.find({"user_id": user["_id"], "month": budget_month}, {"_id": 0}).to_list(100)
    
    # Generate PDF
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=0.5 * inch, bottomMargin=0.5 * inch)
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle('CustomTitle', parent=styles['Title'], fontSize=24, textColor=HexColor('#10B981'), spaceAfter=6)
    subtitle_style = ParagraphStyle('Subtitle', parent=styles['Normal'], fontSize=12, textColor=HexColor('#6B7280'), spaceAfter=12)
    heading_style = ParagraphStyle('Heading', parent=styles['Heading2'], fontSize=14, textColor=HexColor('#1F2937'), spaceBefore=16, spaceAfter=8)
    
    elements = []
    
    # Header
    elements.append(Paragraph("Budget Fast", title_style))
    elements.append(Paragraph(f"Report: {label} | Generated: {datetime.now(timezone.utc).strftime('%B %d, %Y')}", subtitle_style))
    
    # Summary table
    elements.append(Paragraph("Summary", heading_style))
    summary_data = [
        ['', 'Amount'],
        ['Total Income', f'${total_income:,.2f}'],
        ['Total Expenses', f'${total_expenses:,.2f}'],
        ['Balance', f'${balance:,.2f}'],
    ]
    summary_table = Table(summary_data, colWidths=[3 * inch, 2.5 * inch])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), HexColor('#F3F4F6')),
        ('TEXTCOLOR', (0, 0), (-1, 0), HexColor('#374151')),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('TEXTCOLOR', (1, 1), (1, 1), HexColor('#10B981')),
        ('TEXTCOLOR', (1, 2), (1, 2), HexColor('#EF4444')),
        ('TEXTCOLOR', (1, 3), (1, 3), HexColor('#3B82F6')),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('GRID', (0, 0), (-1, -1), 0.5, HexColor('#E5E7EB')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [HexColor('#FFFFFF'), HexColor('#F9FAFB')]),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(summary_table)
    
    # Category breakdown
    if cat_breakdown:
        elements.append(Paragraph("Expenses by Category", heading_style))
        cat_data = [['Category', 'Amount', '% of Total']]
        for cat_name, amount in sorted(cat_breakdown.items(), key=lambda x: x[1], reverse=True):
            pct = (amount / total_expenses * 100) if total_expenses > 0 else 0
            cat_data.append([cat_name, f'${amount:,.2f}', f'{pct:.1f}%'])
        cat_table = Table(cat_data, colWidths=[2.5 * inch, 2 * inch, 1 * inch])
        cat_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), HexColor('#F3F4F6')),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, HexColor('#E5E7EB')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [HexColor('#FFFFFF'), HexColor('#F9FAFB')]),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]))
        elements.append(cat_table)
    
    # Budget Limits
    if budget_limits:
        elements.append(Paragraph("Budget Limits", heading_style))
        limit_data = [['Category', 'Limit', 'Spent', 'Status']]
        for bl_item in budget_limits:
            spent = cat_breakdown.get(bl_item["category"], 0)
            pct = (spent / bl_item["monthly_limit"] * 100) if bl_item["monthly_limit"] > 0 else 0
            status = "EXCEEDED" if pct >= 100 else ("WARNING" if pct >= 80 else "ON TRACK")
            limit_data.append([bl_item["category"], f'${bl_item["monthly_limit"]:,.2f}', f'${spent:,.2f}', f'{status} ({pct:.0f}%)'])
        limit_table = Table(limit_data, colWidths=[2 * inch, 1.5 * inch, 1.5 * inch, 1.5 * inch])
        limit_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), HexColor('#F3F4F6')),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, HexColor('#E5E7EB')),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]))
        elements.append(limit_table)
    
    # Income list
    if filtered_income:
        elements.append(Paragraph("Income Entries", heading_style))
        inc_data = [['Date', 'Description', 'Amount']]
        for entry in filtered_income:
            inc_data.append([entry["date"], entry.get("description", "Income"), f'${entry["amount"]:,.2f}'])
        inc_table = Table(inc_data, colWidths=[1.5 * inch, 3 * inch, 2 * inch])
        inc_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), HexColor('#D1FAE5')),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('ALIGN', (2, 0), (2, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, HexColor('#E5E7EB')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(inc_table)
    
    # Expense list
    if filtered_expenses:
        elements.append(Paragraph("Expense Entries", heading_style))
        exp_data = [['Date', 'Category', 'Type', 'Amount']]
        for entry in filtered_expenses:
            ct = 'Fixed' if entry.get("cost_type") == "fixed" else 'Variable'
            desc = entry.get("description", "")
            cat_label = entry.get("category", "Other")
            if desc:
                cat_label = f"{cat_label} - {desc}"
            exp_data.append([entry["date"], cat_label[:35], ct, f'${entry["amount"]:,.2f}'])
        exp_table = Table(exp_data, colWidths=[1.2 * inch, 3 * inch, 0.8 * inch, 1.5 * inch])
        exp_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), HexColor('#FEE2E2')),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('ALIGN', (3, 0), (3, -1), 'RIGHT'),
            ('GRID', (0, 0), (-1, -1), 0.5, HexColor('#E5E7EB')),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        elements.append(exp_table)
    
    doc.build(elements)
    buffer.seek(0)
    
    filename = f"budget-fast-{label.replace(' ', '-').lower()}.pdf"
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Type": "application/pdf"
        }
    )

# Tier 2 Endpoints

# Budget Limits CRUD
@api_router.post("/budget-limits")
async def create_budget_limit(limit_entry: BudgetLimitEntry, user: dict = Depends(get_current_user)):
    if limit_entry.category not in EXPENSE_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid category")
    # Upsert: one limit per category per month per user
    await db.budget_limits.update_one(
        {"user_id": user["_id"], "category": limit_entry.category, "month": limit_entry.month},
        {"$set": {"monthly_limit": limit_entry.monthly_limit, "updated_at": datetime.now(timezone.utc)}},
        upsert=True
    )
    return {"message": "Budget limit set", "category": limit_entry.category, "monthly_limit": limit_entry.monthly_limit, "month": limit_entry.month}

@api_router.get("/budget-limits")
async def get_budget_limits(user: dict = Depends(get_current_user), month: Optional[str] = None):
    query = {"user_id": user["_id"]}
    if month:
        query["month"] = month
    limits = await db.budget_limits.find(query, {"_id": 0}).to_list(500)
    return limits

@api_router.delete("/budget-limits")
async def delete_budget_limit(category: str, month: str, user: dict = Depends(get_current_user)):
    result = await db.budget_limits.delete_one({"user_id": user["_id"], "category": category, "month": month})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Budget limit not found")
    return {"message": "Budget limit removed"}

@api_router.patch("/expenses/{expense_id}/cost-type")
async def update_expense_cost_type(expense_id: str, cost_type: str, user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Tier 2 or higher subscription")
    
    if cost_type not in ["fixed", "variable"]:
        raise HTTPException(status_code=400, detail="Cost type must be 'fixed' or 'variable'")
    
    result = await db.expenses.update_one(
        {"id": expense_id, "user_id": user["_id"]},
        {"$set": {"cost_type": cost_type}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    
    return {"message": "Cost type updated", "expense_id": expense_id, "cost_type": cost_type}

@api_router.post("/tier2/tallying/categories")
async def set_tallying_categories(categories: CategoryPreference, user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Tier 2 or higher subscription")
    
    if len(categories.selected_categories) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 categories can be selected")
    
    await db.category_preferences.update_one(
        {"user_id": user["_id"]},
        {"$set": {"selected_categories": categories.selected_categories, "updated_at": datetime.now(timezone.utc)}},
        upsert=True
    )
    
    return {"message": "Categories updated", "selected_categories": categories.selected_categories}

@api_router.get("/tier2/tallying/categories")
async def get_tallying_categories(user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Tier 2 or higher subscription")
    
    prefs = await db.category_preferences.find_one({"user_id": user["_id"]}, {"_id": 0})
    if not prefs:
        return {"selected_categories": []}
    return {"selected_categories": prefs.get("selected_categories", [])}

@api_router.get("/tier2/tallying/report")
async def get_tallying_report(user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Tier 2 or higher subscription")
    
    prefs = await db.category_preferences.find_one({"user_id": user["_id"]})
    if not prefs or not prefs.get("selected_categories"):
        return {"error": "No categories selected for tallying"}
    
    selected_cats = prefs["selected_categories"]
    # Fetch last 1000 expenses for performance
    expenses = await db.expenses.find({"user_id": user["_id"], "category": {"$in": selected_cats}}, {"_id": 0}).to_list(1000)
    
    # Group by category and month
    from collections import defaultdict
    category_data = defaultdict(lambda: {"total": 0, "count": 0, "by_month": defaultdict(float), "transactions": []})
    
    for expense in expenses:
        cat = expense["category"]
        category_data[cat]["total"] += expense["amount"]
        category_data[cat]["count"] += 1
        category_data[cat]["transactions"].append(expense)
        
        # Extract month from date (MM:DD:YYYY)
        try:
            month_year = expense["date"].split(":")[0] + "/2026"  # Get MM/YYYY
            category_data[cat]["by_month"][month_year] += expense["amount"]
        except (KeyError, IndexError, ValueError):
            pass
    
    return dict(category_data)

@api_router.get("/tier2/spending-analysis")
async def get_spending_analysis(user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Tier 2 or higher subscription")
    
    # Fetch last 1000 entries for performance
    expenses = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)
    
    # Analyze fixed vs variable
    fixed_total = sum(e["amount"] for e in expenses if e.get("cost_type") == "fixed")
    variable_total = sum(e["amount"] for e in expenses if e.get("cost_type") == "variable")
    # Legacy entries without proper cost_type are treated as variable
    legacy_total = sum(e["amount"] for e in expenses if e.get("cost_type") not in ["fixed", "variable"])
    
    # Monthly trends
    from collections import defaultdict
    monthly_data = defaultdict(lambda: {"income": 0, "expenses": 0})
    
    # Fetch last 1000 entries for performance
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)
    for income in income_entries:
        try:
            month = income["date"].split(":")[0] + "/2026"
            monthly_data[month]["income"] += income["amount"]
        except (KeyError, IndexError, ValueError):
            pass
    
    for expense in expenses:
        try:
            month = expense["date"].split(":")[0] + "/2026"
            monthly_data[month]["expenses"] += expense["amount"]
        except (KeyError, IndexError, ValueError):
            pass
    
    return {
        "cost_breakdown": {
            "fixed": fixed_total,
            "variable": variable_total + legacy_total
        },
        "monthly_trends": dict(monthly_data),
        "total_expenses": fixed_total + variable_total + legacy_total
    }

# Tier 3 Endpoints (Forecasting) - Now part of Tier 2
@api_router.post("/tier3/goals")
async def create_goal(goal: SavingsGoal, user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Premium subscription")
    
    goal_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "goal_type": goal.goal_type,
        "custom_name": goal.custom_name,
        "target_amount": goal.target_amount,
        "timeframe_months": goal.timeframe_months,
        "current_saved": goal.current_saved,
        "status": "active",
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.user_goals.insert_one(goal_doc)
    goal_doc.pop("_id")
    return goal_doc

@api_router.put("/tier3/goals/{goal_id}")
async def update_goal(goal_id: str, goal: SavingsGoal, user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Premium subscription")
    result = await db.user_goals.update_one(
        {"id": goal_id, "user_id": user["_id"]},
        {"$set": {
            "goal_type": goal.goal_type,
            "custom_name": goal.custom_name,
            "target_amount": goal.target_amount,
            "timeframe_months": goal.timeframe_months,
            "current_saved": goal.current_saved
        }}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Goal not found")
    updated = await db.user_goals.find_one({"id": goal_id}, {"_id": 0})
    return updated

@api_router.delete("/tier3/goals/{goal_id}")
async def delete_goal(goal_id: str, user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Premium subscription")
    result = await db.user_goals.delete_one({"id": goal_id, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Goal not found")
    return {"message": "Goal deleted"}

@api_router.get("/tier3/goals")
async def get_goals(user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Premium subscription")
    
    goals = await db.user_goals.find({"user_id": user["_id"]}, {"_id": 0}).to_list(1000)
    return goals

@api_router.post("/tier3/forecast")
async def generate_forecast(forecast_req: ForecastRequest, user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Premium subscription")
    
    # Get goal
    goal = await db.user_goals.find_one({"id": forecast_req.goal_id, "user_id": user["_id"]})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    
    # Get current financial data
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).to_list(10000)
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).to_list(10000)
    
    total_income = sum(e["amount"] for e in income_entries)
    total_expenses = sum(e["amount"] for e in expense_entries)
    
    # Calculate monthly averages (assuming data for recent months)
    monthly_income = total_income / max(1, len(set(e["date"].split(":")[0] for e in income_entries)))
    monthly_expenses = total_expenses / max(1, len(set(e["date"].split(":")[0] for e in expense_entries)))
    current_surplus = monthly_income - monthly_expenses
    
    # Calculate cuts from user preferences
    total_cuts = sum(forecast_req.cutting_preferences.values())
    new_monthly_surplus = current_surplus + total_cuts
    
    # Calculate if goal is achievable
    target_amount = goal["target_amount"] - goal.get("current_saved", 0)
    timeframe_months = goal["timeframe_months"]
    required_monthly_savings = target_amount / timeframe_months
    
    achievable = new_monthly_surplus >= required_monthly_savings
    shortfall = max(0, required_monthly_savings - new_monthly_surplus)
    
    # Generate category-wise recommendations
    expense_by_category = {}
    for expense in expense_entries:
        cat = expense["category"]
        if cat not in expense_by_category:
            expense_by_category[cat] = 0
        expense_by_category[cat] += expense["amount"]
    
    # Sort categories by spending
    sorted_categories = sorted(expense_by_category.items(), key=lambda x: x[1], reverse=True)
    
    recommendations = []
    for category, amount in sorted_categories[:5]:
        current_cut = forecast_req.cutting_preferences.get(category, 0)
        recommendations.append({
            "category": category,
            "current_monthly_spend": amount / max(1, len(set(e["date"].split(":")[0] for e in expense_entries))),
            "your_proposed_cut": current_cut,
            "new_monthly_spend": (amount / max(1, len(set(e["date"].split(":")[0] for e in expense_entries)))) - current_cut
        })
    
    forecast_result = {
        "goal_id": forecast_req.goal_id,
        "goal_name": goal.get("custom_name") or goal["goal_type"],
        "target_amount": goal["target_amount"],
        "timeframe_months": timeframe_months,
        "current_surplus": current_surplus,
        "total_cuts_proposed": total_cuts,
        "new_monthly_surplus": new_monthly_surplus,
        "required_monthly_savings": required_monthly_savings,
        "achievable": achievable,
        "shortfall": shortfall,
        "recommendations": recommendations,
        "message": "Goal is achievable!" if achievable else f"You need an additional ${shortfall:.2f} per month"
    }
    
    # Save forecast
    forecast_doc = forecast_result.copy()
    forecast_doc["user_id"] = user["_id"]
    forecast_doc["created_at"] = datetime.now(timezone.utc)
    await db.forecasts.insert_one(forecast_doc)
    
    return forecast_result

@api_router.get("/tier3/current-spending")
async def get_current_spending(user: dict = Depends(get_current_user)):
    if not check_tier_access(user, "tier2"):
        raise HTTPException(status_code=403, detail="This feature requires Premium subscription")
    
    income_entries = await db.income.find({"user_id": user["_id"]}, {"_id": 0}).to_list(10000)
    expense_entries = await db.expenses.find({"user_id": user["_id"]}, {"_id": 0}).to_list(10000)
    
    total_income = sum(e["amount"] for e in income_entries)
    total_expenses = sum(e["amount"] for e in expense_entries)
    
    # Expense by category with percentages
    expense_by_category = {}
    for expense in expense_entries:
        cat = expense["category"]
        if cat not in expense_by_category:
            expense_by_category[cat] = 0
        expense_by_category[cat] += expense["amount"]
    
    # Add percentages and color coding
    category_analysis = []
    for cat, amount in expense_by_category.items():
        percentage = (amount / total_expenses * 100) if total_expenses > 0 else 0
        color = "red" if percentage > 20 else "yellow" if percentage > 10 else "green"
        category_analysis.append({
            "category": cat,
            "amount": amount,
            "percentage": round(percentage, 1),
            "color": color
        })
    
    category_analysis.sort(key=lambda x: x["amount"], reverse=True)
    
    return {
        "total_income": total_income,
        "total_expenses": total_expenses,
        "surplus_or_deficit": total_income - total_expenses,
        "category_breakdown": category_analysis
    }

# Payment Endpoints
PREMIUM_PACKAGES = {
    "tier2": {"price": 2.99, "name": "Premium Monthly - $2.99/month"},
    "annual": {"price": 23.88, "name": "Premium Annual - $1.99/month ($23.88/year)"}
}

@api_router.post("/payments/checkout")
async def create_checkout(checkout_req: CheckoutRequest, user: dict = Depends(get_current_user)):
    stripe_api_key = os.environ.get("STRIPE_API_KEY")
    if not stripe_api_key:
        raise HTTPException(status_code=500, detail="Stripe API key not configured")
    
    # Validate tier
    if checkout_req.tier not in PREMIUM_PACKAGES:
        raise HTTPException(status_code=400, detail="Invalid subscription tier")
    
    package = PREMIUM_PACKAGES[checkout_req.tier]
    origin_url = checkout_req.origin_url
    webhook_url = f"{origin_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=stripe_api_key, webhook_url=webhook_url)
    
    amount = package["price"]
    success_url = f"{origin_url}/payment/success?session_id={{{{CHECKOUT_SESSION_ID}}}}"
    cancel_url = f"{origin_url}/payment/cancel"
    
    metadata = {"user_id": user["_id"], "tier": checkout_req.tier, "package": package["name"], "email": user["email"]}
    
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
        "tier": checkout_req.tier,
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
    
    # If paid and not already upgraded, upgrade user to the purchased tier
    if checkout_status.payment_status == "paid" and not existing_transaction.get("tier_upgraded"):
        tier = existing_transaction.get("tier", "tier2")
        subscription_end_date = None
        
        # Calculate end date for monthly subscriptions
        if tier in ["tier2", "tier3"]:
            subscription_end_date = datetime.now(timezone.utc) + timedelta(days=30)
        elif tier == "annual":
            subscription_end_date = datetime.now(timezone.utc) + timedelta(days=365)
        
        await db.users.update_one(
            {"_id": ObjectId(user["_id"])},
            {"$set": {
                "subscription_tier": tier,
                "subscription_status": "active",
                "subscription_end_date": subscription_end_date
            }}
        )
        await db.payment_transactions.update_one({"session_id": session_id}, {"$set": {"tier_upgraded": True}})
    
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
cors_origins = os.environ.get('CORS_ORIGINS', '*')
if cors_origins == '*':
    allow_origins_list = ['*']
else:
    allow_origins_list = cors_origins.split(',')

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True if cors_origins != '*' else False,
    allow_origins=allow_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
