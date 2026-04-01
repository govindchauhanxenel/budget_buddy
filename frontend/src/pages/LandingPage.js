import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ArrowRight, DollarSign, TrendingUp, Shield, Sparkles } from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isPrinting, setIsPrinting] = React.useState(false);

  // Detect print to prevent navigation
  React.useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);
    
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  React.useEffect(() => {
    // Don't redirect during printing
    if (user && !isPrinting) {
      navigate('/dashboard');
    }
  }, [user, navigate, isPrinting]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50">
      {/* Header */}
      <header className="container mx-auto px-6 py-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <DollarSign className="w-8 h-8 text-green-600" />
            <h1 className="text-2xl font-bold text-gray-900">BuddyGet</h1>
          </div>
          <div className="flex space-x-4">
            <button
              data-testid="landing-login-btn"
              onClick={() => navigate('/login')}
              className="px-6 py-2 text-green-600 font-semibold hover:bg-green-50 rounded-lg transition"
            >
              Login
            </button>
            <button
              data-testid="landing-signup-btn"
              onClick={() => navigate('/register')}
              className="btn-primary"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-6 py-20">
        <div className="text-center max-w-4xl mx-auto">
          <h2 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
            Take Control of Your{' '}
            <span className="bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent">
              Finances
            </span>
          </h2>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            BuddyGet is your easy-to-use budget tool that helps you track income, manage expenses, and achieve your financial goals.
          </p>
          <button
            data-testid="hero-cta-btn"
            onClick={() => navigate('/register')}
            className="btn-primary text-lg px-8 py-4 inline-flex items-center space-x-2"
          >
            <span>Start Free Today</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-6 py-20">
        <div className="grid md:grid-cols-3 gap-8">
          <div data-testid="feature-income" className="card text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Track Income</h3>
            <p className="text-gray-600">
              Add multiple income entries just like a banking app. Keep track of all your earnings in one place.
            </p>
          </div>

          <div data-testid="feature-expenses" className="card text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <DollarSign className="w-8 h-8 text-blue-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Manage Expenses</h3>
            <p className="text-gray-600">
              Categorize expenses with 20+ built-in categories and subcategories. Know exactly where your money goes.
            </p>
          </div>

          <div data-testid="feature-insights" className="card text-center">
            <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-8 h-8 text-purple-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Smart Insights</h3>
            <p className="text-gray-600">
              Get visual breakdowns of your spending habits and see your financial health at a glance.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-6 py-20">
        <div className="bg-gradient-to-r from-green-600 to-blue-600 rounded-2xl p-12 text-center text-white">
          <Shield className="w-16 h-16 mx-auto mb-4" />
          <h2 className="text-4xl font-bold mb-4">Ready to Get Started?</h2>
          <p className="text-xl mb-8 opacity-90">
            Join thousands of users who are already managing their budgets smarter.
          </p>
          <button
            data-testid="cta-section-btn"
            onClick={() => navigate('/register')}
            className="bg-white text-green-600 px-8 py-4 rounded-lg font-bold text-lg hover:shadow-xl transition"
          >
            Create Free Account
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="container mx-auto px-6 py-8 border-t border-gray-200">
        <div className="text-center text-gray-600">
          <p>&copy; 2026 BuddyGet. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
