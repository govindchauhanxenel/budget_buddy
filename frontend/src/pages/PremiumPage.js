import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, Crown, Check, ArrowLeft, CreditCard, Star, TrendingUp, Target } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const PremiumPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [selectedTier, setSelectedTier] = useState(null);

  const handleUpgrade = async (tier) => {
    setLoading(true);
    setSelectedTier(tier);
    try {
      const origin_url = window.location.origin;
      const { data } = await axios.post(`${API}/payments/checkout`, { origin_url, tier }, { withCredentials: true });
      window.location.href = data.url;
    } catch (error) {
      toast.error('Failed to initiate payment');
      setLoading(false);
      setSelectedTier(null);
    }
  };

  const userTier = user?.subscription_tier || 'free';

  if (userTier === 'annual') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <Crown className="w-20 h-20 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-900 mb-4">You Have Full Access!</h2>
          <p className="text-gray-600 mb-6">Your annual plan includes all features.</p>
          <button onClick={() => navigate('/dashboard')} className="btn-primary">Go to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50">
      <header className="container mx-auto px-6 py-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <DollarSign className="w-8 h-8 text-green-600" />
            <h1 className="text-2xl font-bold text-gray-900">BuddyGet</h1>
          </div>
          <button data-testid="premium-back-btn" onClick={() => navigate('/dashboard')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
            <span className="text-gray-700 font-medium">Back to Dashboard</span>
          </button>
        </div>
      </header>

      <main className="container mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <h2 className="text-5xl font-bold text-gray-900 mb-4">Choose Your Plan</h2>
          <p className="text-xl text-gray-600">Select the perfect tier for your budgeting needs</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto mb-12">
          {/* Tier 1 - Free */}
          <div className="card border-2 border-gray-200">
            <div className="text-center mb-6">
              <DollarSign className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Tier 1</h3>
              <div className="text-4xl font-bold text-gray-900 mb-2">FREE</div>
              <p className="text-gray-600">Forever</p>
            </div>
            <ul className="space-y-3 mb-6">
              {['Income & Expense Tracking', 'Basic Dashboard', 'Category Management', 'Unlimited Entries'].map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <Check className="w-5 h-5 text-green-600" />
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>
            {userTier === 'free' && <div className="text-center py-3 bg-gray-100 rounded-lg font-semibold text-gray-700">Current Plan</div>}
          </div>

          {/* Tier 2 */}
          <div className="card border-2 border-blue-600">
            <div className="text-center mb-6">
              <Star className="w-12 h-12 text-blue-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Tier 2</h3>
              <div className="flex items-baseline justify-center space-x-2">
                <span className="text-4xl font-bold text-blue-600">$4.99</span>
                <span className="text-gray-600">/month</span>
              </div>
            </div>
            <ul className="space-y-3 mb-6">
              {['Everything in Tier 1', 'Monthly Tallying (3 categories)', '2FA Authentication', 'Spending Graphs & Charts', 'Fixed vs Variable Cost Tracking'].map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <Check className="w-5 h-5 text-blue-600" />
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>
            {userTier === 'tier2' ? (
              <div className="text-center py-3 bg-blue-100 rounded-lg font-semibold text-blue-700">Current Plan</div>
            ) : (
              <button data-testid="tier2-upgrade-btn" onClick={() => handleUpgrade('tier2')} disabled={loading && selectedTier === 'tier2'} className="btn-secondary w-full">
                {loading && selectedTier === 'tier2' ? 'Processing...' : 'Upgrade to Tier 2'}
              </button>
            )}
          </div>

          {/* Tier 3 */}
          <div className="card border-2 border-green-600 relative">
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-green-600 text-white px-4 py-1 rounded-full text-sm font-bold">POPULAR</div>
            <div className="text-center mb-6">
              <Target className="w-12 h-12 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Tier 3</h3>
              <div className="flex items-baseline justify-center space-x-2">
                <span className="text-4xl font-bold text-green-600">$12.99</span>
                <span className="text-gray-600">/month</span>
              </div>
            </div>
            <ul className="space-y-3 mb-6">
              {['Everything in Tier 2', 'Financial Forecasting', 'Goal-Based Savings', 'Smart Cutting Suggestions', 'Scenario Planning', 'AI-Powered Insights'].map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <Check className="w-5 h-5 text-green-600" />
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>
            {userTier === 'tier3' ? (
              <div className="text-center py-3 bg-green-100 rounded-lg font-semibold text-green-700">Current Plan</div>
            ) : (
              <button data-testid="tier3-upgrade-btn" onClick={() => handleUpgrade('tier3')} disabled={loading && selectedTier === 'tier3'} className="btn-primary w-full">
                {loading && selectedTier === 'tier3' ? 'Processing...' : 'Upgrade to Tier 3'}
              </button>
            )}
          </div>
        </div>

        {/* Annual Plan */}
        <div className="max-w-3xl mx-auto card bg-gradient-to-r from-yellow-400 to-yellow-600 text-white border-4 border-yellow-500">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div className="mb-6 md:mb-0">
              <div className="flex items-center space-x-3 mb-3">
                <Crown className="w-10 h-10" />
                <h3 className="text-3xl font-bold">Annual Plan</h3>
              </div>
              <p className="text-lg opacity-90 mb-3">Get ALL Tier 2 + Tier 3 features for one low price</p>
              <div className="flex items-baseline space-x-2 mb-2">
                <span className="text-5xl font-bold">$9.99</span>
                <span className="text-xl">/month</span>
              </div>
              <p className="text-base opacity-95 mb-1">Billed annually at <span className="font-bold">$119.88/year</span></p>
              <p className="text-sm mt-2 bg-white/20 inline-block px-3 py-1 rounded-full font-semibold">💰 Save $36/year vs Tier 3 monthly!</p>
            </div>
            <button data-testid="annual-upgrade-btn" onClick={() => handleUpgrade('annual')} disabled={loading && selectedTier === 'annual'} className="bg-white text-yellow-600 px-8 py-4 rounded-lg font-bold text-lg hover:shadow-xl transition whitespace-nowrap">
              {loading && selectedTier === 'annual' ? 'Processing...' : 'Get Annual Plan'}
            </button>
          </div>
        </div>

        <div className="text-center mt-8">
          <div className="flex justify-center items-center space-x-4 text-gray-500 text-sm">
            <CreditCard className="w-5 h-5" />
            <span>Secure payment by Stripe</span>
            <span>•</span>
            <span>Apple Pay & Google Pay supported</span>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PremiumPage;
