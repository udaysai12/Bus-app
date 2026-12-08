import React, { useEffect, useState } from 'react';
import { apiClient } from '../api/client';

export const FleetPage: React.FC = () => {
  const [buses, setBuses] = useState<Array<Record<string, unknown>>>([]);
  const [schedules, setSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [layouts, setLayouts] = useState<Array<Record<string, unknown>>>([]);
  const [operators, setOperators] = useState<Array<Record<string, unknown>>>([]);
  const [busName, setBusName] = useState('');
  const [busNumber, setBusNumber] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [layoutId, setLayoutId] = useState('');

  const loadAll = async () => {
    const [b, s, l, o] = await Promise.all([
      apiClient.get('/admin/buses'),
      apiClient.get('/admin/schedules'),
      apiClient.get('/admin/seat-layouts'),
      apiClient.get('/admin/operators'),
    ]);
    setBuses(b.data.data);
    setSchedules(s.data.data);
    setLayouts(l.data.data);
    setOperators(o.data.data);
    if (!operatorId && o.data.data[0]) setOperatorId(o.data.data[0].id);
    if (!layoutId && l.data.data[0]) setLayoutId(l.data.data[0].id);
  };

  useEffect(() => {
    loadAll().catch(() => undefined);
  }, []);

  const addBus = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.post('/admin/buses', {
      operatorId,
      seatLayoutId: layoutId,
      name: busName,
      busNumber,
      totalSeats: 30,
      isAc: true,
      hasSleeper: true,
    });
    setBusName('');
    setBusNumber('');
    loadAll();
  };

  const deactivateBus = async (id: string) => {
    await apiClient.delete(`/admin/buses/${id}`);
    loadAll();
  };

  return (
    <div>
      <h1 style={{ fontFamily: 'Manrope, sans-serif', marginTop: 0 }}>
        Buses, Seat Layouts & Schedules
      </h1>

      <form className="card" onSubmit={addBus}>
        <h3 style={{ marginTop: 0 }}>Register New Coach</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <input
            className="input"
            placeholder="Coach Name"
            value={busName}
            onChange={(e) => setBusName(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Registration (e.g. TS09LSD8899)"
            value={busNumber}
            onChange={(e) => setBusNumber(e.target.value)}
            required
          />
          <select className="input" value={operatorId} onChange={(e) => setOperatorId(e.target.value)}>
            {operators.map((o) => (
              <option key={String(o.id)} value={String(o.id)}>
                {String(o.name)}
              </option>
            ))}
          </select>
          <select className="input" value={layoutId} onChange={(e) => setLayoutId(e.target.value)}>
            {layouts.map((l) => (
              <option key={String(l.id)} value={String(l.id)}>
                {String(l.name)}
              </option>
            ))}
          </select>
        </div>
        <button className="btn-primary" style={{ marginTop: 12 }} type="submit">
          Add Coach
        </button>
      </form>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Active Coaches ({buses.length})</h3>
        <table>
          <thead>
            <tr>
              <th>Coach</th>
              <th>Reg No</th>
              <th>Category</th>
              <th>Seats</th>
              <th>Rating</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {buses.map((b) => (
              <tr key={String(b.id)}>
                <td>{String(b.name)}</td>
                <td>{String(b.busNumber)}</td>
                <td>{String(b.category)}</td>
                <td>{String(b.totalSeats)}</td>
                <td>{String(b.rating)}</td>
                <td>
                  <button className="btn-dark" onClick={() => deactivateBus(String(b.id))}>
                    Deactivate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Upcoming Schedules ({schedules.length})</h3>
        <table>
          <thead>
            <tr>
              <th>Coach</th>
              <th>Route</th>
              <th>Departure</th>
              <th>Base Fare</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {schedules.slice(0, 15).map((s) => {
              const bus = s.bus as Record<string, unknown>;
              const route = s.route as Record<string, Record<string, unknown>>;
              return (
                <tr key={String(s.id)}>
                  <td>{String(bus?.name ?? '')}</td>
                  <td>
                    {String(route?.originCity?.name ?? '')} → {String(route?.destinationCity?.name ?? '')}
                  </td>
                  <td>{new Date(String(s.departureTime)).toLocaleString('en-IN')}</td>
                  <td>₹{String(s.baseFare)}</td>
                  <td>{String(s.status)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
