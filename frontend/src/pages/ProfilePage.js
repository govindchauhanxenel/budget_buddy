import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DollarSign, User, Mail, Phone, ArrowLeft, Crown, LogOut, ShieldCheck, Send, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useAuth();
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || ''
  });
  const [loading, setLoading] = useState(false);
  const [phoneStatus, setPhoneStatus] = useState({ phone: null, phone_verified: false });
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [testCode, setTestCode] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);

  useEffect(() => {
    fetchPhoneStatus();
  }, []);

  const fetchPhoneStatus = async () => {
    try {
      const { data } = await axios.get(`${API}/auth/phone-status`, { withCredentials: true });
      setPhoneStatus(data);
    } catch (error) {
      console.error('Error fetching phone status:', error);
    }
  };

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

  const handleSendCode = async () => {
    if (!verifyPhone || verifyPhone.length < 7) {
      toast.error('Please enter a valid phone number');
      return;
    }
    setVerifyLoading(true);
    try {
      const { data } = await axios.post(`${API}/auth/send-verification-code`, { phone: verifyPhone }, { withCredentials: true });
      setCodeSent(true);
      if (data.code_for_testing) {
        setTestCode(data.code_for_testing);
        toast.info(`Verification code: ${data.code_for_testing}`, { duration: 15000 });
      }
      toast.success('Verification code sent!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send code');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verifyCode || verifyCode.length !== 6) {
      toast.error('Please enter the 6-digit code');
      return;
    }
    setVerifyLoading(true);
    try {
      await axios.post(`${API}/auth/verify-phone-code`, { code: verifyCode }, { withCredentials: true });
      toast.success('Phone number verified!');
      setShowVerifyModal(false);
      setCodeSent(false);
      setVerifyCode('');
      setTestCode('');
      fetchPhoneStatus();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Invalid code');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <DollarSign className="w-8 h-8 text-green-600" />
              <h1 className="text-2xl font-bold text-gray-900">Budget Fast</h1>
            </div>
            <button data-testid="back-to-dashboard-btn" onClick={() => navigate('/dashboard')} className="flex items-center space-x-2 px-4 py-2 hover:bg-gray-100 rounded-lg transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
              <span className="text-gray-700 font-medium">Back to Dashboard</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <div className="max-w-2xl mx-auto">
          {user?.subscription_tier !== 'free' && (
            <div data-testid="premium-badge" className="bg-gradient-to-r from-yellow-400 to-yellow-600 text-white p-4 rounded-lg mb-6 flex items-center space-x-3">
              <Crown className="w-8 h-8" />
              <div>
                <h3 className="font-bold text-lg">Premium Member</h3>
                <p className="text-sm opacity-90">You have access to all premium features</p>
              </div>
            </div>
          )}

          <div className="card">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Profile Settings</h2>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input type="email" value={user?.email || ''} disabled className="input-field pl-12 bg-gray-100 cursor-not-allowed" />
              </div>
              <p className="text-sm text-gray-500 mt-1">Email cannot be changed</p>
            </div>

            <form data-testid="profile-form" onSubmit={handleSubmit} className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">First Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input data-testid="profile-firstname-input" type="text" value={formData.first_name} onChange={(e) => setFormData({ ...formData, first_name: e.target.value })} className="input-field pl-12" required />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Last Name</label>
                  <input data-testid="profile-lastname-input" type="text" value={formData.last_name} onChange={(e) => setFormData({ ...formData, last_name: e.target.value })} className="input-field" required />
                </div>
              </div>

              {/* Phone with 2FA */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number (2FA)</label>
                <div className="flex items-center space-x-3">
                  <div className="relative flex-1">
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
                  {phoneStatus.phone_verified ? (
                    <div data-testid="phone-verified-badge" className="flex items-center space-x-1 text-green-600 bg-green-50 px-3 py-2 rounded-lg">
                      <CheckCircle className="w-5 h-5" />
                      <span className="text-sm font-semibold">Verified</span>
                    </div>
                  ) : (
                    <button
                      data-testid="verify-phone-btn"
                      type="button"
                      onClick={() => { setVerifyPhone(formData.phone); setShowVerifyModal(true); }}
                      className="flex items-center space-x-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition text-sm"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify</span>
                    </button>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {phoneStatus.phone_verified ? 'Your phone is verified for two-factor authentication' : 'Verify your phone number for two-factor authentication'}
                </p>
              </div>

              <button data-testid="profile-save-btn" type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Saving...' : 'Save Changes'}
              </button>

              <button data-testid="profile-logout-btn" type="button" onClick={handleLogout} className="w-full mt-4 flex items-center justify-center space-x-2 px-6 py-3 bg-red-50 text-red-600 rounded-lg font-semibold hover:bg-red-100 transition">
                <LogOut className="w-5 h-5" />
                <span>Logout</span>
              </button>
            </form>
          </div>

          {user?.subscription_tier === 'free' && (
            <div className="card mt-6 bg-gradient-to-r from-green-600 to-blue-600 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold mb-2">Upgrade to Premium</h3>
                  <p className="opacity-90">Unlock advanced budgeting features and insights</p>
                </div>
                <button data-testid="profile-upgrade-btn" onClick={() => navigate('/premium')} className="bg-white text-green-600 px-6 py-3 rounded-lg font-bold hover:shadow-xl transition">
                  Upgrade Now
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Phone Verification Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 px-6">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center space-x-2">
              <ShieldCheck className="w-6 h-6 text-blue-600" />
              <span>Verify Phone Number</span>
            </h3>

            {!codeSent ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number</label>
                  <input
                    data-testid="verify-phone-input"
                    type="tel"
                    value={verifyPhone}
                    onChange={(e) => setVerifyPhone(e.target.value)}
                    className="input-field"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
                <button data-testid="send-code-btn" onClick={handleSendCode} disabled={verifyLoading} className="btn-primary w-full flex items-center justify-center space-x-2">
                  <Send className="w-4 h-4" />
                  <span>{verifyLoading ? 'Sending...' : 'Send Verification Code'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-gray-600 text-sm">Enter the 6-digit code sent to <strong>{verifyPhone}</strong></p>
                {testCode && (
                  <div className="bg-blue-50 border-l-4 border-blue-500 p-3 rounded">
                    <p className="text-blue-700 text-sm font-semibold">Test Mode - Your code: <span data-testid="test-code-display" className="text-lg">{testCode}</span></p>
                    <p className="text-blue-600 text-xs mt-1">When SMS is configured, this code will be sent to your phone instead.</p>
                  </div>
                )}
                <input
                  data-testid="verify-code-input"
                  type="text"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="input-field text-center text-2xl tracking-widest"
                  placeholder="000000"
                  maxLength={6}
                />
                <button data-testid="submit-code-btn" onClick={handleVerifyCode} disabled={verifyLoading} className="btn-primary w-full">
                  {verifyLoading ? 'Verifying...' : 'Verify Code'}
                </button>
                <button onClick={handleSendCode} className="text-blue-600 text-sm font-semibold hover:underline w-full text-center">
                  Resend Code
                </button>
              </div>
            )}

            <button onClick={() => { setShowVerifyModal(false); setCodeSent(false); setVerifyCode(''); setTestCode(''); }} className="mt-4 w-full px-6 py-2 bg-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-300 transition">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
