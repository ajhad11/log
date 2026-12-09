import React, { useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FileText,
  Search,
  X,
} from 'lucide-react';
import api, { downloadBlobFile } from '../../services/api';
import { ProgressBar, StatusBadge, UrgencyBadge } from '../../components/StatusBadge';

const URGENCY_OPTIONS = ['', 'Normal', 'Medium', 'High', 'Critical'];
const STATUS_OPTIONS = [
  '',
  'Pending',
  'Waiting for Allocation',
  'Partially Allocated',
  'Fully Allocated',
  'Approved for Dispatch',
  'Dispatched',
  'In Transit',
  'Delivered',
  'Cancelled',
];

export const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [locations, setLocations] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [ordering, setOrdering] = useState('-created_at');
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = { page, ordering };
      if (search) params.search = search;
      if (locationFilter) params.delivery_location = locationFilter;
      if (urgencyFilter) params.urgency = urgencyFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get('/orders/', { params });
      setOrders(res.data.results || res.data || []);
      setCount(res.data.count || 0);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/orders/locations/').then((res) => setLocations(res.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [page, locationFilter, urgencyFilter, statusFilter, ordering]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchOrders();
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!editModal) return;
    try {
      await api.post(`/orders/${editModal.id}/update-status/`, {
        status: newStatus,
        note: statusNote,
      });
      setActionMsg(`Order ${editModal.order_id} updated to "${newStatus}".`);
      setEditModal(null);
      fetchOrders();
    } catch (err) {
      setActionMsg(err.response?.data?.detail || 'Failed to update status.');
    }
  };

  const handleExport = (type) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (locationFilter) params.set('delivery_location', locationFilter);
    if (urgencyFilter) params.set('urgency', urgencyFilter);
    if (statusFilter) params.set('status', statusFilter);
    const qs = params.toString() ? `?${params.toString()}` : '';
    downloadBlobFile(`/orders/export-${type}/${qs}`, `orders_report.${type}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Order Management</h1>
          <p className="text-sm text-slate-500">Inspect, filter, sort, update dispatch status, and export customer orders.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-xs font-semibold text-white"
          >
            <FileText className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex justify-between">
          <span>{actionMsg}</span>
          <button onClick={() => setActionMsg('')} className="text-emerald-700 font-bold">×</button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-3">
        <form onSubmit={handleSearchSubmit} className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order ID, Customer, Location..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-navy-600 outline-none"
          />
        </form>

        <select
          value={locationFilter}
          onChange={(e) => { setLocationFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Locations</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>

        <select
          value={urgencyFilter}
          onChange={(e) => { setUrgencyFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Urgencies</option>
          {URGENCY_OPTIONS.filter(Boolean).map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.filter(Boolean).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          value={ordering}
          onChange={(e) => setOrdering(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="-created_at">Newest First</option>
          <option value="-package_quantity">Package Qty (High → Low)</option>
          <option value="package_quantity">Package Qty (Low → High)</option>
          <option value="required_delivery_date">Delivery Date (Earliest)</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600 uppercase">
              <tr>
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Customer Name</th>
                <th className="py-3 px-4">Contact Number</th>
                <th className="py-3 px-4">Delivery Location</th>
                <th className="py-3 px-4">Package Qty</th>
                <th className="py-3 px-4">Total Weight</th>
                <th className="py-3 px-4">Urgency</th>
                <th className="py-3 px-4">Delivery Date</th>
                <th className="py-3 px-4">Allocation %</th>
                <th className="py-3 px-4">Order Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">Loading orders...</td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">No matching orders found.</td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-navy-800 whitespace-nowrap">{o.order_id}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{o.customer_name}</p>
                      <p className="text-xs text-slate-500">{o.company_name}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{o.contact_number}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{o.delivery_location_name}</td>
                    <td className="py-3 px-4 text-slate-800">{o.package_quantity}</td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{o.total_weight} kg</td>
                    <td className="py-3 px-4"><UrgencyBadge urgency={o.urgency} /></td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">{o.required_delivery_date}</td>
                    <td className="py-3 px-4 w-32"><ProgressBar percentage={o.allocation_percentage} /></td>
                    <td className="py-3 px-4 whitespace-nowrap"><StatusBadge status={o.status} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setEditModal(o);
                          setNewStatus(o.status);
                          setStatusNote('');
                        }}
                        className="p-1.5 rounded-lg text-navy-700 hover:bg-navy-50"
                        title="Update Status"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>Total Orders: <strong>{count}</strong></span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 py-1.5 font-semibold">Page {page}</span>
            <button
              disabled={orders.length < 20}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedOrder.order_id}</h3>
                <p className="text-xs text-slate-500">{selectedOrder.company_name} • {selectedOrder.customer_name}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl">
                <div><p className="text-xs text-slate-500">Location</p><p className="font-semibold">{selectedOrder.delivery_location_name}</p></div>
                <div><p className="text-xs text-slate-500">Packages</p><p className="font-semibold">{selectedOrder.allocated_packages} / {selectedOrder.package_quantity}</p></div>
                <div><p className="text-xs text-slate-500">Weight</p><p className="font-semibold">{selectedOrder.total_weight} kg</p></div>
                <div><p className="text-xs text-slate-500">Urgency</p><UrgencyBadge urgency={selectedOrder.urgency} /></div>
                <div><p className="text-xs text-slate-500">Due Date</p><p className="font-semibold">{selectedOrder.required_delivery_date}</p></div>
                <div><p className="text-xs text-slate-500">Status</p><StatusBadge status={selectedOrder.status} /></div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-1">Delivery Address & Instructions</h4>
                <p className="text-slate-800">{selectedOrder.full_delivery_address}</p>
                {selectedOrder.special_instructions && (
                  <p className="mt-1 text-xs text-amber-700 bg-amber-50 p-2 rounded">Note: {selectedOrder.special_instructions}</p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Assigned Fleet Vehicles</h4>
                {selectedOrder.allocations?.length ? (
                  <div className="space-y-2">
                    {selectedOrder.allocations.map((a) => (
                      <div key={a.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{a.vehicle_id} ({a.registration_number})</p>
                          <p className="text-slate-500">Driver: {a.driver_name} ({a.driver_contact})</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-emerald-700">{a.allocated_packages} pkgs ({a.allocated_weight} kg)</p>
                          <StatusBadge status={a.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No vehicle assigned yet.</p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Status Audit History</h4>
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {selectedOrder.history?.map((h) => (
                    <div key={h.id} className="text-xs border-l-2 border-navy-600 pl-3 py-1">
                      <p className="font-semibold text-slate-800">
                        {h.previous_status ? `${h.previous_status} → ` : ''}{h.new_status}
                      </p>
                      <p className="text-slate-600">{h.note}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(h.created_at).toLocaleString()} • {h.changed_by_name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Update Status Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleStatusUpdate} className="bg-white rounded-xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900">Update Order {editModal.order_id}</h3>
              <button type="button" onClick={() => setEditModal(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Order Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {STATUS_OPTIONS.filter(Boolean).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Audit Note</label>
                <textarea
                  rows={3}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional dispatch or delivery update notes..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 flex justify-end gap-2">
              <button type="button" onClick={() => setEditModal(null)} className="px-4 py-2 text-sm border rounded-lg bg-white">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold rounded-lg bg-navy-800 text-white hover:bg-navy-900">
                Save Status
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
