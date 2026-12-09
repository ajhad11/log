import React from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';

export const LocationMap = ({ locations = [] }) => {
  const valid = locations.filter((l) => l.latitude && l.longitude);
  const center = valid.length > 0 ? [valid[0].latitude, valid[0].longitude] : [11.2588, 75.7804];

  return (
    <div className="h-80 w-full rounded-xl overflow-hidden border border-slate-200">
      <MapContainer center={center} zoom={8} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {valid.map((loc) => {
          const radius = Math.max(8, Math.min(28, 8 + (loc.percentage || 0) * 0.45));
          return (
            <CircleMarker
              key={loc.location_id || loc.location_name}
              center={[loc.latitude, loc.longitude]}
              radius={radius}
              pathOptions={{
                color: '#1e366b',
                fillColor: '#3559a4',
                fillOpacity: 0.65,
                weight: 2,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-bold text-slate-900">{loc.location_name}</p>
                  <p>Packages: <strong>{loc.total_packages}</strong> ({loc.percentage}%)</p>
                  <p>Orders: <strong>{loc.order_count}</strong> | Customers: <strong>{loc.customer_count}</strong></p>
                  <p>Allocated: <strong>{loc.allocated_packages}</strong> | Pending: <strong>{loc.pending_packages}</strong></p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
};
