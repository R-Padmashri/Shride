const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Trip = require('../models/Trip');
const TripMessage = require('../models/TripMessage');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Helpers
const isUserInTrip = (trip, userId) => {
  if (!trip || !userId) return false;
  if (trip.creator?.toString?.() === userId.toString()) return true;
  return (trip.participants || []).some(
    (p) => p.user?.toString?.() === userId.toString() && p.status === 'joined'
  );
};

const buildFilterQuery = (req) => {
  const {
    source,
    destination,
    date,
    status,
    minPrice,
    maxPrice,
    timeFrom,
    timeTo
  } = req.query;

  const queryObj = {};

  if (status) {
    queryObj.status = status;
  } else {
    queryObj.status = { $in: ['scheduled', 'ongoing'] };
  }

  if (source) {
    queryObj.source = { $regex: source, $options: 'i' };
  }

  if (destination) {
    queryObj.destination = { $regex: destination, $options: 'i' };
  }

  if (date) {
    const start = new Date(date);
    const end = new Date(date);
    end.setDate(end.getDate() + 1);
    queryObj.date = { $gte: start, $lt: end };
  }

  if (minPrice || maxPrice) {
    queryObj.estimatedFare = {};
    if (minPrice) {
      queryObj.estimatedFare.$gte = Number(minPrice);
    }
    if (maxPrice) {
      queryObj.estimatedFare.$lte = Number(maxPrice);
    }
  }

  if (timeFrom || timeTo) {
    queryObj.time = {};
    if (timeFrom) {
      queryObj.time.$gte = timeFrom;
    }
    if (timeTo) {
      queryObj.time.$lte = timeTo;
    }
  }

  return queryObj;
};

