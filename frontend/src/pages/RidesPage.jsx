import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import PostRideForm from '../components/PostRideForm';
import TripFilters from '../components/TripFilters';
import TripCard from '../components/TripCard';
import TripDetailsModal from '../components/TripDetailsModal';

const defaultFilters = {
  source: '',
  destination: '',
  date: '',
  timeFrom: '',
  timeTo: '',
  minPrice: '',
  maxPrice: ''
};

const getTripDateTime = (trip) => {
  const tripDateObj = new Date(trip.date);
  const y = tripDateObj.getFullYear();
  const m = String(tripDateObj.getMonth() + 1).padStart(2, '0');
  const d = String(tripDateObj.getDate()).padStart(2, '0');
  return new Date(`${y}-${m}-${d}T${trip.time}:00`);
};

const isExpiredTrip = (trip) =>
  ['scheduled', 'ongoing'].includes(trip.status) && new Date() > getTripDateTime(trip);

const sortTripsWithExpiredBottom = (tripList) =>
  [...tripList].sort((a, b) => {
    const aExpired = isExpiredTrip(a);
    const bExpired = isExpiredTrip(b);

    const aFull = !aExpired && a.availableSeats === 0;
    const bFull = !bExpired && b.availableSeats === 0;

    // Group order: scheduled (not full, not expired) -> full -> expired
    const group = (expired, full) => (expired ? 2 : full ? 1 : 0);

    const aGroup = group(aExpired, aFull);
    const bGroup = group(bExpired, bFull);

    if (aGroup !== bGroup) {
      return aGroup - bGroup;
    }

    return getTripDateTime(a) - getTripDateTime(b);
  });

