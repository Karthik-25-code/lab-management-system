const mongoose = require('mongoose');

const subhashithamVerificationRequestSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    subhashithamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subhashitham',
      required: true,
    },
    requestedVerifierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'needs_to_learn_again'],
      default: 'pending',
    },
    actionedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

subhashithamVerificationRequestSchema.index({ studentId: 1, subhashithamId: 1, status: 1 });

module.exports = mongoose.model('SubhashithamVerificationRequest', subhashithamVerificationRequestSchema);
