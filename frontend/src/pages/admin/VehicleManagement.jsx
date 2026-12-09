import React, { useEffect, useState } from 'react';
import { Edit2, Plus, RotateCcw, Trash2, Truck, X } from 'lucide-react';
import api from '../../services/api';
import { ProgressBar, StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const EMPTY_FORM = {
  vehicle_id: '',
  registration_number: '',
  vehicle_type: 'Medium Box Truck',
  max_weight_capacity: '',
  max_package_capacity: '',
  current_location: '',
  driver_name: '',
  driver_contact: '',
  status: 'Available',
};

export const VehicleManagement = () => {
  const [vehicles, setVehicles] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [vRes, lRes] = await Promise.all([
        api.get('/vehicles/?page_size=100'),
        api.get('/orders/locations/'),
      ]);
      setVehicles(vRes.data.results || vRes.data || []);
      setLocations(lRes.data || []);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, current_location: locations[0]?.id || '' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setForm({
      vehicle_id: v.vehicle_id,
      registration_number: v.registration_number,
      vehicle_type: v.vehicle_type,
      max_weight_capacity: v.max_weight_capacity,
      max_package_capacity: v.max_package_capacity,
      current_location: v.current_location || '',
      driver_name: v.driver_name || '',
      driver_contact: v.driver_contact || '',
      status: v.status,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      current_location: form.current_location || null,
      max_package_capacity: Number(form.max_package_capacity),
    };
    try {
      if (editing) {
        await api.patch(`/vehicles/${editing.id}/`, payload);
      } else {
        await api.post('/vehicles/', payload);
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      const data = err.response?.data;
      setError(typeof data === 'string' ? data : JSON.stringify(data || 'Failed to save vehicle.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/vehicles/${deleteTarget.id}/`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Cannot delete vehicle with linked active allocations.');
      setDeleteTarget(null);
    }
  };

  const handleRelease = async (v) => {
    try {
      await api.post(`/vehicles/${v.id}/release-capacity/`);
      loadData();
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Vehicle & Fleet Management</h1>
          <p className="text-sm text-slate-500">Add, edit, and monitor vehicle weight/package capacities and driver assignments.</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> Add Vehicle
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {loading ? (
          <p className="col-span-full text-center py-12 text-slate-400">Loading fleet...</p>
        ) : (
          vehicles.map((v) => (
            <div key={v.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-navy-50 text-navy-800">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{v.vehicle_id}</h3>
                      <p className="text-xs font-medium text-slate-500">{v.registration_number}</p>
                    </div>
                  </div>
                  <StatusBadge status={v.status} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg">
                  <div>
                    <p className="text-slate-500">Type</p>
                    <p className="font-semibold text-slate-800">{v.vehicle_type}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Current Location</p>
                    <p className="font-semibold text-slate-800">{v.current_location_name}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Driver</p>
                    <p className="font-semibold text-slate-800">{v.driver_name || 'Unassigned'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Contact</p>
                    <p className="font-semibold text-slate-800">{v.driver_contact || '—'}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  <ProgressBar
                    percentage={v.utilization_weight_pct}
                    label={`Weight: ${v.allocated_weight} / ${v.max_weight_capacity} kg (Avail: ${v.available_weight_capacity} kg)`}
                  />
                  <ProgressBar
                    percentage={v.utilization_package_pct}
                    label={`Packages: ${v.allocated_packages} / ${v.max_package_capacity} (Avail: ${v.available_package_capacity})`}
                  />
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                {(v.allocated_packages > 0 || v.status === 'In Transit') && (
                  <button
                    onClick={() => handleRelease(v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                    title="Mark returned & release capacity"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Release
                  </button>
                )}
                <button
                  onClick={() => openEdit(v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-navy-700 bg-navy-50 hover:bg-navy-100"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => setDeleteTarget(v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{editing ? `Edit ${editing.vehicle_id}` : 'Register New Vehicle'}</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-3.5 max-h-[75vh] overflow-y-auto">
              {error && <div className="p-3 rounded-lg bg-red-50 text-xs text-red-700">{error}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle ID</label>
                  <input
                    required
                    value={form.vehicle_id}
                    onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}
                    placeholder="VEH-107"
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Number</label>
                  <input
                    required
                    value={form.registration_number}
                    onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                    placeholder="KL-11-XY-1234"
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Type</label>
                  <input
                    required
                    value={form.vehicle_type}
                    onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                  >
                    <option value="Available">Available</option>
                    <option value="Allocated">Allocated</option>
                    <option value="In Transit">In Transit</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Weight Capacity (kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.max_weight_capacity}
                    onChange={(e) => setForm({ ...form, max_weight_capacity: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Package Capacity</label>
                  <input
                    type="number"
                    required
                    value={form.max_package_capacity}
                    onChange={(e) => setForm({ ...form, max_package_capacity: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Current Location</label>
                <select
                  value={form.current_location}
                  onChange={(e) => setForm({ ...form, current_location: e.target.value })}
                  className="w-full px-3 py-2 text-sm border rounded-lg bg-white"
                >
                  <option value="">Central Hub</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Driver Name</label>
                  <input
                    value={form.driver_name}
                    onChange={(e) => setForm({ ...form, driver_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Driver Contact</label>
                  <input
                    value={form.driver_contact}
                    onChange={(e) => setForm({ ...form, driver_contact: e.target.value })}
                    className="w-full px-3 py-2 text-sm border rounded-lg"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 flex justify-end gap-2.5">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg bg-white">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold rounded-lg bg-navy-800 text-white hover:bg-navy-900">
                {editing ? 'Update Vehicle' : 'Save Vehicle'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Vehicle"
        message={`Are you sure you want to delete vehicle ${deleteTarget?.vehicle_id} (${deleteTarget?.registration_number})?`}
        confirmLabel="Delete Vehicle"
        confirmVariant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
