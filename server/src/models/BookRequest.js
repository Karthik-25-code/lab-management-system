const mongoose = require('mongoose');

const bookRequestSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'returned'],
      default: 'pending',
    },
    actionedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

bookRequestSchema.index({ userId: 1, status: 1 });
bookRequestSchema.index({ bookId: 1, status: 1 });

module.exports = mongoose.model('BookRequest', bookRequestSchema);
