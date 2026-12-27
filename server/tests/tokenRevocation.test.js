const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const test = require('node:test');
const User = require('../models/User');
const { changePassword, login } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

function createUserQuery(user) {
  return {
    select() {
      return Promise.resolve(user);
    }
  };
}

async function checkToken(token) {
  const response = createResponse();
  let nextCalled = false;
  await protect(
    { headers: { authorization: `Bearer ${token}` } },
    response,
    () => {
      nextCalled = true;
    }
  );
  return { nextCalled, response };
}

test('password changes revoke only that user\'s previously issued JWTs', async () => {
  const originals = {
    findById: User.findById,
    findByIdAndUpdate: User.findByIdAndUpdate,
    findOne: User.findOne,
    jwtSecret: process.env.JWT_SECRET
  };
  const passwordHash = await bcrypt.hash('old-password-value', 10);
  const accounts = new Map([
    ['user-1', {
      _id: 'user-1',
      name: 'User One',
      email: 'user1@example.com',
      role: 'user',
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      password: passwordHash
    }],
    ['user-2', {
      _id: 'user-2',
      name: 'User Two',
      email: 'user2@example.com',
      role: 'user',
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      password: passwordHash,
      tokenVersion: 0
    }]
  ]);
  process.env.JWT_SECRET = 'token-revocation-test-secret';
  User.findById = (id) => createUserQuery(accounts.get(id) || null);
  User.findByIdAndUpdate = (id, update) => {
    const account = accounts.get(id);
    if (!account) return createUserQuery(null);

    Object.assign(account, update.$set);
    for (const [field, increment] of Object.entries(update.$inc || {})) {
      account[field] = (account[field] || 0) + increment;
    }
    return createUserQuery(account);
  };
  User.findOne = (filter) => {
    const account = Array.from(accounts.values())
      .find((candidate) => candidate.email === filter.email);
    return createUserQuery(account || null);
  };

  try {
    const initialLogin = createResponse();
    await login({
      body: { email: 'user1@example.com', password: 'old-password-value' }
    }, initialLogin);
    assert.equal(initialLogin.statusCode, 200);
    const oldToken = initialLogin.body.token;

    const legacyToken = jwt.sign(
      { userId: 'user-1' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    assert.equal((await checkToken(oldToken)).nextCalled, true);
    assert.equal((await checkToken(legacyToken)).nextCalled, true);

    const otherUserLogin = createResponse();
    await login({
      body: { email: 'user2@example.com', password: 'old-password-value' }
    }, otherUserLogin);
    assert.equal(otherUserLogin.statusCode, 200);
    const otherUserToken = otherUserLogin.body.token;

    const newPassword = 'new-password-value';
    const passwordChange = createResponse();
    await changePassword({
      user: { _id: 'user-1' },
      body: {
        currentPassword: 'old-password-value',
        newPassword,
        confirmPassword: newPassword
      }
    }, passwordChange);
    assert.equal(passwordChange.statusCode, 200);
    assert.equal(accounts.get('user-1').tokenVersion, 1);
    assert.equal(await bcrypt.compare(newPassword, accounts.get('user-1').password), true);

    const rejectedOldToken = await checkToken(oldToken);
    assert.equal(rejectedOldToken.response.statusCode, 401);
    assert.equal(rejectedOldToken.nextCalled, false);

    const rejectedLegacyToken = await checkToken(legacyToken);
    assert.equal(rejectedLegacyToken.response.statusCode, 401);
    assert.equal(rejectedLegacyToken.nextCalled, false);

    assert.equal((await checkToken(otherUserToken)).nextCalled, true);

    const newLogin = createResponse();
    await login({
      body: { email: 'user1@example.com', password: newPassword }
    }, newLogin);
    assert.equal(newLogin.statusCode, 200);
    assert.equal(jwt.verify(newLogin.body.token, process.env.JWT_SECRET).tokenVersion, 1);
    assert.equal((await checkToken(newLogin.body.token)).nextCalled, true);
  } finally {
    User.findById = originals.findById;
    User.findByIdAndUpdate = originals.findByIdAndUpdate;
    User.findOne = originals.findOne;
    if (originals.jwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originals.jwtSecret;
    }
  }
});

test('new and existing user documents default to token version zero', () => {
  const newUser = new User({
    name: 'New User',
    email: 'new-user@example.com',
    password: 'hashed-password'
  });
  const existingUser = User.hydrate({
    _id: '507f1f77bcf86cd799439011',
    name: 'Existing User',
    email: 'existing-user@example.com',
    password: 'hashed-password'
  });

  assert.equal(newUser.tokenVersion, 0);
  assert.equal(existingUser.tokenVersion, 0);
});
