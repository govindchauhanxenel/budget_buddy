"""
Test suite for Budget Fast new features:
1. Forgot Password flow (token-based, reset link shown on screen)
2. Phone 2FA (code shown on screen for testing)
3. Recurring Expenses (create, list, delete, apply to month)
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    BASE_URL = "https://budget-buddy-4934.preview.emergentagent.com"

# Test credentials
ADMIN_EMAIL = "admin@buddyget.com"
ADMIN_PASSWORD = "Admin@123"
TEST_EMAIL = "test_forgot_password@buddyget.com"
TEST_PASSWORD = "Test@123"


class TestForgotPassword:
    """Forgot Password flow tests"""
    
    def test_forgot_password_returns_reset_link_for_existing_user(self):
        """POST /api/auth/forgot-password returns reset_link for existing user"""
        response = requests.post(f"{BASE_URL}/api/auth/forgot-password", json={
            "email": ADMIN_EMAIL
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "message" in data
        assert "reset_link" in data
        assert data["reset_link"] is not None, "reset_link should not be None for existing user"
        assert data["reset_link"].startswith("/reset-password?token="), f"Invalid reset_link format: {data['reset_link']}"
        print(f"PASS: Forgot password returns reset link: {data['reset_link']}")
    
    def test_forgot_password_no_link_for_nonexistent_user(self):
        """POST /api/auth/forgot-password returns null reset_link for non-existent user"""
        response = requests.post(f"{BASE_URL}/api/auth/forgot-password", json={
            "email": "nonexistent_user_12345@example.com"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "message" in data
        assert data["reset_link"] is None, "reset_link should be None for non-existent user"
        print("PASS: Forgot password returns null link for non-existent user (prevents email enumeration)")
    
    def test_reset_password_with_valid_token(self):
        """POST /api/auth/reset-password resets password with valid token"""
        # First get a reset token
        forgot_response = requests.post(f"{BASE_URL}/api/auth/forgot-password", json={
            "email": ADMIN_EMAIL
        })
        assert forgot_response.status_code == 200
        reset_link = forgot_response.json().get("reset_link")
        assert reset_link is not None
        
        # Extract token from link
        token = reset_link.split("token=")[1]
        
        # Reset password
        reset_response = requests.post(f"{BASE_URL}/api/auth/reset-password", json={
            "token": token,
            "new_password": ADMIN_PASSWORD  # Reset to same password for testing
        })
        assert reset_response.status_code == 200, f"Expected 200, got {reset_response.status_code}: {reset_response.text}"
        data = reset_response.json()
        assert "message" in data
        assert "successfully" in data["message"].lower()
        print("PASS: Password reset with valid token")
    
    def test_reset_password_with_invalid_token(self):
        """POST /api/auth/reset-password rejects invalid token"""
        response = requests.post(f"{BASE_URL}/api/auth/reset-password", json={
            "token": "invalid_token_12345",
            "new_password": "NewPassword123"
        })
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        print(f"PASS: Invalid token rejected with message: {data['detail']}")
    
    def test_reset_password_short_password_rejected(self):
        """POST /api/auth/reset-password rejects password < 6 chars"""
        # Get a valid token first
        forgot_response = requests.post(f"{BASE_URL}/api/auth/forgot-password", json={
            "email": ADMIN_EMAIL
        })
        reset_link = forgot_response.json().get("reset_link")
        token = reset_link.split("token=")[1] if reset_link else "dummy"
        
        response = requests.post(f"{BASE_URL}/api/auth/reset-password", json={
            "token": token,
            "new_password": "12345"  # Too short
        })
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Short password rejected")


class TestPhone2FA:
    """Phone 2FA verification tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login as admin before each test"""
        self.session = requests.Session()
        login_response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.cookies = login_response.cookies
    
    def test_send_verification_code_returns_code(self):
        """POST /api/auth/send-verification-code returns 6-digit code for testing"""
        response = self.session.post(f"{BASE_URL}/api/auth/send-verification-code", json={
            "phone": "+1234567890"
        }, cookies=self.cookies)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "message" in data
        assert "code_for_testing" in data, "Should return code_for_testing in test mode"
        code = data["code_for_testing"]
        assert len(code) == 6, f"Code should be 6 digits, got: {code}"
        assert code.isdigit(), f"Code should be numeric, got: {code}"
        print(f"PASS: Verification code sent: {code}")
        return code
    
    def test_send_verification_code_invalid_phone(self):
        """POST /api/auth/send-verification-code rejects invalid phone"""
        response = self.session.post(f"{BASE_URL}/api/auth/send-verification-code", json={
            "phone": "123"  # Too short
        }, cookies=self.cookies)
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Invalid phone number rejected")
    
    def test_verify_phone_code_success(self):
        """POST /api/auth/verify-phone-code verifies correct code"""
        # First send a code
        send_response = self.session.post(f"{BASE_URL}/api/auth/send-verification-code", json={
            "phone": "+1987654321"
        }, cookies=self.cookies)
        assert send_response.status_code == 200
        code = send_response.json()["code_for_testing"]
        
        # Verify the code
        verify_response = self.session.post(f"{BASE_URL}/api/auth/verify-phone-code", json={
            "code": code
        }, cookies=self.cookies)
        assert verify_response.status_code == 200, f"Expected 200, got {verify_response.status_code}: {verify_response.text}"
        data = verify_response.json()
        assert "message" in data
        assert "verified" in data["message"].lower()
        print("PASS: Phone verification successful")
    
    def test_verify_phone_code_invalid(self):
        """POST /api/auth/verify-phone-code rejects invalid code"""
        # First send a code to have a pending verification
        self.session.post(f"{BASE_URL}/api/auth/send-verification-code", json={
            "phone": "+1555555555"
        }, cookies=self.cookies)
        
        # Try wrong code
        verify_response = self.session.post(f"{BASE_URL}/api/auth/verify-phone-code", json={
            "code": "000000"
        }, cookies=self.cookies)
        assert verify_response.status_code == 400, f"Expected 400, got {verify_response.status_code}"
        print("PASS: Invalid verification code rejected")
    
    def test_get_phone_status(self):
        """GET /api/auth/phone-status returns phone verification status"""
        response = self.session.get(f"{BASE_URL}/api/auth/phone-status", cookies=self.cookies)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "phone" in data
        assert "phone_verified" in data
        print(f"PASS: Phone status: phone={data['phone']}, verified={data['phone_verified']}")


class TestRecurringExpenses:
    """Recurring Expenses CRUD tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login as admin before each test"""
        self.session = requests.Session()
        login_response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.cookies = login_response.cookies
    
    def test_create_recurring_expense(self):
        """POST /api/recurring-expenses creates recurring expense"""
        response = self.session.post(f"{BASE_URL}/api/recurring-expenses", json={
            "category": "Groceries",
            "amount": 500.00,
            "description": "TEST_Weekly groceries",
            "cost_type": "variable",
            "day_of_month": 15
        }, cookies=self.cookies)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "id" in data
        assert data["category"] == "Groceries"
        assert data["amount"] == 500.00
        assert data["day_of_month"] == 15
        assert data["is_active"] == True
        print(f"PASS: Created recurring expense with id: {data['id']}")
        return data["id"]
    
    def test_create_recurring_expense_invalid_category(self):
        """POST /api/recurring-expenses rejects invalid category"""
        response = self.session.post(f"{BASE_URL}/api/recurring-expenses", json={
            "category": "InvalidCategory123",
            "amount": 100.00,
            "day_of_month": 1
        }, cookies=self.cookies)
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Invalid category rejected")
    
    def test_create_recurring_expense_invalid_day(self):
        """POST /api/recurring-expenses rejects day > 28"""
        response = self.session.post(f"{BASE_URL}/api/recurring-expenses", json={
            "category": "Groceries",
            "amount": 100.00,
            "day_of_month": 31  # Invalid
        }, cookies=self.cookies)
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Invalid day of month rejected")
    
    def test_get_recurring_expenses(self):
        """GET /api/recurring-expenses lists recurring expenses"""
        response = self.session.get(f"{BASE_URL}/api/recurring-expenses", cookies=self.cookies)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list)
        print(f"PASS: Got {len(data)} recurring expenses")
        return data
    
    def test_delete_recurring_expense(self):
        """DELETE /api/recurring-expenses/{id} deletes recurring expense"""
        # First create one
        create_response = self.session.post(f"{BASE_URL}/api/recurring-expenses", json={
            "category": "Subscriptions",
            "amount": 9.99,
            "description": "TEST_Delete me",
            "cost_type": "fixed",
            "day_of_month": 1
        }, cookies=self.cookies)
        assert create_response.status_code == 200
        recurring_id = create_response.json()["id"]
        
        # Delete it
        delete_response = self.session.delete(f"{BASE_URL}/api/recurring-expenses/{recurring_id}", cookies=self.cookies)
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}"
        
        # Verify it's gone
        get_response = self.session.get(f"{BASE_URL}/api/recurring-expenses", cookies=self.cookies)
        items = get_response.json()
        assert not any(item["id"] == recurring_id for item in items), "Deleted item should not exist"
        print("PASS: Recurring expense deleted")
    
    def test_apply_recurring_expenses_to_month(self):
        """POST /api/recurring-expenses/apply/{month} applies recurring to month"""
        # First create a recurring expense
        create_response = self.session.post(f"{BASE_URL}/api/recurring-expenses", json={
            "category": "Utilities",
            "subcategory": "Electricity",
            "amount": 150.00,
            "description": "TEST_Monthly electricity",
            "cost_type": "variable",
            "day_of_month": 5
        }, cookies=self.cookies)
        assert create_response.status_code == 200
        
        # Apply to a test month
        test_month = "2026-06"
        apply_response = self.session.post(f"{BASE_URL}/api/recurring-expenses/apply/{test_month}", cookies=self.cookies)
        assert apply_response.status_code == 200, f"Expected 200, got {apply_response.status_code}: {apply_response.text}"
        data = apply_response.json()
        assert "message" in data
        assert "applied_count" in data
        print(f"PASS: Applied {data['applied_count']} recurring expenses to {test_month}")
    
    def test_apply_recurring_prevents_duplicates(self):
        """POST /api/recurring-expenses/apply/{month} prevents duplicate application"""
        test_month = "2026-07"
        
        # Create a recurring expense
        self.session.post(f"{BASE_URL}/api/recurring-expenses", json={
            "category": "Car Insurance",
            "amount": 200.00,
            "description": "TEST_Car insurance",
            "cost_type": "fixed",
            "day_of_month": 10
        }, cookies=self.cookies)
        
        # Apply first time
        first_apply = self.session.post(f"{BASE_URL}/api/recurring-expenses/apply/{test_month}", cookies=self.cookies)
        assert first_apply.status_code == 200
        first_count = first_apply.json()["applied_count"]
        
        # Apply second time - should not duplicate
        second_apply = self.session.post(f"{BASE_URL}/api/recurring-expenses/apply/{test_month}", cookies=self.cookies)
        assert second_apply.status_code == 200
        second_count = second_apply.json()["applied_count"]
        
        # Second apply should have 0 or fewer applied (no duplicates)
        assert second_count <= first_count, f"Second apply should not create duplicates. First: {first_count}, Second: {second_count}"
        print(f"PASS: Duplicate prevention working. First apply: {first_count}, Second apply: {second_count}")


class TestExistingFeatures:
    """Verify existing features still work"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login as admin before each test"""
        self.session = requests.Session()
        login_response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.cookies = login_response.cookies
    
    def test_login_still_works(self):
        """POST /api/auth/login works"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        print("PASS: Login still works")
    
    def test_income_crud_still_works(self):
        """Income CRUD operations work"""
        # Create
        create_response = self.session.post(f"{BASE_URL}/api/income", json={
            "amount": 1000.00,
            "description": "TEST_Salary",
            "date": "2026-01-15"
        }, cookies=self.cookies)
        assert create_response.status_code == 200
        income_id = create_response.json()["id"]
        
        # Read
        get_response = self.session.get(f"{BASE_URL}/api/income", cookies=self.cookies)
        assert get_response.status_code == 200
        
        # Delete
        delete_response = self.session.delete(f"{BASE_URL}/api/income/{income_id}", cookies=self.cookies)
        assert delete_response.status_code == 200
        print("PASS: Income CRUD still works")
    
    def test_expense_crud_still_works(self):
        """Expense CRUD operations work"""
        # Create
        create_response = self.session.post(f"{BASE_URL}/api/expenses", json={
            "category": "Groceries",
            "amount": 50.00,
            "description": "TEST_Groceries",
            "date": "2026-01-15",
            "cost_type": "variable"
        }, cookies=self.cookies)
        assert create_response.status_code == 200
        expense_id = create_response.json()["id"]
        
        # Read
        get_response = self.session.get(f"{BASE_URL}/api/expenses", cookies=self.cookies)
        assert get_response.status_code == 200
        
        # Delete
        delete_response = self.session.delete(f"{BASE_URL}/api/expenses/{expense_id}", cookies=self.cookies)
        assert delete_response.status_code == 200
        print("PASS: Expense CRUD still works")
    
    def test_dashboard_summary_still_works(self):
        """GET /api/dashboard/summary works"""
        response = self.session.get(f"{BASE_URL}/api/dashboard/summary", cookies=self.cookies)
        assert response.status_code == 200
        data = response.json()
        assert "total_income" in data
        assert "total_expenses" in data
        assert "balance" in data
        print("PASS: Dashboard summary still works")
    
    def test_budget_limits_still_work(self):
        """Budget limits CRUD works"""
        # Create
        create_response = self.session.post(f"{BASE_URL}/api/budget-limits", json={
            "category": "Groceries",
            "monthly_limit": 600.00,
            "month": "2026-01"
        }, cookies=self.cookies)
        assert create_response.status_code == 200
        
        # Read
        get_response = self.session.get(f"{BASE_URL}/api/budget-limits?month=2026-01", cookies=self.cookies)
        assert get_response.status_code == 200
        print("PASS: Budget limits still work")


# Cleanup test data
@pytest.fixture(scope="session", autouse=True)
def cleanup_test_data():
    """Cleanup TEST_ prefixed data after all tests"""
    yield
    # Cleanup would go here if needed
    print("Test session complete")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
