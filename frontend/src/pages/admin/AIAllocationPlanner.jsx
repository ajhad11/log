import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Play,
  Truck,
  XCircle,
} from 'lucide-react';
import api, { downloadBlobFile } from '../../services/api';
import { StatCard } from '../../components/StatCard';
import { ProgressBar, StatusBadge, UrgencyBadge } from '../../components/StatusBadge';
import { useCountdown } from '../../hooks/useCountdown';

export const AIAllocationPlanner = () => {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [history, setHistory] = useState([]);

  const loadPlanner = async () => {
    setLoading(true);
    try {
      const [plannerRes, histRes] = await Promise.all([
        api.get('/allocations/planner-state/'),
        api.get('/allocations/history/'),
      ]);
      setState(plannerRes.data);
      setHistory(histRes.data || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Failed to load AI Planner state.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlanner();
  }, []);

  const countdown = useCountdown(state?.next_scheduled_at);

  const runAction = async (endpoint, successMsg) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await api.post(endpoint);
      setFeedback({ type: 'success', text: `${successMsg} (Cycle: ${res.data.cycle_id})` });
      await loadPlanner();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Allocation action failed.' });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-navy-800 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const activePlan = state?.active_preview || state?.latest_cycle;
  const previewCycle = state?.active_preview;
  const exportCycleId = previewCycle?.id || state?.latest_cycle?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <BrainCircuit className="w-7 h-7 text-navy-800" />
            AI Allocation Planner (Google OR-Tools)
          </h1>
          <p className="text-sm text-slate-500">
            Optimize vehicle assignments by urgency, location grouping, distance, and capacity constraints.
          </p>
        </div>

        <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white border border-slate-200 shadow-sm">
          <Clock className="w-4 h-4 text-emerald-600" />
          <div className="text-xs">
            <p className="text-slate-500">Auto-Run Countdown (Every 30m)</p>
            <p className="font-bold text-slate-900">{countdown}</p>
          </div>
        </div>
      </div>

      {/* Action Toolbar: All 5 Required Buttons */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
        <button
          disabled={busy}
          onClick={() => runAction('/allocations/run/', 'AI Allocation executed and confirmed')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold disabled:opacity-50"
        >
          <Play className="w-4 h-4" /> Run AI Allocation
        </button>

        <button
          disabled={busy}
          onClick={() => runAction('/allocations/preview/', 'Preview allocation plan generated for review')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
        >
          <Eye className="w-4 h-4" /> Preview Allocation
        </button>

        <button
          disabled={busy || !previewCycle}
          onClick={() => runAction(`/allocations/${previewCycle.id}/approve/`, 'Preview allocation approved and committed')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-40"
        >
          <CheckCircle2 className="w-4 h-4" /> Approve Allocation
        </button>

        <button
          disabled={busy || !previewCycle}
          onClick={() => runAction(`/allocations/${previewCycle.id}/reject/`, 'Preview allocation rejected')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-40"
        >
          <XCircle className="w-4 h-4" /> Reject Allocation
        </button>

        <button
          disabled={!exportCycleId}
          onClick={() => downloadBlobFile(`/allocations/export-report/?cycle_id=${exportCycleId}&format=pdf`, `allocation_plan_${exportCycleId}.pdf`)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold disabled:opacity-40 ml-auto"
        >
          <Download className="w-4 h-4" /> Export Allocation Report
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-sm font-medium ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Planner KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Pending Orders" value={state?.pending_orders_count || 0} tone="navy" subtitle="Eligible for solver" />
        <StatCard title="Total Pending Packages" value={state?.total_pending_packages || 0} tone="amber" subtitle="Unassigned goods" />
        <StatCard title="Urgent Packages" value={state?.urgent_packages || 0} tone="red" subtitle="High & Critical priority" />
        <StatCard title="Available Vehicles" value={state?.available_vehicles_count || 0} icon={Truck} tone="emerald" subtitle="With remaining capacity" />
      </div>

      {/* Warnings */}
      {previewCycle?.warnings?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
            <AlertTriangle className="w-4 h-4" /> Allocation Warnings
          </div>
          {previewCycle.warnings.map((w, i) => (
            <p key={i} className="text-xs text-amber-800">• {w}</p>
          ))}
        </div>
      )}

      {/* Recommended Vehicle Assignments (Preview Plan) */}
      {previewCycle && (
        <div className="bg-white rounded-xl border-2 border-sky-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-700">Pending Review Plan</span>
              <h2 className="text-lg font-bold text-slate-900">
                Recommended Assignments — {previewCycle.cycle_id}
              </h2>
              <p className="text-xs text-slate-500">
                Allocated: <strong>{previewCycle.total_packages_allocated}</strong> pkgs | Unallocated:{' '}
                <strong>{previewCycle.unallocated_packages}</strong> pkgs | Vehicles Used:{' '}
                <strong>{previewCycle.total_vehicles_used}</strong>
              </p>
            </div>
            <StatusBadge status={previewCycle.status} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {previewCycle.allocations?.map((alloc) => (
              <div key={alloc.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">
                      {alloc.vehicle_code} ({alloc.registration_number})
                    </p>
                    <p className="text-xs text-slate-500">
                      Route: {alloc.route_locations?.join(' → ')} • Est. {alloc.distance_km} km
                    </p>
                  </div>
                  <StatusBadge status={alloc.status} />
                </div>

                <ProgressBar
                  percentage={alloc.utilization_weight_pct}
                  label={`Projected Weight Utilization (${alloc.total_assigned_weight} kg added)`}
                />

                <div className="space-y-1.5">
                  {alloc.items?.map((item) => (
                    <div key={item.id} className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-navy-800">{item.order_code}</span>{' '}
                        <span className="text-slate-600">({item.delivery_location})</span>
                        <p className="text-[11px] text-slate-500">{item.company_name}</p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-semibold text-slate-900">
                          {item.allocated_packages} pkgs • {item.allocated_weight} kg
                        </p>
                        <UrgencyBadge urgency={item.urgency} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending Orders & Available Vehicles Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Pending Eligible Orders</h2>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Location</th>
                  <th className="py-2 pr-3">Pending Pkgs</th>
                  <th className="py-2 pr-3">Weight</th>
                  <th className="py-2">Urgency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state?.pending_orders?.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-400">All orders are fully allocated!</td></tr>
                ) : (
                  state?.pending_orders?.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-semibold text-navy-800">{o.order_id}</td>
                      <td className="py-2.5 pr-3">{o.delivery_location_name}</td>
                      <td className="py-2.5 pr-3 font-bold">{o.pending_packages}</td>
                      <td className="py-2.5 pr-3">{o.total_weight} kg</td>
                      <td className="py-2.5"><UrgencyBadge urgency={o.urgency} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-3">Available Fleet Capacity</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {state?.available_vehicles?.map((v) => (
              <div key={v.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-bold text-slate-900">{v.vehicle_id} — {v.current_location_name}</span>
                  <span className="text-emerald-700 font-semibold">
                    Avail: {v.available_package_capacity} pkgs / {v.available_weight_capacity} kg
                  </span>
                </div>
                <ProgressBar percentage={v.utilization_weight_pct} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Execution History */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3">Allocation Cycle History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-2 pr-4">Cycle ID</th>
                <th className="py-2 pr-4">Trigger</th>
                <th className="py-2 pr-4">Started</th>
                <th className="py-2 pr-4">Considered</th>
                <th className="py-2 pr-4">Allocated</th>
                <th className="py-2 pr-4">Unallocated</th>
                <th className="py-2 pr-4">Vehicles</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{c.cycle_id}</td>
                  <td className="py-2.5 pr-4">{c.trigger_type}</td>
                  <td className="py-2.5 pr-4 text-slate-500">{new Date(c.started_at).toLocaleString()}</td>
                  <td className="py-2.5 pr-4">{c.total_packages_considered} pkgs</td>
                  <td className="py-2.5 pr-4 font-semibold text-emerald-700">{c.total_packages_allocated} pkgs</td>
                  <td className="py-2.5 pr-4 text-amber-700">{c.unallocated_packages} pkgs</td>
                  <td className="py-2.5 pr-4">{c.total_vehicles_used}</td>
                  <td className="py-2.5"><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
