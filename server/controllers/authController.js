const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function createToken(userId, tokenVersion = 0) {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  if (!secret) {
    throw new Error('JWT_SECRET is missing. Add it to server/.env.');
  }

  return jwt.sign({ userId, tokenVersion }, secret, { expiresIn });
}

function sendUserResponse(res, user, statusCode) {
  const tokenVersion = Number.isSafeInteger(user.tokenVersion) ? user.tokenVersion : 0;
  const token = createToken(user._id.toString(), tokenVersion);

  return res.status(statusCode).json({
    token,
    user: serializeUser(user)
  });
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt || null
  };
}

async function register(req, res) {
  try {
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = body.password;

    if (!name || !email || typeof password !== 'string') {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (name.length > 80) {
      return res.status(400).json({ message: 'Name must be 80 characters or fewer.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Password must be 72 bytes or fewer.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Hash the password before saving it in MongoDB.
    const hashedPassword = await bcrypt.hash(password, 10);
    // Public registration always creates a normal user account.
    const user = await User.create({ name, email, password: hashedPassword });

    return sendUserResponse(res, user, 201);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    console.error('Registration error:', error.message);
    return res.status(500).json({ message: 'Unable to register right now.' });
  }
}

async function login(req, res) {
  try {
    const body = req.body || {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = body.password;

    if (!email || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }

    return sendUserResponse(res, user, 200);
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: 'Unable to log in right now.' });
  }
}

async function getProfile(req, res) {
  return res.status(200).json({ user: serializeUser(req.user) });
}

async function updateProfile(req, res) {
  try {
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!name || name.length > 80) {
      return res.status(400).json({ message: 'Name must be between 1 and 80 characters.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { name } },
      { new: true, runValidators: true }
    ).select('_id name email role createdAt');

    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    return res.status(200).json({
      message: 'Profile updated successfully.',
      user: serializeUser(user)
    });
  } catch (error) {
    console.error('Profile update error:', error.message);
    return res.status(500).json({ message: 'Unable to update your profile right now.' });
  }
}

async function changePassword(req, res) {
  try {
    const body = req.body || {};
    const { currentPassword, newPassword, confirmPassword } = body;

    if (
      typeof currentPassword !== 'string' ||
      !currentPassword ||
      typeof newPassword !== 'string' ||
      typeof confirmPassword !== 'string'
    ) {
      return res.status(400).json({ message: 'Enter your current password and confirm your new password.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    }
    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      return res.status(400).json({ message: 'New password must be 72 bytes or fewer.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'New password and confirmation do not match.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User account was not found.' });
    }
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }
    if (await bcrypt.compare(newPassword, user.password)) {
      return res.status(400).json({ message: 'Choose a new password different from your current one.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: { password: hashedPassword },
        $inc: { tokenVersion: 1 }
      },
      { new: true, runValidators: true }
    ).select('_id tokenVersion');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User account was not found.' });
    }

    return res.status(200).json({ message: 'Password changed successfully.' });
  } catch (error) {
    console.error('Password change error:', error.message);
    return res.status(500).json({ message: 'Unable to change your password right now.' });
  }
}

module.exports = {
  changePassword,
  getProfile,
  login,
  register,
  updateProfile
};
