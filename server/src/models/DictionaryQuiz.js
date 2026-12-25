const mongoose = require('mongoose');

const dictionaryQuizSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    questions: [
      {
        questionId: { type: String, required: true },
        wordId: { type: mongoose.Schema.Types.ObjectId, ref: 'DictionaryWord', required: true },
        word: { type: String, required: true },
        type: { type: String, enum: ['meaning', 'synonym', 'partOfSpeech'], required: true },
        correctAnswer: { type: String, required: true },
      },
    ],
    submitted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('DictionaryQuiz', dictionaryQuizSchema);
