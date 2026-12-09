import React from 'react';

const STATUS_STYLES = {
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
  'Waiting for Allocation': 'bg-amber-50 text-amber-700 border-amber-200',
  'Partially Allocated': 'bg-blue-50 text-blue-700 border-blue-200',
  'Fully Allocated': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Approved for Dispatch': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Dispatched: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'In Transit': 'bg-sky-50 text-sky-700 border-sky-200',
  Delivered: 'bg-green-100 text-green-800 border-green-300',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Allocated: 'bg-blue-50 text-blue-700 border-blue-200',
  Maintenance: 'bg-red-50 text-red-700 border-red-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-700 border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILED: 'bg-red-100 text-red-800 border-red-300',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PROPOSED: 'bg-amber-50 text-amber-700 border-amber-200',
};

const URGENCY_STYLES = {
  Normal: 'bg-slate-100 text-slate-700 border-slate-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-red-100 text-red-800 border-red-300 font-semibold',
};

export const StatusBadge = ({ status }) => {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
};

export const UrgencyBadge = ({ urgency }) => {
  const cls = URGENCY_STYLES[urgency] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {urgency}
    </span>
  );
};

export const ProgressBar = ({ percentage = 0, label }) => {
  const pct = Math.min(100, Math.max(0, Number(percentage) || 0));
  const color =
    pct >= 100 ? 'bg-emerald-500' : pct >= 50 ? 'bg-navy-600' : pct > 0 ? 'bg-amber-500' : 'bg-slate-300';
  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between text-xs text-slate-600 mb-1">
          <span>{label}</span>
          <span className="font-semibold text-slate-800">{pct.toFixed(1)}%</span>
        </div>
      )}
      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
        <div className={`h-full transition-all duration-300 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
