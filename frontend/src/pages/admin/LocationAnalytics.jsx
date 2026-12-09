import React, { useEffect, useState } from 'react';
import { MapPin, Package, Users } from 'lucide-react';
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
import { LocationMap } from '../../components/LocationMap';
import { ProgressBar } from '../../components/StatusBadge';

const COLORS = ['#1e366b', '#10b981', '#f59e0b', '#0ea5e9', '#6366f1', '#ec4899', '#14b8a6'];

export const LocationAnalytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('daily');

  useEffect(() => {
    api.get('/analytics/locations/')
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

  const locations = data?.locations || [];
  const nonZeroLocations = locations.filter((l) => l.total_packages > 0);
  const trendData = mode === 'daily' ? data?.daily_location_stats || [] : data?.weekly_location_stats || [];
  const locationNames = nonZeroLocations.map((l) => l.location_name);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Location-Wise Load Analytics</h1>
          <p className="text-sm text-slate-500">
            Package distribution formula: (Location Total Packages / {data?.total_packages || 0} Total Packages) × 100
          </p>
        </div>
      </div>

      {/* Pie & Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Percentage of Total Goods by Location</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroLocations}
                  dataKey="total_packages"
                  nameKey="location_name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label={({ location_name, percentage }) => `${location_name}: ${percentage}%`}
                >
                  {nonZeroLocations.map((entry, idx) => (
                    <Cell key={entry.location_name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val, name) => [`${val} packages`, name]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Allocated vs Pending Packages by Location</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={locations}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="location_name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="allocated_packages" name="Allocated" stackId="a" fill="#10b981" />
                <Bar dataKey="pending_packages" name="Pending" stackId="a" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive Leaflet Map */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Interactive Delivery Load Map (OpenStreetMap)</h2>
            <p className="text-xs text-slate-500">Click markers to inspect package counts, customers, and load share.</p>
          </div>
        </div>
        <LocationMap locations={locations} />
      </div>

      {/* Daily / Weekly Location Breakdown */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">Daily & Weekly Location Statistics</h2>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
            <button
              onClick={() => setMode('daily')}
              className={`px-3 py-1 text-xs font-medium rounded-md ${mode === 'daily' ? 'bg-navy-800 text-white' : 'text-slate-600'}`}
            >
              Daily (7d)
            </button>
            <button
              onClick={() => setMode('weekly')}
              className={`px-3 py-1 text-xs font-medium rounded-md ${mode === 'weekly' ? 'bg-navy-800 text-white' : 'text-slate-600'}`}
            >
              Weekly (4w)
            </button>
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={mode === 'daily' ? 'date' : 'week'} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {locationNames.map((name, idx) => (
                <Bar key={name} dataKey={name} fill={COLORS[idx % COLORS.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Location Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
              <tr>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Zone</th>
                <th className="py-3 px-4">Customers</th>
                <th className="py-3 px-4">Orders</th>
                <th className="py-3 px-4">Total Packages</th>
                <th className="py-3 px-4">Weight (kg)</th>
                <th className="py-3 px-4">Share %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {locations.map((loc) => (
                <tr key={loc.location_name} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-navy-600" />
                    {loc.location_name}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{loc.zone}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1 text-slate-800">
                      <Users className="w-3.5 h-3.5 text-slate-400" /> {loc.customer_count}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-800">{loc.order_count}</td>
                  <td className="py-3 px-4 font-semibold text-navy-800">
                    <span className="inline-flex items-center gap-1">
                      <Package className="w-3.5 h-3.5" /> {loc.total_packages}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{loc.total_weight} kg</td>
                  <td className="py-3 px-4 w-44"><ProgressBar percentage={loc.percentage} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
