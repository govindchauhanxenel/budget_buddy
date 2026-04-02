"""
Backend API Tests for Budget Fast - New Features
Tests: PUT income/expenses, Dashboard month filtering, CRUD operations
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@buddyget.com"
ADMIN_PASSWORD = "Admin@123"

class TestAuthAndSetup:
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
        # Login returns user data directly (not wrapped in "user" key)
        assert "email" in data
        assert data["email"] == ADMIN_EMAIL
        print(f"Logged in as: {data['email']}, tier: {data.get('subscription_tier')}")


class TestIncomeEndpoints:
    """Income CRUD tests including new PUT endpoint"""
    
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
    
    def test_create_income(self, auth_session):
        """Create a new income entry"""
        income_data = {
            "amount": 1500.00,
            "description": "TEST_Salary_January",
            "date": "2026-01-15"
        }
        response = auth_session.post(f"{BASE_URL}/api/income", json=income_data)
        assert response.status_code == 200, f"Create income failed: {response.text}"
        data = response.json()
        assert "id" in data
        assert data["amount"] == 1500.00
        assert data["description"] == "TEST_Salary_January"
        print(f"Created income: {data['id']}")
        return data["id"]
    
    def test_get_income_list(self, auth_session):
        """Get all income entries"""
        response = auth_session.get(f"{BASE_URL}/api/income")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} income entries")
        return data
    
    def test_update_income_put(self, auth_session):
        """Test PUT /api/income/{id} - Update income entry"""
        # First create an income to update
        create_data = {
            "amount": 2000.00,
            "description": "TEST_Income_To_Update",
            "date": "2026-01-20"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/income", json=create_data)
        assert create_response.status_code == 200
        income_id = create_response.json()["id"]
        
        # Now update it
        update_data = {
            "amount": 2500.00,
            "description": "TEST_Income_Updated",
            "date": "2026-01-21"
        }
        update_response = auth_session.put(f"{BASE_URL}/api/income/{income_id}", json=update_data)
        assert update_response.status_code == 200, f"Update income failed: {update_response.text}"
        updated = update_response.json()
        assert updated["amount"] == 2500.00
        assert updated["description"] == "TEST_Income_Updated"
        assert updated["date"] == "2026-01-21"
        print(f"Updated income {income_id}: amount={updated['amount']}, desc={updated['description']}")
        
        # Verify by GET
        get_response = auth_session.get(f"{BASE_URL}/api/income")
        assert get_response.status_code == 200
        incomes = get_response.json()
        found = next((i for i in incomes if i["id"] == income_id), None)
        assert found is not None
        assert found["amount"] == 2500.00
        print("Verified update persisted in database")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/income/{income_id}")
    
    def test_update_income_not_found(self, auth_session):
        """Test PUT /api/income/{id} with non-existent ID"""
        fake_id = str(uuid.uuid4())
        update_data = {
            "amount": 100.00,
            "description": "Should fail",
            "date": "2026-01-01"
        }
        response = auth_session.put(f"{BASE_URL}/api/income/{fake_id}", json=update_data)
        assert response.status_code == 404
        print("Correctly returned 404 for non-existent income")
    
    def test_delete_income(self, auth_session):
        """Test DELETE /api/income/{id}"""
        # Create income to delete
        create_data = {
            "amount": 500.00,
            "description": "TEST_Income_To_Delete",
            "date": "2026-01-10"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/income", json=create_data)
        income_id = create_response.json()["id"]
        
        # Delete it
        delete_response = auth_session.delete(f"{BASE_URL}/api/income/{income_id}")
        assert delete_response.status_code == 200
        
        # Verify deleted
        get_response = auth_session.get(f"{BASE_URL}/api/income")
        incomes = get_response.json()
        found = next((i for i in incomes if i["id"] == income_id), None)
        assert found is None
        print(f"Successfully deleted income {income_id}")


class TestExpenseEndpoints:
    """Expense CRUD tests including new PUT endpoint"""
    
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
    
    def test_get_expense_categories(self, auth_session):
        """Get expense categories"""
        response = auth_session.get(f"{BASE_URL}/api/expenses/categories")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, dict)
        assert len(data) > 0
        print(f"Found {len(data)} expense categories")
        return data
    
    def test_create_expense(self, auth_session):
        """Create a new expense entry"""
        expense_data = {
            "category": "Groceries",
            "subcategory": "",
            "amount": 150.00,
            "description": "TEST_Grocery_Shopping",
            "date": "2026-01-15"
        }
        response = auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        assert response.status_code == 200, f"Create expense failed: {response.text}"
        data = response.json()
        assert "id" in data
        assert data["amount"] == 150.00
        assert data["category"] == "Groceries"
        print(f"Created expense: {data['id']}")
    
    def test_update_expense_put(self, auth_session):
        """Test PUT /api/expenses/{id} - Update expense entry"""
        # First create an expense to update
        create_data = {
            "category": "Utilities",
            "subcategory": "Gas",
            "amount": 50.00,
            "description": "TEST_Expense_To_Update",
            "date": "2026-01-20"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/expenses", json=create_data)
        assert create_response.status_code == 200, f"Create expense failed: {create_response.text}"
        expense_id = create_response.json()["id"]
        
        # Now update it
        update_data = {
            "category": "Utilities",
            "subcategory": "Electricity",
            "amount": 75.00,
            "description": "TEST_Expense_Updated",
            "date": "2026-01-21"
        }
        update_response = auth_session.put(f"{BASE_URL}/api/expenses/{expense_id}", json=update_data)
        assert update_response.status_code == 200, f"Update expense failed: {update_response.text}"
        updated = update_response.json()
        assert updated["amount"] == 75.00
        assert updated["description"] == "TEST_Expense_Updated"
        assert updated["subcategory"] == "Electricity"
        print(f"Updated expense {expense_id}: amount={updated['amount']}, desc={updated['description']}")
        
        # Verify by GET
        get_response = auth_session.get(f"{BASE_URL}/api/expenses")
        assert get_response.status_code == 200
        expenses = get_response.json()
        found = next((e for e in expenses if e["id"] == expense_id), None)
        assert found is not None
        assert found["amount"] == 75.00
        print("Verified update persisted in database")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/expenses/{expense_id}")
    
    def test_update_expense_invalid_category(self, auth_session):
        """Test PUT /api/expenses/{id} with invalid category"""
        # Create expense first
        create_data = {
            "category": "Groceries",
            "subcategory": "",
            "amount": 30.00,
            "description": "TEST_Invalid_Category_Test",
            "date": "2026-01-15"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/expenses", json=create_data)
        assert create_response.status_code == 200, f"Create expense failed: {create_response.text}"
        expense_id = create_response.json()["id"]
        
        # Try to update with invalid category
        update_data = {
            "category": "Invalid_Category_XYZ",
            "subcategory": "",
            "amount": 40.00,
            "description": "Should fail",
            "date": "2026-01-16"
        }
        update_response = auth_session.put(f"{BASE_URL}/api/expenses/{expense_id}", json=update_data)
        assert update_response.status_code == 400
        print("Correctly returned 400 for invalid category")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/expenses/{expense_id}")
    
    def test_update_expense_not_found(self, auth_session):
        """Test PUT /api/expenses/{id} with non-existent ID"""
        fake_id = str(uuid.uuid4())
        update_data = {
            "category": "Groceries",
            "subcategory": "",
            "amount": 100.00,
            "description": "Should fail",
            "date": "2026-01-01"
        }
        response = auth_session.put(f"{BASE_URL}/api/expenses/{fake_id}", json=update_data)
        assert response.status_code == 404
        print("Correctly returned 404 for non-existent expense")
    
    def test_delete_expense(self, auth_session):
        """Test DELETE /api/expenses/{id}"""
        # Create expense to delete
        create_data = {
            "category": "Subscriptions",
            "subcategory": "",
            "amount": 25.00,
            "description": "TEST_Expense_To_Delete",
            "date": "2026-01-10"
        }
        create_response = auth_session.post(f"{BASE_URL}/api/expenses", json=create_data)
        assert create_response.status_code == 200, f"Create expense failed: {create_response.text}"
        expense_id = create_response.json()["id"]
        
        # Delete it
        delete_response = auth_session.delete(f"{BASE_URL}/api/expenses/{expense_id}")
        assert delete_response.status_code == 200
        
        # Verify deleted
        get_response = auth_session.get(f"{BASE_URL}/api/expenses")
        expenses = get_response.json()
        found = next((e for e in expenses if e["id"] == expense_id), None)
        assert found is None
        print(f"Successfully deleted expense {expense_id}")


class TestDashboardSummary:
    """Dashboard summary tests including month/year filtering"""
    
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
    
    def test_dashboard_summary_all_time(self, auth_session):
        """Test GET /api/dashboard/summary without filters (all time)"""
        response = auth_session.get(f"{BASE_URL}/api/dashboard/summary")
        assert response.status_code == 200
        data = response.json()
        assert "total_income" in data
        assert "total_expenses" in data
        assert "balance" in data
        assert "recent_income" in data
        assert "recent_expenses" in data
        print(f"All-time summary: income=${data['total_income']}, expenses=${data['total_expenses']}, balance=${data['balance']}")
    
    def test_dashboard_summary_with_month_filter(self, auth_session):
        """Test GET /api/dashboard/summary?month=1&year=2026"""
        # First create some data for January 2026
        income_data = {
            "amount": 3000.00,
            "description": "TEST_January_Income",
            "date": "2026-01-15"
        }
        auth_session.post(f"{BASE_URL}/api/income", json=income_data)
        
        expense_data = {
            "category": "Groceries",
            "subcategory": "",
            "amount": 200.00,
            "description": "TEST_January_Expense",
            "date": "2026-01-15"
        }
        auth_session.post(f"{BASE_URL}/api/expenses", json=expense_data)
        
        # Now test the filtered endpoint
        response = auth_session.get(f"{BASE_URL}/api/dashboard/summary?month=1&year=2026")
        assert response.status_code == 200, f"Month filter failed: {response.text}"
        data = response.json()
        assert "total_income" in data
        assert "total_expenses" in data
        assert "balance" in data
        print(f"January 2026 summary: income=${data['total_income']}, expenses=${data['total_expenses']}")
    
    def test_dashboard_summary_different_month(self, auth_session):
        """Test GET /api/dashboard/summary?month=4&year=2026 (April)"""
        response = auth_session.get(f"{BASE_URL}/api/dashboard/summary?month=4&year=2026")
        assert response.status_code == 200
        data = response.json()
        # April 2026 might have no data, which is fine
        assert "total_income" in data
        assert "total_expenses" in data
        print(f"April 2026 summary: income=${data['total_income']}, expenses=${data['total_expenses']}")
    
    def test_dashboard_summary_has_income_flag(self, auth_session):
        """Test that dashboard returns has_income flag"""
        response = auth_session.get(f"{BASE_URL}/api/dashboard/summary")
        assert response.status_code == 200
        data = response.json()
        assert "has_income" in data
        print(f"has_income flag: {data['has_income']}")


class TestTier3Endpoints:
    """Tier 3 Financial Forecasting endpoints"""
    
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
    
    def test_get_goals(self, auth_session):
        """Test GET /api/tier3/goals"""
        response = auth_session.get(f"{BASE_URL}/api/tier3/goals")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} goals")
    
    def test_get_current_spending(self, auth_session):
        """Test GET /api/tier3/current-spending"""
        response = auth_session.get(f"{BASE_URL}/api/tier3/current-spending")
        assert response.status_code == 200
        data = response.json()
        assert "total_income" in data
        assert "total_expenses" in data
        assert "category_breakdown" in data
        print(f"Current spending: income=${data['total_income']}, expenses=${data['total_expenses']}")


# Cleanup fixture to remove test data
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
        # Get and delete test income
        incomes = session.get(f"{BASE_URL}/api/income").json()
        for income in incomes:
            if income.get("description", "").startswith("TEST_"):
                session.delete(f"{BASE_URL}/api/income/{income['id']}")
        
        # Get and delete test expenses
        expenses = session.get(f"{BASE_URL}/api/expenses").json()
        for expense in expenses:
            if expense.get("description", "").startswith("TEST_"):
                session.delete(f"{BASE_URL}/api/expenses/{expense['id']}")
        
        print("Cleaned up test data")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
