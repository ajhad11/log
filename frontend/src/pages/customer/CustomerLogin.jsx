import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Truck, User, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const CustomerLogin = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('malabar_traders');
  const [password, setPassword] = useState('Customer@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetTokens, setResetTokens] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(identifier, password, 'CUSTOMER');
      navigate('/customer/dashboard');
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (detail) {
        setError(detail);
      } else if (err.response) {
        setError(`Server error (${err.response.status}). Check backend logs or API URL.`);
      } else {
        setError('Unable to reach backend server. Backend may be waking up—please retry in 30s.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setForgotMsg('');
    try {
      const res = await api.post('/auth/forgot-password/', { email: forgotEmail });
      setForgotMsg(res.data.message);
      if (res.data.reset_uid && res.data.reset_token) {
        setResetTokens({ uid: res.data.reset_uid, token: res.data.reset_token });
      }
    } catch {
      setForgotMsg('Unable to process reset request.');
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/reset-password/', {
        uid: resetTokens.uid,
        token: resetTokens.token,
        new_password: newPassword,
      });
      setForgotMsg(res.data.message);
      setResetTokens(null);
      setTimeout(() => setForgotOpen(false), 1200);
    } catch (err) {
      setForgotMsg(err.response?.data?.detail || 'Password reset failed.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-navy-800 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-navy-700">
              <Truck className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Customer Portal Login</h1>
              <p className="text-xs text-navy-200">Submit goods & track vehicle allocation progress</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username or Email</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="malabar_traders"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-navy-600 outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <button
                type="button"
                onClick={() => { setForgotOpen(true); setForgotMsg(''); setResetTokens(null); }}
                className="text-xs text-navy-700 hover:underline font-medium"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-navy-600 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>

          <p className="text-center text-xs text-slate-600">
            New customer?{' '}
            <Link to="/customer/register" className="text-navy-700 font-semibold hover:underline">
              Register Company Account
            </Link>
          </p>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link to="/" className="hover:text-navy-700">← Portal Home</Link>
            <Link to="/admin/login" className="text-navy-700 hover:underline">Admin Login →</Link>
          </div>
        </form>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Reset Customer Password</h3>
              <button onClick={() => setForgotOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            {forgotMsg && <p className="text-xs p-2.5 rounded bg-blue-50 text-blue-800">{forgotMsg}</p>}
            {!resetTokens ? (
              <form onSubmit={handleRequestReset} className="space-y-3">
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Enter registered email address"
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
                <button type="submit" className="w-full py-2 rounded-lg bg-navy-800 text-white text-sm font-semibold">
                  Send Reset Token
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="space-y-3">
                <p className="text-xs text-slate-600">Reset token verified. Choose a new password (min 8 characters):</p>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
                <button type="submit" className="w-full py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold">
                  Update Password
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
