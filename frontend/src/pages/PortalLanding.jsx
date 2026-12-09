import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BrainCircuit, Clock, ShieldCheck, Truck, Users } from 'lucide-react';

export const PortalLanding = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-950 via-navy-900 to-slate-900 text-white flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30">
            <Truck className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">LogiMind AI</h1>
            <p className="text-xs text-slate-300">Smart Logistics & Fleet Optimization</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/customer/login"
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            Customer Login
          </Link>
          <Link
            to="/admin/login"
            className="px-4 py-2 rounded-lg text-sm font-medium bg-white/10 hover:bg-white/20 border border-white/15 transition-colors"
          >
            Admin Portal
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 flex flex-col justify-center">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold border border-emerald-400/25">
            <BrainCircuit className="w-3.5 h-3.5" />
            Google OR-Tools Optimization + 30-Min Automated Dispatch Engine
          </span>
          <h2 className="mt-5 text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Intelligent Freight Planning & Automated Vehicle Allocation
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed">
            Submit goods delivery requests, track real-time package allocation percentages, and optimize multi-vehicle fleet assignments by urgency, capacity, and delivery destination every 30 minutes.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white text-slate-900 rounded-2xl p-7 shadow-xl flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-navy-50 text-navy-800 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="mt-4 text-xl font-bold">Customer Portal</h3>
              <p className="mt-2 text-sm text-slate-600">
                Submit delivery requests, monitor live package allocation progress, view assigned fleet vehicles, and manage company delivery details.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/customer/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold transition-colors"
              >
                Customer Sign In <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/customer/register"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>

          <div className="bg-navy-800/70 backdrop-blur border border-white/15 rounded-2xl p-7 shadow-xl flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-white">Admin Operations Portal</h3>
              <p className="mt-2 text-sm text-slate-300">
                Manage customer orders, visualize location-wise load analytics on interactive maps, administer fleet vehicles, and review AI allocation plans.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between flex-wrap gap-3">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-sm font-bold transition-colors"
              >
                Admin Sign In <ArrowRight className="w-4 h-4" />
              </Link>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                <Clock className="w-4 h-4 text-emerald-400" />
                30-Min Celery Beat Cycle
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
