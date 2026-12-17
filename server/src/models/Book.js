const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    bookCode: {
      type: String,
      required: [true, 'Book ID is required'],
      trim: true,
    },
    bookDetailsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookDetails',
      required: [true, 'Book details reference is required'],
    },
    libraryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Library',
      required: [true, 'Library reference is required'],
    },
    currentlyWith: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

bookSchema.index({ bookCode: 1, libraryId: 1 }, { unique: true });

module.exports = mongoose.model('Book', bookSchema);
