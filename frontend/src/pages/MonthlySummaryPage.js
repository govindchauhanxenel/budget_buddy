import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DollarSign, ArrowLeft, TrendingUp, TrendingDown, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle, Info, BarChart3, PieChart as PieChartIcon, Lightbulb, Mail } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import jsPDF from 'jspdf';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const MonthlySummaryPage = () => {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSummary();
  }, [selectedMonth, selectedYear]);

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API}/dashboard/monthly-summary/${selectedYear}/${selectedMonth}`, { withCredentials: true });
      setSummary(data);
    } catch (error) {
      console.error('Error fetching summary:', error);
      toast.error('Failed to load summary');
    } finally {
      setLoading(false);
    }
  };

  const goToPrev = () => {
    if (selectedMonth === 1) { setSelectedMonth(12); setSelectedYear(y => y - 1); }
    else setSelectedMonth(m => m - 1);
  };

  const goToNext = () => {
    if (selectedMonth === 12) { setSelectedMonth(1); setSelectedYear(y => y + 1); }
    else setSelectedMonth(m => m + 1);
  };

  const exportSummaryPDF = () => {
    if (!summary) return;
    const doc = new jsPDF();
    const s = summary;
    
    doc.setFontSize(22);
    doc.setTextColor(16, 185, 129);
    doc.text('Budget Fast', 20, 20);
    doc.setFontSize(16);
    doc.setTextColor(60);
    doc.text(`Monthly Summary: ${s.month_label}`, 20, 32);
    doc.setFontSize(10);
    doc.setTextColor(150);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 40);
    doc.line(20, 44, 190, 44);
    
    let y = 54;
    doc.setFontSize(13);
    doc.setTextColor(0);
    doc.text('Overview', 20, y); y += 10;
    doc.setFontSize(10);
    doc.setTextColor(16, 185, 129);
    doc.text(`Income: $${s.income.current.toFixed(2)}  (${s.income.change >= 0 ? '+' : ''}${s.income.change_pct}% vs last month)`, 20, y); y += 7;
    doc.setTextColor(239, 68, 68);
    doc.text(`Expenses: $${s.expenses.current.toFixed(2)}  (${s.expenses.change >= 0 ? '+' : ''}${s.expenses.change_pct}% vs last month)`, 20, y); y += 7;
    doc.setTextColor(59, 130, 246);
    doc.text(`Balance: $${s.balance.toFixed(2)}  |  Savings Rate: ${s.savings_rate}%`, 20, y); y += 7;
    doc.setTextColor(100);
    doc.text(`Fixed Expenses: $${s.fixed_expenses.toFixed(2)}  |  Variable: $${s.variable_expenses.toFixed(2)}`, 20, y); y += 12;
    
    doc.setFontSize(13);
    doc.setTextColor(0);
    doc.text('Top Spending Categories', 20, y); y += 8;
    doc.setFontSize(10);
    s.top_categories.forEach(cat => {
      doc.setTextColor(100);
      doc.text(`${cat.category}: $${cat.amount.toFixed(2)}`, 25, y); y += 6;
    });
    y += 6;
    
    if (s.budget_limits.length > 0) {
      doc.setFontSize(13);
      doc.setTextColor(0);
      doc.text('Budget Limits', 20, y); y += 8;
      doc.setFontSize(10);
      s.budget_limits.forEach(l => {
        const color = l.status === 'exceeded' ? [239, 68, 68] : l.status === 'warning' ? [245, 158, 11] : [16, 185, 129];
        doc.setTextColor(...color);
        doc.text(`${l.category}: $${l.spent.toFixed(2)} / $${l.limit.toFixed(2)} (${l.percentage}%) - ${l.status.toUpperCase()}`, 25, y); y += 6;
      });
      y += 6;
    }
    
    doc.setFontSize(13);
    doc.setTextColor(0);
    doc.text('Insights', 20, y); y += 8;
    doc.setFontSize(10);
    s.insights.forEach(i => {
      doc.setTextColor(i.type === 'positive' ? 16 : i.type === 'warning' || i.type === 'negative' ? 239 : 100, i.type === 'positive' ? 185 : i.type === 'warning' || i.type === 'negative' ? 68 : 100, i.type === 'positive' ? 129 : 68);
      const lines = doc.splitTextToSize(i.text, 160);
      lines.forEach(line => { if (y > 275) { doc.addPage(); y = 20; } doc.text(line, 25, y); y += 6; });
    });
    
    doc.save(`budget-fast-summary-${s.month_label.replace(/\s/g, '-').toLowerCase()}.pdf`);
    toast.success('Summary PDF exported!');
  };

  const insightIcon = (type) => {
    switch (type) {
      case 'positive': return <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />;
      case 'warning': case 'negative': return <AlertTriangle className="w-5 h-5 text-yellow-500 shrink-0" />;
      default: return <Info className="w-5 h-5 text-blue-500 shrink-0" />;
    }
  };

  const insightBg = (type) => {
    switch (type) {
      case 'positive': return 'bg-green-50 border-green-200';
      case 'warning': case 'negative': return 'bg-yellow-50 border-yellow-200';
      default: return 'bg-blue-50 border-blue-200';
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
              <h1 className="text-2xl font-bold text-gray-900">Monthly Summary</h1>
            </div>
            <button onClick={() => navigate('/dashboard')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
              <span className="text-gray-700 font-medium">Back to Dashboard</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8 max-w-4xl">
        {/* Month Navigation */}
        <div className="flex items-center justify-between mb-8 bg-white rounded-xl p-4 shadow-sm border border-gray-100">
          <button data-testid="summary-prev-btn" onClick={goToPrev} className="p-2 hover:bg-gray-100 rounded-full transition">
            <ChevronLeft className="w-6 h-6 text-gray-700" />
          </button>
          <h2 data-testid="summary-month-label" className="text-2xl font-bold text-gray-900">{MONTH_NAMES[selectedMonth - 1]} {selectedYear}</h2>
          <button data-testid="summary-next-btn" onClick={goToNext} className="p-2 hover:bg-gray-100 rounded-full transition">
            <ChevronRight className="w-6 h-6 text-gray-700" />
          </button>
        </div>

        {summary && (
          <>
            {/* Key Metrics */}
            <div className="grid md:grid-cols-4 gap-4 mb-8">
              <div data-testid="summary-income" className="p-5 rounded-xl bg-white shadow-sm border-l-4 border-green-500">
                <p className="text-sm text-gray-500 mb-1">Income</p>
                <p className="text-2xl font-bold text-green-600">${summary.income.current.toFixed(2)}</p>
                <p className={`text-xs mt-1 font-semibold ${summary.income.change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {summary.income.change >= 0 ? '+' : ''}{summary.income.change_pct}% vs {summary.prev_month_label}
                </p>
              </div>
              <div data-testid="summary-expenses" className="p-5 rounded-xl bg-white shadow-sm border-l-4 border-red-500">
                <p className="text-sm text-gray-500 mb-1">Expenses</p>
                <p className="text-2xl font-bold text-red-600">${summary.expenses.current.toFixed(2)}</p>
                <p className={`text-xs mt-1 font-semibold ${summary.expenses.change <= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {summary.expenses.change >= 0 ? '+' : ''}{summary.expenses.change_pct}% vs {summary.prev_month_label}
                </p>
              </div>
              <div data-testid="summary-balance" className="p-5 rounded-xl bg-white shadow-sm border-l-4 border-blue-500">
                <p className="text-sm text-gray-500 mb-1">Balance</p>
                <p className={`text-2xl font-bold ${summary.balance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>${summary.balance.toFixed(2)}</p>
                <p className="text-xs text-gray-500 mt-1">{summary.transaction_count.income} income, {summary.transaction_count.expenses} expenses</p>
              </div>
              <div data-testid="summary-savings-rate" className="p-5 rounded-xl bg-white shadow-sm border-l-4 border-purple-500">
                <p className="text-sm text-gray-500 mb-1">Savings Rate</p>
                <p className={`text-2xl font-bold ${summary.savings_rate >= 20 ? 'text-green-600' : summary.savings_rate > 0 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {summary.savings_rate}%
                </p>
                <p className="text-xs text-gray-500 mt-1">{summary.savings_rate >= 20 ? 'Excellent' : summary.savings_rate > 0 ? 'Room to improve' : 'Overspending'}</p>
              </div>
            </div>

            {/* Insights */}
            <div className="card mb-8">
              <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center space-x-2">
                <Lightbulb className="w-5 h-5 text-yellow-500" />
                <span>Insights & Recommendations</span>
              </h3>
              <div className="space-y-3">
                {summary.insights.map((insight, idx) => (
                  <div key={idx} data-testid={`insight-${idx}`} className={`flex items-start space-x-3 p-3 rounded-lg border ${insightBg(insight.type)}`}>
                    {insightIcon(insight.type)}
                    <p className="text-sm text-gray-800">{insight.text}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Spending Breakdown */}
            <div className="grid md:grid-cols-2 gap-6 mb-8">
              <div className="card">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  <span>Top Spending Categories</span>
                </h3>
                {summary.top_categories.length > 0 ? (
                  <div className="space-y-3">
                    {summary.top_categories.map((cat, idx) => {
                      const maxAmt = summary.top_categories[0]?.amount || 1;
                      const pct = (cat.amount / maxAmt) * 100;
                      return (
                        <div key={idx} data-testid={`top-cat-${idx}`}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="font-semibold text-gray-800">{cat.category}</span>
                            <span className="font-bold text-gray-900">${cat.amount.toFixed(2)}</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div className="bg-blue-500 rounded-full h-2 transition-all" style={{ width: `${pct}%` }}></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-4">No expenses this month</p>
                )}
              </div>

              <div className="card">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center space-x-2">
                  <PieChartIcon className="w-5 h-5 text-green-600" />
                  <span>Fixed vs Variable</span>
                </h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-semibold text-green-700">Fixed Expenses</span>
                      <span className="font-bold">${summary.fixed_expenses.toFixed(2)}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div className="bg-green-500 rounded-full h-3" style={{ width: `${summary.expenses.current > 0 ? (summary.fixed_expenses / summary.expenses.current * 100) : 0}%` }}></div>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{summary.expenses.current > 0 ? Math.round(summary.fixed_expenses / summary.expenses.current * 100) : 0}% of total</p>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-semibold text-blue-700">Variable Expenses</span>
                      <span className="font-bold">${summary.variable_expenses.toFixed(2)}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3">
                      <div className="bg-blue-500 rounded-full h-3" style={{ width: `${summary.expenses.current > 0 ? (summary.variable_expenses / summary.expenses.current * 100) : 0}%` }}></div>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{summary.expenses.current > 0 ? Math.round(summary.variable_expenses / summary.expenses.current * 100) : 0}% of total</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Budget Limits */}
            {summary.budget_limits.length > 0 && (
              <div className="card mb-8">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Budget Limit Status</h3>
                <div className="grid md:grid-cols-2 gap-3">
                  {summary.budget_limits.map((l, idx) => (
                    <div key={idx} data-testid={`limit-status-${idx}`} className={`p-4 rounded-lg border-2 ${
                      l.status === 'exceeded' ? 'border-red-400 bg-red-50' :
                      l.status === 'warning' ? 'border-yellow-400 bg-yellow-50' :
                      'border-green-400 bg-green-50'
                    }`}>
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-semibold text-sm">{l.category}</span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          l.status === 'exceeded' ? 'bg-red-200 text-red-800' :
                          l.status === 'warning' ? 'bg-yellow-200 text-yellow-800' :
                          'bg-green-200 text-green-800'
                        }`}>{l.status === 'on_track' ? 'ON TRACK' : l.status.toUpperCase()}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 mb-1">
                        <div className={`rounded-full h-2 ${
                          l.status === 'exceeded' ? 'bg-red-500' : l.status === 'warning' ? 'bg-yellow-500' : 'bg-green-500'
                        }`} style={{ width: `${Math.min(l.percentage, 100)}%` }}></div>
                      </div>
                      <p className="text-xs text-gray-600">${l.spent.toFixed(2)} of ${l.limit.toFixed(2)} ({l.percentage}%)</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Month Comparison */}
            <div className="card mb-8">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Month-over-Month Comparison</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-500 mb-2">Income Trend</p>
                  <div className="flex items-center space-x-2">
                    {summary.income.change >= 0 ? <TrendingUp className="w-5 h-5 text-green-500" /> : <TrendingDown className="w-5 h-5 text-red-500" />}
                    <span className={`text-lg font-bold ${summary.income.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary.income.change >= 0 ? '+' : ''}${summary.income.change.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{summary.prev_month_label}: ${summary.income.previous.toFixed(2)}</p>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-500 mb-2">Expense Trend</p>
                  <div className="flex items-center space-x-2">
                    {summary.expenses.change <= 0 ? <TrendingDown className="w-5 h-5 text-green-500" /> : <TrendingUp className="w-5 h-5 text-red-500" />}
                    <span className={`text-lg font-bold ${summary.expenses.change <= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary.expenses.change >= 0 ? '+' : ''}${summary.expenses.change.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{summary.prev_month_label}: ${summary.expenses.previous.toFixed(2)}</p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-4">
              <button data-testid="export-summary-pdf-btn" onClick={exportSummaryPDF} className="btn-primary flex items-center space-x-2">
                <BarChart3 className="w-5 h-5" />
                <span>Export Summary PDF</span>
              </button>
              <div className="flex items-center space-x-2 px-4 py-2 bg-blue-50 rounded-lg border border-blue-200">
                <Mail className="w-5 h-5 text-blue-500" />
                <span className="text-sm text-blue-700 font-medium">Email delivery available when email service is configured</span>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default MonthlySummaryPage;
