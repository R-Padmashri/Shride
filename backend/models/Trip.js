const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['driver', 'passenger'],
      default: 'passenger'
    },
    status: {
      type: String,
      enum: ['joined', 'left', 'cancelled'],
      default: 'joined'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required']
    },
    source: {
      type: String,
      required: [true, 'Source is required'],
      trim: true
    },
    destination: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true
    },
    date: {
      type: Date,
      required: [true, 'Trip date is required']
    },
    time: {
      type: String,
      required: [true, 'Trip time is required'],
      trim: true
    },
    // Total seats offered by owner (capacity)
    seats: {
      type: Number,
      min: [1, 'At least 1 seat is required'],
      max: [8, 'Maximum 8 seats allowed']
    },
    availableSeats: {
      type: Number,
      required: [true, 'Available seats is required'],
      min: [0, 'Available seats cannot be negative'],
      max: [8, 'Maximum 8 seats allowed']
    },
    estimatedFare: {
      type: Number,
      required: [true, 'Estimated fare is required'],
      min: [0, 'Estimated fare cannot be negative']
    },
    vehicle: {
      type: String,
      required: [true, 'Vehicle details are required'],
      trim: true,
      maxlength: [100, 'Vehicle details cannot exceed 100 characters']
    },
    route: {
      type: String,
      trim: true,
      maxlength: [200, 'Route details cannot exceed 200 characters']
    },
    participants: [participantSchema],
    status: {
      type: String,
      enum: ['scheduled', 'ongoing', 'completed', 'cancelled'],
      default: 'scheduled'
    }
  },
  {
    timestamps: true
  }
);

tripSchema.index({ source: 1, destination: 1, date: 1 });
tripSchema.index({ creator: 1, date: -1 });
tripSchema.index({ 'participants.user': 1 });

tripSchema.virtual('isFull').get(function () {
  return this.availableSeats <= 0;
});

tripSchema.pre('validate', function (next) {
  // Backfill seats for older documents and normalize new docs
  if (this.seats === undefined || this.seats === null) {
    this.seats = this.availableSeats;
  }
  next();
});

module.exports = mongoose.model('Trip', tripSchema);