// @route   GET /api/trips
// @desc    Get all trips with optional filtering & search
// @access  Public
router.get(
  '/',
  optionalAuth,
  [
    query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be a positive number'),
    query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be a positive number'),
    query('timeFrom').optional().matches(/^\d{2}:\d{2}$/).withMessage('timeFrom must be in HH:MM format'),
    query('timeTo').optional().matches(/^\d{2}:\d{2}$/).withMessage('timeTo must be in HH:MM format')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const filterQuery = buildFilterQuery(req);

      const trips = await Trip.find(filterQuery)
        .populate('creator', 'name email phone rating')
        .populate('participants.user', 'name email phone')
        .sort({ date: 1, time: 1 });

      res.json(trips);
    } catch (error) {
      console.error('Get trips error:', error);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// @route   GET /api/trips/my
// @desc    Get trips where user is creator or participant
// @access  Private
router.get('/my', auth, async (req, res) => {
  try {
    const { role } = req.query; // 'driver', 'passenger', or 'all'

    const baseQuery = [];

    if (!role || role === 'driver' || role === 'all') {
      baseQuery.push({ creator: req.user._id });
    }

    if (!role || role === 'passenger' || role === 'all') {
      baseQuery.push({ 'participants.user': req.user._id });
    }

    const queryObj = baseQuery.length > 0 ? { $or: baseQuery } : {};

    const trips = await Trip.find(queryObj)
      .populate('creator', 'name email phone rating')
      .populate('participants.user', 'name email phone')
      .sort({ date: -1, time: -1 });

    res.json(trips);
  } catch (error) {
    console.error('Get my trips error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/trips/:id
// @desc    Get single trip
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id)
      .populate('creator', 'name email phone rating')
      .populate('participants.user', 'name email phone');

    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    res.json(trip);
  } catch (error) {
    console.error('Get trip error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/trips/:id/messages
// @desc    Get messages for a trip (participants only)
// @access  Private
router.get('/:id/messages', auth, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id).select('creator participants');
    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    if (!isUserInTrip(trip, req.user._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { since, limit } = req.query; // optional ISO date
    const queryObj = { trip: trip._id };
    if (since) {
      const sinceDate = new Date(since);
      if (!Number.isNaN(sinceDate.getTime())) {
        queryObj.createdAt = { $gt: sinceDate };
      }
    }

    const safeLimit = Math.max(1, Math.min(Number(limit || 200) || 200, 200));
    const messages = await TripMessage.find(queryObj)
      .populate('sender', 'name email')
      .sort({ createdAt: 1 })
      .limit(safeLimit);

    res.json(messages);
  } catch (error) {
    console.error('Get trip messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/trips/:id/messages
// @desc    Send a message in a trip (participants only)
// @access  Private
router.post(
  '/:id/messages',
  auth,
  [body('text').trim().notEmpty().withMessage('Message text is required').isLength({ max: 1000 }).withMessage('Message is too long')],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const trip = await Trip.findById(req.params.id).select('creator participants');
      if (!trip) {
        return res.status(404).json({ message: 'Trip not found' });
      }
      if (!isUserInTrip(trip, req.user._id)) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const msg = new TripMessage({
        trip: trip._id,
        sender: req.user._id,
        text: req.body.text
      });
      await msg.save();

      const populated = await TripMessage.findById(msg._id).populate('sender', 'name email');
      res.status(201).json(populated);
    } catch (error) {
      console.error('Send trip message error:', error);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// @route   POST /api/trips
// @desc    Create a new trip
// @access  Private
router.post(
  '/',
  auth,
  [
    body('source').trim().notEmpty().withMessage('Source is required'),
    body('destination').trim().notEmpty().withMessage('Destination is required'),
    body('date').isISO8601().withMessage('Valid date is required'),
    body('time').matches(/^\d{2}:\d{2}$/).withMessage('Time must be in HH:MM format'),
    body('availableSeats').isInt({ min: 1, max: 8 }).withMessage('Available seats must be between 1 and 8'),
    body('estimatedFare').isFloat({ min: 0 }).withMessage('Estimated fare must be a positive number'),
    body('vehicle').trim().notEmpty().withMessage('Vehicle details are required'),
    body('route').optional().isString().trim().isLength({ max: 200 }).withMessage('Route must be at most 200 characters')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { source, destination, date, time, availableSeats, estimatedFare, vehicle, route } = req.body;

      const trip = new Trip({
        creator: req.user._id,
        source,
        destination,
        date,
        time,
        seats: availableSeats,
        availableSeats,
        estimatedFare,
        vehicle,
        route,
        participants: [
          {
            user: req.user._id,
            role: 'driver',
            status: 'joined'
          }
        ]
      });

      await trip.save();

      const populatedTrip = await Trip.findById(trip._id)
        .populate('creator', 'name email phone rating')
        .populate('participants.user', 'name email phone');

      res.status(201).json({
        message: 'Trip created successfully',
        trip: populatedTrip
      });
    } catch (error) {
      console.error('Create trip error:', error);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// @route   PUT /api/trips/:id
// @desc    Update a trip (creator only)
// @access  Private
router.put('/:id', auth, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    if (trip.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. Only the creator can update this trip.' });
    }

    if (['completed', 'cancelled'].includes(trip.status)) {
      return res.status(400).json({ message: 'Cannot update a completed or cancelled trip.' });
    }

    const tripDateObj = new Date(trip.date);
    const y = tripDateObj.getFullYear();
    const m = String(tripDateObj.getMonth() + 1).padStart(2, '0');
    const d = String(tripDateObj.getDate()).padStart(2, '0');
    const tripDateTime = new Date(`${y}-${m}-${d}T${trip.time}:00`);
    if (new Date() > tripDateTime) {
      return res.status(400).json({ message: 'Cannot edit an expired trip.' });
    }

    const updatableFields = [
      'source',
      'destination',
      'date',
      'time',
      'availableSeats',
      'seats',
      'estimatedFare',
      'vehicle',
      'route',
      'status'
    ];

    const joinedPassengersCount = (trip.participants || []).filter(
      (p) => p.role === 'passenger' && p.status === 'joined'
    ).length;

    // If seats (capacity) is updated, recompute availableSeats safely
    if (req.body.seats !== undefined) {
      const newSeats = Number(req.body.seats);
      if (!Number.isFinite(newSeats) || newSeats < joinedPassengersCount || newSeats > 8) {
        return res.status(400).json({
          message: `Seats must be between ${joinedPassengersCount} and 8 based on current passengers.`
        });
      }
      trip.seats = newSeats;
      trip.availableSeats = Math.max(0, newSeats - joinedPassengersCount);
    }

    // If availableSeats is updated directly (treated as remaining seats), validate against capacity
    if (req.body.availableSeats !== undefined && req.body.seats === undefined) {
      const cap = trip.seats ?? (trip.availableSeats + joinedPassengersCount);
      const maxAvailable = cap - joinedPassengersCount;
      const newAvailable = Number(req.body.availableSeats);
      if (!Number.isFinite(newAvailable) || newAvailable < 0 || newAvailable > maxAvailable) {
        return res.status(400).json({
          message: `availableSeats must be between 0 and ${maxAvailable}.`
        });
      }
      trip.availableSeats = newAvailable;
    }

    updatableFields.forEach((field) => {
      if (field === 'availableSeats' || field === 'seats') return;
      if (req.body[field] !== undefined) {
        trip[field] = req.body[field];
      }
    });

    await trip.save();

    const populatedTrip = await Trip.findById(trip._id)
      .populate('creator', 'name email phone rating')
      .populate('participants.user', 'name email phone');

    res.json({
      message: 'Trip updated successfully',
      trip: populatedTrip
    });
  } catch (error) {
    console.error('Update trip error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/trips/:id
// @desc    Delete a trip (creator only)
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    if (trip.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. Only the creator can delete this trip.' });
    }

    await Trip.findByIdAndDelete(req.params.id);

    res.json({ message: 'Trip deleted successfully' });
  } catch (error) {
    console.error('Delete trip error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/trips/:id/join
// @desc    Join a trip as passenger
// @access  Private
router.post('/:id/join', auth, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    if (trip.creator.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Creator cannot join their own trip as passenger.' });
    }

    if (trip.isFull) {
      return res.status(400).json({ message: 'Trip is full.' });
    }

    if (['completed', 'cancelled'].includes(trip.status)) {
      return res.status(400).json({ message: 'Cannot join a completed or cancelled trip.' });
    }

    const tripDateObj = new Date(trip.date);
    const y = tripDateObj.getFullYear();
    const m = String(tripDateObj.getMonth() + 1).padStart(2, '0');
    const d = String(tripDateObj.getDate()).padStart(2, '0');
    const tripDateTime = new Date(`${y}-${m}-${d}T${trip.time}:00`);
    if (new Date() > tripDateTime) {
      return res.status(400).json({ message: 'Trip has expired and cannot be joined.' });
    }

    const existingParticipant = trip.participants.find(
      (p) => p.user.toString() === req.user._id.toString() && p.status === 'joined'
    );

    if (existingParticipant) {
      return res.status(400).json({ message: 'You have already joined this trip.' });
    }

    trip.participants.push({
      user: req.user._id,
      role: 'passenger',
      status: 'joined'
    });
    trip.availableSeats -= 1;

    await trip.save();

    const populatedTrip = await Trip.findById(trip._id)
      .populate('creator', 'name email phone rating')
      .populate('participants.user', 'name email phone');

    res.json({
      message: 'Successfully joined the trip',
      trip: populatedTrip
    });
  } catch (error) {
    console.error('Join trip error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/trips/:id/leave
// @desc    Leave a trip as passenger
// @access  Private
router.delete('/:id/leave', auth, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id);

    if (!trip) {
      return res.status(404).json({ message: 'Trip not found' });
    }

    const participantIndex = trip.participants.findIndex(
      (p) => p.user.toString() === req.user._id.toString() && p.status === 'joined'
    );

    if (participantIndex === -1) {
      return res.status(400).json({ message: 'You are not a participant in this trip.' });
    }

    // Remove participant and free up a seat
    trip.participants.splice(participantIndex, 1);
    trip.availableSeats += 1;

    await trip.save();

    const populatedTrip = await Trip.findById(trip._id)
      .populate('creator', 'name email phone rating')
      .populate('participants.user', 'name email phone');

    res.json({
      message: 'Successfully left the trip',
      trip: populatedTrip
    });
  } catch (error) {
    console.error('Leave trip error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

