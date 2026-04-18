const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema({
  driver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Driver is required']
  },
  title: {
    type: String,
    required: [true, 'Ride title is required'],
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [500, 'Description cannot be more than 500 characters']
  },
  origin: {
    type: String,
    required: [true, 'Origin is required'],
    trim: true
  },
  destination: {
    type: String,
    required: [true, 'Destination is required'],
    trim: true
  },
  departureTime: {
    type: Date,
    required: [true, 'Departure time is required']
  },
  returnTime: {
    type: Date,
    default: null
  },
  seats: {
    type: Number,
    required: [true, 'Number of seats is required'],
    min: [1, 'At least 1 seat is required'],
    max: [8, 'Maximum 8 seats allowed']
  },
  availableSeats: {
    type: Number,
    required: [true, 'Available seats is required'],
    min: [0, 'Available seats cannot be negative']
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  vehicle: {
    make: {
      type: String,
      required: [true, 'Vehicle make is required']
    },
    model: {
      type: String,
      required: [true, 'Vehicle model is required']
    },
    year: {
      type: Number,
      required: [true, 'Vehicle year is required']
    },
    color: {
      type: String,
      required: [true, 'Vehicle color is required']
    },
    licensePlate: {
      type: String,
      required: [true, 'License plate is required']
    }
  },
  passengers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled'],
      default: 'pending'
    },
    requestedAt: {
      type: Date,
      default: Date.now
    }
  }],
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled'],
    default: 'active'
  },
  isRoundTrip: {
    type: Boolean,
    default: false
  },
  tags: [{
    type: String,
    trim: true
  }],
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalRatings: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index for better query performance
rideSchema.index({ origin: 1, destination: 1, departureTime: 1 });
rideSchema.index({ driver: 1, status: 1 });
rideSchema.index({ 'passengers.user': 1 });

// Virtual for checking if ride is full
rideSchema.virtual('isFull').get(function() {
  return this.availableSeats === 0;
});

// Virtual for checking if ride is in the past
rideSchema.virtual('isPast').get(function() {
  return new Date() > this.departureTime;
});

// Method to add passenger
rideSchema.methods.addPassenger = function(userId) {
  if (this.availableSeats > 0) {
    const existingPassenger = this.passengers.find(p => p.user.toString() === userId.toString());
    if (!existingPassenger) {
      this.passengers.push({ user: userId });
      return true;
    }
  }
  return false;
};

// Method to remove passenger
rideSchema.methods.removePassenger = function(userId) {
  const passengerIndex = this.passengers.findIndex(p => p.user.toString() === userId.toString());
  if (passengerIndex > -1) {
    this.passengers.splice(passengerIndex, 1);
    this.availableSeats += 1;
    return true;
  }
  return false;
};

module.exports = mongoose.model('Ride', rideSchema); 