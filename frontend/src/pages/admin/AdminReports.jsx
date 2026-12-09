import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import api, { downloadBlobFile } from '../../services/api';
import { StatusBadge, UrgencyBadge } from '../../components/StatusBadge';

export const AdminReports = () => {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/reports/')
      .then((res) => setReports(res.data))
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports & Executive Analytics</h1>
          <p className="text-sm text-slate-500">Customer-wise goods, location load, urgent deliveries, and AI cycle performance.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadBlobFile('/analytics/reports/export/?report_type=summary&format=csv', 'customer_summary.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> Summary CSV
          </button>
          <button
            onClick={() => downloadBlobFile('/analytics/reports/export/?report_type=summary&format=pdf', 'customer_summary.pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-navy-800 text-white text-xs font-semibold hover:bg-navy-900"
          >
            <FileText className="w-4 h-4" /> Summary PDF
          </button>
          <button
            onClick={() => downloadBlobFile('/analytics/reports/export/?report_type=locations&format=pdf', 'locations_report.pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <FileText className="w-4 h-4" /> Locations PDF
          </button>
          <button
            onClick={() => downloadBlobFile('/analytics/reports/export/?report_type=vehicles&format=csv', 'vehicles_utilization.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> Vehicles CSV
          </button>
        </div>
      </div>

      {/* Customer-Wise Goods */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3">Customer-Wise Goods Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-2 pr-4">Company</th>
                <th className="py-2 pr-4">Contact</th>
                <th className="py-2 pr-4">Orders</th>
                <th className="py-2 pr-4">Total Pkgs</th>
                <th className="py-2 pr-4">Allocated</th>
                <th className="py-2 pr-4">Pending</th>
                <th className="py-2 pr-4">Total Weight</th>
                <th className="py-2">Alloc %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports?.customer_wise_goods?.map((c) => (
                <tr key={c.customer_id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{c.company_name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{c.customer_name}</td>
                  <td className="py-2.5 pr-4">{c.order_count}</td>
                  <td className="py-2.5 pr-4 font-semibold">{c.total_packages}</td>
                  <td className="py-2.5 pr-4 text-emerald-700 font-semibold">{c.allocated_packages}</td>
                  <td className="py-2.5 pr-4 text-amber-700">{c.pending_packages}</td>
                  <td className="py-2.5 pr-4">{c.total_weight} kg</td>
                  <td className="py-2.5 font-bold text-navy-800">{c.allocation_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Urgent Deliveries & Pending Goods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Urgent Deliveries Queue</h2>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Location</th>
                  <th className="py-2 pr-3">Due</th>
                  <th className="py-2 pr-3">Urgency</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports?.urgent_deliveries?.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-semibold text-navy-800">{u.order_id}</td>
                    <td className="py-2.5 pr-3">{u.delivery_location}</td>
                    <td className="py-2.5 pr-3">{u.required_delivery_date}</td>
                    <td className="py-2.5 pr-3"><UrgencyBadge urgency={u.urgency} /></td>
                    <td className="py-2.5"><StatusBadge status={u.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Monthly Throughput Statistics</h2>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Month</th>
                  <th className="py-2 pr-3">Orders</th>
                  <th className="py-2 pr-3">Total Packages</th>
                  <th className="py-2">Allocated Packages</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports?.monthly_stats?.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{m.month}</td>
                    <td className="py-2.5 pr-3">{m.orders}</td>
                    <td className="py-2.5 pr-3">{m.packages}</td>
                    <td className="py-2.5 font-semibold text-emerald-700">{m.allocated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
