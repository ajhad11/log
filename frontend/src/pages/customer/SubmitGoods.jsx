import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PackagePlus } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const SubmitGoods = () => {
  const { user } = useAuth();
  const [locations, setLocations] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState(null);

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [form, setForm] = useState({
    customer_name: user?.contact_name || '',
    company_name: user?.company_name || '',
    contact_number: user?.phone || '',
    delivery_location: user?.default_location || '',
    full_delivery_address: user?.delivery_address || '',
    package_quantity: '',
    total_weight: '',
    urgency: 'Normal',
    required_delivery_date: tomorrow,
    special_instructions: '',
  });

  useEffect(() => {
    api.get('/orders/locations/').then((res) => {
      const list = res.data || [];
      setLocations(list);
      if (!form.delivery_location && list.length > 0) {
        setForm((prev) => ({ ...prev, delivery_location: list[0].id }));
      }
    }).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/orders/', {
        ...form,
        package_quantity: Number(form.package_quantity),
        delivery_location: Number(form.delivery_location),
      });
      setSubmittedOrder(res.data);
    } catch (err) {
      const data = err.response?.data;
      setError(typeof data === 'string' ? data : Object.values(data || {}).flat().join(' '));
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedOrder) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-emerald-200 p-8 shadow-sm text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Delivery Request Submitted!</h2>
        <p className="text-sm text-slate-600">
          Your order <strong className="text-navy-800">{submittedOrder.order_id}</strong> has been saved and queued for the next AI vehicle allocation cycle.
        </p>
        <div className="bg-slate-50 rounded-xl p-4 text-left text-xs space-y-1.5 border border-slate-100">
          <p><strong>Destination:</strong> {submittedOrder.delivery_location_name}</p>
          <p><strong>Packages:</strong> {submittedOrder.package_quantity} | <strong>Weight:</strong> {submittedOrder.total_weight} kg</p>
          <p><strong>Urgency:</strong> {submittedOrder.urgency} | <strong>Due Date:</strong> {submittedOrder.required_delivery_date}</p>
          <p><strong>Status:</strong> {submittedOrder.status}</p>
        </div>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={() => {
              setSubmittedOrder(null);
              setForm((prev) => ({ ...prev, package_quantity: '', total_weight: '', special_instructions: '' }));
            }}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold hover:bg-slate-50"
          >
            Submit Another Request
          </button>
          <Link
            to="/customer/orders"
            className="px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold"
          >
            View My Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <PackagePlus className="w-6 h-6 text-navy-800" />
          Submit Goods / Delivery Request
        </h1>
        <p className="text-sm text-slate-500">Enter consignment details for automated OR-Tools vehicle planning.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
            <input
              required
              value={form.customer_name}
              onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
            <input
              required
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number *</label>
            <input
              required
              value={form.contact_number}
              onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Location *</label>
            <select
              required
              value={form.delivery_location}
              onChange={(e) => setForm({ ...form, delivery_location: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Select destination city</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name} ({l.zone})</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Delivery Address *</label>
          <textarea
            required
            rows={2}
            value={form.full_delivery_address}
            onChange={(e) => setForm({ ...form, full_delivery_address: e.target.value })}
            placeholder="Street, landmark, warehouse gate, PIN code..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Package Quantity *</label>
            <input
              type="number"
              min="1"
              required
              value={form.package_quantity}
              onChange={(e) => setForm({ ...form, package_quantity: e.target.value })}
              placeholder="e.g. 100"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Total Weight (kg) *</label>
            <input
              type="number"
              step="0.01"
              min="0.1"
              required
              value={form.total_weight}
              onChange={(e) => setForm({ ...form, total_weight: e.target.value })}
              placeholder="e.g. 850"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Urgency *</label>
            <select
              value={form.urgency}
              onChange={(e) => setForm({ ...form, urgency: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Normal">Normal</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Delivery Date *</label>
            <input
              type="date"
              required
              value={form.required_delivery_date}
              onChange={(e) => setForm({ ...form, required_delivery_date: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Special Instructions</label>
          <textarea
            rows={2}
            value={form.special_instructions}
            onChange={(e) => setForm({ ...form, special_instructions: e.target.value })}
            placeholder="Fragile handling, cold-chain temperature, unloading hours..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-lg bg-navy-800 hover:bg-navy-900 text-white text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? 'Submitting Request...' : 'Submit Delivery Order'}
          </button>
        </div>
      </form>
    </div>
  );
};
