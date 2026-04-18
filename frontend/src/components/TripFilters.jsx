import React from 'react';

const TripFilters = ({ filters, onChange, onReset }) => {
  const handleChange = (e) => {
    const { name, value } = e.target;
    onChange({ ...filters, [name]: value });
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4 mb-4">
      <h3 className="text-lg font-semibold text-pastelnavy mb-3">Filter trips</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-600 mb-1">Source</label>
          <input
            type="text"
            name="source"
            value={filters.source}
            onChange={handleChange}
            placeholder="From where?"
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Destination</label>
          <input
            type="text"
            name="destination"
            value={filters.destination}
            onChange={handleChange}
            placeholder="To where?"
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Earliest time</label>
          <input
            type="time"
            name="timeFrom"
            value={filters.timeFrom}
            onChange={handleChange}
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Latest time</label>
          <input
            type="time"
            name="timeTo"
            value={filters.timeTo}
            onChange={handleChange}
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Min fare (₹)</label>
          <input
            type="number"
            name="minPrice"
            min="0"
            value={filters.minPrice}
            onChange={handleChange}
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Max fare (₹)</label>
          <input
            type="number"
            name="maxPrice"
            min="0"
            value={filters.maxPrice}
            onChange={handleChange}
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-600 mb-1">Date</label>
          <input
            type="date"
            name="date"
            value={filters.date}
            onChange={handleChange}
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue"
          />
        </div>
      </div>
      <div className="flex justify-end mt-3 gap-2">
        <button
          type="button"
          onClick={onReset}
          className="px-3 py-1 text-xs border border-gray-300 rounded-md hover:bg-gray-100"
        >
          Clear filters
        </button>
      </div>
    </div>
  );
};

export default TripFilters;

