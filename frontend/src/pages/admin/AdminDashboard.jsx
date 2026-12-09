import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Layers,
  Package,
  Percent,
  RefreshCw,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../services/api';
import { StatCard } from '../../components/StatCard';
import { ProgressBar, StatusBadge, UrgencyBadge } from '../../components/StatusBadge';
import { useCountdown } from '../../hooks/useCountdown';

const CHART_COLORS = ['#1e366b', '#10b981', '#f59e0b', '#0ea5e9', '#6366f1', '#ec4899', '#64748b'];

export const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statMode, setStatMode] = useState('daily');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/dashboard/');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const countdown = useCountdown(data?.automation_status?.next_scheduled_at);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-navy-800 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
        <span>{error}</span>
        <button onClick={loadDashboard} className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium">
          Retry
        </button>
      </div>
    );
  }

  const s = data.summary;
  const chartData = statMode === 'daily' ? data.daily_order_stats : data.weekly_order_stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Operations Control Dashboard</h1>
          <p className="text-sm text-slate-500">Live PostgreSQL metrics across orders, fleet capacity, and AI allocations.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-sm">
            <Clock className="w-4 h-4 text-emerald-600" />
            <div className="text-xs">
              <p className="text-slate-500">Next Auto-Allocation</p>
              <p className="font-bold text-slate-900">{countdown}</p>
            </div>
          </div>
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <Link
            to="/admin/ai-allocation"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold"
          >
            Open AI Planner
          </Link>
        </div>
      </div>

      {/* 8 Required Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Customers" value={s.total_customers} icon={Users} tone="navy" subtitle="Active client accounts" />
        <StatCard title="Total Orders" value={s.total_orders} icon={ShoppingCart} tone="sky" subtitle="Non-cancelled orders" />
        <StatCard title="Total Goods / Packages" value={s.total_packages} icon={Package} tone="navy" subtitle="Submitted total units" />
        <StatCard title="Available Vehicles" value={s.total_available_vehicles} icon={Truck} tone="emerald" subtitle="Ready with capacity" />
        <StatCard title="Allocated Packages" value={s.allocated_packages} icon={CheckCircle2} tone="emerald" subtitle="Assigned to fleet" />
        <StatCard title="Pending Packages" value={s.pending_packages} icon={Layers} tone="amber" subtitle="Awaiting allocation" />
        <StatCard title="Urgent Orders" value={s.urgent_orders} icon={AlertCircle} tone="red" subtitle="High & Critical priority" />
        <StatCard
          title="Overall Allocation %"
          value={`${s.overall_allocation_percentage}%`}
          icon={Percent}
          tone="emerald"
          subtitle="Fleet fulfillment rate"
        />
      </div>

      {/* Daily/Weekly Chart + Location Load Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Order & Package Volume</h2>
              <p className="text-xs text-slate-500">Submitted vs allocated package throughput</p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              <button
                onClick={() => setStatMode('daily')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  statMode === 'daily' ? 'bg-navy-800 text-white' : 'text-slate-600'
                }`}
              >
                Daily
              </button>
              <button
                onClick={() => setStatMode('weekly')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  statMode === 'weekly' ? 'bg-navy-800 text-white' : 'text-slate-600'
                }`}
              >
                Weekly
              </button>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="packages" name="Total Packages" fill="#1e366b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="allocated" name="Allocated Packages" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Location Load Share</h2>
              <p className="text-xs text-slate-500">Package distribution by destination</p>
            </div>
            <Link to="/admin/locations" className="text-xs font-semibold text-navy-700 hover:underline">
              Details →
            </Link>
          </div>
          {data.location_distribution.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-16">No location data yet.</p>
          ) : (
            <>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.location_distribution}
                      dataKey="total_packages"
                      nameKey="location_name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {data.location_distribution.map((entry, idx) => (
                        <Cell key={entry.location_name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val, name) => [`${val} pkgs`, name]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-2 max-h-36 overflow-y-auto">
                {data.location_distribution.map((loc, idx) => (
                  <div key={loc.location_name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      <span className="font-medium text-slate-700">{loc.location_name}</span>
                    </div>
                    <span className="font-semibold text-slate-900">
                      {loc.total_packages} ({loc.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Vehicle Capacity Utilization & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Vehicle Capacity Utilization</h2>
            <Link to="/admin/vehicles" className="text-xs font-semibold text-navy-700 hover:underline">
              Manage Fleet →
            </Link>
          </div>
          <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
            {data.vehicle_utilization.map((v) => (
              <div key={v.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div>
                    <span className="font-bold text-slate-900">{v.vehicle_id}</span>{' '}
                    <span className="text-slate-500">({v.registration_number})</span>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
                <ProgressBar
                  percentage={v.utilization_pct}
                  label={`${v.allocated_weight} / ${v.max_weight_capacity} kg (${v.allocated_packages}/${v.max_package_capacity} pkgs)`}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Latest AI Allocation Cycles</h2>
            <span className="text-xs text-slate-500">
              Last status: <strong>{data.automation_status.last_run_status}</strong>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Cycle ID</th>
                  <th className="py-2 pr-3">Trigger</th>
                  <th className="py-2 pr-3">Allocated</th>
                  <th className="py-2 pr-3">Vehicles</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.latest_allocation_activity.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No allocation cycles executed yet.
                    </td>
                  </tr>
                ) : (
                  data.latest_allocation_activity.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800">{c.cycle_id}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{c.trigger_type}</td>
                      <td className="py-2.5 pr-3 font-semibold text-emerald-700">{c.total_packages_allocated} pkgs</td>
                      <td className="py-2.5 pr-3 text-slate-700">{c.total_vehicles_used}</td>
                      <td className="py-2.5"><StatusBadge status={c.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Customer Orders */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Recent Customer Orders</h2>
          <Link to="/admin/orders" className="text-xs font-semibold text-navy-700 hover:underline">
            View All Orders →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-4">Order ID</th>
                <th className="py-2.5 pr-4">Customer</th>
                <th className="py-2.5 pr-4">Location</th>
                <th className="py-2.5 pr-4">Packages</th>
                <th className="py-2.5 pr-4">Urgency</th>
                <th className="py-2.5 pr-4">Allocation %</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recent_orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-semibold text-navy-800">{o.order_id}</td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-slate-900">{o.customer_name}</p>
                    <p className="text-xs text-slate-500">{o.company_name}</p>
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{o.delivery_location}</td>
                  <td className="py-3 pr-4 text-slate-800">{o.allocated_packages}/{o.package_quantity}</td>
                  <td className="py-3 pr-4"><UrgencyBadge urgency={o.urgency} /></td>
                  <td className="py-3 pr-4 w-36"><ProgressBar percentage={o.allocation_percentage} /></td>
                  <td className="py-3"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
