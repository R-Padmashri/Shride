import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const COMMON_LOCATIONS = [
  'SSN College of Engineering',
  'SSN Main Gate',
  'Hostel',
  'Kelambakkam',
  'Tambaram',
  'Velachery',
  'Adyar',
  'Thiruvanmiyur',
  'OMR Navalur',
  'Thoraipakkam'
];

const initialFormState = {
  source: '',
  destination: '',
  date: '',
  time: '',
  availableSeats: 1,
  estimatedFare: '',
  vehicle: '',
  route: ''
};

const PostRideForm = ({ onCreated }) => {
  const { isAuthenticated } = useAuth();
  const [form, setForm] = useState(initialFormState);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [focusField, setFocusField] = useState(null);

  const locationSuggestions = useMemo(() => {
    const value = focusField ? form[focusField] : '';
    if (!value) return COMMON_LOCATIONS;
    return COMMON_LOCATIONS.filter(loc =>
      loc.toLowerCase().includes(value.toLowerCase())
    );
  }, [form, focusField]);

  const validate = () => {
    const newErrors = {};

    if (!form.source.trim()) newErrors.source = 'Source is required';
    if (!form.destination.trim()) newErrors.destination = 'Destination is required';
    if (form.source && form.destination && form.source === form.destination) {
      newErrors.destination = 'Source and destination cannot be the same';
    }

    if (!form.date) newErrors.date = 'Date is required';
    if (!form.time) newErrors.time = 'Time is required';

    const today = new Date();
    const tripDateTime = form.date && form.time ? new Date(`${form.date}T${form.time}:00`) : null;
    if (tripDateTime && tripDateTime < today) {
      newErrors.date = 'Trip time cannot be in the past';
    }

    if (!form.availableSeats || Number(form.availableSeats) < 1) {
      newErrors.availableSeats = 'At least 1 seat is required';
    }

    if (!form.estimatedFare || Number(form.estimatedFare) < 0) {
      newErrors.estimatedFare = 'Fare must be a positive number';
    }

    if (!form.vehicle.trim()) {
      newErrors.vehicle = 'Vehicle details are required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: name === 'availableSeats' || name === 'estimatedFare' ? (value === '' ? '' : Number(value)) : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleSelectSuggestion = (value) => {
    if (!focusField) return;
    setForm(prev => ({ ...prev, [focusField]: value }));
    setFocusField(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) return;

    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        availableSeats: Number(form.availableSeats),
        estimatedFare: Number(form.estimatedFare)
      };

      const res = await axios.post('http://localhost:5000/api/trips', payload);
      onCreated?.(res.data.trip);
      setForm(initialFormState);
      setErrors({});
    } catch (err) {
      if (err.response?.data?.errors) {
        const backendErrors = {};
        err.response.data.errors.forEach(e => {
          backendErrors[e.param] = e.msg;
        });
        setErrors(backendErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4 mb-4">
        <h3 className="text-lg font-semibold text-pastelnavy mb-2">Post a ride</h3>
        <p className="text-sm text-gray-600">
          Please log in to post a ride.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-4 mb-4">
      <h3 className="text-lg font-semibold text-pastelnavy mb-3">Post a ride</h3>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <label className="block text-xs text-gray-600 mb-1">Source</label>
            <input
              type="text"
              name="source"
              value={form.source}
              onChange={handleChange}
              onFocus={() => setFocusField('source')}
              onBlur={() => setTimeout(() => setFocusField(null), 150)}
              placeholder="Eg. SSN College of Engineering"
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.source ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {focusField === 'source' && locationSuggestions.length > 0 && (
              <div className="absolute z-20 bg-white border border-gray-200 rounded-md mt-1 w-full max-h-40 overflow-y-auto shadow">
                {locationSuggestions.map(loc => (
                  <button
                    type="button"
                    key={loc}
                    onMouseDown={() => handleSelectSuggestion(loc)}
                    className="w-full text-left px-3 py-1 text-xs hover:bg-gray-100"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
            {errors.source && <p className="text-xs text-red-600 mt-1">{errors.source}</p>}
          </div>
          <div className="relative">
            <label className="block text-xs text-gray-600 mb-1">Destination</label>
            <input
              type="text"
              name="destination"
              value={form.destination}
              onChange={handleChange}
              onFocus={() => setFocusField('destination')}
              onBlur={() => setTimeout(() => setFocusField(null), 150)}
              placeholder="Eg. Tambaram"
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.destination ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {focusField === 'destination' && locationSuggestions.length > 0 && (
              <div className="absolute z-20 bg-white border border-gray-200 rounded-md mt-1 w-full max-h-40 overflow-y-auto shadow">
                {locationSuggestions.map(loc => (
                  <button
                    type="button"
                    key={loc}
                    onMouseDown={() => handleSelectSuggestion(loc)}
                    className="w-full text-left px-3 py-1 text-xs hover:bg-gray-100"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
            {errors.destination && <p className="text-xs text-red-600 mt-1">{errors.destination}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Date</label>
            <input
              type="date"
              name="date"
              value={form.date}
              onChange={handleChange}
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.date ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {errors.date && <p className="text-xs text-red-600 mt-1">{errors.date}</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Time</label>
            <input
              type="time"
              name="time"
              value={form.time}
              onChange={handleChange}
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.time ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {errors.time && <p className="text-xs text-red-600 mt-1">{errors.time}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Available seats</label>
            <input
              type="number"
              name="availableSeats"
              min="1"
              max="8"
              value={form.availableSeats}
              onChange={handleChange}
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.availableSeats ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {errors.availableSeats && <p className="text-xs text-red-600 mt-1">{errors.availableSeats}</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Estimated fare (₹)</label>
            <input
              type="number"
              name="estimatedFare"
              min="0"
              value={form.estimatedFare}
              onChange={handleChange}
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.estimatedFare ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {errors.estimatedFare && <p className="text-xs text-red-600 mt-1">{errors.estimatedFare}</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Vehicle</label>
            <input
              type="text"
              name="vehicle"
              value={form.vehicle}
              onChange={handleChange}
              placeholder="Eg. White Swift TN-00-0000"
              className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue ${
                errors.vehicle ? 'border-red-300' : 'border-pastelblue'
              }`}
            />
            {errors.vehicle && <p className="text-xs text-red-600 mt-1">{errors.vehicle}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs text-gray-600 mb-1">Route (optional)</label>
          <input
            type="text"
            name="route"
            value={form.route}
            onChange={handleChange}
            placeholder="Eg. SSN → Kelambakkam → Tambaram"
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pastelblue border-pastelblue"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 bg-green-700 text-white rounded-lg shadow hover:bg-green-600 transition-colors text-sm font-semibold"
          >
            {submitting ? 'Posting...' : 'Post ride'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PostRideForm;

