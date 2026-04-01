import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, PlusCircle, TrendingUp, TrendingDown, LogOut, User, Crown, Trash2, Calendar, Star, Target, Printer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState({});
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    fetchCategories();
  }, []);

  const fetchData = async () => {
    try {
      const { data } = await axios.get(`${API}/dashboard/summary`, { withCredentials: true });
      setSummary(data);
    } catch (error) {
      console.error('Error fetching summary:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data } = await axios.get(`${API}/expenses/categories`, { withCredentials: true });
      setCategories(data);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handlePrint = () => {
    // Hide everything except the printable content
    const body = document.body;
    const originalContent = body.innerHTML;
    
    // Create printable content
    const printContent = document.getElementById('dashboard-print-content');
    if (!printContent) {
      alert('Print content not ready. Please wait a moment and try again.');
      return;
    }
    
    // Temporarily replace body content with print content
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>BuddyGet Dashboard - ${new Date().toLocaleDateString()}</title>
          <style>
            body { font-family: 'Manrope', sans-serif; margin: 20px; }
            h1 { color: #10B981; margin-bottom: 10px; }
            h2 { color: #374151; margin-top: 20px; }
            .summary-cards { display: flex; gap: 20px; margin: 20px 0; }
            .card { flex: 1; padding: 15px; border-radius: 8px; border-left: 4px solid; }
            .income-card { background: #DBEAFE; border-color: #10B981; }
            .expense-card { background: #FEE2E2; border-color: #EF4444; }
            .balance-card { background: #DBEAFE; border-color: #3B82F6; }
            .amount { font-size: 24px; font-weight: bold; margin: 10px 0; }
            .green { color: #10B981; }
            .red { color: #EF4444; }
            .blue { color: #3B82F6; }
            .transaction { padding: 10px; background: #F9FAFB; margin: 5px 0; border-radius: 4px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { padding: 10px; text-align: left; border-bottom: 1px solid #E5E7EB; }
            th { background: #F3F4F6; font-weight: 600; }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    
    // Wait for content to load then print
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];

  const chartData = summary?.expense_by_category ? Object.entries(summary.expense_by_category).map(([name, value]) => ({ name, value })) : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 no-print">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <DollarSign className="w-8 h-8 text-green-600" />
              <h1 className="text-2xl font-bold text-gray-900">BuddyGet</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button
                data-testid="print-dashboard-btn"
                onClick={handlePrint}
                className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition"
              >
                <Printer className="w-5 h-5 text-gray-600" />
                <span className="text-gray-700 font-medium">Print</span>
              </button>
              {user?.subscription_tier === 'free' && (
                <button
                  data-testid="upgrade-premium-btn"
                  onClick={() => navigate('/premium')}
                  className="btn-secondary flex items-center space-x-2"
                >
                  <Crown className="w-5 h-5" />
                  <span>Upgrade to Premium</span>
                </button>
              )}
              <button
                data-testid="profile-btn"
                onClick={() => navigate('/profile')}
                className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition"
              >
                <User className="w-5 h-5 text-gray-600" />
                <span className="text-gray-700 font-medium">{user?.first_name}</span>
              </button>
              <button
                data-testid="logout-btn"
                onClick={handleLogout}
                className="flex items-center space-x-2 px-4 py-2 hover:bg-red-50 text-red-600 rounded-lg transition"
              >
                <LogOut className="w-5 h-5" />
                <span className="font-medium">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        {/* Print Header - Only visible when printing */}
        <div className="hidden print-header">
          <h1>BuddyGet Dashboard</h1>
          <p>Generated on {new Date().toLocaleDateString()}</p>
          <p>User: {user?.first_name} {user?.last_name}</p>
        </div>

        {/* Hidden Print Content */}
        <div id="dashboard-print-content" style={{ display: 'none' }}>
          <div style={{ textAlign: 'center', marginBottom: '30px' }}>
            <h1>BuddyGet Dashboard Report</h1>
            <p>Generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}</p>
            <p>User: {user?.first_name} {user?.last_name} ({user?.email})</p>
          </div>
          
          <div className="summary-cards">
            <div className="card income-card">
              <h3>Total Income</h3>
              <div className="amount green">${summary?.total_income?.toFixed(2) || '0.00'}</div>
            </div>
            <div className="card expense-card">
              <h3>Total Expenses</h3>
              <div className="amount red">${summary?.total_expenses?.toFixed(2) || '0.00'}</div>
            </div>
            <div className="card balance-card">
              <h3>Balance</h3>
              <div className={`amount ${summary?.balance >= 0 ? 'blue' : 'red'}`}>
                ${summary?.balance?.toFixed(2) || '0.00'}
              </div>
            </div>
          </div>

          <h2>Recent Income</h2>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {summary?.recent_income?.map((item) => (
                <tr key={item.id}>
                  <td>{item.date}</td>
                  <td>{item.description}</td>
                  <td className="green">${item.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Recent Expenses</h2>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {summary?.recent_expenses?.map((item) => (
                <tr key={item.id}>
                  <td>{item.date}</td>
                  <td>{item.category}{item.subcategory ? ` - ${item.subcategory}` : ''}</td>
                  <td>{item.description}</td>
                  <td className="red">${item.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {summary?.expense_by_category && Object.keys(summary.expense_by_category).length > 0 && (
            <>
              <h2>Expenses by Category</h2>
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Total Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(summary.expense_by_category).map(([category, amount]) => (
                    <tr key={category}>
                      <td>{category}</td>
                      <td>${amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>


        {/* Summary Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <div data-testid="total-income-card" className="income-card\" style={{background: 'linear-gradient(135deg, #D1FAE5 0%, #A7F3D0 100%)', borderLeft: '4px solid #10B981'}}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-600">Total Income</h3>
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-3xl font-bold text-green-700\">${summary?.total_income?.toFixed(2) || '0.00'}</p>
          </div>

          <div data-testid="total-expenses-card" className="expense-card\" style={{background: 'linear-gradient(135deg, #FEE2E2 0%, #FECACA 100%)', borderLeft: '4px solid #EF4444'}}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-600">Total Expenses</h3>
              <TrendingDown className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-3xl font-bold text-red-700\">${summary?.total_expenses?.toFixed(2) || '0.00'}</p>
          </div>

          <div data-testid="balance-card" className="stat-card\" style={{background: 'linear-gradient(135deg, #DBEAFE 0%, #BFDBFE 100%)', borderLeft: '4px solid #3B82F6'}}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-600">Balance</h3>
              <DollarSign className="w-5 h-5 text-blue-600" />
            </div>
            <p className={`text-3xl font-bold ${summary?.balance >= 0 ? 'text-blue-700' : 'text-red-600'}`}>
              ${summary?.balance?.toFixed(2) || '0.00'}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-4 mb-8 no-print">
          <button
            data-testid="add-income-btn"
            onClick={() => setShowIncomeModal(true)}
            className="btn-primary flex items-center space-x-2"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Add Income</span>
          </button>
          <button
            data-testid="add-expense-btn"
            onClick={() => setShowExpenseModal(true)}
            className="btn-secondary flex items-center space-x-2"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Add Expense</span>
          </button>
          
          {/* Tier 2 Button */}
          {(user?.subscription_tier === 'tier2' || user?.subscription_tier === 'tier3' || user?.subscription_tier === 'annual') && (
            <button
              onClick={() => navigate('/tier2')}
              className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg font-semibold hover:shadow-lg transition"
            >
              <Star className="w-5 h-5" />
              <span>Tier 2 Features</span>
            </button>
          )}
          
          {/* Tier 3 Button */}
          {(user?.subscription_tier === 'tier3' || user?.subscription_tier === 'annual') && (
            <button
              onClick={() => navigate('/tier3')}
              className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg font-semibold hover:shadow-lg transition"
            >
              <Target className="w-5 h-5" />
              <span>Financial Forecasting</span>
            </button>
          )}
        </div>

        {/* Charts */}
        {!summary?.has_income && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6 rounded">
            <p className="text-yellow-800 font-medium">💡 Tip: Add your income first! Expenses will only appear in charts once you have income entries.</p>
          </div>
        )}
        {chartData.length > 0 && (
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="card">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Expenses by Category</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Top Spending Categories</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData.slice(0, 5)}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#10B981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Recent Transactions */}
        <div className="grid md:grid-cols-2 gap-6">
          <RecentIncome income={summary?.recent_income || []} onRefresh={fetchData} />
          <RecentExpenses expenses={summary?.recent_expenses || []} onRefresh={fetchData} />
        </div>
      </main>

      {/* Modals */}
      {showIncomeModal && <IncomeModal onClose={() => setShowIncomeModal(false)} onSuccess={fetchData} />}
      {showExpenseModal && <ExpenseModal categories={categories} onClose={() => setShowExpenseModal(false)} onSuccess={fetchData} />}
    </div>
  );
};

// Recent Income Component
const RecentIncome = ({ income, onRefresh }) => {
  const deleteIncome = async (id) => {
    try {
      await axios.delete(`${API}/income/${id}`, { withCredentials: true });
      toast.success('Income deleted');
      onRefresh();
    } catch (error) {
      toast.error('Failed to delete income');
    }
  };

  return (
    <div className="card">
      <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Income</h3>
      {income.length === 0 ? (
        <p className="text-gray-500 text-center py-8">No income entries yet</p>
      ) : (
        <div className="space-y-3">
          {income.map((item) => (
            <div key={item.id} className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
              <div>
                <p className="font-semibold text-gray-900">{item.description}</p>
                <p className="text-sm text-gray-600 flex items-center mt-1">
                  <Calendar className="w-4 h-4 mr-1" />
                  {item.date}
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <p className="font-bold text-blue-600">${item.amount.toFixed(2)}</p>
                <button onClick={() => deleteIncome(item.id)} className="text-red-600 hover:text-red-700">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Recent Expenses Component
const RecentExpenses = ({ expenses, onRefresh }) => {
  const deleteExpense = async (id) => {
    try {
      await axios.delete(`${API}/expenses/${id}`, { withCredentials: true });
      toast.success('Expense deleted');
      onRefresh();
    } catch (error) {
      toast.error('Failed to delete expense');
    }
  };

  return (
    <div className="card">
      <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Expenses</h3>
      {expenses.length === 0 ? (
        <p className="text-gray-500 text-center py-8">No expense entries yet</p>
      ) : (
        <div className="space-y-3">
          {expenses.map((item) => (
            <div key={item.id} className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
              <div>
                <p className="font-semibold text-gray-900">{item.description}</p>
                <p className="text-sm text-gray-600">{item.category}{item.subcategory ? ` - ${item.subcategory}` : ''}</p>
                <p className="text-sm text-gray-600 flex items-center mt-1">
                  <Calendar className="w-4 h-4 mr-1" />
                  {item.date}
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <p className="font-bold text-red-600">${item.amount.toFixed(2)}</p>
                <button onClick={() => deleteExpense(item.id)} className="text-red-600 hover:text-red-700">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Income Modal
const IncomeModal = ({ onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({ amount: '', description: '', date: today });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/income`, formData, { withCredentials: true });
      toast.success('Income added successfully');
      onSuccess();
      onClose();
    } catch (error) {
      toast.error('Failed to add income');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Add Income</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Amount ($) *</label>
            <input
              data-testid="income-amount-input"
              type="number"
              step="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="input-field"
              placeholder="100.00"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Description (Optional)</label>
            <input
              data-testid="income-description-input"
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input-field"
              placeholder="Salary, Freelance, etc."
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Date *</label>
            <input
              data-testid="income-date-input"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="input-field"
              required
            />
          </div>
          <div className="flex space-x-3">
            <button
              data-testid="income-submit-btn"
              type="submit"
              disabled={loading}
              className="btn-primary flex-1"
            >
              {loading ? 'Adding...' : 'Add Income'}
            </button>
            <button
              data-testid="income-cancel-btn"
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Expense Modal
const ExpenseModal = ({ categories, onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({ category: '', subcategory: '', amount: '', description: '', date: today });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/expenses`, formData, { withCredentials: true });
      toast.success('Expense added successfully');
      onSuccess();
      onClose();
    } catch (error) {
      toast.error('Failed to add expense');
    } finally {
      setLoading(false);
    }
  };

  const selectedCategory = categories[formData.category] || [];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Add Expense</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Category *</label>
            <select
              data-testid="expense-category-select"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value, subcategory: '' })}
              className="input-field"
              required
            >
              <option value="">Select category</option>
              {Object.keys(categories).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          {selectedCategory.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Subcategory (Optional)</label>
              <select
                data-testid="expense-subcategory-select"
                value={formData.subcategory}
                onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                className="input-field"
              >
                <option value="">None</option>
                {selectedCategory.map((subcat) => (
                  <option key={subcat} value={subcat}>{subcat}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Amount ($) *</label>
            <input
              data-testid="expense-amount-input"
              type="number"
              step="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="input-field"
              placeholder="50.00"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Description (Optional)</label>
            <input
              data-testid="expense-description-input"
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input-field"
              placeholder="Grocery shopping, Rent, etc."
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Date *</label>
            <input
              data-testid="expense-date-input"
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="input-field"
              required
            />
          </div>
          <div className="flex space-x-3">
            <button
              data-testid="expense-submit-btn"
              type="submit"
              disabled={loading}
              className="btn-primary flex-1"
            >
              {loading ? 'Adding...' : 'Add Expense'}
            </button>
            <button
              data-testid="expense-cancel-btn"
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Dashboard;
