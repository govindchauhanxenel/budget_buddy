import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, Crown, Check, ArrowLeft, CreditCard, Star, Zap } from 'lucide-react';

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

  if (userTier !== 'free') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <Crown className="w-20 h-20 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-900 mb-4">You're Premium! 🎉</h2>
          <p className="text-gray-600 mb-6">You have access to all features.</p>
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
            <h1 className="text-2xl font-bold text-gray-900">Budget Fast</h1>
          </div>
          <button data-testid="premium-back-btn" onClick={() => navigate('/dashboard')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
            <span className="text-gray-700 font-medium">Back to Dashboard</span>
          </button>
        </div>
      </header>

      <main className="container mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <h2 className="text-5xl font-bold text-gray-900 mb-4">Simple, Affordable Pricing</h2>
          <p className="text-xl text-gray-600">Choose the plan that works for you</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {/* Free Tier */}
          <div className="card border-2 border-gray-200">
            <div className="text-center mb-6">
              <DollarSign className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Free</h3>
              <div className="text-5xl font-bold text-gray-900 mb-2">$0</div>
              <p className="text-gray-600">Forever</p>
            </div>
            <ul className="space-y-3 mb-6">
              {[
                'Unlimited Income Tracking',
                'Unlimited Expense Tracking', 
                '23+ Expense Categories',
                'Basic Dashboard',
                'Income vs Expense Charts'
              ].map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0" />
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>
            <div className="text-center py-3 bg-gray-100 rounded-lg font-semibold text-gray-700">Current Plan</div>
          </div>

          {/* Premium Tier - Monthly */}
          <div className="card border-2 border-blue-600 shadow-lg">
            <div className="text-center mb-6">
              <Star className="w-12 h-12 text-blue-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Premium</h3>
              <div className="flex items-baseline justify-center space-x-2 mb-2">
                <span className="text-5xl font-bold text-blue-600">$2.99</span>
                <span className="text-gray-600">/month</span>
              </div>
              <p className="text-sm text-gray-500">Billed monthly</p>
            </div>
            <ul className="space-y-3 mb-6">
              {[
                'Everything in Free',
                'Monthly Tallying (10 categories)',
                'Cost Analysis',
                'Spending Graphs',
                'Financial Forecasting',
                'Goal Planning',
                'Smart Recommendations',
                '2FA Security'
              ].map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <Check className="w-5 h-5 text-blue-600 flex-shrink-0" />
                  <span className="text-gray-700 text-sm">{feature}</span>
                </li>
              ))}
            </ul>

            <button
              data-testid="monthly-upgrade-btn"
              onClick={() => handleUpgrade('tier2')}
              disabled={loading && selectedTier === 'tier2'}
              className="btn-secondary w-full py-3"
            >
              {loading && selectedTier === 'tier2' ? 'Processing...' : 'Get Monthly'}
            </button>
          </div>

          {/* Premium Tier - Annual (BEST DEAL) */}
          <div className="card border-4 border-green-600 relative shadow-2xl">
            <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-yellow-400 to-yellow-600 text-white px-6 py-2 rounded-full text-sm font-bold flex items-center space-x-2">
              <Crown className="w-4 h-4" />
              <span>BEST DEAL - SAVE 33%</span>
            </div>
            <div className="text-center mb-6 mt-4">
              <Crown className="w-12 h-12 text-green-600 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Premium Annual</h3>
              <div className="flex items-baseline justify-center space-x-2 mb-2">
                <span className="text-5xl font-bold text-green-600">$1.99</span>
                <span className="text-gray-600">/month</span>
              </div>
              <p className="text-sm text-green-600 font-semibold">$23.88 billed annually</p>
              <p className="text-xs text-gray-500 mt-1">Save $12 per year vs monthly!</p>
            </div>
            <ul className="space-y-3 mb-6">
              {[
                'Everything in Premium Monthly',
                '✨ Save 33% with annual billing',
                '🎯 All forecasting features',
                '📊 Advanced analytics',
                '🔒 Priority support',
                '💰 Best value for serious budgeters'
              ].map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <Check className="w-5 h-5 text-green-600 flex-shrink-0" />
                  <span className="text-gray-700 text-sm">{feature}</span>
                </li>
              ))}
            </ul>

            {/* Upgrade Button */}
            <button
              data-testid="annual-upgrade-btn"
              onClick={() => handleUpgrade('annual')}
              disabled={loading && selectedTier === 'annual'}
              className="btn-primary w-full text-lg py-4 shadow-lg hover:shadow-xl"
            >
              {loading && selectedTier === 'annual' ? 'Processing...' : 'Get Annual (Best Deal!)'}
            </button>

            <p className="text-center text-gray-500 text-xs mt-4">
              Cancel anytime • 30-day money-back guarantee
            </p>
          </div>
        </div>

        {/* Savings Callout */}
        <div className="max-w-4xl mx-auto mt-8 bg-gradient-to-r from-yellow-50 to-green-50 p-6 rounded-lg border-2 border-yellow-200">
          <div className="text-center">
            <p className="text-lg font-bold text-gray-900 mb-2">💡 Smart Choice: Go Annual!</p>
            <p className="text-gray-700">Pay for 10 months, get 2 months FREE. That's like having premium for just <span className="font-bold text-green-600">$1.99/month</span> instead of $2.99/month</p>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-600 mb-3">Secure payment powered by Stripe</p>
          <div className="flex justify-center items-center space-x-4 text-gray-500 text-sm">
            <CreditCard className="w-6 h-6" />
            <span>Credit Card</span>
            <span>•</span>
            <span>Apple Pay</span>
            <span>•</span>
            <span>Google Pay</span>
          </div>
        </div>

        {/* Feature Comparison */}
        <div className="max-w-4xl mx-auto mt-16">
          <h3 className="text-2xl font-bold text-center text-gray-900 mb-8">Why Upgrade?</h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-6 bg-white rounded-lg shadow">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Zap className="w-8 h-8 text-green-600" />
              </div>
              <h4 className="font-bold text-lg mb-2">Smart Forecasting</h4>
              <p className="text-gray-600 text-sm">AI-powered insights show if your savings goals are achievable</p>
            </div>
            <div className="text-center p-6 bg-white rounded-lg shadow">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Star className="w-8 h-8 text-blue-600" />
              </div>
              <h4 className="font-bold text-lg mb-2">Deep Analytics</h4>
              <p className="text-gray-600 text-sm">Track 3 categories in detail with monthly comparisons</p>
            </div>
            <div className="text-center p-6 bg-white rounded-lg shadow">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Crown className="w-8 h-8 text-purple-600" />
              </div>
              <h4 className="font-bold text-lg mb-2">Goal Planning</h4>
              <p className="text-gray-600 text-sm">Plan for emergencies, travel, home purchase & more</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PremiumPage;
