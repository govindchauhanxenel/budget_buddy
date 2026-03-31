import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import { toast } from 'sonner';
import { DollarSign, Crown, Check, ArrowLeft, CreditCard } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const PremiumPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const origin_url = window.location.origin;
      const { data } = await axios.post(`${API}/payments/checkout`, { origin_url }, { withCredentials: true });
      window.location.href = data.url;
    } catch (error) {
      toast.error('Failed to initiate payment');
      setLoading(false);
    }
  };

  if (user?.is_premium) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <Crown className="w-20 h-20 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-900 mb-4">You're Already Premium!</h2>
          <p className="text-gray-600 mb-6">You have access to all premium features.</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn-primary"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50">
      {/* Header */}
      <header className="container mx-auto px-6 py-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <DollarSign className="w-8 h-8 text-green-600" />
            <h1 className="text-2xl font-bold text-gray-900">BuddyGet</h1>
          </div>
          <button
            data-testid="premium-back-btn"
            onClick={() => navigate('/dashboard')}
            className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
            <span className="text-gray-700 font-medium">Back to Dashboard</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-12">
        <div className="max-w-4xl mx-auto text-center mb-12">
          <div className="w-20 h-20 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Crown className="w-12 h-12 text-white" />
          </div>
          <h2 className="text-5xl font-bold text-gray-900 mb-4">
            Upgrade to <span className="bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent">Premium</span>
          </h2>
          <p className="text-xl text-gray-600">
            Unlock advanced features and take your budgeting to the next level
          </p>
        </div>

        {/* Pricing Card */}
        <div className="max-w-md mx-auto">
          <div className="card border-2 border-green-600">
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Premium Plan</h3>
              <div className="flex items-baseline justify-center space-x-2">
                <span className="text-5xl font-bold text-green-600">$9.99</span>
                <span className="text-gray-600">one-time</span>
              </div>
            </div>

            {/* Features List */}
            <ul className="space-y-4 mb-8">
              {[
                'Unlimited Income & Expense Tracking',
                'Advanced Tallying & Reconciliation',
                'Custom Category Creation',
                'Export Reports (PDF, CSV)',
                'Budget Alerts & Notifications',
                'Multi-Currency Support',
                'Priority Customer Support',
                'Dark Mode & Themes'
              ].map((feature, index) => (
                <li key={index} className="flex items-center space-x-3">
                  <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Check className="w-4 h-4 text-green-600" />
                  </div>
                  <span className="text-gray-700">{feature}</span>
                </li>
              ))}
            </ul>

            {/* Payment Methods */}
            <div className="mb-6">
              <p className="text-sm text-gray-600 text-center mb-3">Secure payment powered by Stripe</p>
              <div className="flex justify-center items-center space-x-4">
                <CreditCard className="w-8 h-8 text-gray-400" />
                <span className="text-sm text-gray-500">Apple Pay</span>
                <span className="text-sm text-gray-500">Google Pay</span>
              </div>
            </div>

            {/* Upgrade Button */}
            <button
              data-testid="premium-upgrade-btn"
              onClick={handleUpgrade}
              disabled={loading}
              className="btn-primary w-full text-lg py-4"
            >
              {loading ? 'Processing...' : 'Upgrade to Premium'}
            </button>
          </div>

          <p className="text-center text-gray-500 text-sm mt-6">
            Secure checkout. Cancel anytime. 30-day money-back guarantee.
          </p>
        </div>
      </main>
    </div>
  );
};

export default PremiumPage;
