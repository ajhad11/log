import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import api from '../../services/api';
import { StatusBadge } from '../../components/StatusBadge';

export const OrderHistory = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/orders/?page_size=50')
      .then((res) => setOrders(res.data.results || res.data || []))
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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <History className="w-6 h-6 text-navy-800" />
          Order & Status History
        </h1>
        <p className="text-sm text-slate-500">Complete chronological audit trail across all submitted consignments.</p>
      </div>

      <div className="space-y-4">
        {orders.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
            No order history recorded yet.
          </div>
        ) : (
          orders.map((o) => (
            <div key={o.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-navy-800">{o.order_id}</h3>
                  <p className="text-xs text-slate-500">
                    {o.delivery_location_name} • {o.package_quantity} pkgs ({o.total_weight} kg)
                  </p>
                </div>
                <StatusBadge status={o.status} />
              </div>
              <div className="mt-3 space-y-2">
                {o.history?.map((h) => (
                  <div key={h.id} className="flex items-start justify-between gap-4 text-xs border-l-2 border-navy-600 pl-3 py-1">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {h.previous_status ? `${h.previous_status} → ` : ''}{h.new_status}
                      </p>
                      <p className="text-slate-600">{h.note}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(h.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
