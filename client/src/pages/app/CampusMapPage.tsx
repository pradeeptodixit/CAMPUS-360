import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Building2, CalendarDays, LifeBuoy, MapPin } from 'lucide-react';
import { Badge, Card, PageHeader } from '../../components/ui';
import { api } from '../../services/api';

interface RoomItem {
  _id: string;
  name: string;
  code: string;
  building: string;
  floor: number;
  type: string;
  capacity: number;
  facilities: string[];
  latitude: number;
  longitude: number;
  activeEvents: { _id: string; title: string; category: string }[];
  openTickets: { _id: string; ticketCode: string; title: string; priority: string }[];
}

export const CampusMapPage = () => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [selected, setSelected] = useState<RoomItem | null>(null);

  useEffect(() => {
    api.get<RoomItem[]>('/rooms').then((res) => {
      setRooms(res.data);
      if (res.data[0]) setSelected(res.data[0]);
    });
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || rooms.length === 0) return;

    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        center: [rooms[0].latitude, rooms[0].longitude],
        zoom: 17,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 20,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const markers: L.CircleMarker[] = [];

    for (const room of rooms) {
      const hasTicket = room.openTickets.length > 0;
      const hasEvent = room.activeEvents.length > 0;
      const color = hasTicket ? '#f59e0b' : hasEvent ? '#22c55e' : '#38bdf8';

      const marker = L.circleMarker([room.latitude, room.longitude], {
        radius: 10,
        fillColor: color,
        color: '#0f172a',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      }).addTo(map);

      marker.bindPopup(`<strong>${room.code}</strong><br/>${room.name}<br/>${room.building}`);
      marker.on('click', () => setSelected(room));
      markers.push(marker);
    }

    return () => {
      markers.forEach((m) => map.removeLayer(m));
    };
  }, [rooms]);

  return (
    <div className="space-y-6">
      <PageHeader
        badge="System 14 · Campus Digital Twin"
        title="Interactive Campus Map & Service Discovery"
        subtitle="Explore mapped campus buildings, labs, libraries, active events, and live facility tickets via Leaflet & OpenStreetMap. Private student locations are never tracked."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-2 lg:col-span-2 overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-[460px] rounded-xl z-0" aria-label="Interactive campus map" />
          <div className="flex flex-wrap gap-4 px-3 py-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Available Facility</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Active Event Venue</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Open Helpdesk Request</span>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          {selected ? (
            <>
              <div>
                <Badge tone="cyan">{selected.type}</Badge>
                <h2 className="text-lg font-semibold text-white mt-2">{selected.name}</h2>
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3.5 h-3.5" /> {selected.building} · Floor {selected.floor} · Cap {selected.capacity}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selected.facilities.map((f) => (
                  <span key={f} className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">{f}</span>
                ))}
              </div>
              <div className="pt-3 border-t border-slate-800">
                <p className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-emerald-400" /> Active Events ({selected.activeEvents.length})
                </p>
                {selected.activeEvents.length === 0 ? (
                  <p className="text-xs text-slate-500">No upcoming events assigned.</p>
                ) : (
                  selected.activeEvents.map((e) => (
                    <p key={e._id} className="text-xs text-emerald-300">• {e.title}</p>
                  ))
                )}
              </div>
              <div className="pt-3 border-t border-slate-800">
                <p className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                  <LifeBuoy className="w-3.5 h-3.5 text-amber-400" /> Open Facility Tickets ({selected.openTickets.length})
                </p>
                {selected.openTickets.length === 0 ? (
                  <p className="text-xs text-slate-500">All systems nominal.</p>
                ) : (
                  selected.openTickets.map((t) => (
                    <p key={t._id} className="text-xs text-amber-200">• {t.ticketCode}: {t.title}</p>
                  ))
                )}
              </div>
            </>
          ) : null}

          <div className="pt-3 border-t border-slate-800 space-y-1.5 max-h-40 overflow-y-auto">
            {rooms.map((r) => (
              <button
                key={r._id}
                onClick={() => {
                  setSelected(r);
                  mapRef.current?.setView([r.latitude, r.longitude], 18);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 cursor-pointer ${
                  selected?._id === r._id ? 'bg-blue-600/20 text-sky-300' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{r.code} — {r.name}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
