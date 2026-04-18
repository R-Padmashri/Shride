const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Trip = require('../models/Trip');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email').isEmail().normalizeEmail().matches(/^[a-zA-Z0-9._%+-]+@ssn\.edu\.in$/).withMessage('Please use your SSN college email address (@ssn.edu.in)'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').matches(/^[\+]?[1-9][\d]{0,15}$/).withMessage('Please enter a valid phone number'),
  body('college').trim().notEmpty().withMessage('College name is required'),
  body('studentId').trim().notEmpty().withMessage('Student ID is required'),
  body('profilePicture').optional().trim(),
  body('preferences.notifications').optional().isBoolean(),
  body('preferences.emailUpdates').optional().isBoolean(),
  body('preferences.maxRideDistance').optional().isInt({ min: 1, max: 200 }),
  body('preferences.preferredVehicleType').optional().isIn(['Any', 'Car', 'Bike', 'Auto'])
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false,
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    const { 
      name, 
      email, 
      password, 
      phone, 
      college, 
      studentId, 
      profilePicture,
      preferences 
    } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { studentId }] 
    });

    if (existingUser) {
      return res.status(400).json({ 
        success: false,
        message: 'User with this email or student ID already exists' 
      });
    }

    // Create new user
    const user = new User({
      name,
      email,
      password,
      phone,
      college,
      studentId,
      profilePicture: profilePicture || '',
      preferences: preferences || {}
    });

    await user.save();

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error during registration' 
    });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false,
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid credentials' 
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid credentials' 
      });
    }

    // Generate token
    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error during login' 
    });
  }
});

// @route   GET /api/auth/profile
// @desc    Get user profile
// @access  Private
router.get('/profile', auth, async (req, res) => {
  try {
    res.json({
      success: true,
      user: req.user
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching profile' 
    });
  }
});

// @route   PUT /api/auth/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, [
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('phone').optional().matches(/^[\+]?[1-9][\d]{0,15}$/).withMessage('Please enter a valid phone number'),
  body('college').optional().trim().notEmpty().withMessage('College name is required'),
  body('profilePicture').optional().trim(),
  body('preferences.notifications').optional().isBoolean(),
  body('preferences.emailUpdates').optional().isBoolean(),
  body('preferences.maxRideDistance').optional().isInt({ min: 1, max: 200 }),
  body('preferences.preferredVehicleType').optional().isIn(['Any', 'Car', 'Bike', 'Auto']),
  body('travelPreferences.genderPreference').optional().isIn(['Any', 'Male', 'Female', 'Other']),
  body('travelPreferences.vehicleType').optional().isIn(['Any', 'Car', 'Bike', 'Auto']),
  body('travelPreferences.defaultLocations.home').optional().isString(),
  body('travelPreferences.defaultLocations.work').optional().isString(),
  body('emergencyContacts').optional().isArray(),
  body('emergencyContacts.*.name').optional().isString(),
  body('emergencyContacts.*.phone').optional().isString()
], async (req, res) => {
  try {
    console.log('=== PROFILE UPDATE BACKEND DEBUG ===');
    console.log('Request body:', req.body);
    console.log('User ID:', req.user._id);
    console.log('User email:', req.user.email);
    
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors found:', errors.array());
      return res.status(400).json({ 
        success: false,
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    const { name, phone, college, profilePicture, preferences, travelPreferences, emergencyContacts } = req.body;
    const updateFields = {};

    if (name) updateFields.name = name;
    if (phone) updateFields.phone = phone;
    if (college) updateFields.college = college;
    if (profilePicture !== undefined) updateFields.profilePicture = profilePicture;
    if (preferences) updateFields.preferences = { ...req.user.preferences, ...preferences };
    if (travelPreferences) updateFields.travelPreferences = { ...req.user.travelPreferences, ...travelPreferences };
    if (emergencyContacts) updateFields.emergencyContacts = emergencyContacts;

    console.log('Update fields to be applied:', updateFields);

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateFields,
      { new: true, runValidators: true }
    ).select('-password');

    console.log('Profile update successful for user:', user._id);
    res.json({
      success: true,
      message: 'Profile updated successfully',
      user
    });
  } catch (error) {
    console.error('=== PROFILE UPDATE BACKEND ERROR ===');
    console.error('Error during profile update:', error);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      success: false,
      message: 'Server error while updating profile' 
    });
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user (client-side token removal)
// @access  Private
router.post('/logout', auth, async (req, res) => {
  try {
    // In a real app, you might want to blacklist the token
    // For now, we'll just return a success message
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error during logout' 
    });
  }
});

// Add user statistics route
// @route   GET /api/auth/statistics
// @desc    Get user statistics (total rides, average rating, etc.)
// @access  Private
router.get('/statistics', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const tripsAsPassenger = await Trip.find({
      participants: {
        $elemMatch: { user: req.user._id, role: 'passenger', status: 'joined' }
      }
    }).select('estimatedFare participants');

    const tripsAsOwner = await Trip.find({
      creator: req.user._id,
      'participants.status': 'joined'
    }).select('estimatedFare participants');

    const totalPassengerTrips = tripsAsPassenger.length + tripsAsOwner.length;

    const computeSavingsForTrip = (trip) => {
      const totalJoinedPeople = (trip.participants || []).filter(
        (p) => p.status === 'joined'
      ).length;
      const perPassenger = totalJoinedPeople > 0 ? Number(trip.estimatedFare) / totalJoinedPeople : Number(trip.estimatedFare);
      const saved = Number(trip.estimatedFare) - perPassenger;
      return Number.isFinite(saved) ? saved : 0;
    };

    const savingsPassenger = tripsAsPassenger.reduce((sum, trip) => sum + computeSavingsForTrip(trip), 0);
    const savingsOwner = tripsAsOwner.reduce((sum, trip) => sum + computeSavingsForTrip(trip), 0);
    const savings = savingsPassenger + savingsOwner;

    res.json({
      success: true,
      statistics: {
        totalRides: totalPassengerTrips,
        savings,
        rating: user.rating || 0
      }
    });
  } catch (error) {
    console.error('Statistics error:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching statistics' });
  }
});

module.exports = router; 