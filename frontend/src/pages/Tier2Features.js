import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, ArrowLeft, TrendingUp, Target, PieChart, Tag, Printer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RePieChart, Pie, Cell, Legend } from 'recharts';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Tier2Features = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [categories, setCategories] = useState({});
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [tallyingReport, setTallyingReport] = useState(null);
  const [spendingAnalysis, setSpendingAnalysis] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [categoriesRes, selectedRes, analysisRes, expensesRes] = await Promise.all([
        axios.get(`${API}/expenses/categories`, { withCredentials: true }),
        axios.get(`${API}/tier2/tallying/categories`, { withCredentials: true }),
        axios.get(`${API}/tier2/spending-analysis`, { withCredentials: true }),
        axios.get(`${API}/expenses`, { withCredentials: true })
      ]);
      
      setCategories(categoriesRes.data);
      setSelectedCategories(selectedRes.data.selected_categories || []);
      setSpendingAnalysis(analysisRes.data);
      setExpenses(expensesRes.data);
      
      if (selectedRes.data.selected_categories && selectedRes.data.selected_categories.length > 0) {
        const reportRes = await axios.get(`${API}/tier2/tallying/report`, { withCredentials: true });
        setTallyingReport(reportRes.data);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCategorySelection = async (category) => {
    let newSelection = [...selectedCategories];
    if (newSelection.includes(category)) {
      newSelection = newSelection.filter(c => c !== category);
    } else {
      if (newSelection.length >= 3) {
        toast.error('You can select maximum 3 categories');
        return;
      }
      newSelection.push(category);
    }
    
    setSelectedCategories(newSelection);
    
    try {
      await axios.post(`${API}/tier2/tallying/categories`, 
        { selected_categories: newSelection }, 
        { withCredentials: true }
      );
      toast.success('Categories updated');
      fetchData();
    } catch (error) {
      toast.error('Failed to update categories');
    }
  };

  const updateCostType = async (expenseId, costType) => {
    try {
      await axios.patch(`${API}/expenses/${expenseId}/cost-type?cost_type=${costType}`, {}, { withCredentials: true });
      toast.success('Cost type updated');
      fetchData();
    } catch (error) {
      toast.error('Failed to update cost type');
    }
  };

  const COLORS = ['#10B981', '#3B82F6', '#F59E0B'];
  const costBreakdown = spendingAnalysis ? [
    { name: 'Fixed', value: spendingAnalysis.cost_breakdown.fixed },
    { name: 'Variable', value: spendingAnalysis.cost_breakdown.variable },
    { name: 'Unspecified', value: spendingAnalysis.cost_breakdown.unspecified }
  ].filter(item => item.value > 0) : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 no-print">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <DollarSign className="w-8 h-8 text-green-600" />
              <h1 className="text-2xl font-bold text-gray-900">BuddyGet - Tier 2 Features</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button onClick={() => window.print()} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
                <Printer className="w-5 h-5 text-gray-600" />
                <span className="text-gray-700 font-medium">Print Report</span>
              </button>
              <button onClick={() => navigate('/dashboard')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
                <ArrowLeft className="w-5 h-5 text-gray-600" />
                <span className="text-gray-700 font-medium">Back to Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        {/* Print Header */}
        <div className="hidden print-header">
          <h1>Tier 2 Analysis Report</h1>
          <p>Generated on {new Date().toLocaleDateString()}</p>
        </div>
        {/* Category Selection */}
        <div className="card mb-8">
          <div className="flex items-center space-x-3 mb-4">
            <Target className="w-6 h-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">Select 3 Categories to Track</h2>
          </div>
          <p className="text-gray-600 mb-4 no-print">Choose up to 3 expense categories for detailed monthly tallying and analysis</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 no-print">
            {Object.keys(categories).map((category) => (
              <button
                key={category}
                onClick={() => handleCategorySelection(category)}
                className={`p-3 rounded-lg font-semibold transition ${
                  selectedCategories.includes(category)
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Tallying Report */}
        {tallyingReport && Object.keys(tallyingReport).length > 0 && (
          <div className="card mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <PieChart className="w-6 h-6 text-green-600" />
              <h2 className="text-2xl font-bold text-gray-900">Detailed Tallying Report</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {Object.entries(tallyingReport).map(([category, data]) => (
                <div key={category} className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="font-bold text-lg text-gray-900 mb-2">{category}</h3>
                  <p className="text-3xl font-bold text-blue-600 mb-2">${data.total.toFixed(2)}</p>
                  <p className="text-sm text-gray-600">{data.count} transactions</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fixed vs Variable Analysis */}
        {spendingAnalysis && (
          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="card">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Cost Breakdown</h3>
              <ResponsiveContainer width="100%" height={300}>
                <RePieChart>
                  <Pie data={costBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                    {costBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </RePieChart>
              </ResponsiveContainer>
            </div>
            <div className="card">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Cost Summary</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                  <span className="font-semibold text-gray-700">Fixed Costs</span>
                  <span className="text-xl font-bold text-green-600">${spendingAnalysis.cost_breakdown.fixed.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                  <span className="font-semibold text-gray-700">Variable Costs</span>
                  <span className="text-xl font-bold text-blue-600">${spendingAnalysis.cost_breakdown.variable.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="font-semibold text-gray-700">Unspecified</span>
                  <span className="text-xl font-bold text-gray-600">${spendingAnalysis.cost_breakdown.unspecified.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tag Expenses */}
        <div className="card">
          <div className="flex items-center space-x-3 mb-4">
            <Tag className="w-6 h-6 text-purple-600" />
            <h2 className="text-2xl font-bold text-gray-900">Tag Your Expenses</h2>
          </div>
          <p className="text-gray-600 mb-4">Mark your expenses as Fixed (recurring, same amount) or Variable (changes monthly)</p>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {expenses.slice(0, 20).map((expense) => (
              <div key={expense.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-semibold text-gray-900">{expense.category}</p>
                  <p className="text-sm text-gray-600">{expense.description || 'No description'} - ${expense.amount}</p>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => updateCostType(expense.id, 'fixed')}
                    className={`px-3 py-1 rounded text-sm font-semibold ${
                      expense.cost_type === 'fixed' ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    Fixed
                  </button>
                  <button
                    onClick={() => updateCostType(expense.id, 'variable')}
                    className={`px-3 py-1 rounded text-sm font-semibold ${
                      expense.cost_type === 'variable' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    Variable
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Tier2Features;
