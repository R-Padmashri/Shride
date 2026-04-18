import React, { useState, useEffect } from 'react';
import axios from 'axios';

const TripDetailsModal = ({ trip, currentUserId, onClose, onJoin, onLeave, onTripUpdated }) => {
  if (!trip) return null;

  const isCreator = currentUserId && trip.creator?._id === currentUserId;
  const hasJoined = currentUserId
    ? trip.participants?.some(p => p.user?._id === currentUserId && p.status === 'joined')
    : false;

  const dateStr = new Date(trip.date).toLocaleDateString();

  const joinedPassengersCount = trip.participants
    ? trip.participants.filter(p => p.role === 'passenger' && p.status === 'joined').length
    : 0;
  const seatsTotal = trip.seats ?? (trip.availableSeats + joinedPassengersCount);
  const totalJoinedPeople = trip.participants
    ? trip.participants.filter(p => p.status === 'joined').length
    : 1;
  const perPassengerFare = totalJoinedPeople > 0 ? Number(trip.estimatedFare) / totalJoinedPeople : Number(trip.estimatedFare);
  const tripDateObj = new Date(trip.date);
  const y = tripDateObj.getFullYear();
  const m = String(tripDateObj.getMonth() + 1).padStart(2, '0');
  const d = String(tripDateObj.getDate()).padStart(2, '0');
  const tripDateTime = new Date(`${y}-${m}-${d}T${trip.time}:00`);
  const isExpired = ['scheduled', 'ongoing'].includes(trip.status) && new Date() > tripDateTime;

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    date: '',
    time: '',
    seats: seatsTotal,
    estimatedFare: trip.estimatedFare,
    vehicle: trip.vehicle,
    route: trip.route || ''
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (trip) {
      setEditForm({
        date: new Date(trip.date).toISOString().slice(0, 10),
        time: trip.time,
        seats: trip.seats ?? (trip.availableSeats + joinedPassengersCount),
        estimatedFare: trip.estimatedFare,
        vehicle: trip.vehicle,
        route: trip.route || ''
      });
      setIsEditing(false);
      setSaveError('');
    }
  }, [trip]);

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({
      ...prev,
      [name]: name === 'seats' || name === 'estimatedFare'
        ? value === '' ? '' : Number(value)
        : value
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const payload = {
        date: editForm.date,
        time: editForm.time,
        seats: Number(editForm.seats),
        estimatedFare: Number(editForm.estimatedFare),
        vehicle: editForm.vehicle,
        route: editForm.route
      };
      const res = await axios.put(`http://localhost:5000/api/trips/${trip._id}`, payload);
      const updatedTrip = res.data.trip || res.data;
      onTripUpdated?.(updatedTrip);
      setIsEditing(false);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save changes';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-40">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
        >
          ✕
        </button>

        <div className="flex items-start justify-between mb-2">
          <h2 className="text-2xl font-bold text-pastelnavy">
            {trip.source} → {trip.destination}
          </h2>
          {isCreator && !isExpired && (
            <button
              type="button"
              onClick={() => setIsEditing(v => !v)}
              className="ml-4 text-xs px-2 py-1 rounded-md border border-pastelblue text-pastelblue hover:bg-pastelblue hover:text-white transition-colors"
            >
              {isEditing ? 'Cancel edit' : 'Edit trip'}
            </button>
          )}
        </div>
        <p className="text-sm text-gray-500 mb-4">
          {dateStr} at {trip.time}
        </p>

        <div className="space-y-2 mb-4">
          {isEditing ? (
            <form onSubmit={handleSave} className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Date</label>
                  <input
                    type="date"
                    name="date"
                    value={editForm.date}
                    onChange={handleEditChange}
                    className="w-full border rounded-md px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Time</label>
                  <input
                    type="time"
                    name="time"
                    value={editForm.time}
                    onChange={handleEditChange}
                    className="w-full border rounded-md px-2 py-1 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Total seats</label>
                  <input
                    type="number"
                    name="seats"
                    min={Math.max(1, joinedPassengersCount)}
                    max="8"
                    value={editForm.seats}
                    onChange={handleEditChange}
                    className="w-full border rounded-md px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Estimated fare (₹)</label>
                  <input
                    type="number"
                    name="estimatedFare"
                    min="0"
                    value={editForm.estimatedFare}
                    onChange={handleEditChange}
                    className="w-full border rounded-md px-2 py-1 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">Vehicle</label>
                <input
                  type="text"
                  name="vehicle"
                  value={editForm.vehicle}
                  onChange={handleEditChange}
                  className="w-full border rounded-md px-2 py-1 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">Route (optional)</label>
                <input
                  type="text"
                  name="route"
                  value={editForm.route}
                  onChange={handleEditChange}
                  className="w-full border rounded-md px-2 py-1 text-sm"
                />
              </div>
              {saveError && (
                <p className="text-xs text-red-600">{saveError}</p>
              )}
              <button
                type="submit"
                disabled={saving}
                className="mt-1 px-3 py-1 text-xs bg-green-700 text-white rounded-md hover:bg-green-600"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </form>
          ) : (
            <>
              <p className="text-sm text-gray-700">
                <span className="font-semibold">Vehicle:</span> {trip.vehicle}
              </p>
              {trip.route && (
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Route:</span> {trip.route}
                </p>
              )}
              <p className="text-sm text-gray-700">
                <span className="font-semibold">Trip fare:</span>{' '}
                ₹{Number(trip.estimatedFare).toFixed(0)}
              </p>
              <p className="text-sm text-gray-700">
                <span className="font-semibold">Passenger price:</span>{' '}
                ₹{perPassengerFare.toFixed(0)}
              </p>
              <p className="text-sm text-gray-700">
                <span className="font-semibold">Available seats:</span>{' '}
                {trip.availableSeats}
              </p>
              {isExpired && (
                <p className="text-sm text-red-600 font-semibold">This trip has expired.</p>
              )}
              {trip.creator && (
                <p className="text-sm text-gray-700">
                  <span className="font-semibold">Owner:</span> {trip.creator.name} ({trip.creator.email})
                </p>
              )}
            </>
          )}
        </div>

        <div className="mb-4">
          <h3 className="text-sm font-semibold text-pastelnavy mb-1">Participants</h3>
          <div className="max-h-32 overflow-y-auto border rounded-md p-2 bg-gray-50">
            {trip.participants && trip.participants.length > 0 ? (
              trip.participants.map(p => (
                <div key={p.user?._id} className="flex justify-between text-xs py-1 border-b last:border-b-0">
                  <div>
                    <p className="font-medium text-gray-800">
                      {p.user?.name || 'Unknown User'}
                      {p.user?._id === currentUserId && ' (You)'}
                    </p>
                    <p className="text-gray-500">{p.user?.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-gray-600 capitalize">{p.role}</p>
                    <p className="text-gray-400 text-[11px] capitalize">{p.status}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-gray-500">No participants yet.</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-100"
          >
            Close
          </button>
          {currentUserId && !isCreator && (
            hasJoined ? (
              <button
                type="button"
                onClick={() => onLeave(trip)}
                className="px-4 py-2 text-sm bg-red-500 text-white rounded-md hover:bg-red-600"
              >
                Leave trip
              </button>
            ) : (
              <button
                type="button"
                disabled={trip.availableSeats <= 0 || isExpired}
                onClick={() => onJoin(trip)}
                className={`px-4 py-2 text-sm rounded-md text-white ${
                  trip.availableSeats <= 0 || isExpired
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-green-700 hover:bg-green-600'
                }`}
              >
                {isExpired ? 'Trip expired' : trip.availableSeats <= 0 ? 'Trip full' : 'Join trip'}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default TripDetailsModal;

