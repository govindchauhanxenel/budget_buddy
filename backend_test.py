#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class BuddyGetAPITester:
    def __init__(self, base_url="https://budget-buddy-4934.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session = requests.Session()
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.admin_user = None
        self.test_user = None
        
    def log_test(self, name, success, details=""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
            self.failed_tests.append({"test": name, "error": details})
    
    def make_request(self, method, endpoint, data=None, expected_status=200):
        """Make API request and return response"""
        url = f"{self.api_url}/{endpoint}"
        try:
            if method == 'GET':
                response = self.session.get(url)
            elif method == 'POST':
                response = self.session.post(url, json=data)
            elif method == 'PATCH':
                response = self.session.patch(url, json=data)
            elif method == 'DELETE':
                response = self.session.delete(url)
            
            success = response.status_code == expected_status
            return success, response
        except Exception as e:
            return False, str(e)
    
    def test_api_health(self):
        """Test API health endpoint"""
        success, response = self.make_request('GET', '')
        if success:
            try:
                data = response.json()
                success = "BuddyGet API is running" in data.get("message", "")
                self.log_test("API Health Check", success, "" if success else f"Unexpected response: {data}")
            except:
                self.log_test("API Health Check", False, "Invalid JSON response")
        else:
            self.log_test("API Health Check", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_admin_login(self):
        """Test admin login"""
        login_data = {
            "email": "admin@buddyget.com",
            "password": "Admin@123"
        }
        success, response = self.make_request('POST', 'auth/login', login_data)
        if success:
            try:
                data = response.json()
                if data.get("email") == "admin@buddyget.com" and data.get("role") == "admin":
                    self.admin_user = data
                    self.log_test("Admin Login", True)
                else:
                    self.log_test("Admin Login", False, f"Invalid admin data: {data}")
            except:
                self.log_test("Admin Login", False, "Invalid JSON response")
        else:
            self.log_test("Admin Login", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_user_registration(self):
        """Test user registration"""
        timestamp = datetime.now().strftime("%H%M%S")
        register_data = {
            "email": f"test{timestamp}@buddyget.com",
            "password": "Test@123",
            "first_name": "Test",
            "last_name": "User"
        }
        success, response = self.make_request('POST', 'auth/register', register_data, 200)
        if success:
            try:
                data = response.json()
                if data.get("email") == register_data["email"]:
                    self.test_user = data
                    self.test_user["password"] = register_data["password"]  # Store for later login
                    self.log_test("User Registration", True)
                else:
                    self.log_test("User Registration", False, f"Invalid user data: {data}")
            except:
                self.log_test("User Registration", False, "Invalid JSON response")
        else:
            self.log_test("User Registration", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_user_login(self):
        """Test user login"""
        if not self.test_user:
            self.log_test("User Login", False, "No test user available")
            return
            
        login_data = {
            "email": self.test_user["email"],
            "password": self.test_user["password"]
        }
        success, response = self.make_request('POST', 'auth/login', login_data)
        if success:
            try:
                data = response.json()
                if data.get("email") == self.test_user["email"]:
                    self.test_user.update(data)
                    self.log_test("User Login", True)
                else:
                    self.log_test("User Login", False, f"Invalid login data: {data}")
            except:
                self.log_test("User Login", False, "Invalid JSON response")
        else:
            self.log_test("User Login", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_auth_me(self):
        """Test get current user"""
        success, response = self.make_request('GET', 'auth/me')
        if success:
            try:
                data = response.json()
                if data.get("email"):
                    self.log_test("Get Current User", True)
                else:
                    self.log_test("Get Current User", False, f"Invalid user data: {data}")
            except:
                self.log_test("Get Current User", False, "Invalid JSON response")
        else:
            self.log_test("Get Current User", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_profile_update(self):
        """Test profile update"""
        profile_data = {
            "first_name": "Updated",
            "last_name": "Name",
            "phone": "+1234567890"
        }
        success, response = self.make_request('PATCH', 'auth/profile', profile_data)
        if success:
            try:
                data = response.json()
                if data.get("first_name") == "Updated" and data.get("phone") == "+1234567890":
                    self.log_test("Profile Update", True)
                else:
                    self.log_test("Profile Update", False, f"Profile not updated correctly: {data}")
            except:
                self.log_test("Profile Update", False, "Invalid JSON response")
        else:
            self.log_test("Profile Update", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_expense_categories(self):
        """Test get expense categories"""
        success, response = self.make_request('GET', 'expenses/categories')
        if success:
            try:
                data = response.json()
                if isinstance(data, dict) and "Groceries" in data and "Utilities" in data:
                    self.log_test("Get Expense Categories", True)
                else:
                    self.log_test("Get Expense Categories", False, f"Invalid categories: {data}")
            except:
                self.log_test("Get Expense Categories", False, "Invalid JSON response")
        else:
            self.log_test("Get Expense Categories", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_income_crud(self):
        """Test income CRUD operations"""
        # Create income
        income_data = {
            "amount": 1000.50,
            "description": "Test Salary",
            "date": "01:15:2026"
        }
        success, response = self.make_request('POST', 'income', income_data, 200)
        income_id = None
        
        if success:
            try:
                data = response.json()
                if data.get("amount") == 1000.50 and data.get("description") == "Test Salary":
                    income_id = data.get("id")
                    self.log_test("Create Income", True)
                else:
                    self.log_test("Create Income", False, f"Invalid income data: {data}")
            except:
                self.log_test("Create Income", False, "Invalid JSON response")
        else:
            self.log_test("Create Income", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
        
        # Get income list
        success, response = self.make_request('GET', 'income')
        if success:
            try:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    self.log_test("Get Income List", True)
                else:
                    self.log_test("Get Income List", False, f"Invalid income list: {data}")
            except:
                self.log_test("Get Income List", False, "Invalid JSON response")
        else:
            self.log_test("Get Income List", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
        
        # Delete income
        if income_id:
            success, response = self.make_request('DELETE', f'income/{income_id}')
            if success:
                self.log_test("Delete Income", True)
            else:
                self.log_test("Delete Income", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_expense_crud(self):
        """Test expense CRUD operations"""
        # Create expense
        expense_data = {
            "category": "Groceries",
            "amount": 75.25,
            "description": "Weekly shopping",
            "date": "01:15:2026"
        }
        success, response = self.make_request('POST', 'expenses', expense_data, 200)
        expense_id = None
        
        if success:
            try:
                data = response.json()
                if data.get("amount") == 75.25 and data.get("category") == "Groceries":
                    expense_id = data.get("id")
                    self.log_test("Create Expense", True)
                else:
                    self.log_test("Create Expense", False, f"Invalid expense data: {data}")
            except:
                self.log_test("Create Expense", False, "Invalid JSON response")
        else:
            self.log_test("Create Expense", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
        
        # Get expense list
        success, response = self.make_request('GET', 'expenses')
        if success:
            try:
                data = response.json()
                if isinstance(data, list) and len(data) > 0:
                    self.log_test("Get Expense List", True)
                else:
                    self.log_test("Get Expense List", False, f"Invalid expense list: {data}")
            except:
                self.log_test("Get Expense List", False, "Invalid JSON response")
        else:
            self.log_test("Get Expense List", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
        
        # Delete expense
        if expense_id:
            success, response = self.make_request('DELETE', f'expenses/{expense_id}')
            if success:
                self.log_test("Delete Expense", True)
            else:
                self.log_test("Delete Expense", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_dashboard_summary(self):
        """Test dashboard summary"""
        success, response = self.make_request('GET', 'dashboard/summary')
        if success:
            try:
                data = response.json()
                required_fields = ["total_income", "total_expenses", "balance", "recent_income", "recent_expenses", "expense_by_category"]
                if all(field in data for field in required_fields):
                    self.log_test("Dashboard Summary", True)
                else:
                    missing = [f for f in required_fields if f not in data]
                    self.log_test("Dashboard Summary", False, f"Missing fields: {missing}")
            except:
                self.log_test("Dashboard Summary", False, "Invalid JSON response")
        else:
            self.log_test("Dashboard Summary", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_payment_checkout(self):
        """Test payment checkout creation"""
        checkout_data = {
            "origin_url": "https://budget-buddy-4934.preview.emergentagent.com"
        }
        success, response = self.make_request('POST', 'payments/checkout', checkout_data)
        if success:
            try:
                data = response.json()
                if data.get("url") and data.get("session_id"):
                    self.log_test("Payment Checkout", True)
                else:
                    self.log_test("Payment Checkout", False, f"Invalid checkout data: {data}")
            except:
                self.log_test("Payment Checkout", False, "Invalid JSON response")
        else:
            self.log_test("Payment Checkout", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def test_logout(self):
        """Test logout"""
        success, response = self.make_request('POST', 'auth/logout', {})
        if success:
            try:
                data = response.json()
                if "Logged out successfully" in data.get("message", ""):
                    self.log_test("Logout", True)
                else:
                    self.log_test("Logout", False, f"Invalid logout response: {data}")
            except:
                self.log_test("Logout", False, "Invalid JSON response")
        else:
            self.log_test("Logout", False, f"Status: {response.status_code if hasattr(response, 'status_code') else response}")
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting BuddyGet Backend API Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 50)
        
        # Basic API tests
        self.test_api_health()
        
        # Authentication tests
        self.test_admin_login()
        self.test_user_registration()
        self.test_user_login()
        self.test_auth_me()
        self.test_profile_update()
        
        # Budget functionality tests
        self.test_expense_categories()
        self.test_income_crud()
        self.test_expense_crud()
        self.test_dashboard_summary()
        
        # Payment tests
        self.test_payment_checkout()
        
        # Cleanup
        self.test_logout()
        
        # Print summary
        print("=" * 50)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['error']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = BuddyGetAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())