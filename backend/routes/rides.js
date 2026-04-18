const express = require('express');
const { body, validationResult } = require('express-validator');
const Ride = require('../models/Ride');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/rides
// @desc    Get all rides (with optional filtering)
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { origin, destination, date, status = 'active' } = req.query;
    
    let query = { status };
    
    if (origin) {
      query.origin = { $regex: origin, $options: 'i' };
    }
    
    if (destination) {
      query.destination = { $regex: destination, $options: 'i' };
    }
    
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setDate(endDate.getDate() + 1);
      query.departureTime = {
        $gte: startDate,
        $lt: endDate
      };
    }
    
    const rides = await Ride.find(query)
      .populate('driver', 'name email phone rating')
      .populate('passengers.user', 'name email phone')
      .sort({ departureTime: 1 });
    
    res.json(rides);
  } catch (error) {
    console.error('Get rides error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/rides
// @desc    Create a new ride
// @access  Private
router.post('/', auth, [
  body('title').trim().isLength({ min: 3, max: 100 }).withMessage('Title must be between 3 and 100 characters'),
  body('description').trim().isLength({ min: 10, max: 500 }).withMessage('Description must be between 10 and 500 characters'),
  body('origin').trim().notEmpty().withMessage('Origin is required'),
  body('destination').trim().notEmpty().withMessage('Destination is required'),
  body('departureTime').isISO8601().withMessage('Valid departure time is required'),
  body('seats').isInt({ min: 1, max: 8 }).withMessage('Seats must be between 1 and 8'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('vehicle.make').trim().notEmpty().withMessage('Vehicle make is required'),
  body('vehicle.model').trim().notEmpty().withMessage('Vehicle model is required'),
  body('vehicle.year').isInt({ min: 1900, max: new Date().getFullYear() }).withMessage('Valid vehicle year is required'),
  body('vehicle.color').trim().notEmpty().withMessage('Vehicle color is required'),
  body('vehicle.licensePlate').trim().notEmpty().withMessage('License plate is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      description,
      origin,
      destination,
      departureTime,
      returnTime,
      seats,
      price,
      vehicle,
      isRoundTrip,
      tags
    } = req.body;

    const ride = new Ride({
      driver: req.user._id,
      title,
      description,
      origin,
      destination,
      departureTime,
      returnTime: isRoundTrip ? returnTime : null,
      seats,
      availableSeats: seats,
      price,
      vehicle,
      isRoundTrip: isRoundTrip || false,
      tags: tags || []
    });

    await ride.save();

    const populatedRide = await Ride.findById(ride._id)
      .populate('driver', 'name email phone rating');

    res.status(201).json({
      message: 'Ride created successfully',
      ride: populatedRide
    });
  } catch (error) {
    console.error('Create ride error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/rides/:id
// @desc    Get ride by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id)
      .populate('driver', 'name email phone rating college')
      .populate('passengers.user', 'name email phone');
    
    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }
    
    res.json(ride);
  } catch (error) {
    console.error('Get ride by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/rides/:id
// @desc    Update ride (driver only)
// @access  Private
router.put('/:id', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }
    
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. Only the driver can update this ride.' });
    }
    
    const updatedRide = await Ride.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('driver', 'name email phone rating');
    
    res.json({
      message: 'Ride updated successfully',
      ride: updatedRide
    });
  } catch (error) {
    console.error('Update ride error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/rides/:id
// @desc    Delete ride (driver only)
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }
    
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. Only the driver can delete this ride.' });
    }
    
    await Ride.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Ride deleted successfully' });
  } catch (error) {
    console.error('Delete ride error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/rides/:id/join
// @desc    Join a ride as passenger
// @access  Private
router.post('/:id/join', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }
    
    if (ride.driver.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Driver cannot join their own ride' });
    }
    
    if (ride.availableSeats <= 0) {
      return res.status(400).json({ message: 'Ride is full' });
    }
    
    const existingPassenger = ride.passengers.find(
      p => p.user.toString() === req.user._id.toString()
    );
    
    if (existingPassenger) {
      return res.status(400).json({ message: 'You have already joined this ride' });
    }
    
    ride.passengers.push({ user: req.user._id });
    ride.availableSeats -= 1;
    
    await ride.save();
    
    const populatedRide = await Ride.findById(ride._id)
      .populate('driver', 'name email phone rating')
      .populate('passengers.user', 'name email phone');
    
    res.json({
      message: 'Successfully joined the ride',
      ride: populatedRide
    });
  } catch (error) {
    console.error('Join ride error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/rides/:id/leave
// @desc    Leave a ride as passenger
// @access  Private
router.delete('/:id/leave', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    
    if (!ride) {
      return res.status(404).json({ message: 'Ride not found' });
    }
    
    const passengerIndex = ride.passengers.findIndex(
      p => p.user.toString() === req.user._id.toString()
    );
    
    if (passengerIndex === -1) {
      return res.status(400).json({ message: 'You are not a passenger on this ride' });
    }
    
    ride.passengers.splice(passengerIndex, 1);
    ride.availableSeats += 1;
    
    await ride.save();
    
    const populatedRide = await Ride.findById(ride._id)
      .populate('driver', 'name email phone rating')
      .populate('passengers.user', 'name email phone');
    
    res.json({
      message: 'Successfully left the ride',
      ride: populatedRide
    });
  } catch (error) {
    console.error('Leave ride error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/rides/rate/:userId
// @desc    Rate a user (driver or passenger)
// @access  Private
router.post('/rate/:userId', auth, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    const { rating } = req.body;
    const user = await require('../models/User').findById(req.params.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    // Calculate new average rating
    const totalRatings = user.totalRatings || 0;
    const currentRating = user.rating || 0;
    const newTotalRatings = totalRatings + 1;
    const newRating = ((currentRating * totalRatings) + rating) / newTotalRatings;
    user.rating = newRating;
    user.totalRatings = newTotalRatings;
    await user.save();
    res.json({ message: 'User rated successfully', rating: user.rating, totalRatings: user.totalRatings });
  } catch (error) {
    console.error('User rating error:', error);
    res.status(500).json({ message: 'Server error while rating user' });
  }
});

module.exports = router; 