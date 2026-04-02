import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, PlusCircle, TrendingUp, TrendingDown, LogOut, User, Crown, Trash2, Calendar, Star, Target, ChevronLeft, ChevronRight, Edit2, AlertTriangle, ShieldCheck, Settings, Download, RefreshCw, Repeat, Copy } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import jsPDF from 'jspdf';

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
  const [showBudgetLimitModal, setShowBudgetLimitModal] = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [showMassApplyModal, setShowMassApplyModal] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [recurringExpenses, setRecurringExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('all');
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
    fetchRecurring();
  }, [fetchData]);

  const fetchRecurring = async () => {
    try {
      const { data } = await axios.get(`${API}/recurring-expenses`, { withCredentials: true });
      setRecurringExpenses(data);
    } catch (error) {
      console.error('Error fetching recurring:', error);
    }
  };

  const applyRecurring = async () => {
    const month = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
    try {
      const { data } = await axios.post(`${API}/recurring-expenses/apply/${month}`, {}, { withCredentials: true });
      toast.success(data.message);
      fetchData();
    } catch (error) {
      toast.error('Failed to apply recurring expenses');
    }
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const monthLabel = viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}` : 'All Time';
    
    doc.setFontSize(20);
    doc.setTextColor(16, 185, 129);
    doc.text('Budget Fast', 20, 20);
    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Report: ${monthLabel}`, 20, 30);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 37);
    
    doc.setDrawColor(200);
    doc.line(20, 42, 190, 42);
    
    // Summary
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text('Summary', 20, 52);
    doc.setFontSize(11);
    doc.setTextColor(16, 185, 129);
    doc.text(`Total Income: $${(summary?.total_income || 0).toFixed(2)}`, 20, 62);
    doc.setTextColor(239, 68, 68);
    doc.text(`Total Expenses: $${(summary?.total_expenses || 0).toFixed(2)}`, 20, 70);
    doc.setTextColor(59, 130, 246);
    doc.text(`Balance: $${(summary?.balance || 0).toFixed(2)}`, 20, 78);
    
    // Income list
    let y = 92;
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text('Income', 20, y);
    y += 8;
    doc.setFontSize(9);
    (summary?.recent_income || []).forEach((item) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setTextColor(100);
      doc.text(`${item.date}  |  ${item.description || 'Income'}  |  $${item.amount.toFixed(2)}`, 20, y);
      y += 6;
    });
    
    // Expense list
    y += 6;
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text('Expenses', 20, y);
    y += 8;
    doc.setFontSize(9);
    (summary?.recent_expenses || []).forEach((item) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setTextColor(100);
      const ct = item.cost_type === 'fixed' ? '[F]' : '[V]';
      doc.text(`${item.date}  |  ${item.category} ${ct}  |  ${item.description || ''}  |  $${item.amount.toFixed(2)}`, 20, y);
      y += 6;
    });
    
    // Budget warnings
    const warnings = summary?.budget_warnings || [];
    if (warnings.length > 0) {
      y += 6;
      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text('Budget Limits', 20, y);
      y += 8;
      doc.setFontSize(9);
      warnings.forEach((w) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setTextColor(w.status === 'exceeded' ? 239 : w.status === 'warning' ? 245 : 16, w.status === 'exceeded' ? 68 : w.status === 'warning' ? 158 : 185, w.status === 'exceeded' ? 68 : w.status === 'warning' ? 11 : 129);
        doc.text(`${w.category}: $${w.spent.toFixed(2)} / $${w.limit.toFixed(2)} (${w.percentage}%) - ${w.status.toUpperCase()}`, 20, y);
        y += 6;
      });
    }
    
    try {
      const pdfBlob = doc.output('blob');
      const url = URL.createObjectURL(pdfBlob);
      
      // Try download link first (works on desktop browsers)
      const link = document.createElement('a');
      link.href = url;
      link.download = `budget-fast-${monthLabel.replace(/\s/g, '-').toLowerCase()}.pdf`;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Fallback: open in new tab after short delay (works on mobile/iOS)
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 5000);
      
      toast.success('PDF exported! If download didn\'t start, check your Downloads folder.');
    } catch (err) {
      // Ultimate fallback: data URI approach
      const dataUri = doc.output('datauristring');
      const newWindow = window.open();
      if (newWindow) {
        newWindow.document.write(`<iframe width="100%" height="100%" src="${dataUri}"></iframe>`);
      } else {
        toast.error('Please allow popups to download the PDF');
      }
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const goToPrevMonth = () => {
    if (selectedMonth === 1) { setSelectedMonth(12); setSelectedYear(selectedYear - 1); }
    else setSelectedMonth(selectedMonth - 1);
  };

  const goToNextMonth = () => {
    if (selectedMonth === 12) { setSelectedMonth(1); setSelectedYear(selectedYear + 1); }
    else setSelectedMonth(selectedMonth + 1);
  };

  const COLORS = ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];
  const chartData = summary?.expense_by_category ? Object.entries(summary.expense_by_category).map(([name, value]) => ({ name, value })) : [];
  const budgetWarnings = summary?.budget_warnings || [];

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
            <button data-testid="view-all-btn" onClick={() => setViewMode('all')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${viewMode === 'all' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              All Time
            </button>
            <button data-testid="view-monthly-btn" onClick={() => setViewMode('month')} className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${viewMode === 'month' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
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
          {viewMode === 'all' && <div className="text-sm text-gray-500 font-medium">Showing all transactions</div>}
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
            <p className={`text-3xl font-bold ${summary?.balance >= 0 ? 'text-blue-700' : 'text-red-600'}`}>${summary?.balance?.toFixed(2) || '0.00'}</p>
          </div>
        </div>

        {/* Budget Limit Warnings */}
        {budgetWarnings.length > 0 && (
          <div data-testid="budget-warnings" className="mb-8">
            <h3 className="text-lg font-bold text-gray-900 mb-3 flex items-center space-x-2">
              <Settings className="w-5 h-5 text-gray-600" />
              <span>Budget Limits</span>
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {budgetWarnings.map((w) => (
                <div key={w.category} data-testid={`budget-warning-${w.category}`} className={`p-4 rounded-xl border-2 ${
                  w.status === 'exceeded' ? 'border-red-400 bg-red-50' :
                  w.status === 'warning' ? 'border-yellow-400 bg-yellow-50' :
                  'border-green-400 bg-green-50'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-gray-900 text-sm">{w.category}</span>
                    {w.status === 'exceeded' ? <AlertTriangle className="w-5 h-5 text-red-500" /> :
                     w.status === 'warning' ? <AlertTriangle className="w-5 h-5 text-yellow-500" /> :
                     <ShieldCheck className="w-5 h-5 text-green-500" />}
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5 mb-2">
                    <div className={`h-2.5 rounded-full ${
                      w.status === 'exceeded' ? 'bg-red-500' : w.status === 'warning' ? 'bg-yellow-500' : 'bg-green-500'
                    }`} style={{width: `${Math.min(w.percentage, 100)}%`}}></div>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">${w.spent.toFixed(2)} / ${w.limit.toFixed(2)}</span>
                    <span className={`font-bold ${w.status === 'exceeded' ? 'text-red-600' : w.status === 'warning' ? 'text-yellow-600' : 'text-green-600'}`}>
                      {w.percentage}%
                    </span>
                  </div>
                  {w.status === 'exceeded' && <p className="text-xs text-red-600 mt-1 font-semibold">Over budget by ${(w.spent - w.limit).toFixed(2)}</p>}
                  {w.status === 'warning' && <p className="text-xs text-yellow-600 mt-1 font-semibold">${w.remaining.toFixed(2)} remaining</p>}
                </div>
              ))}
            </div>
          </div>
        )}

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
          <button data-testid="set-budget-limit-btn" onClick={() => setShowBudgetLimitModal(true)} className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg font-semibold hover:shadow-lg transition">
            <Settings className="w-5 h-5" />
            <span>Budget Limits</span>
          </button>
          <button data-testid="recurring-expenses-btn" onClick={() => setShowRecurringModal(true)} className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition">
            <Repeat className="w-5 h-5" />
            <span>Recurring</span>
          </button>
          {viewMode === 'month' && recurringExpenses.length > 0 && (
            <button data-testid="apply-recurring-btn" onClick={applyRecurring} className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-lg font-semibold hover:shadow-lg transition">
              <RefreshCw className="w-5 h-5" />
              <span>Apply Recurring</span>
            </button>
          )}
          {viewMode === 'month' && (
            <button data-testid="mass-apply-btn" onClick={() => setShowMassApplyModal(true)} className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-teal-500 to-cyan-600 text-white rounded-lg font-semibold hover:shadow-lg transition">
              <Copy className="w-5 h-5" />
              <span>Copy to Other Months</span>
            </button>
          )}
          <button data-testid="export-pdf-btn" onClick={exportToPDF} className="flex items-center space-x-2 px-6 py-3 bg-gray-700 text-white rounded-lg font-semibold hover:bg-gray-800 transition">
            <Download className="w-5 h-5" />
            <span>Export PDF</span>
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
                    {chartData.map((entry, index) => (<Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />))}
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
          <TransactionList title={viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} Income` : 'Income'} items={summary?.recent_income || []} type="income" onRefresh={fetchData} onEdit={(item) => { setEditingIncome(item); setShowIncomeModal(true); }} />
          <TransactionList title={viewMode === 'month' ? `${MONTH_NAMES[selectedMonth - 1]} Expenses` : 'Expenses'} items={summary?.recent_expenses || []} type="expense" onRefresh={fetchData} onEdit={(item) => { setEditingExpense(item); setShowExpenseModal(true); }} />
        </div>
      </main>

      {showIncomeModal && <IncomeModal editItem={editingIncome} onClose={() => { setShowIncomeModal(false); setEditingIncome(null); }} onSuccess={fetchData} />}
      {showExpenseModal && <ExpenseModal editItem={editingExpense} categories={categories} onClose={() => { setShowExpenseModal(false); setEditingExpense(null); }} onSuccess={fetchData} />}
      {showBudgetLimitModal && <BudgetLimitModal categories={categories} currentMonth={`${selectedYear}-${String(selectedMonth).padStart(2, '0')}`} onClose={() => setShowBudgetLimitModal(false)} onSuccess={fetchData} />}
      {showRecurringModal && <RecurringExpensesModal categories={categories} items={recurringExpenses} onClose={() => setShowRecurringModal(false)} onSuccess={() => { fetchRecurring(); fetchData(); }} />}
      {showMassApplyModal && <MassApplyModal sourceMonth={`${selectedYear}-${String(selectedMonth).padStart(2, '0')}`} sourceLabel={`${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`} onClose={() => setShowMassApplyModal(false)} onSuccess={fetchData} />}
    </div>
  );
};

// Transaction List
const TransactionList = ({ title, items, type, onRefresh, onEdit }) => {
  const isIncome = type === 'income';
  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/${isIncome ? 'income' : 'expenses'}/${id}`, { withCredentials: true });
      toast.success(`${isIncome ? 'Income' : 'Expense'} deleted`);
      onRefresh();
    } catch (error) {
      toast.error(`Failed to delete`);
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
                <div className="flex items-center space-x-2">
                  <p className="font-semibold text-gray-900 truncate">{item.description || (isIncome ? 'Income' : item.category)}</p>
                  {!isIncome && item.cost_type && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${item.cost_type === 'fixed' ? 'bg-green-200 text-green-800' : 'bg-blue-200 text-blue-800'}`}>
                      {item.cost_type === 'fixed' ? 'Fixed' : 'Variable'}
                    </span>
                  )}
                </div>
                {!isIncome && item.category && <p className="text-sm text-gray-600">{item.category}{item.subcategory ? ` - ${item.subcategory}` : ''}</p>}
                <p className="text-sm text-gray-500 flex items-center mt-1"><Calendar className="w-3 h-3 mr-1" />{item.date}</p>
              </div>
              <div className="flex items-center space-x-2 ml-3">
                <p className={`font-bold ${isIncome ? 'text-green-600' : 'text-red-600'}`}>${item.amount.toFixed(2)}</p>
                <button data-testid={`edit-${type}-${item.id}`} onClick={() => onEdit(item)} className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition" title="Edit"><Edit2 className="w-4 h-4" /></button>
                <button data-testid={`delete-${type}-${item.id}`} onClick={() => handleDelete(item.id)} className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg transition" title="Delete"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Income Modal
const IncomeModal = ({ editItem, onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({ amount: editItem?.amount || '', description: editItem?.description || '', date: editItem?.date || today });
  const [loading, setLoading] = useState(false);
  const isEdit = !!editItem;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await axios.put(`${API}/income/${editItem.id}`, formData, { withCredentials: true });
        toast.success('Income updated');
      } else {
        await axios.post(`${API}/income`, formData, { withCredentials: true });
        toast.success('Income added');
      }
      onSuccess(); onClose();
    } catch (error) {
      toast.error(`Failed to ${isEdit ? 'update' : 'add'} income`);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-xl font-bold text-gray-900 mb-4">{isEdit ? 'Edit Income' : 'Add Income'}</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Amount ($) *</label>
            <input data-testid="income-amount-input" type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="input-field" placeholder="100.00" required />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Description (Optional)</label>
            <input data-testid="income-description-input" type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="input-field" placeholder="Salary, Freelance, etc." />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Date *</label>
            <input data-testid="income-date-input" type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="input-field" required />
          </div>
          <div className="flex space-x-3">
            <button data-testid="income-submit-btn" type="submit" disabled={loading} className="btn-primary flex-1">{loading ? (isEdit ? 'Updating...' : 'Adding...') : (isEdit ? 'Update Income' : 'Add Income')}</button>
            <button data-testid="income-cancel-btn" type="button" onClick={onClose} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Expense Modal - cost_type is now REQUIRED (Fixed or Variable)
const ExpenseModal = ({ editItem, categories, onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    category: editItem?.category || '',
    subcategory: editItem?.subcategory || '',
    amount: editItem?.amount || '',
    description: editItem?.description || '',
    date: editItem?.date || today,
    cost_type: editItem?.cost_type || 'fixed'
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
        toast.success('Expense updated');
      } else {
        await axios.post(`${API}/expenses`, formData, { withCredentials: true });
        toast.success('Expense added');
      }
      onSuccess(); onClose();
    } catch (error) {
      toast.error(`Failed to ${isEdit ? 'update' : 'add'} expense`);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-gray-900 mb-4">{isEdit ? 'Edit Expense' : 'Add Expense'}</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Category *</label>
            <select data-testid="expense-category-select" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value, subcategory: '' })} className="input-field" required>
              <option value="">Select category</option>
              {Object.keys(categories).map((cat) => (<option key={cat} value={cat}>{cat}</option>))}
            </select>
          </div>
          {selectedCategory.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Subcategory (Optional)</label>
              <select data-testid="expense-subcategory-select" value={formData.subcategory} onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })} className="input-field">
                <option value="">None</option>
                {selectedCategory.map((subcat) => (<option key={subcat} value={subcat}>{subcat}</option>))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Amount ($) *</label>
            <input data-testid="expense-amount-input" type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="input-field" placeholder="50.00" required />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Cost Type *</label>
            <div className="flex space-x-3">
              <button
                data-testid="cost-type-fixed-btn"
                type="button"
                onClick={() => setFormData({ ...formData, cost_type: 'fixed' })}
                className={`flex-1 py-3 rounded-lg font-semibold text-sm border-2 transition ${formData.cost_type === 'fixed' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-300 hover:border-green-400'}`}
              >
                Fixed
                <p className="text-xs font-normal mt-0.5 opacity-80">Same every month</p>
              </button>
              <button
                data-testid="cost-type-variable-btn"
                type="button"
                onClick={() => setFormData({ ...formData, cost_type: 'variable' })}
                className={`flex-1 py-3 rounded-lg font-semibold text-sm border-2 transition ${formData.cost_type === 'variable' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'}`}
              >
                Variable
                <p className="text-xs font-normal mt-0.5 opacity-80">Changes monthly</p>
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Description (Optional)</label>
            <input data-testid="expense-description-input" type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="input-field" placeholder="Grocery shopping, Rent, etc." />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Date *</label>
            <input data-testid="expense-date-input" type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="input-field" required />
          </div>
          <div className="flex space-x-3">
            <button data-testid="expense-submit-btn" type="submit" disabled={loading} className="btn-primary flex-1">{loading ? (isEdit ? 'Updating...' : 'Adding...') : (isEdit ? 'Update Expense' : 'Add Expense')}</button>
            <button data-testid="expense-cancel-btn" type="button" onClick={onClose} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Budget Limit Modal
const BudgetLimitModal = ({ categories, currentMonth, onClose, onSuccess }) => {
  const [limits, setLimits] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [limitAmount, setLimitAmount] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLimits();
  }, []);

  const fetchLimits = async () => {
    try {
      const { data } = await axios.get(`${API}/budget-limits?month=${currentMonth}`, { withCredentials: true });
      setLimits(data);
    } catch (error) {
      console.error('Error fetching limits:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!selectedCategory || !limitAmount) { toast.error('Select a category and enter a limit'); return; }
    try {
      await axios.post(`${API}/budget-limits`, { category: selectedCategory, monthly_limit: parseFloat(limitAmount), month: currentMonth }, { withCredentials: true });
      toast.success(`Budget limit set for ${selectedCategory}`);
      setSelectedCategory(''); setLimitAmount('');
      fetchLimits();
      onSuccess();
    } catch (error) {
      toast.error('Failed to set budget limit');
    }
  };

  const handleRemove = async (category) => {
    try {
      await axios.delete(`${API}/budget-limits?category=${encodeURIComponent(category)}&month=${currentMonth}`, { withCredentials: true });
      toast.success('Budget limit removed');
      fetchLimits();
      onSuccess();
    } catch (error) {
      toast.error('Failed to remove limit');
    }
  };

  const categoriesWithoutLimits = Object.keys(categories).filter(c => !limits.some(l => l.category === c));

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-gray-900 mb-2">Set Monthly Budget Limits</h3>
        <p className="text-sm text-gray-600 mb-4">For: <span className="font-semibold">{currentMonth}</span></p>

        {/* Existing limits */}
        {limits.length > 0 && (
          <div className="mb-6">
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Current Limits</h4>
            <div className="space-y-2">
              {limits.map((l) => (
                <div key={l.category} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-semibold text-gray-900">{l.category}</p>
                    <p className="text-sm text-green-600 font-bold">${l.monthly_limit.toFixed(2)} / month</p>
                  </div>
                  <button onClick={() => handleRemove(l.category)} className="text-red-600 hover:text-red-700 p-1"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add new limit */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-700">Add New Limit</h4>
          <select data-testid="budget-limit-category" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="input-field">
            <option value="">Select category</option>
            {categoriesWithoutLimits.map((cat) => (<option key={cat} value={cat}>{cat}</option>))}
          </select>
          <input data-testid="budget-limit-amount" type="number" step="0.01" value={limitAmount} onChange={(e) => setLimitAmount(e.target.value)} className="input-field" placeholder="Monthly limit amount ($)" />
          <button data-testid="budget-limit-add-btn" type="button" onClick={handleAdd} className="btn-primary w-full">Set Limit</button>
        </div>

        <button type="button" onClick={onClose} className="mt-4 w-full px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Close</button>
      </div>
    </div>
  );
};

// Recurring Expenses Modal
const RecurringExpensesModal = ({ categories, items, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({ category: '', subcategory: '', amount: '', description: '', cost_type: 'fixed', day_of_month: 1 });
  const [loading, setLoading] = useState(false);
  const selectedCategory = categories[formData.category] || [];

  const handleAdd = async () => {
    if (!formData.category || !formData.amount) { toast.error('Category and amount required'); return; }
    setLoading(true);
    try {
      await axios.post(`${API}/recurring-expenses`, { ...formData, is_active: true }, { withCredentials: true });
      toast.success('Recurring expense added');
      setFormData({ category: '', subcategory: '', amount: '', description: '', cost_type: 'fixed', day_of_month: 1 });
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add');
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/recurring-expenses/${id}`, { withCredentials: true });
      toast.success('Recurring expense removed');
      onSuccess();
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-gray-900 mb-2 flex items-center space-x-2">
          <Repeat className="w-6 h-6 text-purple-600" />
          <span>Recurring Expenses</span>
        </h3>
        <p className="text-sm text-gray-600 mb-4">Set expenses that repeat every month. Click "Apply Recurring" on the dashboard to add them to a specific month.</p>

        {items.length > 0 && (
          <div className="mb-6 space-y-2">
            <h4 className="text-sm font-semibold text-gray-700">Active Recurring</h4>
            {items.map((r) => (
              <div key={r.id} data-testid={`recurring-item-${r.id}`} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{r.category}{r.description ? ` - ${r.description}` : ''}</p>
                  <p className="text-xs text-gray-600">Day {r.day_of_month} | ${r.amount.toFixed(2)} | {r.cost_type === 'fixed' ? 'Fixed' : 'Variable'}</p>
                </div>
                <button onClick={() => handleDelete(r.id)} className="text-red-600 hover:text-red-700 p-1"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-700">Add New Recurring Expense</h4>
          <select data-testid="recurring-category" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value, subcategory: '' })} className="input-field" required>
            <option value="">Select category</option>
            {Object.keys(categories).map((cat) => (<option key={cat} value={cat}>{cat}</option>))}
          </select>
          {selectedCategory.length > 0 && (
            <select value={formData.subcategory} onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })} className="input-field">
              <option value="">No subcategory</option>
              {selectedCategory.map((s) => (<option key={s} value={s}>{s}</option>))}
            </select>
          )}
          <input data-testid="recurring-amount" type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="input-field" placeholder="Amount ($)" />
          <input data-testid="recurring-description" type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="input-field" placeholder="Description (optional)" />
          <div className="flex space-x-3">
            <button type="button" onClick={() => setFormData({ ...formData, cost_type: 'fixed' })} className={`flex-1 py-2 rounded-lg font-semibold text-sm border-2 transition ${formData.cost_type === 'fixed' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-300'}`}>Fixed</button>
            <button type="button" onClick={() => setFormData({ ...formData, cost_type: 'variable' })} className={`flex-1 py-2 rounded-lg font-semibold text-sm border-2 transition ${formData.cost_type === 'variable' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}>Variable</button>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Day of Month (1-28)</label>
            <input data-testid="recurring-day" type="number" min="1" max="28" value={formData.day_of_month} onChange={(e) => setFormData({ ...formData, day_of_month: parseInt(e.target.value) || 1 })} className="input-field" />
          </div>
          <button data-testid="recurring-add-btn" onClick={handleAdd} disabled={loading} className="btn-primary w-full">{loading ? 'Adding...' : 'Add Recurring Expense'}</button>
        </div>

        <button onClick={onClose} className="mt-4 w-full px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Close</button>
      </div>
    </div>
  );
};

// Mass Apply Modal - Copy income & fixed expenses to other months
const MassApplyModal = ({ sourceMonth, sourceLabel, onClose, onSuccess }) => {
  const [applyIncome, setApplyIncome] = useState(true);
  const [applyFixed, setApplyFixed] = useState(true);
  const [selectedMonths, setSelectedMonths] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  // Generate months: 6 months back + 6 months forward from source
  const getMonthOptions = () => {
    const [srcYear, srcMonth] = sourceMonth.split('-').map(Number);
    const months = [];
    for (let offset = -6; offset <= 6; offset++) {
      if (offset === 0) continue; // skip source month
      let m = srcMonth + offset;
      let y = srcYear;
      while (m < 1) { m += 12; y--; }
      while (m > 12) { m -= 12; y++; }
      const val = `${y}-${String(m).padStart(2, '0')}`;
      const label = `${MONTH_NAMES[m - 1]} ${y}`;
      const isPast = offset < 0;
      months.push({ value: val, label, isPast });
    }
    return months;
  };

  const monthOptions = getMonthOptions();

  const toggleMonth = (val) => {
    setSelectedMonths(prev =>
      prev.includes(val) ? prev.filter(m => m !== val) : [...prev, val]
    );
  };

  const selectAllPast = () => {
    const pastMonths = monthOptions.filter(m => m.isPast).map(m => m.value);
    setSelectedMonths(prev => {
      const allSelected = pastMonths.every(m => prev.includes(m));
      if (allSelected) return prev.filter(m => !pastMonths.includes(m));
      return [...new Set([...prev, ...pastMonths])];
    });
  };

  const selectAllFuture = () => {
    const futureMonths = monthOptions.filter(m => !m.isPast).map(m => m.value);
    setSelectedMonths(prev => {
      const allSelected = futureMonths.every(m => prev.includes(m));
      if (allSelected) return prev.filter(m => !futureMonths.includes(m));
      return [...new Set([...prev, ...futureMonths])];
    });
  };

  const handleApply = async () => {
    if (selectedMonths.length === 0) { toast.error('Select at least one month'); return; }
    if (!applyIncome && !applyFixed) { toast.error('Select at least income or fixed expenses to copy'); return; }
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/budget/mass-apply`, {
        source_month: sourceMonth,
        target_months: selectedMonths,
        apply_income: applyIncome,
        apply_fixed_expenses: applyFixed
      }, { withCredentials: true });
      setResult(data);
      toast.success(data.message);
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to apply');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-gray-900 mb-2 flex items-center space-x-2">
          <Copy className="w-6 h-6 text-teal-600" />
          <span>Copy to Other Months</span>
        </h3>
        <p className="text-sm text-gray-600 mb-1">Copy income and fixed expenses from <strong>{sourceLabel}</strong> to other months.</p>
        <p className="text-xs text-gray-500 mb-4">Duplicates are automatically skipped.</p>

        {!result ? (
          <>
            {/* What to copy */}
            <div className="mb-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-2">What to copy:</h4>
              <div className="flex space-x-3">
                <button
                  data-testid="mass-apply-income-toggle"
                  type="button"
                  onClick={() => setApplyIncome(!applyIncome)}
                  className={`flex-1 py-2.5 rounded-lg font-semibold text-sm border-2 transition ${applyIncome ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300'}`}
                >
                  Income
                </button>
                <button
                  data-testid="mass-apply-fixed-toggle"
                  type="button"
                  onClick={() => setApplyFixed(!applyFixed)}
                  className={`flex-1 py-2.5 rounded-lg font-semibold text-sm border-2 transition ${applyFixed ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300'}`}
                >
                  Fixed Expenses
                </button>
              </div>
            </div>

            {/* Past months */}
            <div className="mb-3">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-gray-700">Past Months</h4>
                <button data-testid="select-all-past-btn" onClick={selectAllPast} className="text-xs text-teal-600 font-semibold hover:underline">Select All Past</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {monthOptions.filter(m => m.isPast).map(m => (
                  <button
                    key={m.value}
                    data-testid={`month-select-${m.value}`}
                    onClick={() => toggleMonth(m.value)}
                    className={`py-2 px-3 rounded-lg text-sm font-medium border-2 transition ${selectedMonths.includes(m.value) ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-gray-600 border-gray-200 hover:border-teal-300'}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Future months */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-gray-700">Future Months</h4>
                <button data-testid="select-all-future-btn" onClick={selectAllFuture} className="text-xs text-teal-600 font-semibold hover:underline">Select All Future</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {monthOptions.filter(m => !m.isPast).map(m => (
                  <button
                    key={m.value}
                    data-testid={`month-select-${m.value}`}
                    onClick={() => toggleMonth(m.value)}
                    className={`py-2 px-3 rounded-lg text-sm font-medium border-2 transition ${selectedMonths.includes(m.value) ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-gray-600 border-gray-200 hover:border-teal-300'}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-teal-50 border border-teal-200 p-3 rounded-lg mb-4">
              <p className="text-sm text-teal-800 font-medium">
                {selectedMonths.length === 0 ? 'No months selected' : `Will copy to ${selectedMonths.length} month(s)`}
                {applyIncome && applyFixed ? ' (Income + Fixed Expenses)' : applyIncome ? ' (Income only)' : applyFixed ? ' (Fixed Expenses only)' : ''}
              </p>
            </div>

            <button data-testid="mass-apply-submit-btn" onClick={handleApply} disabled={loading || selectedMonths.length === 0} className="btn-primary w-full">
              {loading ? 'Applying...' : `Copy to ${selectedMonths.length} Month(s)`}
            </button>
          </>
        ) : (
          <div className="space-y-3">
            <div className="bg-green-50 border-2 border-green-300 p-4 rounded-lg text-center">
              <p className="text-lg font-bold text-green-700">{result.message}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <p className="text-2xl font-bold text-green-600">{result.income_copied}</p>
                <p className="text-xs text-gray-600">Income Entries Copied</p>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <p className="text-2xl font-bold text-blue-600">{result.expenses_copied}</p>
                <p className="text-xs text-gray-600">Fixed Expenses Copied</p>
              </div>
            </div>
            {result.skipped > 0 && (
              <p className="text-sm text-gray-500 text-center">{result.skipped} duplicate(s) skipped</p>
            )}
          </div>
        )}

        <button onClick={onClose} className="mt-4 w-full px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Close</button>
      </div>
    </div>
  );
};

export default Dashboard;
