import React, { useEffect, useState } from 'react';
import { Edit2, Eye, Search, X, XCircle } from 'lucide-react';
import api from '../../services/api';
import { ProgressBar, StatusBadge, UrgencyBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editOrder, setEditOrder] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [cancelTarget, setCancelTarget] = useState(null);
  const [msg, setMsg] = useState('');

  const loadOrders = async () => {
    setLoading(true);
    try {
      const params = search ? { search } : {};
      const res = await api.get('/orders/', { params });
      setOrders(res.data.results || res.data || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/orders/${editOrder.id}/`, {
        package_quantity: Number(editForm.package_quantity),
        total_weight: editForm.total_weight,
        urgency: editForm.urgency,
        required_delivery_date: editForm.required_delivery_date,
        full_delivery_address: editForm.full_delivery_address,
        special_instructions: editForm.special_instructions,
      });
      setMsg(`Order ${editOrder.order_id} updated.`);
      setEditOrder(null);
      loadOrders();
    } catch (err) {
      alert(err.response?.data?.detail || JSON.stringify(err.response?.data || 'Cannot edit order.'));
    }
  };

  const handleCancelOrder = async () => {
    if (!cancelTarget) return;
    try {
      await api.post(`/orders/${cancelTarget.id}/cancel/`);
      setMsg(`Order ${cancelTarget.order_id} has been cancelled.`);
      setCancelTarget(null);
      loadOrders();
    } catch (err) {
      alert(err.response?.data?.detail || 'Cannot cancel this order.');
      setCancelTarget(null);
    }
  };

  const canEdit = (o) => !['Approved for Dispatch', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled'].includes(o.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Delivery Orders</h1>
          <p className="text-sm text-slate-500">View, modify eligible pending requests, or inspect assigned fleet details.</p>
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); loadOrders(); }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order ID or city..."
              className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-navy-800 text-white text-sm font-medium">Search</button>
        </form>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Packages</th>
                <th className="py-3 px-4">Weight</th>
                <th className="py-3 px-4">Urgency</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Allocation %</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="py-12 text-center text-slate-400">Loading your orders...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={9} className="py-12 text-center text-slate-400">No orders found.</td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-navy-800 whitespace-nowrap">{o.order_id}</td>
                    <td className="py-3 px-4">{o.delivery_location_name}</td>
                    <td className="py-3 px-4">{o.allocated_packages} / {o.package_quantity}</td>
                    <td className="py-3 px-4">{o.total_weight} kg</td>
                    <td className="py-3 px-4"><UrgencyBadge urgency={o.urgency} /></td>
                    <td className="py-3 px-4 whitespace-nowrap">{o.required_delivery_date}</td>
                    <td className="py-3 px-4 w-32"><ProgressBar percentage={o.allocation_percentage} /></td>
                    <td className="py-3 px-4 whitespace-nowrap"><StatusBadge status={o.status} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {canEdit(o) && (
                        <>
                          <button
                            onClick={() => {
                              setEditOrder(o);
                              setEditForm({
                                package_quantity: o.package_quantity,
                                total_weight: o.total_weight,
                                urgency: o.urgency,
                                required_delivery_date: o.required_delivery_date,
                                full_delivery_address: o.full_delivery_address,
                                special_instructions: o.special_instructions,
                              });
                            }}
                            className="p-1.5 rounded-lg text-navy-700 hover:bg-navy-50"
                            title="Edit Order"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setCancelTarget(o)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            title="Cancel Order"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">{selectedOrder.order_id}</h3>
              <button onClick={() => setSelectedOrder(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <ProgressBar
              percentage={selectedOrder.allocation_percentage}
              label={`Allocated ${selectedOrder.allocated_packages} of ${selectedOrder.package_quantity} packages`}
            />
            <div className="text-xs space-y-1 text-slate-700">
              <p><strong>Delivery Location:</strong> {selectedOrder.delivery_location_name}</p>
              <p><strong>Address:</strong> {selectedOrder.full_delivery_address}</p>
              <p><strong>Due Date:</strong> {selectedOrder.required_delivery_date}</p>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Assigned Vehicles</h4>
              {selectedOrder.allocations?.length ? (
                selectedOrder.allocations.map((a) => (
                  <div key={a.id} className="p-2.5 rounded-lg bg-slate-50 border text-xs flex justify-between mb-1.5">
                    <span><strong>{a.vehicle_id}</strong> ({a.registration_number}) • Driver: {a.driver_name}</span>
                    <span className="font-semibold text-emerald-700">{a.allocated_packages} pkgs</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">Pending vehicle assignment.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleEditSubmit} className="bg-white rounded-xl max-w-md w-full p-6 space-y-3 shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-slate-900">Edit {editOrder.order_id}</h3>
              <button type="button" onClick={() => setEditOrder(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Packages</label>
                <input type="number" min={Math.max(1, editOrder.allocated_packages)} required value={editForm.package_quantity} onChange={(e) => setEditForm({ ...editForm, package_quantity: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Weight (kg)</label>
                <input type="number" step="0.01" required value={editForm.total_weight} onChange={(e) => setEditForm({ ...editForm, total_weight: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Urgency</label>
                <select value={editForm.urgency} onChange={(e) => setEditForm({ ...editForm, urgency: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg">
                  <option value="Normal">Normal</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery Date</label>
                <input type="date" required value={editForm.required_delivery_date} onChange={(e) => setEditForm({ ...editForm, required_delivery_date: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Address</label>
              <textarea rows={2} required value={editForm.full_delivery_address} onChange={(e) => setEditForm({ ...editForm, full_delivery_address: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditOrder(null)} className="px-4 py-2 text-sm border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-navy-800 text-white rounded-lg font-semibold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Delivery Order"
        message={`Cancel order ${cancelTarget?.order_id}? Any assigned vehicle capacity will be released.`}
        confirmLabel="Cancel Order"
        confirmVariant="danger"
        onConfirm={handleCancelOrder}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
