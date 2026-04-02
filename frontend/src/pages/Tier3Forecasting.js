import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, ArrowLeft, Target, CheckCircle, XCircle, ChevronLeft, ChevronRight, Edit2, Trash2 } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const GOAL_TYPES = [
  { value: 'emergency', label: 'Emergency Fund', icon: '!' },
  { value: 'travel', label: 'Travel/Vacation', icon: '*' },
  { value: 'education', label: 'Education/Tuition', icon: '+' },
  { value: 'home', label: 'Home Purchase', icon: '#' },
  { value: 'investment', label: 'Savings/Investment', icon: '$' },
  { value: 'other', label: 'Other', icon: '@' }
];

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const Tier3Forecasting = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [goals, setGoals] = useState([]);
  const [currentSpending, setCurrentSpending] = useState(null);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [showForecastForm, setShowForecastForm] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [editingGoal, setEditingGoal] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Period view state
  const [periodView, setPeriodView] = useState('monthly'); // monthly, quarterly, yearly
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedQuarter, setSelectedQuarter] = useState(Math.ceil((new Date().getMonth() + 1) / 3));

  // All raw data for client-side filtering
  const [allIncome, setAllIncome] = useState([]);
  const [allExpenses, setAllExpenses] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [goalsRes, spendingRes, incomeRes, expensesRes] = await Promise.all([
        axios.get(`${API}/tier3/goals`, { withCredentials: true }),
        axios.get(`${API}/tier3/current-spending`, { withCredentials: true }),
        axios.get(`${API}/income`, { withCredentials: true }),
        axios.get(`${API}/expenses`, { withCredentials: true })
      ]);
      setGoals(goalsRes.data);
      setCurrentSpending(spendingRes.data);
      setAllIncome(incomeRes.data);
      setAllExpenses(expensesRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGoal = async (goalId) => {
    try {
      await axios.delete(`${API}/tier3/goals/${goalId}`, { withCredentials: true });
      toast.success('Goal deleted');
      fetchData();
    } catch (error) {
      toast.error('Failed to delete goal');
    }
  };

  // Filter data by selected period
  const getFilteredData = () => {
    let filteredIncome = allIncome;
    let filteredExpenses = allExpenses;

    if (periodView === 'monthly') {
      const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
      filteredIncome = allIncome.filter(e => e.date?.startsWith(prefix));
      filteredExpenses = allExpenses.filter(e => e.date?.startsWith(prefix));
    } else if (periodView === 'quarterly') {
      const startMonth = (selectedQuarter - 1) * 3 + 1;
      const endMonth = selectedQuarter * 3;
      filteredIncome = allIncome.filter(e => {
        const m = parseInt(e.date?.split('-')[1], 10);
        const y = parseInt(e.date?.split('-')[0], 10);
        return y === selectedYear && m >= startMonth && m <= endMonth;
      });
      filteredExpenses = allExpenses.filter(e => {
        const m = parseInt(e.date?.split('-')[1], 10);
        const y = parseInt(e.date?.split('-')[0], 10);
        return y === selectedYear && m >= startMonth && m <= endMonth;
      });
    } else if (periodView === 'yearly') {
      filteredIncome = allIncome.filter(e => e.date?.startsWith(`${selectedYear}`));
      filteredExpenses = allExpenses.filter(e => e.date?.startsWith(`${selectedYear}`));
    }

    const totalIncome = filteredIncome.reduce((sum, e) => sum + (e.amount || 0), 0);
    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    const catBreakdown = {};
    filteredExpenses.forEach(e => {
      const cat = e.category || 'Other';
      catBreakdown[cat] = (catBreakdown[cat] || 0) + e.amount;
    });

    const categoryAnalysis = Object.entries(catBreakdown)
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 1000) / 10 : 0,
        color: (amount / totalExpenses * 100) > 20 ? 'red' : (amount / totalExpenses * 100) > 10 ? 'yellow' : 'green'
      }))
      .sort((a, b) => b.amount - a.amount);

    return { totalIncome, totalExpenses, surplus: totalIncome - totalExpenses, categoryAnalysis };
  };

  const periodData = getFilteredData();

  const getPeriodLabel = () => {
    if (periodView === 'monthly') return `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
    if (periodView === 'quarterly') return `Q${selectedQuarter} ${selectedYear}`;
    return `${selectedYear}`;
  };

  const goToPrev = () => {
    if (periodView === 'monthly') {
      if (selectedMonth === 1) { setSelectedMonth(12); setSelectedYear(y => y - 1); }
      else setSelectedMonth(m => m - 1);
    } else if (periodView === 'quarterly') {
      if (selectedQuarter === 1) { setSelectedQuarter(4); setSelectedYear(y => y - 1); }
      else setSelectedQuarter(q => q - 1);
    } else {
      setSelectedYear(y => y - 1);
    }
  };

  const goToNext = () => {
    if (periodView === 'monthly') {
      if (selectedMonth === 12) { setSelectedMonth(1); setSelectedYear(y => y + 1); }
      else setSelectedMonth(m => m + 1);
    } else if (periodView === 'quarterly') {
      if (selectedQuarter === 4) { setSelectedQuarter(1); setSelectedYear(y => y + 1); }
      else setSelectedQuarter(q => q + 1);
    } else {
      setSelectedYear(y => y + 1);
    }
  };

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
              <h1 className="text-2xl font-bold text-gray-900">Financial Forecasting</h1>
            </div>
            <button onClick={() => navigate('/dashboard')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
              <span className="text-gray-700 font-medium">Back to Dashboard</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        {/* Period Navigation */}
        <div data-testid="period-navigation" className="flex items-center justify-between mb-6 bg-white rounded-xl p-4 shadow-sm border border-gray-100">
          <div className="flex items-center space-x-2">
            {['monthly', 'quarterly', 'yearly'].map(p => (
              <button
                key={p}
                data-testid={`period-${p}-btn`}
                onClick={() => setPeriodView(p)}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition capitalize ${periodView === p ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="flex items-center space-x-4">
            <button data-testid="period-prev-btn" onClick={goToPrev} className="p-2 hover:bg-gray-100 rounded-full transition">
              <ChevronLeft className="w-5 h-5 text-gray-700" />
            </button>
            <div data-testid="period-label" className="text-lg font-bold text-gray-900 min-w-[180px] text-center">
              {getPeriodLabel()}
            </div>
            <button data-testid="period-next-btn" onClick={goToNext} className="p-2 hover:bg-gray-100 rounded-full transition">
              <ChevronRight className="w-5 h-5 text-gray-700" />
            </button>
          </div>
        </div>

        {/* Period Spending Overview */}
        <div className="card mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">{getPeriodLabel()} — Spending Overview</h2>
          <div className="grid md:grid-cols-3 gap-4 mb-6">
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600 mb-1">Income</p>
              <p data-testid="period-income" className="text-2xl font-bold text-green-600">${periodData.totalIncome.toFixed(2)}</p>
            </div>
            <div className="bg-red-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600 mb-1">Expenses</p>
              <p data-testid="period-expenses" className="text-2xl font-bold text-red-600">${periodData.totalExpenses.toFixed(2)}</p>
            </div>
            <div className={`p-4 rounded-lg ${periodData.surplus >= 0 ? 'bg-blue-50' : 'bg-orange-50'}`}>
              <p className="text-sm text-gray-600 mb-1">{periodData.surplus >= 0 ? 'Surplus' : 'Deficit'}</p>
              <p data-testid="period-surplus" className={`text-2xl font-bold ${periodData.surplus >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                ${Math.abs(periodData.surplus).toFixed(2)}
              </p>
            </div>
          </div>

          {periodData.categoryAnalysis.length > 0 ? (
            <>
              <h3 className="font-bold text-lg text-gray-900 mb-3">Spending by Category</h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                {periodData.categoryAnalysis.map((cat) => (
                  <div key={cat.category} className={`p-3 rounded-lg border-l-4 ${
                    cat.color === 'red' ? 'border-red-500 bg-red-50' :
                    cat.color === 'yellow' ? 'border-yellow-500 bg-yellow-50' :
                    'border-green-500 bg-green-50'
                  }`}>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-gray-900 text-sm">{cat.category}</span>
                      <span className="text-sm font-bold">{cat.percentage}%</span>
                    </div>
                    <p className="text-lg font-bold text-gray-700">${cat.amount.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-gray-500 text-center py-4">No expenses in this period</p>
          )}
        </div>

        {/* All-Time Spending (from API) */}
        {currentSpending && (
          <div className="card mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">All-Time Spending Trends</h2>
            <div className="grid md:grid-cols-3 gap-4 mb-6">
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Total Income</p>
                <p className="text-2xl font-bold text-green-600">${currentSpending.total_income.toFixed(2)}</p>
              </div>
              <div className="bg-red-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Total Expenses</p>
                <p className="text-2xl font-bold text-red-600">${currentSpending.total_expenses.toFixed(2)}</p>
              </div>
              <div className={`p-4 rounded-lg ${currentSpending.surplus_or_deficit >= 0 ? 'bg-blue-50' : 'bg-orange-50'}`}>
                <p className="text-sm text-gray-600 mb-1">{currentSpending.surplus_or_deficit >= 0 ? 'Surplus' : 'Deficit'}</p>
                <p className={`text-2xl font-bold ${currentSpending.surplus_or_deficit >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                  ${Math.abs(currentSpending.surplus_or_deficit).toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Goals Section */}
        <div className="card mb-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-900">Your Savings Goals</h2>
            <button data-testid="create-goal-btn" onClick={() => { setEditingGoal(null); setShowGoalForm(true); }} className="btn-primary">
              + Create New Goal
            </button>
          </div>

          {goals.length === 0 ? (
            <div className="text-center py-12">
              <Target className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">No goals created yet. Start by creating your first savings goal!</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {goals.map((goal) => {
                const goalType = GOAL_TYPES.find(t => t.value === goal.goal_type);
                return (
                  <div key={goal.id} data-testid={`goal-card-${goal.id}`} className="bg-gradient-to-br from-blue-50 to-green-50 p-4 rounded-lg border border-blue-200">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-bold text-lg text-gray-900">{goal.custom_name || goalType?.label}</h3>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-1 bg-blue-600 text-white text-xs rounded font-semibold">{goal.timeframe_months} months</span>
                        <button
                          data-testid={`edit-goal-${goal.id}`}
                          onClick={() => { setEditingGoal(goal); setShowGoalForm(true); }}
                          className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          data-testid={`delete-goal-${goal.id}`}
                          onClick={() => handleDeleteGoal(goal.id)}
                          className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg transition"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-2xl font-bold text-blue-600 mb-2">${goal.target_amount.toFixed(2)}</p>
                    <button
                      data-testid={`forecast-goal-${goal.id}`}
                      onClick={() => { setSelectedGoal(goal); setShowForecastForm(true); }}
                      className="btn-secondary w-full mt-2"
                    >
                      Generate Forecast
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Forecast Result */}
        {forecast && (
          <div className="card">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Forecast Results</h2>
            <div className={`p-6 rounded-lg mb-6 ${forecast.achievable ? 'bg-green-50 border-2 border-green-500' : 'bg-red-50 border-2 border-red-500'}`}>
              <div className="flex items-center space-x-3 mb-2">
                {forecast.achievable ? <CheckCircle className="w-8 h-8 text-green-600" /> : <XCircle className="w-8 h-8 text-red-600" />}
                <h3 className="text-xl font-bold">{forecast.message}</h3>
              </div>
              <p className="text-gray-700">Goal: <strong>{forecast.goal_name}</strong> - ${forecast.target_amount} in {forecast.timeframe_months} months</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6 mb-6">
              <div>
                <h4 className="font-bold text-gray-900 mb-3">Financial Summary</h4>
                <div className="space-y-2">
                  <div className="flex justify-between p-2 bg-gray-50 rounded"><span>Current Surplus:</span><span className="font-bold">${forecast.current_surplus.toFixed(2)}/mo</span></div>
                  <div className="flex justify-between p-2 bg-blue-50 rounded"><span>Your Proposed Cuts:</span><span className="font-bold text-blue-600">${forecast.total_cuts_proposed.toFixed(2)}/mo</span></div>
                  <div className="flex justify-between p-2 bg-green-50 rounded"><span>New Monthly Surplus:</span><span className="font-bold text-green-600">${forecast.new_monthly_surplus.toFixed(2)}/mo</span></div>
                  <div className="flex justify-between p-2 bg-yellow-50 rounded"><span>Required Savings:</span><span className="font-bold text-yellow-600">${forecast.required_monthly_savings.toFixed(2)}/mo</span></div>
                  {!forecast.achievable && (
                    <div className="flex justify-between p-2 bg-red-50 rounded"><span>Additional Needed:</span><span className="font-bold text-red-600">${forecast.shortfall.toFixed(2)}/mo</span></div>
                  )}
                </div>
              </div>
              <div>
                <h4 className="font-bold text-gray-900 mb-3">Recommended Cuts</h4>
                <div className="space-y-2">
                  {forecast.recommendations?.map((rec, idx) => (
                    <div key={idx} className="p-3 bg-gray-50 rounded">
                      <div className="flex justify-between mb-1">
                        <span className="font-semibold">{rec.category}</span>
                        <span className="text-sm text-gray-600">Cut: ${rec.your_proposed_cut.toFixed(2)}</span>
                      </div>
                      <div className="text-sm text-gray-600">
                        Current: ${rec.current_monthly_spend.toFixed(2)} &rarr; New: ${rec.new_monthly_spend.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {showGoalForm && <GoalFormModal editItem={editingGoal} onClose={() => { setShowGoalForm(false); setEditingGoal(null); }} onSuccess={fetchData} />}
      {showForecastForm && selectedGoal && currentSpending && (
        <ForecastFormModal
          goal={selectedGoal}
          spending={currentSpending}
          onClose={() => { setShowForecastForm(false); setSelectedGoal(null); }}
          onSuccess={(result) => { setForecast(result); setShowForecastForm(false); }}
        />
      )}
    </div>
  );
};

const GoalFormModal = ({ editItem, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    goal_type: editItem?.goal_type || 'emergency',
    custom_name: editItem?.custom_name || '',
    target_amount: editItem?.target_amount || '',
    timeframe_months: editItem?.timeframe_months || '',
    current_saved: editItem?.current_saved || 0
  });
  const [loading, setLoading] = useState(false);
  const isEdit = !!editItem;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await axios.put(`${API}/tier3/goals/${editItem.id}`, formData, { withCredentials: true });
        toast.success('Goal updated successfully!');
      } else {
        await axios.post(`${API}/tier3/goals`, formData, { withCredentials: true });
        toast.success('Goal created successfully!');
      }
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(`Failed to ${isEdit ? 'update' : 'create'} goal`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h3 className="text-xl font-bold text-gray-900 mb-4">{isEdit ? 'Edit Savings Goal' : 'Create Savings Goal'}</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Goal Type</label>
            <select value={formData.goal_type} onChange={(e) => setFormData({ ...formData, goal_type: e.target.value })} className="input-field" required>
              {GOAL_TYPES.map((type) => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Custom Name (Optional)</label>
            <input type="text" value={formData.custom_name} onChange={(e) => setFormData({ ...formData, custom_name: e.target.value })} className="input-field" placeholder="e.g., Hawaii Vacation" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Target Amount ($)</label>
            <input type="number" step="0.01" value={formData.target_amount} onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })} className="input-field" placeholder="5000" required />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Timeframe (Months)</label>
            <input type="number" value={formData.timeframe_months} onChange={(e) => setFormData({ ...formData, timeframe_months: e.target.value })} className="input-field" placeholder="3" required />
          </div>
          <div className="flex space-x-3">
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? (isEdit ? 'Updating...' : 'Creating...') : (isEdit ? 'Update Goal' : 'Create Goal')}</button>
            <button type="button" onClick={onClose} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ForecastFormModal = ({ goal, spending, onClose, onSuccess }) => {
  const [cuttingPreferences, setCuttingPreferences] = useState({});
  const [percentageInputs, setPercentageInputs] = useState({});
  const [loading, setLoading] = useState(false);

  const handleDollarChange = (category, amount) => {
    if (amount === '' || amount === null) {
      const newPrefs = { ...cuttingPreferences }; delete newPrefs[category]; setCuttingPreferences(newPrefs);
      const newPercs = { ...percentageInputs }; delete newPercs[category]; setPercentageInputs(newPercs);
    } else {
      setCuttingPreferences({ ...cuttingPreferences, [category]: parseFloat(amount) || 0 });
      const newPercs = { ...percentageInputs }; delete newPercs[category]; setPercentageInputs(newPercs);
    }
  };

  const handlePercentageChange = (category, percentage, currentAmount) => {
    if (percentage === '' || percentage === null) {
      const newPrefs = { ...cuttingPreferences }; delete newPrefs[category]; setCuttingPreferences(newPrefs);
      const newPercs = { ...percentageInputs }; delete newPercs[category]; setPercentageInputs(newPercs);
    } else {
      const dollarValue = (currentAmount * (parseFloat(percentage) || 0)) / 100;
      setCuttingPreferences({ ...cuttingPreferences, [category]: dollarValue });
      setPercentageInputs({ ...percentageInputs, [category]: percentage });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/tier3/forecast`, { goal_id: goal.id, cutting_preferences: cuttingPreferences }, { withCredentials: true });
      toast.success('Forecast generated!');
      onSuccess(data);
    } catch (error) {
      toast.error('Failed to generate forecast');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6 overflow-y-auto">
      <div className="bg-white rounded-lg p-6 w-full max-w-3xl my-8">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Plan Your Savings for: {goal.custom_name || goal.goal_type}</h3>
        <p className="text-gray-600 mb-2">Enter how much you want to cut from each category per month</p>
        <p className="text-sm text-blue-600 mb-4">Tip: Use dollar amount OR percentage (not both)</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="max-h-96 overflow-y-auto space-y-3">
            {spending.category_breakdown.slice(0, 10).map((cat) => (
              <div key={cat.category} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-semibold text-gray-900">{cat.category}</p>
                    <p className="text-sm text-gray-600">Current: ${cat.amount.toFixed(2)} ({cat.percentage}%)</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                      <input
                        type="number" step="0.01" min="0" max={cat.amount} placeholder="0.00"
                        value={percentageInputs[cat.category] ? '' : (cuttingPreferences[cat.category] || '')}
                        onChange={(e) => handleDollarChange(cat.category, e.target.value)}
                        disabled={!!percentageInputs[cat.category]}
                        className={`w-28 pl-7 pr-2 py-2 border-2 rounded-lg text-right ${percentageInputs[cat.category] ? 'bg-gray-100 border-gray-200 cursor-not-allowed' : 'border-green-300 focus:border-green-500 focus:outline-none'}`}
                      />
                    </div>
                    <span className="text-gray-400 font-semibold">OR</span>
                    <div className="relative">
                      <input
                        type="number" step="1" min="0" max="100" placeholder="0"
                        value={percentageInputs[cat.category] || ''}
                        onChange={(e) => handlePercentageChange(cat.category, e.target.value, cat.amount)}
                        disabled={!percentageInputs[cat.category] && cuttingPreferences[cat.category] > 0}
                        className={`w-20 pr-7 pl-2 py-2 border-2 rounded-lg text-right ${!percentageInputs[cat.category] && cuttingPreferences[cat.category] > 0 ? 'bg-gray-100 border-gray-200 cursor-not-allowed' : 'border-blue-300 focus:border-blue-500 focus:outline-none'}`}
                      />
                      <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500">%</span>
                    </div>
                  </div>
                </div>
                {cuttingPreferences[cat.category] > 0 && (
                  <div className="text-sm text-green-600 font-semibold text-right">
                    Cutting: ${cuttingPreferences[cat.category].toFixed(2)}
                    {percentageInputs[cat.category] && ` (${percentageInputs[cat.category]}%)`}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="bg-gradient-to-r from-blue-50 to-green-50 p-4 rounded-lg border-2 border-blue-200">
            <p className="text-lg font-bold text-gray-900">Total Monthly Cuts: ${Object.values(cuttingPreferences).reduce((a, b) => a + b, 0).toFixed(2)}</p>
          </div>
          <div className="flex space-x-3">
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Calculating...' : 'Generate Forecast'}</button>
            <button type="button" onClick={onClose} className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Tier3Forecasting;
