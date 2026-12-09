import React, { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import api from '../../services/api';
import { ProgressBar, StatusBadge, UrgencyBadge } from '../../components/StatusBadge';

export const AllocationProgress = () => {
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

  const orders = data?.orders_progress || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Package Allocation Progress</h1>
        <p className="text-sm text-slate-500">
          Real-time allocation breakdown per order: (Allocated Packages / Total Packages) × 100
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {orders.length === 0 ? (
          <div className="col-span-full bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
            No active orders to track yet.
          </div>
        ) : (
          orders.map((o) => (
            <div key={o.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-navy-800">{o.order_id}</h3>
                  <p className="text-xs text-slate-500">Destination: {o.delivery_location} • Due {o.required_delivery_date}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <UrgencyBadge urgency={o.urgency} />
                  <StatusBadge status={o.status} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-3 text-center text-xs">
                <div>
                  <p className="text-slate-500">Total Packages</p>
                  <p className="text-base font-bold text-slate-900">{o.total_packages}</p>
                </div>
                <div>
                  <p className="text-slate-500">Allocated</p>
                  <p className="text-base font-bold text-emerald-700">{o.allocated_packages}</p>
                </div>
                <div>
                  <p className="text-slate-500">Pending</p>
                  <p className="text-base font-bold text-amber-600">{o.pending_packages}</p>
                </div>
              </div>

              <ProgressBar percentage={o.allocation_percentage} label="Allocation Progress" />

              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-600 mb-2">Assigned Vehicles</p>
                {o.vehicles?.length ? (
                  <div className="space-y-1.5">
                    {o.vehicles.map((v, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs bg-emerald-50/70 border border-emerald-200 rounded-lg px-3 py-2">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <Truck className="w-3.5 h-3.5 text-emerald-700" />
                          {v.vehicle_id} ({v.registration_number})
                        </span>
                        <span className="font-bold text-emerald-800">{v.allocated_packages} pkgs</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Queued for next 30-minute AI allocation cycle.</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
