import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, PlusCircle, TrendingUp, TrendingDown, LogOut, User, Crown, Trash2, Calendar, Star, Target, ChevronLeft, ChevronRight, Edit2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState({});
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('all'); // 'all' or 'month'
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const fetchData = useCallback(async () => {
    try {
      let url = `${API}/dashboard/summary`;
      if (viewMode === 'month') {
        url += `?month=${selectedMonth}&year=${selectedYear}`;
      }
      const { data } = await axios.get(url, { withCredentials: true });
      setSummary(data);
    } catch (error) {
      console.error('Error fetching summary:', error);
    } finally {
      setLoading(false);
    }
  }, [viewMode, selectedMonth, selectedYear]);

  const fetchCategories = async () => {
    try {
      const { data } = await axios.get(`${API}/expenses/categories`, { withCredentials: true });
      setCategories(data);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  useEffect(() => {
    fetchData();
    fetchCategories();
  }, [fetchData]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const goToPrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(selectedYear - 1);
    } else {
      setSelectedMonth(selectedMonth - 1);
    }
  };

  const goToNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(selectedYear + 1);
    } else {
      setSelectedMonth(selectedMonth + 1);
    }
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
      <header className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <DollarSign className="w-8 h-8 text-green-600" />
              <h1 className="text-2xl font-bold text-gray-900">Budget Fast</h1>
            </div>
            <div className="flex items-center space-x-4">
              {user?.subscription_tier === 'free' && (
                <button data-testid="upgrade-premium-btn" onClick={() => navigate('/premium')} className="btn-secondary flex items-center space-x-2">
                  <Crown className="w-5 h-5" />
                  <span>Upgrade to Premium</span>
                </button>
              )}
              <button data-testid="profile-btn" onClick={() => navigate('/profile')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
                <User className="w-5 h-5 text-gray-600" />
                <span className="text-gray-700 font-medium">{user?.first_name}</span>
              </button>
              <button data-testid="logout-btn" onClick={handleLogout} className="flex items-center space-x-2 px-4 py-2 hover:bg-red-50 text-red-600 rounded-lg transition">
                <LogOut className="w-5 h-5" />
                <span className="font-medium">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        {/* Month Navigation */}
        <div data-testid="month-navigation" className="flex items-center justify-between mb-6 bg-white rounded-xl p-4 shadow-sm border border-gray-100">
          <div className="flex items-center space-x-3">
            <button
              data-testid="view-all-btn"
              onClick={() => setViewMode('all')}
              className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${viewMode === 'all' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              All Time
            </button>
            <button
              data-testid="view-monthly-btn"
              onClick={() => setViewMode('month')}
              className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${viewMode === 'month' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              Monthly
            </button>
          </div>

          {viewMode === 'month' && (
            <div className="flex items-center space-x-4">
              <button data-testid="prev-month-btn" onClick={goToPrevMonth} className="p-2 hover:bg-gray-100 rounded-full transition">
                <ChevronLeft className="w-5 h-5 text-gray-700" />
              </button>
              <div data-testid="current-month-label" className="text-lg font-bold text-gray-900 min-w-[180px] text-center">
                {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
              </div>
              <button data-testid="next-month-btn" onClick={goToNextMonth} className="p-2 hover:bg-gray-100 rounded-full transition">
                <ChevronRight className="w-5 h-5 text-gray-700" />
              </button>
            </div>
          )}

          {viewMode === 'all' && (
            <div className="text-sm text-gray-500 font-medium">Showing all transactions</div>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <div data-testid="total-income-card" className="p-6 rounded-xl shadow-sm" style={{background: 'linear-gradient(135deg, #D1FAE5 0%, #A7F3D0 100%)', borderLeft: '4px solid #10B981'}}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-600">{viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} Income` : 'Total Income'}</h3>
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-3xl font-bold text-green-700">${summary?.total_income?.toFixed(2) || '0.00'}</p>
          </div>
          <div data-testid="total-expenses-card" className="p-6 rounded-xl shadow-sm" style={{background: 'linear-gradient(135deg, #FEE2E2 0%, #FECACA 100%)', borderLeft: '4px solid #EF4444'}}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-600">{viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} Expenses` : 'Total Expenses'}</h3>
              <TrendingDown className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-3xl font-bold text-red-700">${summary?.total_expenses?.toFixed(2) || '0.00'}</p>
          </div>
          <div data-testid="balance-card" className="p-6 rounded-xl shadow-sm" style={{background: 'linear-gradient(135deg, #DBEAFE 0%, #BFDBFE 100%)', borderLeft: '4px solid #3B82F6'}}>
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
        <div className="flex flex-wrap gap-4 mb-8">
          <button data-testid="add-income-btn" onClick={() => { setEditingIncome(null); setShowIncomeModal(true); }} className="btn-primary flex items-center space-x-2">
            <PlusCircle className="w-5 h-5" />
            <span>Add Income</span>
          </button>
          <button data-testid="add-expense-btn" onClick={() => { setEditingExpense(null); setShowExpenseModal(true); }} className="btn-secondary flex items-center space-x-2">
            <PlusCircle className="w-5 h-5" />
            <span>Add Expense</span>
          </button>
          {user?.subscription_tier !== 'free' && (
            <>
              <button onClick={() => navigate('/tier2')} className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg font-semibold hover:shadow-lg transition">
                <Star className="w-5 h-5" />
                <span>Tallying & Analysis</span>
              </button>
              <button onClick={() => navigate('/tier3')} className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg font-semibold hover:shadow-lg transition">
                <Target className="w-5 h-5" />
                <span>Financial Forecasting</span>
              </button>
            </>
          )}
        </div>

        {/* Charts */}
        {!summary?.has_income && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6 rounded">
            <p className="text-yellow-800 font-medium">Add your income first! Expenses will only appear in charts once you have income entries{viewMode === 'month' ? ' for this month' : ''}.</p>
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

        {/* Transactions */}
        <div className="grid md:grid-cols-2 gap-6">
          <TransactionList
            title={viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} Income` : 'Income'}
            items={summary?.recent_income || []}
            type="income"
            onRefresh={fetchData}
            onEdit={(item) => { setEditingIncome(item); setShowIncomeModal(true); }}
          />
          <TransactionList
            title={viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} Expenses` : 'Expenses'}
            items={summary?.recent_expenses || []}
            type="expense"
            onRefresh={fetchData}
            onEdit={(item) => { setEditingExpense(item); setShowExpenseModal(true); }}
          />
        </div>
      </main>

      {showIncomeModal && (
        <IncomeModal
          editItem={editingIncome}
          onClose={() => { setShowIncomeModal(false); setEditingIncome(null); }}
          onSuccess={fetchData}
        />
      )}
      {showExpenseModal && (
        <ExpenseModal
          editItem={editingExpense}
          categories={categories}
          onClose={() => { setShowExpenseModal(false); setEditingExpense(null); }}
          onSuccess={fetchData}
        />
      )}
    </div>
  );
};

// Unified Transaction List Component
const TransactionList = ({ title, items, type, onRefresh, onEdit }) => {
  const isIncome = type === 'income';

  const handleDelete = async (id) => {
    try {
      const endpoint = isIncome ? `${API}/income/${id}` : `${API}/expenses/${id}`;
      await axios.delete(endpoint, { withCredentials: true });
      toast.success(`${isIncome ? 'Income' : 'Expense'} deleted`);
      onRefresh();
    } catch (error) {
      toast.error(`Failed to delete ${isIncome ? 'income' : 'expense'}`);
    }
  };

  return (
    <div className="card">
      <h3 className="text-lg font-bold text-gray-900 mb-4">{title}</h3>
      {items.length === 0 ? (
        <p className="text-gray-500 text-center py-8">No {isIncome ? 'income' : 'expense'} entries yet</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} data-testid={`${type}-item-${item.id}`} className={`flex justify-between items-center p-3 rounded-lg ${isIncome ? 'bg-green-50' : 'bg-red-50'}`}>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 truncate">{item.description || (isIncome ? 'Income' : item.category)}</p>
                {!isIncome && item.category && (
                  <p className="text-sm text-gray-600">{item.category}{item.subcategory ? ` - ${item.subcategory}` : ''}</p>
                )}
                <p className="text-sm text-gray-500 flex items-center mt-1">
                  <Calendar className="w-3 h-3 mr-1" />
                  {item.date}
                </p>
              </div>
              <div className="flex items-center space-x-2 ml-3">
                <p className={`font-bold ${isIncome ? 'text-green-600' : 'text-red-600'}`}>${item.amount.toFixed(2)}</p>
                <button
                  data-testid={`edit-${type}-${item.id}`}
                  onClick={() => onEdit(item)}
                  className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition"
                  title="Edit"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  data-testid={`delete-${type}-${item.id}`}
                  onClick={() => handleDelete(item.id)}
                  className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg transition"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Income Modal (Add + Edit)
const IncomeModal = ({ editItem, onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    amount: editItem?.amount || '',
    description: editItem?.description || '',
    date: editItem?.date || today
  });
  const [loading, setLoading] = useState(false);
  const isEdit = !!editItem;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await axios.put(`${API}/income/${editItem.id}`, formData, { withCredentials: true });
        toast.success('Income updated successfully');
      } else {
        await axios.post(`${API}/income`, formData, { withCredentials: true });
        toast.success('Income added successfully');
      }
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(`Failed to ${isEdit ? 'update' : 'add'} income`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-xl font-bold text-gray-900 mb-4">{isEdit ? 'Edit Income' : 'Add Income'}</h3>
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
            <button data-testid="income-submit-btn" type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? (isEdit ? 'Updating...' : 'Adding...') : (isEdit ? 'Update Income' : 'Add Income')}
            </button>
            <button data-testid="income-cancel-btn" type="button" onClick={onClose} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Expense Modal (Add + Edit)
const ExpenseModal = ({ editItem, categories, onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    category: editItem?.category || '',
    subcategory: editItem?.subcategory || '',
    amount: editItem?.amount || '',
    description: editItem?.description || '',
    date: editItem?.date || today
  });
  const [loading, setLoading] = useState(false);
  const isEdit = !!editItem;
  const selectedCategory = categories[formData.category] || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await axios.put(`${API}/expenses/${editItem.id}`, formData, { withCredentials: true });
        toast.success('Expense updated successfully');
      } else {
        await axios.post(`${API}/expenses`, formData, { withCredentials: true });
        toast.success('Expense added successfully');
      }
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(`Failed to ${isEdit ? 'update' : 'add'} expense`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-gray-900 mb-4">{isEdit ? 'Edit Expense' : 'Add Expense'}</h3>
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
            <button data-testid="expense-submit-btn" type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? (isEdit ? 'Updating...' : 'Adding...') : (isEdit ? 'Update Expense' : 'Add Expense')}
            </button>
            <button data-testid="expense-cancel-btn" type="button" onClick={onClose} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Dashboard;
