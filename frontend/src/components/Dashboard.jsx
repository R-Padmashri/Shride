import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentTrips, setRecentTrips] = useState([]);

  useEffect(() => {
    // Fetch user statistics
    const fetchStats = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/auth/statistics');
        setStats(res.data.statistics);
      } catch (err) {}
    };
    // Fetch recent trips the user is involved in
    const fetchTrips = async () => {
      try {
        const res = await axios.get('http://localhost:5000/api/trips/my');
        const trips = res.data || [];
        const simplified = trips.slice(0, 5).map(t => {
          const isOwner = t.creator?._id === user?._id;
          return {
            id: t._id,
            origin: t.source,
            destination: t.destination,
            date: new Date(t.date).toLocaleDateString(),
            role: isOwner ? 'Owner' : 'Passenger'
          };
        });
        setRecentTrips(simplified);
      } catch (err) {}
    };
    fetchStats();
    fetchTrips();
  }, [user?._id]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
      <main className="w-full max-w-5xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Dashboard Cards */}
          <div className="bg-white p-6 rounded-lg shadow-md flex flex-col items-center transition-transform hover:scale-105">
            <div className="text-lg font-semibold text-pastelnavy mb-2">Total Rides</div>
            <div className="text-3xl font-bold text-pastelgreen">{stats?.totalRides ?? 0}</div>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md flex flex-col items-center transition-transform hover:scale-105">
            <div className="text-lg font-semibold text-pastelnavy mb-2">Savings</div>
            <div className="text-3xl font-bold text-pastelgreen">
              ₹{Number(stats?.savings ?? 0).toFixed(0)}
            </div>
            <div className="text-xs text-gray-400 mt-1">(based on joined trips)</div>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md flex flex-col items-center transition-transform hover:scale-105">
            <div className="text-lg font-semibold text-pastelnavy mb-2">Rating</div>
            <div className="text-3xl font-bold text-pastelgreen">{typeof stats?.rating === 'number' ? stats.rating.toFixed(2) : '0.00'}</div>
          </div>
        </div>
        {/* Recent Trips */}
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
          <div className="text-xl font-semibold text-pastelnavy mb-4">Recent Trips</div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead>
                <tr>
                  <th className="py-2 px-4">Date</th>
                  <th className="py-2 px-4">Origin</th>
                  <th className="py-2 px-4">Destination</th>
                  <th className="py-2 px-4">Role</th>
                </tr>
              </thead>
              <tbody>
                {recentTrips.map(trip => (
                  <tr key={trip.id} className="hover:bg-gray-100 transition-colors">
                    <td className="py-2 px-4">{trip.date}</td>
                    <td className="py-2 px-4">{trip.origin}</td>
                    <td className="py-2 px-4">{trip.destination}</td>
                    <td className="py-2 px-4">{trip.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard; 