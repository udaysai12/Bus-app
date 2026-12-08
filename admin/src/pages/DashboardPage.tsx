import React, { useEffect, useState } from 'react';
import { apiClient } from '../api/client';

interface DashboardData {
  kpis: {
    totalBookings: number;
    totalRevenue: number;
    activeBuses: number;
    totalPassengers: number;
    upcomingJourneys: number;
    cancelledBookings: number;
  };
  recentBookings: Array<{
    id: string;
    pnr: string;
    status: string;
    totalAmount: number;
    schedule: {
      bus: { name: string };
      route: { originCity: { name: string }; destinationCity: { name: string } };
    };
  }>;
}

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient
      .get('/admin/dashboard')
      .then((res) => setData(res.data.data))
      .catch(() => setError('Unable to load dashboard metrics. Ensure backend is running.'));
  }, []);

  if (error) return <div className="card">{error}</div>;
  if (!data) return <div className="card">Loading dashboard...</div>;

  const cards = [
    { label: 'Total Revenue', value: `₹${data.kpis.totalRevenue.toLocaleString('en-IN')}` },
    { label: 'Total Bookings', value: data.kpis.totalBookings },
    { label: 'Active Coaches', value: data.kpis.activeBuses },
    { label: 'Total Passengers', value: data.kpis.totalPassengers },
    { label: 'Upcoming Journeys', value: data.kpis.upcomingJourneys },
    { label: 'Cancelled Bookings', value: data.kpis.cancelledBookings },
  ];

  return (
    <div>
      <h1 style={{ fontFamily: 'Manrope, sans-serif', marginTop: 0 }}>Fleet Overview</h1>
      <div className="kpi-grid">
        {cards.map((c) => (
          <div className="card" key={c.label} style={{ marginBottom: 0 }}>
            <div style={{ color: '#737980', fontSize: 13 }}>{c.label}</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>{c.value}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Recent Bookings</h3>
        <table>
          <thead>
            <tr>
              <th>PNR</th>
              <th>Coach</th>
              <th>Route</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.recentBookings.map((b) => (
              <tr key={b.id}>
                <td style={{ fontWeight: 700, color: '#C62835' }}>{b.pnr}</td>
                <td>{b.schedule.bus.name}</td>
                <td>
                  {b.schedule.route.originCity.name} → {b.schedule.route.destinationCity.name}
                </td>
                <td>₹{b.totalAmount}</td>
                <td>{b.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
