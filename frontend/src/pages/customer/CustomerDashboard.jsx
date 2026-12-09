import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Layers, Package, PackagePlus, Percent, ShoppingBag } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../services/api';
import { StatCard } from '../../components/StatCard';
import { ProgressBar, StatusBadge, UrgencyBadge } from '../../components/StatusBadge';

export const CustomerDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/customer-dashboard/')
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-navy-800 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const s = data?.summary || {};
  const orders = data?.orders_progress || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Logistics Dashboard</h1>
          <p className="text-sm text-slate-500">
            Track submitted orders, real-time package allocation percentages, and assigned fleet vehicles.
          </p>
        </div>
        <Link
          to="/customer/submit-goods"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold"
        >
          <PackagePlus className="w-4 h-4" /> Submit Delivery Request
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Submitted Orders" value={s.total_submitted_orders || 0} icon={ShoppingBag} tone="navy" />
        <StatCard title="Total Packages" value={s.total_packages || 0} icon={Package} tone="sky" />
        <StatCard title="Allocated Packages" value={s.allocated_packages || 0} icon={CheckCircle2} tone="emerald" />
        <StatCard title="Pending Packages" value={s.pending_packages || 0} icon={Layers} tone="amber" />
        <StatCard
          title="Allocation Progress"
          value={`${s.allocation_percentage || 0}%`}
          icon={Percent}
          tone="emerald"
          subtitle={
            s.latest_allocation_time
              ? `Last run: ${new Date(s.latest_allocation_time).toLocaleDateString()}`
              : 'Awaiting first cycle'
          }
        />
      </div>

      {/* Overall Progress & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Overall Allocation Fulfillment</h2>
            <p className="text-xs text-slate-500 mt-1">
              Formula: ({s.allocated_packages || 0} Allocated / {s.total_packages || 0} Total) × 100
            </p>
            <div className="mt-6">
              <ProgressBar
                percentage={s.allocation_percentage || 0}
                label={`${s.allocated_packages || 0} of ${s.total_packages || 0} Packages Allocated`}
              />
            </div>
          </div>

          <div className="mt-6 p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <Clock className="w-4 h-4 text-navy-700" />
              Latest Allocation Timestamp
            </div>
            <p className="text-slate-600">
              {s.latest_allocation_time
                ? new Date(s.latest_allocation_time).toLocaleString()
                : 'No confirmed vehicle allocation yet — scheduled cycles run every 30 minutes.'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Package Allocation by Order</h2>
          {orders.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-16">Submit an order to view allocation charts.</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orders.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="order_id" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="allocated_packages" name="Allocated" stackId="a" fill="#10b981" />
                  <Bar dataKey="pending_packages" name="Pending" stackId="a" fill="#f59e0b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Order Allocation Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Active Orders & Allocation Progress</h2>
          <Link to="/customer/allocation-progress" className="text-xs font-semibold text-navy-700 hover:underline">
            Full Progress Details →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-4">Order ID</th>
                <th className="py-2.5 pr-4">Location</th>
                <th className="py-2.5 pr-4">Allocated / Total</th>
                <th className="py-2.5 pr-4">Urgency</th>
                <th className="py-2.5 pr-4">Progress</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-400">No orders submitted yet.</td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-semibold text-navy-800">{o.order_id}</td>
                    <td className="py-3 pr-4">{o.delivery_location}</td>
                    <td className="py-3 pr-4 font-medium">
                      {o.allocated_packages} / {o.total_packages} pkgs
                    </td>
                    <td className="py-3 pr-4"><UrgencyBadge urgency={o.urgency} /></td>
                    <td className="py-3 pr-4 w-40"><ProgressBar percentage={o.allocation_percentage} /></td>
                    <td className="py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
