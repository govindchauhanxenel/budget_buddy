import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DollarSign, User, Mail, Phone, ArrowLeft, Crown, LogOut } from 'lucide-react';
import { toast } from 'sonner';

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useAuth();
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await updateProfile(formData);
    if (result.success) {
      toast.success('Profile updated successfully');
    } else {
      toast.error(result.error);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <DollarSign className="w-8 h-8 text-green-600" />
              <h1 className="text-2xl font-bold text-gray-900">Budget Fast</h1>
            </div>
            <button
              data-testid="back-to-dashboard-btn"
              onClick={() => navigate('/dashboard')}
              className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
              <span className="text-gray-700 font-medium">Back to Dashboard</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-8">
        <div className="max-w-2xl mx-auto">
          {/* Premium Badge */}
          {user?.subscription_tier !== 'free' && (
            <div data-testid="premium-badge" className="bg-gradient-to-r from-yellow-400 to-yellow-600 text-white p-4 rounded-lg mb-6 flex items-center space-x-3">
              <Crown className="w-8 h-8" />
              <div>
                <h3 className="font-bold text-lg">Premium Member</h3>
                <p className="text-sm opacity-90">You have access to all premium features</p>
              </div>
            </div>
          )}

          {/* Profile Card */}
          <div className="card">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Profile Settings</h2>

            {/* Email Display */}
            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="input-field pl-12 bg-gray-100 cursor-not-allowed"
                />
              </div>
              <p className="text-sm text-gray-500 mt-1">Email cannot be changed</p>
            </div>

            {/* Profile Form */}
            <form data-testid="profile-form" onSubmit={handleSubmit} className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">First Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      data-testid="profile-firstname-input"
                      type="text"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      className="input-field pl-12"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Last Name</label>
                  <input
                    data-testid="profile-lastname-input"
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Phone Number (Optional - For Future 2FA)
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    data-testid="profile-phone-input"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="input-field pl-12"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
                <p className="text-sm text-gray-500 mt-1">Add your phone number for future two-factor authentication</p>
              </div>

              <button
                data-testid="profile-save-btn"
                type="submit"
                disabled={loading}
                className="btn-primary w-full"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>

              <button
                data-testid="profile-logout-btn"
                type="button"
                onClick={handleLogout}
                className="w-full mt-4 flex items-center justify-center space-x-2 px-6 py-3 bg-red-50 text-red-600 rounded-lg font-semibold hover:bg-red-100 transition"
              >
                <LogOut className="w-5 h-5" />
                <span>Logout</span>
              </button>
            </form>
          </div>

          {/* Premium Upgrade CTA */}
          {user?.subscription_tier === 'free' && (
            <div className="card mt-6 bg-gradient-to-r from-green-600 to-blue-600 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold mb-2">Upgrade to Premium</h3>
                  <p className="opacity-90">Unlock advanced budgeting features and insights</p>
                </div>
                <button
                  data-testid="profile-upgrade-btn"
                  onClick={() => navigate('/premium')}
                  className="bg-white text-green-600 px-6 py-3 rounded-lg font-bold hover:shadow-xl transition"
                >
                  Upgrade Now
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;
