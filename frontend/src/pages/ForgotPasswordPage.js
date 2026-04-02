import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, Mail, ArrowLeft, Copy, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLink, setResetLink] = useState(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/auth/forgot-password`, { email });
      setSent(true);
      if (data.reset_link) {
        setResetLink(window.location.origin + data.reset_link);
        toast.success('Reset link generated!');
      } else {
        toast.info('If an account exists with this email, you will receive a reset link.');
      }
    } catch (error) {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(resetLink);
    toast.success('Reset link copied to clipboard!');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <DollarSign className="w-10 h-10 text-green-600" />
            <h1 className="text-3xl font-bold text-gray-900">Budget Fast</h1>
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Reset Password</h2>
          <p className="text-gray-600 mt-2">Enter your email to get a reset link</p>
        </div>

        <div className="card">
          {!sent ? (
            <form data-testid="forgot-password-form" onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    data-testid="forgot-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field pl-12"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>
              <button data-testid="forgot-submit-btn" type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          ) : (
            <div className="text-center space-y-4">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
              <h3 className="text-lg font-bold text-gray-900">Reset Link Generated</h3>
              {resetLink ? (
                <>
                  <p className="text-sm text-gray-600">Copy the link below and open it in your browser to reset your password:</p>
                  <div className="bg-gray-50 p-3 rounded-lg flex items-center space-x-2">
                    <input data-testid="reset-link-display" type="text" value={resetLink} readOnly className="flex-1 bg-transparent text-sm text-gray-700 outline-none truncate" />
                    <button data-testid="copy-reset-link-btn" onClick={copyLink} className="text-green-600 hover:text-green-700 p-1">
                      <Copy className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-xs text-yellow-600 font-medium">Note: When an email service is configured, this link will be sent to your email instead.</p>
                </>
              ) : (
                <p className="text-gray-600">If an account exists with this email, a reset link would be sent.</p>
              )}
            </div>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="text-green-600 font-semibold hover:underline flex items-center justify-center space-x-1">
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Login</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
