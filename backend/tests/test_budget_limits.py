"""
Backend API Tests for Budget Fast - Budget Limits & Cost Type Features
Tests: Budget limits CRUD, cost_type validation (fixed/variable only), budget warnings
"""
import pytest
import requests
import os
import uuid
from urllib.parse import quote

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@buddyget.com"
ADMIN_PASSWORD = "Admin@123"

# Test month for budget limits
TEST_MONTH = "2026-04"


class TestAuthSetup:
    """Authentication tests - run first"""
    
    @pytest.fixture(scope="class")
    def session(self):
        """Create a session for all tests"""
        return requests.Session()
    
    def test_api_health(self, session):
        """Test API is running"""
        response = session.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"API Health: {data['message']}")
    
    def test_admin_login(self, session):
        """Test admin login and get auth cookie"""
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "email" in data
        assert data["email"] == ADMIN_EMAIL
        print(f"Logged in as: {data['email']}, tier: {data.get('subscription_tier')}")


class TestBudgetLimitsEndpoints:
    """Budget Limits CRUD tests"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Get authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Authentication failed")
        return session
    
    def test_create_budget_limit(self, auth_session):
        """POST /api/budget-limits - Create a budget limit for a category"""
        limit_data = {
            "category": "Groceries",
            "monthly_limit": 500.00,
            "month": TEST_MONTH
        }
        response = auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        assert response.status_code == 200, f"Create budget limit failed: {response.text}"
        data = response.json()
        assert data["category"] == "Groceries"
        assert data["monthly_limit"] == 500.00
        assert data["month"] == TEST_MONTH
        print(f"Created budget limit: {data['category']} = ${data['monthly_limit']} for {data['month']}")
    
    def test_create_budget_limit_eat_out(self, auth_session):
        """POST /api/budget-limits - Create another budget limit"""
        limit_data = {
            "category": "Eat Out",
            "monthly_limit": 200.00,
            "month": TEST_MONTH
        }
        response = auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        assert response.status_code == 200, f"Create budget limit failed: {response.text}"
        data = response.json()
        assert data["category"] == "Eat Out"
        assert data["monthly_limit"] == 200.00
        print(f"Created budget limit: {data['category']} = ${data['monthly_limit']}")
    
    def test_create_budget_limit_invalid_category(self, auth_session):
        """POST /api/budget-limits - Should reject invalid category"""
        limit_data = {
            "category": "InvalidCategory123",
            "monthly_limit": 100.00,
            "month": TEST_MONTH
        }
        response = auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        assert response.status_code == 400, f"Expected 400 for invalid category, got {response.status_code}"
        print("Correctly rejected invalid category")
    
    def test_get_budget_limits_by_month(self, auth_session):
        """GET /api/budget-limits?month=2026-04 - Get all limits for a month"""
        response = auth_session.get(f"{BASE_URL}/api/budget-limits?month={TEST_MONTH}")
        assert response.status_code == 200, f"Get budget limits failed: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        # Should have at least the limits we created
        categories = [l["category"] for l in data]
        assert "Groceries" in categories or "Eat Out" in categories
        print(f"Found {len(data)} budget limits for {TEST_MONTH}")
        for limit in data:
            print(f"  - {limit['category']}: ${limit['monthly_limit']}")
    
    def test_get_all_budget_limits(self, auth_session):
        """GET /api/budget-limits - Get all limits (no month filter)"""
        response = auth_session.get(f"{BASE_URL}/api/budget-limits")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} total budget limits")
    
    def test_upsert_budget_limit(self, auth_session):
        """POST /api/budget-limits - Upsert should update existing limit"""
        # Create/update limit for Groceries
        limit_data = {
            "category": "Groceries",
            "monthly_limit": 600.00,  # Updated amount
            "month": TEST_MONTH
        }
        response = auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        assert response.status_code == 200
        data = response.json()
        assert data["monthly_limit"] == 600.00
        print(f"Upserted budget limit: {data['category']} = ${data['monthly_limit']}")
        
        # Verify by GET
        get_response = auth_session.get(f"{BASE_URL}/api/budget-limits?month={TEST_MONTH}")
        limits = get_response.json()
        groceries_limit = next((l for l in limits if l["category"] == "Groceries"), None)
        assert groceries_limit is not None
        assert groceries_limit["monthly_limit"] == 600.00
        print("Verified upsert persisted correctly")
    
    def test_delete_budget_limit(self, auth_session):
        """DELETE /api/budget-limits/{category}/{month} - Remove a limit"""
        # First create a limit to delete
        limit_data = {
            "category": "Subscriptions",
            "monthly_limit": 50.00,
            "month": TEST_MONTH
        }
        auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        
        # Delete it
        encoded_category = quote("Subscriptions", safe='')
        response = auth_session.delete(f"{BASE_URL}/api/budget-limits/{encoded_category}/{TEST_MONTH}")
        assert response.status_code == 200, f"Delete budget limit failed: {response.text}"
        print("Successfully deleted budget limit for Subscriptions")
        
        # Verify deleted
        get_response = auth_session.get(f"{BASE_URL}/api/budget-limits?month={TEST_MONTH}")
        limits = get_response.json()
        subscriptions_limit = next((l for l in limits if l["category"] == "Subscriptions"), None)
        assert subscriptions_limit is None
        print("Verified limit was deleted")
    
    def test_delete_budget_limit_with_slash(self, auth_session):
        """DELETE /api/budget-limits/{category}/{month} - Category with slash (Rent/Mortgage)"""
        # First create a limit
        limit_data = {
            "category": "Rent/Mortgage",
            "monthly_limit": 1500.00,
            "month": TEST_MONTH
        }
        auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        
        # Delete it - URL encode the slash
        encoded_category = quote("Rent/Mortgage", safe='')
        response = auth_session.delete(f"{BASE_URL}/api/budget-limits/{encoded_category}/{TEST_MONTH}")
        assert response.status_code == 200, f"Delete budget limit failed: {response.text}"
        print("Successfully deleted budget limit for Rent/Mortgage (URL encoded)")
    
    def test_delete_budget_limit_not_found(self, auth_session):
        """DELETE /api/budget-limits/{category}/{month} - Should return 404 for non-existent"""
        encoded_category = quote("NonExistentCategory", safe='')
        response = auth_session.delete(f"{BASE_URL}/api/budget-limits/{encoded_category}/{TEST_MONTH}")
        assert response.status_code == 404
        print("Correctly returned 404 for non-existent budget limit")


class TestExpenseCostTypeValidation:
    """Expense cost_type validation tests - only 'fixed' or 'variable' allowed"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Get authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Authentication failed")
        return session
    
    def test_create_expense_with_fixed_cost_type(self, auth_session):
        """POST /api/expenses - Create expense with cost_type='fixed'"""
        expense_data = {
            "category": "Groceries",
            "amount": 50.00,
            "description": "TEST_Fixed_Expense",
            "date": "2026-04-15",
            "cost_type": "fixed"
        }
        response = auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        assert response.status_code == 200, f"Create expense failed: {response.text}"
        data = response.json()
        assert data["cost_type"] == "fixed"
        print(f"Created expense with cost_type='fixed': {data['id']}")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/expenses/{data['id']}")
    
    def test_create_expense_with_variable_cost_type(self, auth_session):
        """POST /api/expenses - Create expense with cost_type='variable'"""
        expense_data = {
            "category": "Eat Out",
            "amount": 35.00,
            "description": "TEST_Variable_Expense",
            "date": "2026-04-16",
            "cost_type": "variable"
        }
        response = auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        assert response.status_code == 200, f"Create expense failed: {response.text}"
        data = response.json()
        assert data["cost_type"] == "variable"
        print(f"Created expense with cost_type='variable': {data['id']}")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/expenses/{data['id']}")
    
    def test_create_expense_rejects_unspecified(self, auth_session):
        """POST /api/expenses - Should reject cost_type='unspecified'"""
        expense_data = {
            "category": "Groceries",
            "amount": 25.00,
            "description": "TEST_Unspecified_Should_Fail",
            "date": "2026-04-17",
            "cost_type": "unspecified"
        }
        response = auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        assert response.status_code == 400, f"Expected 400 for unspecified cost_type, got {response.status_code}"
        print("Correctly rejected cost_type='unspecified' with 400 error")
    
    def test_create_expense_rejects_invalid_cost_type(self, auth_session):
        """POST /api/expenses - Should reject invalid cost_type values"""
        expense_data = {
            "category": "Groceries",
            "amount": 25.00,
            "description": "TEST_Invalid_Cost_Type",
            "date": "2026-04-17",
            "cost_type": "random_value"
        }
        response = auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        assert response.status_code == 400, f"Expected 400 for invalid cost_type, got {response.status_code}"
        print("Correctly rejected invalid cost_type with 400 error")
    
    def test_update_expense_with_valid_cost_type(self, auth_session):
        """PUT /api/expenses/{id} - Update expense with valid cost_type"""
        # Create expense first
        create_data = {
            "category": "Utilities",
            "amount": 100.00,
            "description": "TEST_Update_Cost_Type",
            "date": "2026-04-18",
            "cost_type": "fixed"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/expenses", json=create_data)
        assert create_response.status_code == 200
        expense_id = create_response.json()["id"]
        
        # Update with variable cost_type
        update_data = {
            "category": "Utilities",
            "amount": 120.00,
            "description": "TEST_Update_Cost_Type_Updated",
            "date": "2026-04-18",
            "cost_type": "variable"
        }
        update_response = auth_session.put(f"{BASE_URL}/api/expenses/{expense_id}", json=update_data)
        assert update_response.status_code == 200, f"Update expense failed: {update_response.text}"
        updated = update_response.json()
        assert updated["cost_type"] == "variable"
        print(f"Updated expense cost_type to 'variable': {expense_id}")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/expenses/{expense_id}")
    
    def test_update_expense_rejects_unspecified(self, auth_session):
        """PUT /api/expenses/{id} - Should reject cost_type='unspecified'"""
        # Create expense first
        create_data = {
            "category": "Groceries",
            "amount": 50.00,
            "description": "TEST_Update_Reject_Unspecified",
            "date": "2026-04-19",
            "cost_type": "fixed"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/expenses", json=create_data)
        assert create_response.status_code == 200
        expense_id = create_response.json()["id"]
        
        # Try to update with unspecified
        update_data = {
            "category": "Groceries",
            "amount": 55.00,
            "description": "TEST_Update_Reject_Unspecified",
            "date": "2026-04-19",
            "cost_type": "unspecified"
        }
        update_response = auth_session.put(f"{BASE_URL}/api/expenses/{expense_id}", json=update_data)
        assert update_response.status_code == 400, f"Expected 400 for unspecified cost_type, got {update_response.status_code}"
        print("Correctly rejected cost_type='unspecified' on update with 400 error")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/expenses/{expense_id}")


class TestDashboardBudgetWarnings:
    """Dashboard summary with budget warnings tests"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Get authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Authentication failed")
        return session
    
    def test_dashboard_summary_includes_budget_warnings(self, auth_session):
        """GET /api/dashboard/summary?month=4&year=2026 - Should include budget_warnings array"""
        response = auth_session.get(f"{BASE_URL}/api/dashboard/summary?month=4&year=2026")
        assert response.status_code == 200, f"Dashboard summary failed: {response.text}"
        data = response.json()
        
        # Check budget_warnings field exists
        assert "budget_warnings" in data, "budget_warnings field missing from dashboard summary"
        assert isinstance(data["budget_warnings"], list)
        print(f"Dashboard summary includes budget_warnings: {len(data['budget_warnings'])} warnings")
        
        # If there are warnings, check structure
        for warning in data["budget_warnings"]:
            assert "category" in warning
            assert "limit" in warning
            assert "spent" in warning
            assert "remaining" in warning
            assert "percentage" in warning
            assert "status" in warning
            assert warning["status"] in ["ok", "warning", "exceeded"]
            print(f"  - {warning['category']}: ${warning['spent']:.2f}/${warning['limit']:.2f} ({warning['percentage']}%) - {warning['status']}")
    
    def test_budget_warning_status_ok(self, auth_session):
        """Test budget warning status 'ok' when spending < 80%"""
        # Set a high limit
        limit_data = {
            "category": "Utilities",
            "monthly_limit": 1000.00,
            "month": TEST_MONTH
        }
        auth_session.post(f"{BASE_URL}/api/budget-limits", json=limit_data)
        
        # Create a small expense
        expense_data = {
            "category": "Utilities",
            "amount": 50.00,
            "description": "TEST_Small_Utility_Bill",
            "date": "2026-04-10",
            "cost_type": "fixed"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        expense_id = create_response.json()["id"] if create_response.status_code == 200 else None
        
        # Check dashboard
        response = auth_session.get(f"{BASE_URL}/api/dashboard/summary?month=4&year=2026")
        data = response.json()
        
        utilities_warning = next((w for w in data["budget_warnings"] if w["category"] == "Utilities"), None)
        if utilities_warning:
            # 50/1000 = 5% should be 'ok'
            assert utilities_warning["status"] == "ok", f"Expected 'ok' status, got {utilities_warning['status']}"
            print(f"Utilities warning status is 'ok' at {utilities_warning['percentage']}%")
        
        # Cleanup
        if expense_id:
            auth_session.delete(f"{BASE_URL}/api/expenses/{expense_id}")
        encoded_category = quote("Utilities", safe='')
        auth_session.delete(f"{BASE_URL}/api/budget-limits/{encoded_category}/{TEST_MONTH}")


class TestTier2SpendingAnalysis:
    """Tier 2 spending analysis - Fixed/Variable only (no Unspecified)"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Get authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip("Authentication failed")
        return session
    
    def test_spending_analysis_cost_breakdown(self, auth_session):
        """GET /api/tier2/spending-analysis - Should return fixed/variable breakdown"""
        response = auth_session.get(f"{BASE_URL}/api/tier2/spending-analysis")
        assert response.status_code == 200, f"Spending analysis failed: {response.text}"
        data = response.json()
        
        assert "cost_breakdown" in data
        assert "fixed" in data["cost_breakdown"]
        assert "variable" in data["cost_breakdown"]
        print(f"Cost breakdown: Fixed=${data['cost_breakdown']['fixed']}, Variable=${data['cost_breakdown']['variable']}")


# Cleanup fixture
@pytest.fixture(scope="session", autouse=True)
def cleanup_test_data():
    """Cleanup TEST_ prefixed data after all tests"""
    yield
    # Cleanup after tests
    session = requests.Session()
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    if response.status_code == 200:
        # Get and delete test expenses
        expenses = session.get(f"{BASE_URL}/api/expenses").json()
        for expense in expenses:
            if expense.get("description", "").startswith("TEST_"):
                session.delete(f"{BASE_URL}/api/expenses/{expense['id']}")
        
        # Clean up test budget limits
        limits = session.get(f"{BASE_URL}/api/budget-limits?month={TEST_MONTH}").json()
        for limit in limits:
            encoded_category = quote(limit["category"], safe='')
            session.delete(f"{BASE_URL}/api/budget-limits/{encoded_category}/{TEST_MONTH}")
        
        print("Cleaned up test data")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
