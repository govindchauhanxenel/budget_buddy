"""
Test suite for Savings Goals CRUD operations
Tests: PUT /api/tier3/goals/{id} and DELETE /api/tier3/goals/{id}
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestGoalsCRUD:
    """Test Savings Goals edit and delete functionality"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login and get session for authenticated requests"""
        self.session = requests.Session()
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "admin@buddyget.com", "password": "Admin@123"}
        )
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        self.user = login_response.json()
        yield
        self.session.close()
    
    def test_get_existing_goals(self):
        """GET /api/tier3/goals - should return list of goals"""
        response = self.session.get(f"{BASE_URL}/api/tier3/goals")
        assert response.status_code == 200
        goals = response.json()
        assert isinstance(goals, list)
        print(f"Found {len(goals)} existing goals")
        if goals:
            print(f"First goal: {goals[0]}")
        return goals
    
    def test_create_goal_for_testing(self):
        """POST /api/tier3/goals - create a test goal"""
        goal_data = {
            "goal_type": "travel",
            "custom_name": "TEST_Goal_For_Edit_Delete",
            "target_amount": 1500.00,
            "timeframe_months": 6,
            "current_saved": 100.00
        }
        response = self.session.post(f"{BASE_URL}/api/tier3/goals", json=goal_data)
        assert response.status_code == 200
        created_goal = response.json()
        assert created_goal["custom_name"] == "TEST_Goal_For_Edit_Delete"
        assert created_goal["target_amount"] == 1500.00
        assert "id" in created_goal
        print(f"Created test goal with id: {created_goal['id']}")
        return created_goal
    
    def test_update_goal_success(self):
        """PUT /api/tier3/goals/{id} - update an existing goal"""
        # First create a goal to update
        goal_data = {
            "goal_type": "travel",
            "custom_name": "TEST_Update_Goal",
            "target_amount": 2000.00,
            "timeframe_months": 8,
            "current_saved": 200.00
        }
        create_response = self.session.post(f"{BASE_URL}/api/tier3/goals", json=goal_data)
        assert create_response.status_code == 200
        created_goal = create_response.json()
        goal_id = created_goal["id"]
        
        # Now update the goal
        update_data = {
            "goal_type": "home",
            "custom_name": "TEST_Updated_Goal_Name",
            "target_amount": 3000.00,
            "timeframe_months": 12,
            "current_saved": 500.00
        }
        update_response = self.session.put(f"{BASE_URL}/api/tier3/goals/{goal_id}", json=update_data)
        assert update_response.status_code == 200, f"Update failed: {update_response.text}"
        
        updated_goal = update_response.json()
        assert updated_goal["custom_name"] == "TEST_Updated_Goal_Name"
        assert updated_goal["target_amount"] == 3000.00
        assert updated_goal["timeframe_months"] == 12
        assert updated_goal["goal_type"] == "home"
        print(f"Successfully updated goal {goal_id}")
        
        # Verify with GET
        get_response = self.session.get(f"{BASE_URL}/api/tier3/goals")
        assert get_response.status_code == 200
        goals = get_response.json()
        updated_in_list = next((g for g in goals if g["id"] == goal_id), None)
        assert updated_in_list is not None
        assert updated_in_list["custom_name"] == "TEST_Updated_Goal_Name"
        print("Verified update persisted in database")
        
        # Cleanup - delete the test goal
        self.session.delete(f"{BASE_URL}/api/tier3/goals/{goal_id}")
        return updated_goal
    
    def test_update_goal_not_found(self):
        """PUT /api/tier3/goals/{id} - should return 404 for non-existent goal"""
        update_data = {
            "goal_type": "travel",
            "custom_name": "Non-existent",
            "target_amount": 1000.00,
            "timeframe_months": 6,
            "current_saved": 0
        }
        response = self.session.put(f"{BASE_URL}/api/tier3/goals/non-existent-id-12345", json=update_data)
        assert response.status_code == 404
        print("Correctly returned 404 for non-existent goal")
    
    def test_delete_goal_success(self):
        """DELETE /api/tier3/goals/{id} - delete an existing goal"""
        # First create a goal to delete
        goal_data = {
            "goal_type": "education",
            "custom_name": "TEST_Delete_Goal",
            "target_amount": 1000.00,
            "timeframe_months": 4,
            "current_saved": 50.00
        }
        create_response = self.session.post(f"{BASE_URL}/api/tier3/goals", json=goal_data)
        assert create_response.status_code == 200
        created_goal = create_response.json()
        goal_id = created_goal["id"]
        print(f"Created goal {goal_id} for deletion test")
        
        # Delete the goal
        delete_response = self.session.delete(f"{BASE_URL}/api/tier3/goals/{goal_id}")
        assert delete_response.status_code == 200, f"Delete failed: {delete_response.text}"
        delete_data = delete_response.json()
        assert delete_data["message"] == "Goal deleted"
        print(f"Successfully deleted goal {goal_id}")
        
        # Verify deletion with GET
        get_response = self.session.get(f"{BASE_URL}/api/tier3/goals")
        assert get_response.status_code == 200
        goals = get_response.json()
        deleted_goal = next((g for g in goals if g["id"] == goal_id), None)
        assert deleted_goal is None, "Goal should not exist after deletion"
        print("Verified goal no longer exists in database")
    
    def test_delete_goal_not_found(self):
        """DELETE /api/tier3/goals/{id} - should return 404 for non-existent goal"""
        response = self.session.delete(f"{BASE_URL}/api/tier3/goals/non-existent-id-67890")
        assert response.status_code == 404
        print("Correctly returned 404 for non-existent goal deletion")
    
    def test_cleanup_test_goals(self):
        """Cleanup any TEST_ prefixed goals created during testing"""
        get_response = self.session.get(f"{BASE_URL}/api/tier3/goals")
        if get_response.status_code == 200:
            goals = get_response.json()
            test_goals = [g for g in goals if g.get("custom_name", "").startswith("TEST_")]
            for goal in test_goals:
                self.session.delete(f"{BASE_URL}/api/tier3/goals/{goal['id']}")
                print(f"Cleaned up test goal: {goal['custom_name']}")


class TestExistingFeatures:
    """Verify existing features still work"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login and get session"""
        self.session = requests.Session()
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "admin@buddyget.com", "password": "Admin@123"}
        )
        assert login_response.status_code == 200
        yield
        self.session.close()
    
    def test_login_works(self):
        """Verify login still works"""
        response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "admin@buddyget.com", "password": "Admin@123"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "email" in data
        print("Login working correctly")
    
    def test_dashboard_summary(self):
        """GET /api/dashboard/summary - should return summary data"""
        response = self.session.get(f"{BASE_URL}/api/dashboard/summary")
        assert response.status_code == 200
        data = response.json()
        assert "total_income" in data
        assert "total_expenses" in data
        print(f"Dashboard summary: Income=${data['total_income']}, Expenses=${data['total_expenses']}")
    
    def test_income_list(self):
        """GET /api/income - should return income list"""
        response = self.session.get(f"{BASE_URL}/api/income")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} income entries")
    
    def test_expenses_list(self):
        """GET /api/expenses - should return expenses list"""
        response = self.session.get(f"{BASE_URL}/api/expenses")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} expense entries")
    
    def test_budget_limits(self):
        """GET /api/budget-limits - should return budget limits"""
        response = self.session.get(f"{BASE_URL}/api/budget-limits")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} budget limits")
    
    def test_recurring_expenses(self):
        """GET /api/recurring-expenses - should return recurring expenses"""
        response = self.session.get(f"{BASE_URL}/api/recurring-expenses")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} recurring expenses")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