const RidesPage = () => {
  const { user, isAuthenticated } = useAuth();
  const [filters, setFilters] = useState(defaultFilters);
  const [trips, setTrips] = useState([]);
  const [myTrips, setMyTrips] = useState([]);
  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'my'
  const [loading, setLoading] = useState(false);
  const [myLoading, setMyLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [toast, setToast] = useState(null);

  const currentUserId = user?._id;

  const buildQueryString = (f) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) {
        params.append(key, value);
      }
    });
    return params.toString();
  };

  const fetchTrips = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = buildQueryString(filters);
      const url = qs ? `http://localhost:5000/api/trips?${qs}` : 'http://localhost:5000/api/trips';
      const res = await axios.get(url);
      setTrips(sortTripsWithExpiredBottom(res.data || []));
    } catch (err) {
      setError('Failed to load trips. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyTrips = async () => {
    if (!isAuthenticated) {
      setMyTrips([]);
      return;
    }
    setMyLoading(true);
    try {
      const res = await axios.get('http://localhost:5000/api/trips/my');
      setMyTrips(sortTripsWithExpiredBottom(res.data || []));
    } catch (err) {
      // silently ignore
    } finally {
      setMyLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFiltersChange = (newFilters) => {
    setFilters(newFilters);
  };

  const handleFiltersReset = () => {
    const reset = { ...defaultFilters };
    setFilters(reset);
  };

  const handleApplyFilters = async () => {
    await fetchTrips();
  };

  const handleTripCreated = (trip) => {
    setTrips(prev => sortTripsWithExpiredBottom([trip, ...prev]));
    if (isAuthenticated) {
      setMyTrips(prev => sortTripsWithExpiredBottom([trip, ...prev]));
    }
  };

  const handleJoin = async (trip) => {
    try {
      const res = await axios.post(`http://localhost:5000/api/trips/${trip._id}/join`);
      const updated = res.data.trip;
      setTrips(prev => sortTripsWithExpiredBottom(prev.map(t => (t._id === updated._id ? updated : t))));
      setMyTrips(prev => {
        const exists = prev.some(t => t._id === updated._id);
        if (exists) {
          return sortTripsWithExpiredBottom(prev.map(t => (t._id === updated._id ? updated : t)));
        }
        return sortTripsWithExpiredBottom([updated, ...prev]);
      });
      setSelectedTrip(prev => (prev && prev._id === updated._id ? updated : prev));

      const totalJoinedPeople = updated.participants
        ? updated.participants.filter(p => p.status === 'joined').length
        : 1;
      const perPassengerFare = totalJoinedPeople > 0
        ? Number(updated.estimatedFare) / totalJoinedPeople
        : Number(updated.estimatedFare);
      const savings = Number(updated.estimatedFare) - perPassengerFare;

      setToast({
        title: `You saved ₹${Math.max(0, savings).toFixed(0)}!`,
        body: `Trip fare ₹${Number(updated.estimatedFare).toFixed(0)} • Your price ₹${perPassengerFare.toFixed(0)}`
      });
      setTimeout(() => setToast(null), 3500);
    } catch (err) {
      // optionally show toast/error
    }
  };

  const handleLeave = async (trip) => {
    try {
      const res = await axios.delete(`http://localhost:5000/api/trips/${trip._id}/leave`);
      const updated = res.data.trip;
      setTrips(prev => sortTripsWithExpiredBottom(prev.map(t => (t._id === updated._id ? updated : t))));
      setMyTrips(prev => sortTripsWithExpiredBottom(prev.filter(t => t._id !== updated._id || updated.creator._id === currentUserId)));
      setSelectedTrip(prev => (prev && prev._id === updated._id ? updated : prev));
    } catch (err) {
      // optionally show toast/error
    }
  };

  const handleTripUpdated = (updated) => {
    setTrips(prev => sortTripsWithExpiredBottom(prev.map(t => (t._id === updated._id ? updated : t))));
    setMyTrips(prev => sortTripsWithExpiredBottom(prev.map(t => (t._id === updated._id ? updated : t))));
    setSelectedTrip(updated);
  };

  const myAsDriver = myTrips.filter(t => t.creator?._id === currentUserId);
  const myAsPassenger = myTrips.filter(
    t => t.creator?._id !== currentUserId &&
      t.participants?.some(p => p.user?._id === currentUserId && p.status === 'joined')
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
      <main className="w-full max-w-5xl p-6">
        <h1 className="text-2xl md:text-3xl font-bold text-pastelnavy mb-4">
          College carpool trips
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="md:col-span-1">
            <PostRideForm onCreated={handleTripCreated} />
            <TripFilters
              filters={filters}
              onChange={handleFiltersChange}
              onReset={handleFiltersReset}
            />
            <button
              type="button"
              onClick={handleApplyFilters}
              className="w-full mt-2 px-4 py-2 bg-pastelblue text-white rounded-md shadow hover:bg-pastellavender transition-colors text-sm font-semibold"
            >
              Apply filters
            </button>
          </div>

          <div className="md:col-span-2">
            <div className="flex border-b mb-3">
              <button
                type="button"
                onClick={() => setActiveTab('browse')}
                className={`px-4 py-2 text-sm font-semibold ${
                  activeTab === 'browse'
                    ? 'border-b-2 border-pastelnavy text-pastelnavy'
                    : 'text-gray-500 hover:text-pastelnavy'
                }`}
              >
                Browse trips
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('my');
                  fetchMyTrips();
                }}
                className={`px-4 py-2 text-sm font-semibold ${
                  activeTab === 'my'
                    ? 'border-b-2 border-pastelnavy text-pastelnavy'
                    : 'text-gray-500 hover:text-pastelnavy'
                }`}
              >
                My trips
              </button>
            </div>

            {activeTab === 'browse' && (
              <div>
                {loading ? (
                  <p className="text-sm text-gray-600">Loading trips...</p>
                ) : error ? (
                  <p className="text-sm text-red-600">{error}</p>
                ) : trips.length === 0 ? (
                  <p className="text-sm text-gray-600">No trips found for the selected filters.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {trips.map(trip => (
                      <TripCard
                        key={trip._id}
                        trip={trip}
                        currentUserId={currentUserId}
                        onViewDetails={setSelectedTrip}
                        onJoin={handleJoin}
                        onLeave={handleLeave}
                        isMyTrip={false}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'my' && (
              <div>
                {!isAuthenticated ? (
                  <p className="text-sm text-gray-600">
                    Please log in to view your trips.
                  </p>
                ) : myLoading ? (
                  <p className="text-sm text-gray-600">Loading your trips...</p>
                ) : myTrips.length === 0 ? (
                  <p className="text-sm text-gray-600">
                    You have no trips yet. Post a ride or join one from the browse tab.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-pastelnavy mb-2">
                        As owner
                      </h3>
                      {myAsDriver.length === 0 ? (
                        <p className="text-xs text-gray-500">No trips where you are the owner.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {myAsDriver.map(trip => (
                            <TripCard
                              key={trip._id}
                              trip={trip}
                              currentUserId={currentUserId}
                              onViewDetails={setSelectedTrip}
                              onJoin={handleJoin}
                              onLeave={handleLeave}
                              isMyTrip
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-pastelnavy mb-2">
                        As passenger
                      </h3>
                      {myAsPassenger.length === 0 ? (
                        <p className="text-xs text-gray-500">No trips where you are a passenger.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {myAsPassenger.map(trip => (
                            <TripCard
                              key={trip._id}
                              trip={trip}
                              currentUserId={currentUserId}
                              onViewDetails={setSelectedTrip}
                              onJoin={handleJoin}
                              onLeave={handleLeave}
                              isMyTrip
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {selectedTrip && (
        <TripDetailsModal
          trip={selectedTrip}
          currentUserId={currentUserId}
          onClose={() => setSelectedTrip(null)}
          onJoin={handleJoin}
          onLeave={handleLeave}
          onTripUpdated={handleTripUpdated}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full">
          <div className="bg-white border border-green-200 shadow-lg rounded-lg p-4">
            <p className="text-sm font-semibold text-green-800">{toast.title}</p>
            <p className="text-xs text-gray-600 mt-1">{toast.body}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default RidesPage;

