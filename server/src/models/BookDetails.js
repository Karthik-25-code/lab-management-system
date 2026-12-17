const mongoose = require('mongoose');

const bookDetailsSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Book name is required'],
      trim: true,
      maxlength: [200, 'Book name cannot exceed 200 characters'],
    },
    author: {
      type: String,
      trim: true,
      default: '',
      maxlength: [150, 'Author cannot exceed 150 characters'],
    },
    details: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Details cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Other',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('BookDetails', bookDetailsSchema);
