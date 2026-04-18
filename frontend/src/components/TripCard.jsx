import React from 'react';

const TripCard = ({ trip, currentUserId, onViewDetails, onJoin, onLeave, isMyTrip }) => {
  const isCreator = currentUserId && trip.creator?._id === currentUserId;
  const hasJoined = currentUserId
    ? trip.participants?.some(p => p.user?._id === currentUserId && p.status === 'joined')
    : false;

  const totalJoinedPeople = trip.participants
    ? trip.participants.filter(p => p.status === 'joined').length
    : 1;
  const perPassengerFare = totalJoinedPeople > 0
    ? Number(trip.estimatedFare) / totalJoinedPeople
    : Number(trip.estimatedFare);
  const tripDateObj = new Date(trip.date);
  const y = tripDateObj.getFullYear();
  const m = String(tripDateObj.getMonth() + 1).padStart(2, '0');
  const d = String(tripDateObj.getDate()).padStart(2, '0');
  const tripDateTime = new Date(`${y}-${m}-${d}T${trip.time}:00`);
  const isExpired = ['scheduled', 'ongoing'].includes(trip.status) && new Date() > tripDateTime;

  const seatsLabel = `${trip.availableSeats} seat${trip.availableSeats === 1 ? '' : 's'} left`;

  const handlePrimaryAction = () => {
    if (!currentUserId) return onViewDetails(trip);
    if (isCreator) return onViewDetails(trip);
    if (hasJoined) return onLeave(trip);
    return onJoin(trip);
  };

  const isFull = trip.availableSeats <= 0;

  const primaryLabel = !currentUserId
    ? 'View details'
    : isCreator
      ? 'View details'
      : hasJoined
        ? 'Leave trip'
        : 'Join trip';

  const statusColor =
    trip.status === 'scheduled'
      ? 'bg-green-100 text-green-800'
      : trip.status === 'ongoing'
        ? 'bg-blue-100 text-blue-800'
        : trip.status === 'completed'
          ? 'bg-gray-100 text-gray-700'
          : 'bg-red-100 text-red-700';

  const dateStr = new Date(trip.date).toLocaleDateString();

  return (
    <div className={`relative bg-white rounded-lg shadow-md p-4 flex flex-col gap-3 hover:shadow-lg transition-shadow ${
      isExpired ? 'opacity-70' : ''
    }`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm text-gray-500">{dateStr} • {trip.time}</p>
          <h3 className="text-lg font-semibold text-pastelnavy mt-1">
            {trip.source} → {trip.destination}
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Vehicle: {trip.vehicle}
          </p>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          isExpired ? 'bg-red-100 text-red-700' : isFull ? 'bg-yellow-100 text-yellow-800' : statusColor
        }`}>
          {isExpired ? 'Expired' : isFull ? 'Full' : trip.status.charAt(0).toUpperCase() + trip.status.slice(1)}
        </span>
      </div>

      {trip.route && (
        <p className="text-xs text-gray-500">
          Route: {trip.route}
        </p>
      )}

      <div className="flex justify-between items-center mt-2">
        <div>
          <p className="text-sm text-gray-700">{seatsLabel}</p>
          <p className="text-sm font-semibold text-pastelgreen">
            ₹{perPassengerFare.toFixed(0)} <span className="text-xs font-normal text-gray-500">per passenger</span>
          </p>
          <p className="text-xs text-gray-400">
            Total: ₹{Number(trip.estimatedFare).toFixed(0)}
          </p>
        </div>
        <div className="flex flex-col items-end">
          {trip.creator && (
            <p className="text-xs text-gray-500">
              Owner: {trip.creator.name}
            </p>
          )}
          {isMyTrip && (
            <p className="text-xs text-pastelnavy mt-0.5">
              {isCreator ? 'You are the owner' : 'You are a passenger'}
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-2">
        <button
          type="button"
          onClick={() => onViewDetails(trip)}
          className="px-3 py-1 text-sm border border-pastelblue text-pastelblue rounded-md hover:bg-pastelblue hover:text-white transition-colors"
        >
          View
        </button>
        <button
          type="button"
          disabled={(trip.availableSeats <= 0 || isExpired) && !hasJoined}
          onClick={handlePrimaryAction}
          className={`px-4 py-1 text-sm rounded-md font-medium ${
            (trip.availableSeats <= 0 || isExpired) && !hasJoined
              ? 'bg-gray-300 text-gray-600 cursor-not-allowed'
              : hasJoined
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-green-700 text-white hover:bg-green-600'
          } transition-colors`}
        >
          {primaryLabel}
        </button>
      </div>
    </div>
  );
};

export default TripCard;

