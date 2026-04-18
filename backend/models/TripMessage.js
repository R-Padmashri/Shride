const mongoose = require('mongoose');

const tripMessageSchema = new mongoose.Schema(
  {
    trip: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    text: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      maxlength: [1000, 'Message is too long']
    }
  },
  { timestamps: true }
);

tripMessageSchema.index({ trip: 1, createdAt: 1 });

module.exports = mongoose.model('TripMessage', tripMessageSchema);

