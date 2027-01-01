const express = require('express');
const router = express.Router();
const https = require('https');
const jwt = require('jsonwebtoken');
const Component = require('../models/Component');
const RentalTransaction = require('../models/RentalTransaction');
const Lecture = require('../models/Lecture');
const User = require('../models/User');
const LabCompletionRequest = require('../models/LabCompletionRequest');
const WalletTransaction = require('../models/WalletTransaction');
const Lab = require('../models/Lab');
const ExplanationRequest = require('../models/ExplanationRequest');
const Subhashitham = require('../models/Subhashitham');
const SubhashithamVerificationRequest = require('../models/SubhashithamVerificationRequest');
const StoreItem = require('../models/StoreItem');
const StoreRequest = require('../models/StoreRequest');
const Book = require('../models/Book');
const BookRequest = require('../models/BookRequest');
const BookDetails = require('../models/BookDetails');
const Library = require('../models/Library');
const DictionaryWord = require('../models/DictionaryWord');
const DictionaryQuiz = require('../models/DictionaryQuiz');
const { protect, restrictTo } = require('../middleware/auth');

const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'labmgmt_super_secret_key_2024_change_in_production', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};


const adjustWalletAndLog = async ({ userId, updatedBy, amount, type, description }) => {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');
  const previousBalance = user.walletBalance;
  user.walletBalance = Number((user.walletBalance + amount).toFixed(2));
  await user.save();
  
  const log = new WalletTransaction({
    userId,
    updatedBy: updatedBy || null,
    amount,
    type,
    previousBalance,
    newBalance: user.walletBalance,
    description
  });
  await log.save();
  return user;
};

const getExplanationStats = async (userId) => {
  const completedExplanations = await ExplanationRequest.find({
    explainerId: userId,
    status: 'completed'
  }).populate('lectureId');

  const explainedStudentIds = new Set();
  let mediumExplanationsCount = 0;

  completedExplanations.forEach(req => {
    if (req.studentId) {
      explainedStudentIds.add(req.studentId.toString());
    }
    if (req.lectureId && req.lectureId.category === 'medium') {
      mediumExplanationsCount++;
    }
  });

  return {
    explanationsCount: completedExplanations.length,
    mediumExplanationsCount
  };
};

const canAccessLab = async (user, lecture) => {
  if (user.role === 'admin' || user.role === 'teacher') {
    return true;
  }
  if (user.bypassLabRequirements) {
    return true;
  }
  if (!lecture.category || lecture.category === 'easy') {
    return true;
  }

  const stats = await getExplanationStats(user._id);

  if (lecture.category === 'medium') {
    return stats.explanationsCount >= 2;
  }

  if (lecture.category === 'hard') {
    return stats.explanationsCount >= 4 && stats.mediumExplanationsCount >= 2;
  }

  return true;
};


router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = signToken(user._id);
    const userObj = user.toObject();
    delete userObj.password;
    res.json({ token, user: userObj });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/auth/signup', async (req, res) => {
  try {
    const { name, email, password, studentId } = req.body;
    
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email is already in use' });
    }

    
    const user = new User({
      name,
      email,
      password,
      studentId,
      role: 'student'
    });

    await user.save();

    const token = signToken(user._id);
    const userObj = user.toObject();
    delete userObj.password;

    res.status(201).json({ token, user: userObj });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});




