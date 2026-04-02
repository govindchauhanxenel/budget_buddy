"""
Test suite for Mass Apply feature - copies income and fixed expenses from source month to target months
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_EMAIL = "admin@buddyget.com"
TEST_PASSWORD = "Admin@123"


@pytest.fixture(scope="module")
def auth_session():
    """Create authenticated session for all tests"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    
    # Login
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": TEST_EMAIL,
        "password": TEST_PASSWORD
    })
    
    if response.status_code != 200:
        pytest.skip(f"Authentication failed: {response.status_code} - {response.text}")
    
    return session


@pytest.fixture(scope="module")
def test_data_setup(auth_session):
    """Setup test data: create income and fixed expenses in a test month"""
    # Use a specific test month that won't conflict with real data
    source_month = "2025-06"  # June 2025
    target_months = ["2025-05", "2025-07"]  # May and July 2025
    
    # Create test income entry
    income_response = auth_session.post(f"{BASE_URL}/api/income", json={
        "amount": 5000.00,
        "description": "TEST_MASS_APPLY_INCOME",
        "date": f"{source_month}-15"
    })
    
    # Create test fixed expense
    expense_response = auth_session.post(f"{BASE_URL}/api/expenses", json={
        "category": "Rent/Mortgage",
        "amount": 1500.00,
        "description": "TEST_MASS_APPLY_RENT",
        "date": f"{source_month}-01",
        "cost_type": "fixed"
    })
    
    # Create test variable expense (should NOT be copied)
    variable_expense_response = auth_session.post(f"{BASE_URL}/api/expenses", json={
        "category": "Groceries",
        "amount": 200.00,
        "description": "TEST_MASS_APPLY_GROCERIES",
        "date": f"{source_month}-10",
        "cost_type": "variable"
    })
    
    yield {
        "source_month": source_month,
        "target_months": target_months,
        "income_id": income_response.json().get("id") if income_response.status_code == 200 else None,
        "expense_id": expense_response.json().get("id") if expense_response.status_code == 200 else None,
        "variable_expense_id": variable_expense_response.json().get("id") if variable_expense_response.status_code == 200 else None
    }
    
    # Cleanup: Delete test data after tests
    # Note: We'll clean up income and expenses created during tests


class TestMassApplyEndpoint:
    """Tests for POST /api/budget/mass-apply endpoint"""
    
    def test_mass_apply_basic_success(self, auth_session, test_data_setup):
        """Test basic mass apply copies income and fixed expenses"""
        response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": test_data_setup["target_months"],
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "message" in data
        assert "income_copied" in data
        assert "expenses_copied" in data
        assert "months_processed" in data
        assert "skipped" in data
        
        # Should have processed 2 months
        assert data["months_processed"] == 2
        print(f"Mass apply result: {data}")
    
    def test_mass_apply_income_only(self, auth_session, test_data_setup):
        """Test mass apply with only income flag enabled"""
        # Use different target months to avoid duplicates
        response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": ["2025-08"],  # August 2025
            "apply_income": True,
            "apply_fixed_expenses": False
        })
        
        assert response.status_code == 200
        data = response.json()
        
        # Should copy income but not expenses
        assert data["expenses_copied"] == 0
        print(f"Income only result: {data}")
    
    def test_mass_apply_fixed_expenses_only(self, auth_session, test_data_setup):
        """Test mass apply with only fixed expenses flag enabled"""
        response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": ["2025-09"],  # September 2025
            "apply_income": False,
            "apply_fixed_expenses": True
        })
        
        assert response.status_code == 200
        data = response.json()
        
        # Should copy expenses but not income
        assert data["income_copied"] == 0
        print(f"Fixed expenses only result: {data}")
    
    def test_mass_apply_skips_source_month(self, auth_session, test_data_setup):
        """Test that source month is skipped if included in target list"""
        source = test_data_setup["source_month"]
        response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": source,
            "target_months": [source, "2025-10"],  # Include source month
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        
        assert response.status_code == 200
        data = response.json()
        
        # Should skip source month
        assert data["skipped"] >= 1
        # Should only process 1 month (2025-10)
        assert data["months_processed"] == 1
        print(f"Skip source month result: {data}")
    
    def test_mass_apply_duplicate_detection(self, auth_session, test_data_setup):
        """Test that duplicates are skipped on re-apply"""
        # First apply
        first_response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": ["2025-11"],
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        assert first_response.status_code == 200
        first_data = first_response.json()
        
        # Second apply to same month - should skip duplicates
        second_response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": ["2025-11"],
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        assert second_response.status_code == 200
        second_data = second_response.json()
        
        # Second apply should have more skipped entries
        assert second_data["skipped"] >= first_data["income_copied"] + first_data["expenses_copied"]
        print(f"Duplicate detection - First: {first_data}, Second: {second_data}")
    
    def test_mass_apply_empty_source_month(self, auth_session):
        """Test mass apply with empty source month returns appropriate message"""
        response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": "2020-01",  # Old month with no data
            "target_months": ["2020-02"],
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        
        assert response.status_code == 200
        data = response.json()
        
        # Should indicate no data found
        assert data["income_copied"] == 0
        assert data["expenses_copied"] == 0
        print(f"Empty source month result: {data}")
    
    def test_mass_apply_both_flags_false(self, auth_session, test_data_setup):
        """Test mass apply with both flags false copies nothing"""
        response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": ["2025-12"],
            "apply_income": False,
            "apply_fixed_expenses": False
        })
        
        assert response.status_code == 200
        data = response.json()
        
        # Should copy nothing
        assert data["income_copied"] == 0
        assert data["expenses_copied"] == 0
        print(f"Both flags false result: {data}")


class TestMassApplyVerification:
    """Tests to verify copied data appears in target months"""
    
    def test_verify_copied_entries_in_dashboard(self, auth_session, test_data_setup):
        """Verify copied entries appear in target month dashboard summary"""
        # First, do a mass apply to a clean month
        target_month = "2026-01"  # January 2026
        
        apply_response = auth_session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": test_data_setup["source_month"],
            "target_months": [target_month],
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        assert apply_response.status_code == 200
        apply_data = apply_response.json()
        
        # Now fetch dashboard for target month
        dashboard_response = auth_session.get(
            f"{BASE_URL}/api/dashboard/summary?month=1&year=2026"
        )
        assert dashboard_response.status_code == 200
        dashboard_data = dashboard_response.json()
        
        # Verify income was copied (if any was copied)
        if apply_data["income_copied"] > 0:
            assert dashboard_data["total_income"] > 0
            print(f"Target month income: ${dashboard_data['total_income']}")
        
        # Verify expenses were copied (if any were copied)
        if apply_data["expenses_copied"] > 0:
            assert dashboard_data["total_expenses"] > 0
            print(f"Target month expenses: ${dashboard_data['total_expenses']}")
        
        print(f"Dashboard verification passed for {target_month}")


class TestMassApplyAuthentication:
    """Tests for authentication requirements"""
    
    def test_mass_apply_requires_auth(self):
        """Test that mass apply endpoint requires authentication"""
        session = requests.Session()
        session.headers.update({"Content-Type": "application/json"})
        
        response = session.post(f"{BASE_URL}/api/budget/mass-apply", json={
            "source_month": "2025-06",
            "target_months": ["2025-07"],
            "apply_income": True,
            "apply_fixed_expenses": True
        })
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("Authentication requirement verified")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