router.get('/components', protect, async (req, res) => {
  try {
    const components = await Component.find();
    res.json(components);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/components', protect, restrictTo('admin'), async (req, res) => {
  try {
    const component = new Component(req.body);
    await component.save();
    res.status(201).json(component);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/checkout', protect, async (req, res) => {
  try {
    const { userId, items } = req.body; 
    
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (user.walletBalance < 0) {
      return res.status(400).json({ error: 'Checkout blocked. You have a negative wallet balance due to unpaid fines. Please top up your wallet.' });
    }

    const transactions = [];

    
    for (const item of items) {
      const component = await Component.findById(item.componentId);
      if (!component || component.availableQuantity < item.quantity) {
        return res.status(400).json({ error: `Not enough quantity for ${component?.name || 'unknown item'}` });
      }
    }

    
    for (const item of items) {
      const component = await Component.findById(item.componentId);
      
      const dueTime = new Date();
      dueTime.setHours(dueTime.getHours() + item.hours);

      const transaction = new RentalTransaction({
        userId,
        componentId: item.componentId,
        quantityRented: item.quantity,
        dueTime,
        status: 'pending'
      });
      await transaction.save();

      component.availableQuantity -= item.quantity;
      await component.save();
      
      transactions.push(transaction);
    }

    res.status(201).json(transactions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/rentals/user/:userId', protect, async (req, res) => {
  try {
    const rentals = await RentalTransaction.find({ userId: req.params.userId })
      .populate('componentId', 'name imageUrl')
      .sort({ createdAt: -1 });
    res.json(rentals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/rentals/active', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const rentals = await RentalTransaction.find({ status: { $in: ['active', 'overdue', 'pending'] } })
      .populate('userId', 'name email')
      .populate('componentId', 'name');
    res.json(rentals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/return/:transactionId', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const { transactionId } = req.params;
    const { customFine } = req.body;
    
    const transaction = await RentalTransaction.findById(transactionId);
    if (!transaction || transaction.status === 'returned') {
      return res.status(400).json({ error: 'Invalid or already returned transaction' });
    }

    const now = new Date();
    let fine = 0;
    
    if (customFine !== undefined) {
      fine = Number(customFine);
    } else if (now > transaction.dueTime) {
      
      const hoursLate = Math.ceil((now - transaction.dueTime) / (1000 * 60 * 60));
      fine = hoursLate * 10 * transaction.quantityRented;
    }

    transaction.status = 'returned';
    transaction.returnTime = now;
    transaction.fineAmount = fine;
    transaction.finePaid = fine > 0;
    await transaction.save();

    if (fine > 0) {
      await adjustWalletAndLog({
        userId: transaction.userId,
        updatedBy: req.user._id,
        amount: -fine,
        type: 'fine',
        description: `Late return fine for transaction ${transactionId}`
      });
    }

    const component = await Component.findById(transaction.componentId);
    if (component) {
      component.availableQuantity += transaction.quantityRented;
      await component.save();
    }

    res.json(transaction);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/rentals/:id/approve', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const transaction = await RentalTransaction.findById(req.params.id);
    if (!transaction || transaction.status !== 'pending') {
      return res.status(400).json({ error: 'Invalid transaction' });
    }
    transaction.status = 'active';
    await transaction.save();
    res.json(transaction);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/rentals/:id/reject', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const transaction = await RentalTransaction.findById(req.params.id);
    if (!transaction || transaction.status !== 'pending') {
      return res.status(400).json({ error: 'Invalid transaction' });
    }
    transaction.status = 'rejected';
    await transaction.save();

    const component = await Component.findById(transaction.componentId);
    if (component) {
      component.availableQuantity += transaction.quantityRented;
      await component.save();
    }
    res.json(transaction);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/rentals/:id/fine', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const { fineAmount } = req.body;
    if (fineAmount === undefined || isNaN(Number(fineAmount)) || Number(fineAmount) < 0) {
      return res.status(400).json({ error: 'Please provide a valid fine amount' });
    }

    const transaction = await RentalTransaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ error: 'Rental transaction not found' });
    }

    const student = await User.findById(transaction.userId);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const fine = Number(fineAmount);
    const updatedStudent = await adjustWalletAndLog({
      userId: transaction.userId,
      updatedBy: req.user._id,
      amount: -fine,
      type: 'fine',
      description: `Manual fine on rental transaction ${req.params.id}`
    });

    transaction.fineAmount += fine;
    transaction.finePaid = true;
    await transaction.save();

    res.json({ transaction, walletBalance: updatedStudent.walletBalance });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/components/:id/renters', protect, async (req, res) => {
  try {
    const rentals = await RentalTransaction.find({ 
      componentId: req.params.id, 
      status: { $in: ['active', 'overdue', 'pending'] } 
    }).populate('userId', 'name email');
    res.json(rentals);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.put('/rentals/:id/due-date', protect, async (req, res) => {
  try {
    const { dueTime } = req.body;
    if (!dueTime) {
      return res.status(400).json({ error: 'Due time is required' });
    }
    const rental = await RentalTransaction.findById(req.params.id);
    if (!rental) {
      return res.status(404).json({ error: 'Rental not found' });
    }

    const isManager = ['admin', 'teacher', 'da'].includes(req.user.role);
    const isOwner = rental.userId.toString() === req.user._id.toString();

    if (!isManager && !isOwner) {
      return res.status(403).json({ error: 'You do not have permission to modify this rental' });
    }

    if (!isManager && rental.status !== 'pending') {
      return res.status(400).json({ error: 'Students can only edit the due date before approval (when pending)' });
    }

    rental.dueTime = new Date(dueTime);

    
    if (rental.status === 'active' && new Date() > rental.dueTime) {
      rental.status = 'overdue';
    } else if (rental.status === 'overdue' && new Date() <= rental.dueTime) {
      rental.status = 'active';
    }

    await rental.save();
    res.json(rental);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/lectures', protect, async (req, res) => {
  try {
    const lectures = await Lecture.find()
      .populate('requiredEquipment')
      .populate('prerequisites');
    res.json(lectures);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/lectures', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const lecture = new Lecture(req.body);
    await lecture.save();
    res.status(201).json(lecture);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.delete('/lectures/:id', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    await Lecture.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.put('/lectures/:id', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const lecture = await Lecture.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!lecture) {
      return res.status(404).json({ error: 'Lecture not found' });
    }
    res.json(lecture);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/lectures/metadata', protect, async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    const axios = require('axios');
    let title = '';
    let description = '';

    const isYouTube = url.includes('youtube.com') || url.includes('youtu.be');
    if (isYouTube) {
      try {
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
        const oembedRes = await axios.get(oembedUrl);
        if (oembedRes.data && oembedRes.data.title) {
          title = oembedRes.data.title;
        }
      } catch (e) {
        console.error('YouTube oEmbed failed, falling back to HTML parse', e.message);
      }
    }

    
    try {
      const response = await axios.get(url, { 
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' },
        timeout: 5000 
      });
      const html = response.data;
      
      if (!title) {
        const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        if (titleMatch) {
          title = titleMatch[1].trim().replace(/\s+/g, ' ');
        }
      }

      const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i) || 
                        html.match(/<meta\s+property=["']og:description["']\s+content=["']([^"']+)["']/i) ||
                        html.match(/<meta\s+name=["']twitter:description["']\s+content=["']([^"']+)["']/i);
      if (descMatch) {
        description = descMatch[1].trim().replace(/\s+/g, ' ');
      }
    } catch (e) {
      console.error('HTML scrape failed', e.message);
    }

    
    if (title && isYouTube) {
      title = title.replace(/\s*-\s*YouTube$/i, '');
    }

    res.json({ title, description });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/lectures/:id/complete', protect, restrictTo('admin', 'teacher', 'da'), async (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) {
      return res.status(400).json({ error: 'studentId is required' });
    }
    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    
    const lectureId = req.params.id;
    const lecture = await Lecture.findById(lectureId);
    if (!lecture) {
      return res.status(404).json({ error: 'Lecture not found' });
    }

    if (!student.completedLectures.includes(lectureId)) {
      student.completedLectures.push(lectureId);
      await student.save();
    }

    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/users/students', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    let query = { role: { $in: ['student', 'da'] } };
    if (req.user.role === 'admin') {
      query = {}; 
    }
    const students = await User.find(query).select('-password');
    const studentsWithStats = await Promise.all(students.map(async (student) => {
      const studentObj = student.toObject();
      const stats = await getExplanationStats(student._id);
      studentObj.explanationsCount = stats.explanationsCount;
      studentObj.mediumExplanationsCount = stats.mediumExplanationsCount;
      return studentObj;
    }));
    res.json(studentsWithStats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/users/verifiers', protect, async (req, res) => {
  try {
    const verifiers = await User.find({}).select('name role');
    res.json(verifiers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.put('/users/:id/role', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'teacher', 'da', 'student'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    const userToUpdate = await User.findById(req.params.id);
    if (!userToUpdate) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    
    if (role === 'da') {
      const totalLectures = await Lecture.countDocuments();
      if (userToUpdate.completedLectures.length < totalLectures) {
        return res.status(400).json({ error: 'User has not completed all lectures and cannot be assigned as DA.' });
      }
    }

    userToUpdate.role = role;
    await userToUpdate.save();
    res.json(userToUpdate);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/users/:id/assign-da', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const student = await User.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    
    const totalLectures = await Lecture.countDocuments();
    
    
    if (student.completedLectures.length < totalLectures) {
      return res.status(400).json({ error: 'Student has not completed all lectures and cannot be assigned as DA.' });
    }

    student.role = 'da';
    await student.save();
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/users/:id/demote-student', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.role = 'student';
    await user.save();
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/users/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const userObj = user.toObject();
    const stats = await getExplanationStats(req.user._id);
    userObj.explanationsCount = stats.explanationsCount;
    userObj.mediumExplanationsCount = stats.mediumExplanationsCount;
    res.json(userObj);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.put('/users/:id/wallet-permission', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { canUpdateWallet } = req.body;
    if (typeof canUpdateWallet !== 'boolean') {
      return res.status(400).json({ error: 'canUpdateWallet must be a boolean' });
    }
    const userToUpdate = await User.findById(req.params.id);
    if (!userToUpdate) {
      return res.status(404).json({ error: 'User not found' });
    }
    userToUpdate.canUpdateWallet = canUpdateWallet;
    await userToUpdate.save();
    res.json(userToUpdate);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/users/wallet/update-balance', protect, async (req, res) => {
  try {
    const hasPermission = req.user.role === 'admin' || req.user.canUpdateWallet === true;
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update wallet balances' });
    }

    const { userId, amount, type, description } = req.body;
    if (!userId || amount === undefined || isNaN(Number(amount)) || !type || !description) {
      return res.status(400).json({ error: 'Please provide target userId, numeric amount, type, and description' });
    }

    if (!['topup', 'fine', 'refund', 'adjustment'].includes(type)) {
      return res.status(400).json({ error: 'Invalid transaction type' });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'Target user not found' });
    }

    const updatedUser = await adjustWalletAndLog({
      userId,
      updatedBy: req.user._id,
      amount: Number(amount),
      type,
      description
    });

    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/users/wallet/my-transactions', protect, async (req, res) => {
  try {
    const logs = await WalletTransaction.find({ userId: req.user._id })
      .populate('updatedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/users/wallet/all-transactions', protect, async (req, res) => {
  try {
    const hasPermission = req.user.role === 'admin' || req.user.canUpdateWallet === true;
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to view all wallet transactions' });
    }
    const logs = await WalletTransaction.find({})
      .populate('userId', 'name email role')
      .populate('updatedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/users/wallet/topup', protect, async (req, res) => {
  try {
    const hasPermission = req.user.role === 'admin' || req.user.canUpdateWallet === true;
    if (!hasPermission) {
      return res.status(403).json({ error: 'You do not have permission to update wallet balances' });
    }
    const { amount } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Please provide a valid top-up amount' });
    }
    const user = await adjustWalletAndLog({
      userId: req.user._id,
      updatedBy: req.user._id,
      amount: Number(amount),
      type: 'topup',
      description: 'Self top-up (Authorized Operator)'
    });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/lab-requests', protect, async (req, res) => {
  try {
    const { lectureId, requestedVerifierId, requestedVerifierIds } = req.body;
    const studentId = req.user._id;

    
    const lecture = await Lecture.findById(lectureId);
    if (!lecture) {
      return res.status(404).json({ error: 'Lecture not found' });
    }

    
    if (req.user.completedLectures.includes(lectureId)) {
      return res.status(400).json({ error: 'You have already completed this lab.' });
    }

    
    const existingRequest = await LabCompletionRequest.findOne({ studentId, lectureId, status: 'pending' });
    if (existingRequest) {
      return res.status(400).json({ error: 'A pending request already exists for this lab.' });
    }

    
    if (lecture.prerequisites && lecture.prerequisites.length > 0) {
      const completedIds = req.user.completedLectures.map(id => id.toString());
      const hasPrereqs = lecture.prerequisites.every(prereqId => completedIds.includes(prereqId.toString()));
      if (!hasPrereqs) {
        return res.status(400).json({ error: 'You must complete the prerequisite lectures first.' });
      }
    }

    const hasAccess = await canAccessLab(req.user, lecture);
    if (!hasAccess) {
      return res.status(403).json({
        error: `You do not have permission to perform this ${lecture.category} lab yet. For a medium lab, you must have explained labs to at least 2 students. For a hard lab, you must have explained labs to at least 4 students, with at least 2 of those explanations being medium level labs.`
      });
    }

    const requestedVerifierIdsArray = Array.isArray(requestedVerifierIds) 
      ? requestedVerifierIds 
      : (requestedVerifierId ? [requestedVerifierId] : []);

    const request = new LabCompletionRequest({
      studentId,
      lectureId,
      requestedVerifierIds: requestedVerifierIdsArray,
      status: 'pending',
      daStatus: 'pending',
      teacherStatus: 'pending',
      adminStatus: 'pending'
    });

    await request.save();
    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/lab-requests/pending', protect, async (req, res) => {
  try {
    let query = { status: 'pending' };
    
    if (req.user.role === 'da') {
      query.daStatus = 'pending';
    } else if (req.user.role === 'teacher') {
      
      query.$or = [
        { daStatus: 'approved', teacherStatus: 'pending' },
        { daStatus: 'pending' } 
      ];
    } else if (req.user.role === 'admin') {
      
    } else if (req.user.role === 'student') {
      
      query.requestedVerifierIds = req.user._id;
    }

    const requests = await LabCompletionRequest.find(query)
      .populate('studentId', 'name email studentId')
      .populate('lectureId', 'title')
      .populate('actionedBy', 'name role')
      .populate('daActionedBy', 'name role')
      .populate('teacherActionedBy', 'name role')
      .populate('adminActionedBy', 'name role')
      .populate('requestedVerifierIds', 'name role')
      .sort({ createdAt: 1 });
    
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/lab-requests', protect, async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'student') {
      
      query.$or = [
        { requestedVerifierIds: req.user._id },
        { actionedBy: req.user._id }
      ];
    }
    const requests = await LabCompletionRequest.find(query)
      .populate('studentId', 'name email studentId')
      .populate('lectureId', 'title')
      .populate('actionedBy', 'name role')
      .populate('daActionedBy', 'name role')
      .populate('teacherActionedBy', 'name role')
      .populate('adminActionedBy', 'name role')
      .populate('requestedVerifierIds', 'name role')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/lab-requests/my-requests', protect, async (req, res) => {
  try {
    const requests = await LabCompletionRequest.find({ studentId: req.user._id })
      .populate('actionedBy', 'name role')
      .populate('daActionedBy', 'name role')
      .populate('teacherActionedBy', 'name role')
      .populate('adminActionedBy', 'name role')
      .populate('requestedVerifierIds', 'name role')
      .sort({ updatedAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.post('/lab-requests/:id/action', protect, async (req, res) => {
  try {
    const { action, rejectionReason } = req.body; 
    const request = await LabCompletionRequest.findById(req.params.id);
    if (!request || request.status !== 'pending') {
      return res.status(400).json({ error: 'Invalid or already processed request' });
    }

    const userRole = req.user.role;
    const isAssignedVerifier = request.requestedVerifierIds && request.requestedVerifierIds.some(id => id.toString() === req.user._id.toString());
    const isManager = ['admin', 'teacher', 'da'].includes(userRole);

    if (!isManager && !isAssignedVerifier) {
      return res.status(403).json({ error: 'You do not have permission to verify this request' });
    }

    if (action === 'approve') {
      let stageApproved = false;

      
      if (request.daStatus === 'pending') {
        if (userRole === 'da' || userRole === 'teacher' || userRole === 'admin' || isAssignedVerifier) {
          request.daStatus = 'approved';
          request.daActionedBy = req.user._id;
          stageApproved = true;
        } else {
          return res.status(403).json({ error: 'You do not have permission to approve the DA stage' });
        }
      }
      
      else if (request.teacherStatus === 'pending') {
        if (userRole === 'teacher' || userRole === 'admin') {
          request.teacherStatus = 'approved';
          request.teacherActionedBy = req.user._id;
          stageApproved = true;
        } else {
          return res.status(403).json({ error: 'You do not have permission to approve the Teacher stage' });
        }
      }
      
      else if (request.adminStatus === 'pending') {
        if (userRole === 'admin') {
          request.adminStatus = 'approved';
          request.adminActionedBy = req.user._id;
          request.status = 'approved';
          request.actionedBy = req.user._id;
          stageApproved = true;

          
          const student = await User.findById(request.studentId);
          if (student && !student.completedLectures.includes(request.lectureId)) {
            student.completedLectures.push(request.lectureId);
            await student.save();
          }
        } else {
          return res.status(403).json({ error: 'You do not have permission to approve the Admin stage' });
        }
      }

      if (!stageApproved) {
        return res.status(400).json({ error: 'No pending stage matches your role / credentials' });
      }

      await request.save();
    } else if (action === 'reject') {
      
      if (userRole === 'da') {
        request.daStatus = 'rejected';
        request.daActionedBy = req.user._id;
      } else if (userRole === 'teacher') {
        request.teacherStatus = 'rejected';
        request.teacherActionedBy = req.user._id;
      } else if (userRole === 'admin') {
        request.adminStatus = 'rejected';
        request.adminActionedBy = req.user._id;
      }

      request.status = 'rejected';
      request.actionedBy = req.user._id;
      request.rejectionReason = rejectionReason || 'Reverification required. Please perform the lab once again.';
      await request.save();
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }

    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});




router.post('/labs', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const { name, description, district, school, components, manager, assistants, students } = req.body;
    if (!name || !manager) {
      return res.status(400).json({ error: 'Lab name and manager are required' });
    }
    const lab = new Lab({
      name,
      description,
      district: district || '',
      school: school || '',
      components: components || [],
      manager,
      assistants: assistants || [],
      students: students || [],
    });
    await lab.save();
    await lab.populate([
      { path: 'components', select: 'name category totalQuantity availableQuantity imageUrl' },
      { path: 'manager', select: 'name email role' },
      { path: 'assistants', select: 'name email role' },
      { path: 'students', select: 'name email studentId role' },
    ]);
    res.status(201).json(lab);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/labs', protect, async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'student') {
      query.students = req.user._id;
    }
    if (req.query.district) {
      query.district = new RegExp(req.query.district, 'i');
    }
    if (req.query.school) {
      query.school = new RegExp(req.query.school, 'i');
    }

    const labs = await Lab.find(query)
      .populate('components', 'name category totalQuantity availableQuantity imageUrl')
      .populate('manager', 'name email role')
      .populate('assistants', 'name email role')
      .populate('students', 'name email studentId role');
    res.json(labs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.get('/labs/:id', protect, async (req, res) => {
  try {
    const lab = await Lab.findById(req.params.id)
      .populate('components', 'name category totalQuantity availableQuantity imageUrl')
      .populate('manager', 'name email role')
      .populate('assistants', 'name email role')
      .populate('students', 'name email studentId role');
    if (!lab) {
      return res.status(404).json({ error: 'Lab not found' });
    }
    if (
      req.user.role === 'student' &&
      !(lab.students || []).some((s) => (s._id || s).toString() === req.user._id.toString())
    ) {
      return res.status(403).json({ error: 'You are not assigned to this lab' });
    }
    res.json(lab);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.put('/labs/:id', protect, async (req, res) => {
  try {
    const lab = await Lab.findById(req.params.id);
    if (!lab) {
      return res.status(404).json({ error: 'Lab not found' });
    }

    const isManager = req.user.role === 'admin' || 
                      req.user.role === 'teacher' || 
                      lab.manager.toString() === req.user._id.toString();

    if (!isManager) {
      return res.status(403).json({ error: 'You do not have permission to modify this lab' });
    }

    const { name, description, district, school, components, manager, assistants, students } = req.body;
    if (name) lab.name = name;
    if (description !== undefined) lab.description = description;
    if (district !== undefined) lab.district = district;
    if (school !== undefined) lab.school = school;
    if (components) lab.components = components;
    if (manager) {
      if (req.user.role === 'admin' || req.user.role === 'teacher') {
        lab.manager = manager;
      }
    }
    if (assistants) lab.assistants = assistants;
    if (students) lab.students = students;

    await lab.save();
    await lab.populate([
      { path: 'components', select: 'name category totalQuantity availableQuantity imageUrl' },
      { path: 'manager', select: 'name email role' },
      { path: 'assistants', select: 'name email role' },
      { path: 'students', select: 'name email studentId role' },
    ]);
    res.json(lab);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


router.delete('/labs/:id', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const lab = await Lab.findByIdAndDelete(req.params.id);
    if (!lab) {
      return res.status(404).json({ error: 'Lab not found' });
    }
    res.json({ success: true, message: 'Lab deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/explanation-requests', protect, async (req, res) => {
  try {
    const { lectureId } = req.body;
    if (!lectureId) {
      return res.status(400).json({ error: 'lectureId is required' });
    }

    if (req.user.completedLectures.includes(lectureId)) {
      return res.status(400).json({ error: 'You have already completed this lab; you do not need an explanation.' });
    }

    const existingRequest = await ExplanationRequest.findOne({
      studentId: req.user._id,
      lectureId,
      status: { $in: ['pending', 'accepted'] }
    });
    if (existingRequest) {
      return res.status(400).json({ error: 'You already have an active explanation request for this lab.' });
    }

    const explanationRequest = new ExplanationRequest({
      studentId: req.user._id,
      lectureId,
      status: 'pending'
    });

    await explanationRequest.save();
    res.status(201).json(explanationRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/explanation-requests', protect, async (req, res) => {
  try {
    const requests = await ExplanationRequest.find()
      .populate('studentId', 'name email studentId')
      .populate('lectureId', 'title category difficulty')
      .populate('explainerId', 'name email')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/explanation-requests/:id/accept', protect, async (req, res) => {
  try {
    const request = await ExplanationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Explanation request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'This request has already been accepted or completed.' });
    }
    if (request.studentId.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot accept your own explanation request.' });
    }

    const hasCompleted = req.user.completedLectures.some(
      id => id.toString() === request.lectureId.toString()
    );
    if (!hasCompleted) {
      return res.status(400).json({ error: 'You must complete this lab yourself before you can explain it to someone else.' });
    }

    request.explainerId = req.user._id;
    request.status = 'accepted';
    await request.save();

    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/explanation-requests/:id/complete', protect, async (req, res) => {
  try {
    const request = await ExplanationRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ error: 'Explanation request not found' });
    }
    if (request.status !== 'accepted') {
      return res.status(400).json({ error: 'Request is not in accepted state.' });
    }

    if (request.explainerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You are not the assigned explainer for this request.' });
    }

    request.status = 'completed';
    await request.save();

    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/users/:id/bypass-requirements', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { bypassLabRequirements } = req.body;
    if (typeof bypassLabRequirements !== 'boolean') {
      return res.status(400).json({ error: 'bypassLabRequirements must be a boolean' });
    }

    const userToUpdate = await User.findById(req.params.id);
    if (!userToUpdate) {
      return res.status(404).json({ error: 'User not found' });
    }

    userToUpdate.bypassLabRequirements = bypassLabRequirements;
    await userToUpdate.save();

    res.json(userToUpdate);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================
// Subhashithalu (సుభాషితాలు)
// ========================

router.get('/subhashithalu', protect, async (req, res) => {
  try {
    const padhyalu = await Subhashitham.find()
      .populate('bookDetailsId', 'name author details category imageUrl')
      .sort({ createdAt: -1 });
    res.json(padhyalu);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/subhashithalu', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { title, padhyam, meaning, points, bookDetailsId } = req.body;
    const item = new Subhashitham({
      title,
      padhyam,
      meaning: meaning || '',
      points: Number(points),
      bookDetailsId: bookDetailsId || null,
      createdBy: req.user._id,
    });
    await item.save();
    await item.populate('bookDetailsId', 'name author details category imageUrl');
    res.status(201).json(item);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/subhashithalu/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { title, padhyam, meaning, points, bookDetailsId } = req.body;
    const item = await Subhashitham.findByIdAndUpdate(
      req.params.id,
      {
        title,
        padhyam,
        meaning: meaning || '',
        points: Number(points),
        bookDetailsId: bookDetailsId || null,
      },
      { new: true, runValidators: true }
    ).populate('bookDetailsId', 'name author details category imageUrl');
    if (!item) return res.status(404).json({ error: 'పద్యం కనుగొనబడలేదు' });
    res.json(item);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/subhashithalu/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const item = await Subhashitham.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'పద్యం కనుగొనబడలేదు' });
    res.json({ message: 'పద్యం తొలగించబడింది' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/subhashithalu/:id/request-verification', protect, async (req, res) => {
  try {
    const padhyam = await Subhashitham.findById(req.params.id);
    if (!padhyam) {
      return res.status(404).json({ error: 'పద్యం కనుగొనబడలేదు' });
    }

    const alreadyCompleted = (req.user.completedPadhyalu || []).some(
      (id) => id.toString() === padhyam._id.toString()
    );
    if (alreadyCompleted) {
      return res.status(400).json({ error: 'మీరు ఈ పద్యాన్ని ఇప్పటికే పూర్తి చేశారు' });
    }

    const existingPending = await SubhashithamVerificationRequest.findOne({
      studentId: req.user._id,
      subhashithamId: padhyam._id,
      status: 'pending',
    });
    if (existingPending) {
      return res.status(400).json({ error: 'ఈ పద్యం కోసం ధృవీకరణ అభ్యర్థన ఇప్పటికే పెండింగ్‌లో ఉంది' });
    }

    const request = new SubhashithamVerificationRequest({
      studentId: req.user._id,
      subhashithamId: padhyam._id,
      requestedVerifierId: req.body.verifierId || null,
      status: 'pending',
    });
    await request.save();
    await request.populate([
      { path: 'subhashithamId', select: 'title padhyam points' },
      { path: 'requestedVerifierId', select: 'name role' },
    ]);

    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/subhashithalu/requests/my', protect, async (req, res) => {
  try {
    const requests = await SubhashithamVerificationRequest.find({ studentId: req.user._id })
      .populate('subhashithamId', 'title padhyam points')
      .populate('requestedVerifierId', 'name role')
      .populate('actionedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/subhashithalu/requests', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const requests = await SubhashithamVerificationRequest.find()
      .populate('studentId', 'name email studentId points')
      .populate('subhashithamId', 'title padhyam points')
      .populate('requestedVerifierId', 'name role')
      .populate('actionedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/subhashithalu/requests/:requestId/verify', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const { status, remarks } = req.body;
    if (!['completed', 'needs_to_learn_again'].includes(status)) {
      return res.status(400).json({ error: 'Invalid verification status. Must be completed or needs_to_learn_again.' });
    }

    const request = await SubhashithamVerificationRequest.findById(req.params.requestId);
    if (!request) {
      return res.status(404).json({ error: 'Verification request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: `Request is already ${request.status}` });
    }

    if (status === 'completed') {
      const padhyam = await Subhashitham.findById(request.subhashithamId);
      if (!padhyam) {
        return res.status(404).json({ error: 'Padhyam not found' });
      }

      await User.findOneAndUpdate(
        {
          _id: request.studentId,
          completedPadhyalu: { $ne: padhyam._id },
        },
        {
          $addToSet: { completedPadhyalu: padhyam._id },
          $inc: { points: padhyam.points },
        }
      );
    }

    request.status = status;
    request.actionedBy = req.user._id;
    request.remarks = remarks || '';
    await request.save();

    await request.populate([
      { path: 'studentId', select: 'name email studentId points' },
      { path: 'subhashithamId', select: 'title padhyam points' },
      { path: 'requestedVerifierId', select: 'name role' },
      { path: 'actionedBy', select: 'name role' },
    ]);

    res.json(request);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================
// Store (స్టోర్)
// ========================

router.get('/store/items', protect, async (req, res) => {
  try {
    const items = await StoreItem.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/store/items', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { name, description, pointsCost, quantity, imageUrl } = req.body;
    const item = new StoreItem({
      name,
      description: description || '',
      pointsCost: Number(pointsCost),
      quantity: Number(quantity),
      imageUrl: imageUrl || '',
    });
    await item.save();
    res.status(201).json(item);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/store/items/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { name, description, pointsCost, quantity, imageUrl } = req.body;
    const item = await StoreItem.findByIdAndUpdate(
      req.params.id,
      {
        name,
        description: description || '',
        pointsCost: Number(pointsCost),
        quantity: Number(quantity),
        imageUrl: imageUrl || '',
      },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ error: 'Store item not found' });
    res.json(item);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/store/items/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const item = await StoreItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'Store item not found' });
    res.json({ message: 'Store item deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/store/requests', protect, async (req, res) => {
  try {
    const { itemId, quantity = 1 } = req.body;
    const reqQty = Number(quantity);
    if (!Number.isInteger(reqQty) || reqQty < 1) {
      return res.status(400).json({ error: 'Quantity must be a positive integer' });
    }

    const item = await StoreItem.findById(itemId);
    if (!item) {
      return res.status(404).json({ error: 'Store item not found' });
    }
    if (item.quantity < reqQty) {
      return res.status(400).json({ error: 'Requested quantity is not available in stock' });
    }

    const totalCost = item.pointsCost * reqQty;
    const student = await User.findById(req.user._id);
    if (!student || (student.points || 0) < totalCost) {
      return res.status(400).json({ error: 'You do not have enough points to request this item' });
    }

    const storeRequest = new StoreRequest({
      studentId: req.user._id,
      itemId: item._id,
      quantity: reqQty,
      pointsCost: totalCost,
      status: 'pending',
    });
    await storeRequest.save();
    await storeRequest.populate('itemId', 'name pointsCost quantity imageUrl');

    res.status(201).json(storeRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/store/requests/my', protect, async (req, res) => {
  try {
    const requests = await StoreRequest.find({ studentId: req.user._id })
      .populate('itemId', 'name pointsCost quantity imageUrl')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/store/requests', protect, restrictTo('admin'), async (req, res) => {
  try {
    const requests = await StoreRequest.find()
      .populate('studentId', 'name email studentId points')
      .populate('itemId', 'name pointsCost quantity imageUrl')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/store/requests/:id/accept', protect, restrictTo('admin'), async (req, res) => {
  try {
    const storeRequest = await StoreRequest.findById(req.params.id);
    if (!storeRequest) {
      return res.status(404).json({ error: 'Store request not found' });
    }
    if (storeRequest.status !== 'pending') {
      return res.status(400).json({ error: `Request is already ${storeRequest.status}` });
    }

    const item = await StoreItem.findOneAndUpdate(
      { _id: storeRequest.itemId, quantity: { $gte: storeRequest.quantity } },
      { $inc: { quantity: -storeRequest.quantity } },
      { new: true }
    );
    if (!item) {
      return res.status(400).json({ error: 'Item is out of stock or insufficient quantity available' });
    }

    const student = await User.findOneAndUpdate(
      { _id: storeRequest.studentId, points: { $gte: storeRequest.pointsCost } },
      { $inc: { points: -storeRequest.pointsCost } },
      { new: true }
    );
    if (!student) {
      // Roll back item quantity if student no longer has enough points
      await StoreItem.findByIdAndUpdate(storeRequest.itemId, { $inc: { quantity: storeRequest.quantity } });
      return res.status(400).json({ error: 'Student does not have enough points' });
    }

    storeRequest.status = 'accepted';
    storeRequest.actionedBy = req.user._id;
    await storeRequest.save();
    await storeRequest.populate([
      { path: 'studentId', select: 'name email studentId points' },
      { path: 'itemId', select: 'name pointsCost quantity imageUrl' },
    ]);

    res.json(storeRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/store/requests/:id/reject', protect, restrictTo('admin'), async (req, res) => {
  try {
    const storeRequest = await StoreRequest.findById(req.params.id);
    if (!storeRequest) {
      return res.status(404).json({ error: 'Store request not found' });
    }
    if (storeRequest.status !== 'pending') {
      return res.status(400).json({ error: `Request is already ${storeRequest.status}` });
    }

    storeRequest.status = 'rejected';
    storeRequest.actionedBy = req.user._id;
    storeRequest.rejectionReason = req.body.reason || '';
    await storeRequest.save();
    await storeRequest.populate([
      { path: 'studentId', select: 'name email studentId points' },
      { path: 'itemId', select: 'name pointsCost quantity imageUrl' },
    ]);

    res.json(storeRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================
// Student Profile
// ========================

router.put('/users/profile', protect, async (req, res) => {
  try {
    const { name, studentId, department, studentClass, dateOfBirth, currentSchool, school } = req.body;
    const updates = {};
    if (name !== undefined && name.trim()) updates.name = name.trim();
    if (studentId !== undefined) updates.studentId = studentId.trim();
    if (department !== undefined) updates.department = department.trim();
    if (studentClass !== undefined) updates.studentClass = studentClass.trim();
    if (dateOfBirth !== undefined) updates.dateOfBirth = dateOfBirth.trim();
    if (currentSchool !== undefined) updates.currentSchool = currentSchool.trim();
    if (school !== undefined) updates.school = school.trim();

    const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });
    res.json(updatedUser);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// ========================
// Favourites (Components & Books)
// ========================

router.post('/components/:id/favourite', protect, async (req, res) => {
  try {
    const component = await Component.findById(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    const user = await User.findById(req.user._id);
    const exists = (user.favouriteComponents || []).some(
      (id) => id.toString() === component._id.toString()
    );

    if (exists) {
      user.favouriteComponents = user.favouriteComponents.filter(
        (id) => id.toString() !== component._id.toString()
      );
    } else {
      user.favouriteComponents.push(component._id);
    }

    await user.save();
    res.json({ favouriteComponents: user.favouriteComponents, isFavourite: !exists });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/books/:id/favourite', protect, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    const user = await User.findById(req.user._id);
    const exists = (user.favouriteBooks || []).some(
      (id) => id.toString() === book._id.toString()
    );

    if (exists) {
      user.favouriteBooks = user.favouriteBooks.filter(
        (id) => id.toString() !== book._id.toString()
      );
    } else {
      user.favouriteBooks.push(book._id);
    }

    await user.save();
    res.json({ favouriteBooks: user.favouriteBooks, isFavourite: !exists });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================
// Libraries & Book Details
// ========================

router.get('/libraries', protect, async (req, res) => {
  try {
    const libraries = await Library.find().sort({ name: 1 });
    res.json(libraries);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/libraries', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { name, school } = req.body;
    const library = new Library({ name, school });
    await library.save();
    res.status(201).json(library);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/libraries/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { name, school } = req.body;
    const library = await Library.findByIdAndUpdate(
      req.params.id,
      { name, school },
      { new: true, runValidators: true }
    );
    if (!library) return res.status(404).json({ error: 'Library not found' });
    res.json(library);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/libraries/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const library = await Library.findByIdAndDelete(req.params.id);
    if (!library) return res.status(404).json({ error: 'Library not found' });
    res.json({ message: 'Library deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/book-details', protect, async (req, res) => {
  try {
    const details = await BookDetails.find().sort({ createdAt: -1 });
    res.json(details);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/book-details', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { name, author, details, category, imageUrl } = req.body;
    const item = new BookDetails({
      name,
      author: author || '',
      details: details || '',
      category: category || 'Other',
      imageUrl: imageUrl || '',
    });
    await item.save();
    res.status(201).json(item);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/book-details/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { name, author, details, category, imageUrl } = req.body;
    const item = await BookDetails.findByIdAndUpdate(
      req.params.id,
      {
        name,
        author: author || '',
        details: details || '',
        category: category || 'Other',
        imageUrl: imageUrl || '',
      },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ error: 'Book details not found' });
    res.json(item);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/book-details/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const item = await BookDetails.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'Book details not found' });
    res.json({ message: 'Book details deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================
// Particular Physical Books & Book Requests
// ========================

const populateBookQuery = [
  { path: 'bookDetailsId', select: 'name author details category imageUrl' },
  { path: 'libraryId', select: 'name school' },
  { path: 'currentlyWith', select: 'name email studentId' },
];

router.get('/books', protect, async (req, res) => {
  try {
    const books = await Book.find({ isActive: true })
      .populate(populateBookQuery)
      .sort({ createdAt: -1 });
    res.json(books);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/books', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { bookCode, bookDetailsId, libraryId, currentlyWith } = req.body;
    const book = new Book({
      bookCode,
      bookDetailsId,
      libraryId,
      currentlyWith: currentlyWith || null,
    });
    await book.save();
    await book.populate(populateBookQuery);
    res.status(201).json(book);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.put('/books/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const { bookCode, bookDetailsId, libraryId, currentlyWith } = req.body;
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });

    if (bookCode !== undefined) book.bookCode = bookCode;
    if (bookDetailsId !== undefined) book.bookDetailsId = bookDetailsId;
    if (libraryId !== undefined) book.libraryId = libraryId;
    if (currentlyWith !== undefined) book.currentlyWith = currentlyWith || null;

    await book.save();
    await book.populate(populateBookQuery);
    res.json(book);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.delete('/books/:id', protect, restrictTo('admin'), async (req, res) => {
  try {
    const book = await Book.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    res.json({ message: 'Book deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/books/requests', protect, async (req, res) => {
  try {
    const { bookId, notes = '' } = req.body;
    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    if (book.currentlyWith) {
      return res.status(400).json({ error: 'This book copy is currently with another user' });
    }

    const existingPending = await BookRequest.findOne({
      userId: req.user._id,
      bookId: book._id,
      status: 'pending',
    });
    if (existingPending) {
      return res.status(400).json({ error: 'You already have a pending request for this book' });
    }

    const bookRequest = new BookRequest({
      userId: req.user._id,
      bookId: book._id,
      quantity: 1,
      notes,
      status: 'pending',
    });
    await bookRequest.save();
    await bookRequest.populate({
      path: 'bookId',
      populate: populateBookQuery,
    });

    res.status(201).json(bookRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/books/requests/my', protect, async (req, res) => {
  try {
    const requests = await BookRequest.find({ userId: req.user._id })
      .populate({
        path: 'bookId',
        populate: populateBookQuery,
      })
      .populate('actionedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/books/requests', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const requests = await BookRequest.find()
      .populate('userId', 'name email studentId studentClass currentSchool')
      .populate({
        path: 'bookId',
        populate: populateBookQuery,
      })
      .populate('actionedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/books/requests/:id/accept', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const bookRequest = await BookRequest.findById(req.params.id);
    if (!bookRequest) return res.status(404).json({ error: 'Book request not found' });
    if (bookRequest.status !== 'pending') {
      return res.status(400).json({ error: `Request is already ${bookRequest.status}` });
    }

    const book = await Book.findOneAndUpdate(
      { _id: bookRequest.bookId, currentlyWith: null },
      { currentlyWith: bookRequest.userId },
      { new: true }
    );
    if (!book) {
      return res.status(400).json({ error: 'Book is currently not available (already with another user)' });
    }

    bookRequest.status = 'accepted';
    bookRequest.actionedBy = req.user._id;
    await bookRequest.save();
    await bookRequest.populate([
      { path: 'userId', select: 'name email studentId studentClass currentSchool' },
      { path: 'bookId', populate: populateBookQuery },
      { path: 'actionedBy', select: 'name role' },
    ]);

    res.json(bookRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/books/requests/:id/reject', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const bookRequest = await BookRequest.findById(req.params.id);
    if (!bookRequest) return res.status(404).json({ error: 'Book request not found' });
    if (bookRequest.status !== 'pending') {
      return res.status(400).json({ error: `Request is already ${bookRequest.status}` });
    }

    bookRequest.status = 'rejected';
    bookRequest.actionedBy = req.user._id;
    await bookRequest.save();
    await bookRequest.populate([
      { path: 'userId', select: 'name email studentId studentClass currentSchool' },
      { path: 'bookId', populate: populateBookQuery },
      { path: 'actionedBy', select: 'name role' },
    ]);

    res.json(bookRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/books/requests/:id/return', protect, restrictTo('admin', 'teacher'), async (req, res) => {
  try {
    const bookRequest = await BookRequest.findById(req.params.id);
    if (!bookRequest) return res.status(404).json({ error: 'Book request not found' });
    if (bookRequest.status !== 'accepted') {
      return res.status(400).json({ error: 'Only accepted book requests can be marked as returned' });
    }

    await Book.findByIdAndUpdate(bookRequest.bookId, {
      currentlyWith: null,
    });

    bookRequest.status = 'returned';
    bookRequest.actionedBy = req.user._id;
    await bookRequest.save();
    await bookRequest.populate([
      { path: 'userId', select: 'name email studentId studentClass currentSchool' },
      { path: 'bookId', populate: populateBookQuery },
      { path: 'actionedBy', select: 'name role' },
    ]);

    res.json(bookRequest);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ========================
// Dictionary & Quiz (Free Dictionary API + Datamuse API)
// ========================

const DICTIONARY_POINTS_PER_10_WORDS = 50;

const PARTS_OF_SPEECH_POOL = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'interjection',
];

const FALLBACK_MEANINGS_POOL = [
  'Lacking in quantity, quality, or extent; insufficient.',
  'To move swiftly on foot or proceed at a rapid pace.',
  'Showing or characterized by extreme care and effort.',
  'A state of complete disorder, confusion, or unpredictability.',
  'Capable of being bent or shaped without breaking.',
  'Existing only in the imagination; not real or factual.',
  'To examine something methodically and in great detail.',
  'Marked by a sudden, unexpected, or dramatic change.',
  'Having or showing keen mental discernment and good judgment.',
  'To make something less severe, harmful, or painful.',
  'Lasting for only a very short period of time.',
  'Expressing or feeling gratitude, warmth, or appreciation.',
];

const FALLBACK_WORDS_POOL = [
  'scarce', 'fragile', 'obscure', 'mundane', 'hostile', 'clumsy',
  'timid', 'chaotic', 'ancient', 'reluctant', 'vivid', 'hollow',
  'peculiar', 'sluggish', 'fierce', 'modest', 'rigid', 'sparse',
];

const shuffleArray = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const httpGetJson = (url, timeoutMs = 5000) => {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'LabManagementSystem/1.0',
          Accept: 'application/json',
        },
        timeout: timeoutMs,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return resolve(null);
          }
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
  });
};

const DATAMUSE_POS_MAP = {
  n: 'noun',
  v: 'verb',
  adj: 'adjective',
  adv: 'adverb',
};

const fetchWordFromFreeApis = async (rawWord) => {
  const word = rawWord.trim().toLowerCase();

  // 1. Primary: Free Dictionary API (via Node https, works on all Node versions)
  const entries = await httpGetJson(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
    5000
  );

  if (Array.isArray(entries) && entries.length > 0) {
    const entry = entries[0];
    const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
    let chosenMeaning = '';
    let chosenPos = '';
    const synSet = new Set();
    const antSet = new Set();

    for (const m of meanings) {
      if (!chosenPos && m.partOfSpeech) {
        chosenPos = m.partOfSpeech.toLowerCase();
      }
      if (Array.isArray(m.synonyms)) {
        m.synonyms.forEach((s) => s && synSet.add(s.toLowerCase()));
      }
      if (Array.isArray(m.antonyms)) {
        m.antonyms.forEach((a) => a && antSet.add(a.toLowerCase()));
      }
      if (Array.isArray(m.definitions)) {
        for (const d of m.definitions) {
          if (!chosenMeaning && d.definition) {
            chosenMeaning = d.definition;
          }
          if (Array.isArray(d.synonyms)) {
            d.synonyms.forEach((s) => s && synSet.add(s.toLowerCase()));
          }
          if (Array.isArray(d.antonyms)) {
            d.antonyms.forEach((a) => a && antSet.add(a.toLowerCase()));
          }
        }
      }
    }

    synSet.delete(word);

    if (chosenMeaning && chosenPos) {
      return {
        word,
        meaning: chosenMeaning,
        partOfSpeech: chosenPos,
        synonyms: Array.from(synSet).slice(0, 10),
        antonyms: Array.from(antSet).slice(0, 10),
        phonetic: entry.phonetic || (entry.phonetics?.find((p) => p.text)?.text || ''),
      };
    }
  }

  // 2. Fallback: Datamuse API (if Free Dictionary API is rate-limited or unreachable)
  const dmEntries = await httpGetJson(
    `https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=dp&max=1`,
    5000
  );
  if (Array.isArray(dmEntries) && dmEntries.length > 0) {
    const match = dmEntries[0];
    if (match.word && match.word.toLowerCase() === word && Array.isArray(match.defs) && match.defs.length > 0) {
      const [rawPos, ...rest] = match.defs[0].split('\t');
      const meaning = rest.join('\t').trim();
      const partOfSpeech = DATAMUSE_POS_MAP[rawPos?.trim()] || 'noun';
      if (meaning) {
        return {
          word,
          meaning,
          partOfSpeech,
          synonyms: [],
          antonyms: [],
          phonetic: '',
        };
      }
    }
  }

  return null;
};

router.get('/dictionary', protect, async (req, res) => {
  try {
    const rawWords = await DictionaryWord.find({ userId: req.user._id }).sort({ createdAt: -1 });
    const totalWords = rawWords.length;
    const verifiedWords = rawWords.filter((w) => w.isVerified).length;
    const unverifiedWords = totalWords - verifiedWords;
    const rewardedMilestones = req.user.dictionaryRewardedMilestones || 0;

    // Hide meaning, partOfSpeech, and synonyms until the word is verified via quiz
    const words = rawWords.map((w) => {
      if (w.isVerified) return w;
      return {
        _id: w._id,
        userId: w.userId,
        word: w.word,
        phonetic: w.phonetic,
        isVerified: w.isVerified,
        lastQuizScore: w.lastQuizScore,
        createdAt: w.createdAt,
      };
    });

    res.json({
      words,
      stats: {
        totalWords,
        verifiedWords,
        unverifiedWords,
        rewardedMilestones,
        pointsPerMilestone: DICTIONARY_POINTS_PER_10_WORDS,
        nextMilestoneTarget: (rewardedMilestones + 1) * 10,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/dictionary', protect, async (req, res) => {
  try {
    const rawWord = (req.body.word || '').trim().toLowerCase();
    if (!rawWord || !/^[a-zA-Z-]+$/.test(rawWord)) {
      return res.status(400).json({ error: 'Please enter a valid English word (letters only).' });
    }

    const existing = await DictionaryWord.findOne({ userId: req.user._id, word: rawWord });
    if (existing) {
      return res.status(400).json({ error: `"${rawWord}" is already in your dictionary.` });
    }

    const fetched = await fetchWordFromFreeApis(rawWord);
    if (!fetched) {
      return res.status(404).json({ error: `Could not find "${rawWord}" in the English dictionary. Please check the spelling.` });
    }

    const savedWord = new DictionaryWord({
      userId: req.user._id,
      ...fetched,
    });
    await savedWord.save();
    res.status(201).json({
      _id: savedWord._id,
      userId: savedWord.userId,
      word: savedWord.word,
      phonetic: savedWord.phonetic,
      isVerified: savedWord.isVerified,
      lastQuizScore: savedWord.lastQuizScore,
      createdAt: savedWord.createdAt,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/dictionary/:id', protect, async (req, res) => {
  try {
    const deleted = await DictionaryWord.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Word not found in your dictionary' });
    }
    res.json({ message: 'Word removed from dictionary' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/dictionary/quiz/start', protect, async (req, res) => {
  try {
    const unverifiedWords = await DictionaryWord.find({
      userId: req.user._id,
      isVerified: false,
    })
      .sort({ createdAt: 1 })
      .limit(10);

    if (unverifiedWords.length === 0) {
      return res.status(400).json({ error: 'You have no unverified words to test. Add new English words first!' });
    }

    const otherDbWords = await DictionaryWord.find({
      _id: { $nin: unverifiedWords.map((w) => w._id) },
    })
      .select('word meaning')
      .limit(30);

    const dbMeanings = otherDbWords.map((w) => w.meaning).filter(Boolean);
    const allMeaningsPool = [...dbMeanings, ...FALLBACK_MEANINGS_POOL];

    const clientQuestions = [];
    const serverQuestions = [];

    unverifiedWords.forEach((wordDoc, idx) => {
      // 1. Meaning Question
      const wrongMeanings = shuffleArray(
        allMeaningsPool.filter((m) => m.toLowerCase() !== wordDoc.meaning.toLowerCase())
      ).slice(0, 3);
      const meaningQId = `${wordDoc._id}_meaning_${idx}`;
      const meaningOptions = shuffleArray([wordDoc.meaning, ...wrongMeanings]);

      clientQuestions.push({
        questionId: meaningQId,
        wordId: wordDoc._id,
        word: wordDoc.word,
        type: 'meaning',
        prompt: `What is the meaning of "${wordDoc.word}"?`,
        options: meaningOptions,
      });
      serverQuestions.push({
        questionId: meaningQId,
        wordId: wordDoc._id,
        word: wordDoc.word,
        type: 'meaning',
        correctAnswer: wordDoc.meaning,
      });

      // 2. Parts of Speech Question
      const correctPos = wordDoc.partOfSpeech.toLowerCase();
      const wrongPos = shuffleArray(
        PARTS_OF_SPEECH_POOL.filter((p) => p !== correctPos)
      ).slice(0, 3);
      const posQId = `${wordDoc._id}_pos_${idx}`;
      const posOptions = shuffleArray([correctPos, ...wrongPos]);

      clientQuestions.push({
        questionId: posQId,
        wordId: wordDoc._id,
        word: wordDoc.word,
        type: 'partOfSpeech',
        prompt: `What part of speech is "${wordDoc.word}"?`,
        options: posOptions,
      });
      serverQuestions.push({
        questionId: posQId,
        wordId: wordDoc._id,
        word: wordDoc.word,
        type: 'partOfSpeech',
        correctAnswer: correctPos,
      });
    });

    const quiz = new DictionaryQuiz({
      userId: req.user._id,
      questions: serverQuestions,
    });
    await quiz.save();

    res.json({
      quizId: quiz._id,
      wordCount: unverifiedWords.length,
      questions: clientQuestions,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/dictionary/quiz/submit', protect, async (req, res) => {
  try {
    const { quizId, answers = {} } = req.body;
    const quiz = await DictionaryQuiz.findOne({ _id: quizId, userId: req.user._id });
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz session not found' });
    }
    if (quiz.submitted) {
      return res.status(400).json({ error: 'This quiz has already been submitted' });
    }

    const wordMap = new Map();
    for (const q of quiz.questions) {
      const wId = q.wordId.toString();
      if (!wordMap.has(wId)) {
        wordMap.set(wId, {
          wordId: q.wordId,
          word: q.word,
          correctCount: 0,
          totalQuestions: 0,
          details: [],
        });
      }
      const entry = wordMap.get(wId);
      const userAnswer = answers[q.questionId] || '';
      const isCorrect = userAnswer.toLowerCase() === q.correctAnswer.toLowerCase();
      if (isCorrect) entry.correctCount += 1;
      entry.totalQuestions += 1;
      entry.details.push({
        questionId: q.questionId,
        type: q.type,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
      });
    }

    const wordResults = [];
    for (const entry of wordMap.values()) {
      const meaningDetail = entry.details.find((d) => d.type === 'meaning');
      const passed = Boolean(meaningDetail?.isCorrect);
      await DictionaryWord.findByIdAndUpdate(entry.wordId, {
        isVerified: passed,
        lastQuizScore: entry.correctCount,
      });
      wordResults.push({ ...entry, passed });
    }

    quiz.submitted = true;
    await quiz.save();

    // Check 10-word verified milestones for Store reward points
    const totalVerified = await DictionaryWord.countDocuments({
      userId: req.user._id,
      isVerified: true,
    });
    const newMilestones = Math.floor(totalVerified / 10);
    const currentUser = await User.findById(req.user._id);
    const prevMilestones = currentUser.dictionaryRewardedMilestones || 0;

    let pointsAwarded = 0;
    if (newMilestones > prevMilestones) {
      const earnedMilestones = newMilestones - prevMilestones;
      pointsAwarded = earnedMilestones * DICTIONARY_POINTS_PER_10_WORDS;
      currentUser.points = (currentUser.points || 0) + pointsAwarded;
      currentUser.dictionaryRewardedMilestones = newMilestones;
      await currentUser.save();
    }

    res.json({
      wordResults,
      passedCount: wordResults.filter((r) => r.passed).length,
      totalTested: wordResults.length,
      totalVerifiedWords: totalVerified,
      pointsAwarded,
      totalPoints: currentUser.points,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
