const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const test = require('node:test');
const User = require('../models/User');
const authRoutes = require('../routes/authRoutes');
const { protect } = require('../middleware/authMiddleware');
const {
  changePassword,
  getProfile,
  login,
  register,
  updateProfile
} = require('../controllers/authController');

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

function createSelectedQuery(result, onSelect) {
  return {
    select(fields) {
      if (onSelect) onSelect(fields);
      return Promise.resolve(result);
    }
  };
}

test('registration rejects oversized names and passwords before database writes', async () => {
  const originalFindOne = User.findOne;
  const originalCreate = User.create;
  let databaseWrites = 0;
  User.findOne = async () => null;
  User.create = async () => {
    databaseWrites += 1;
  };

  const nameResponse = createResponse();
  const passwordResponse = createResponse();
  try {
    await register({
      body: {
        name: 'N'.repeat(81),
        email: 'long-name@example.test',
        password: 'ValidPass1!'
      }
    }, nameResponse);
    await register({
      body: {
        name: 'QA User',
        email: 'long-password@example.test',
        password: 'A'.repeat(73)
      }
    }, passwordResponse);
  } finally {
    User.findOne = originalFindOne;
    User.create = originalCreate;
  }

  assert.equal(nameResponse.statusCode, 400);
  assert.match(nameResponse.body.message, /80 characters/);
  assert.equal(passwordResponse.statusCode, 400);
  assert.match(passwordResponse.body.message, /72 bytes/);
  assert.equal(databaseWrites, 0);
});

test('profile and password routes require authentication', () => {
  for (const path of ['/profile', '/profile/password']) {
    const route = authRoutes.stack.find((layer) => layer.route && layer.route.path === path);
    assert.ok(route, `expected ${path} route`);
    assert.equal(route.route.stack[0].handle, protect);
  }
});

test('profile response exposes account details without password data', async () => {
  const response = createResponse();
  await getProfile({
    user: {
      _id: 'user-1',
      name: 'Mock User',
      email: 'user@example.com',
      role: 'admin',
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      password: 'must-not-be-returned'
    }
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.user, {
    id: 'user-1',
    name: 'Mock User',
    email: 'user@example.com',
    role: 'admin',
    createdAt: new Date('2025-01-01T00:00:00.000Z')
  });
  assert.equal(Object.hasOwn(response.body.user, 'password'), false);
});

test('profile updates are scoped to the authenticated user and ignore role changes', async () => {
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  const updates = [];
  User.findByIdAndUpdate = (userId, update, options) => {
    updates.push({ userId, update, options });
    const role = userId === 'admin-1' ? 'admin' : 'user';
    return createSelectedQuery({
      _id: userId,
      name: update.$set.name,
      email: `${userId}@example.com`,
      role,
      createdAt: new Date('2025-01-01T00:00:00.000Z')
    }, (fields) => assert.equal(fields, '_id name email role createdAt'));
  };

  const responses = [];
  try {
    for (const user of [
      { _id: 'user-1', role: 'user', requestedRole: 'admin' },
      { _id: 'admin-1', role: 'admin', requestedRole: 'user' }
    ]) {
      const response = createResponse();
      await updateProfile({
        user,
        body: {
          name: '  Updated Name  ',
          role: user.requestedRole,
          email: 'attacker@example.com',
          userId: 'another-user'
        }
      }, response);
      responses.push(response);
    }
  } finally {
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
  }

  assert.deepEqual(updates.map(({ userId }) => userId), ['user-1', 'admin-1']);
  assert.deepEqual(updates.map(({ update }) => update), [
    { $set: { name: 'Updated Name' } },
    { $set: { name: 'Updated Name' } }
  ]);
  assert.ok(updates.every(({ options }) => options.new && options.runValidators));
  assert.deepEqual(responses.map(({ body }) => body.user.role), ['user', 'admin']);
  assert.deepEqual(responses.map(({ body }) => body.user.email), [
    'user-1@example.com',
    'admin-1@example.com'
  ]);
});

test('profile update rejects blank names without writing to the database', async () => {
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  let writeCount = 0;
  User.findByIdAndUpdate = () => {
    writeCount += 1;
    throw new Error('profile update should not write');
  };

  const response = createResponse();
  try {
    await updateProfile({ user: { _id: 'user-1' }, body: { name: '   ' } }, response);
  } finally {
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
  }

  assert.equal(response.statusCode, 400);
  assert.equal(writeCount, 0);
});

test('password change rejects an incorrect current password without updating the account', async () => {
  const originalFindById = User.findById;
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  const passwordHash = await bcrypt.hash('correct-current-password', 10);
  let writeCount = 0;
  User.findById = (id) => {
    assert.equal(id, 'user-1');
    return createSelectedQuery(
      { _id: id, password: passwordHash },
      (fields) => assert.equal(fields, '+password')
    );
  };
  User.findByIdAndUpdate = () => {
    writeCount += 1;
    throw new Error('password update should not write');
  };

  const response = createResponse();
  try {
    await changePassword({
      user: { _id: 'user-1' },
      body: {
        currentPassword: 'incorrect-password',
        newPassword: 'new-secure-password',
        confirmPassword: 'new-secure-password'
      }
    }, response);
  } finally {
    User.findById = originalFindById;
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
  }

  assert.equal(response.statusCode, 401);
  assert.equal(writeCount, 0);
});

test('password change stores a bcrypt hash and login accepts only the new password', async () => {
  const originalFindById = User.findById;
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  const originalFindOne = User.findOne;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalPasswordHash = await bcrypt.hash('old-password-value', 10);
  const account = {
    _id: 'admin-1',
    name: 'Admin User',
    email: 'admin@example.com',
    role: 'admin',
    createdAt: new Date('2025-01-01T00:00:00.000Z'),
    password: originalPasswordHash,
    tokenVersion: 0
  };
  process.env.JWT_SECRET = 'profile-settings-test-secret';
  User.findById = (id) => {
    assert.equal(id, 'admin-1');
    return createSelectedQuery(account, (fields) => assert.equal(fields, '+password'));
  };
  User.findByIdAndUpdate = (id, update, options) => {
    assert.equal(id, 'admin-1');
    assert.deepEqual(Object.keys(update.$set), ['password']);
    assert.deepEqual(update.$inc, { tokenVersion: 1 });
    assert.equal(options.runValidators, true);
    account.password = update.$set.password;
    account.tokenVersion += update.$inc.tokenVersion;
    return createSelectedQuery({ _id: id });
  };
  User.findOne = (filter) => {
    assert.deepEqual(filter, { email: 'admin@example.com' });
    return createSelectedQuery(account);
  };

  const changeResponse = createResponse();
  const newPassword = 'new-password-value';
  try {
    await changePassword({
      user: { _id: 'admin-1' },
      body: {
        currentPassword: 'old-password-value',
        newPassword,
        confirmPassword: newPassword
      }
    }, changeResponse);

    assert.equal(changeResponse.statusCode, 200);
    assert.notEqual(account.password, newPassword);
    assert.equal(await bcrypt.compare(newPassword, account.password), true);
    assert.equal(account.tokenVersion, 1);
    assert.equal(account.role, 'admin');

    const successfulLogin = createResponse();
    await login({ body: { email: ' ADMIN@example.com ', password: newPassword } }, successfulLogin);
    assert.equal(successfulLogin.statusCode, 200);
    assert.equal(successfulLogin.body.user.role, 'admin');
    assert.equal(Object.hasOwn(successfulLogin.body.user, 'password'), false);

    const failedLogin = createResponse();
    await login({ body: { email: 'admin@example.com', password: 'old-password-value' } }, failedLogin);
    assert.equal(failedLogin.statusCode, 401);
  } finally {
    User.findById = originalFindById;
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
    User.findOne = originalFindOne;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  }
});

test('password change validates confirmation and bcrypt byte limits', async () => {
  const responseCases = [
    {
      body: {
        currentPassword: 'current-password',
        newPassword: 'new-password-value',
        confirmPassword: 'different-password'
      },
      status: 400
    },
    {
      body: {
        currentPassword: 'current-password',
        newPassword: '🙂'.repeat(19),
        confirmPassword: '🙂'.repeat(19)
      },
      status: 400
    }
  ];
  const originalFindById = User.findById;
  let readCount = 0;
  User.findById = () => {
    readCount += 1;
    throw new Error('invalid passwords must be rejected before lookup');
  };

  try {
    for (const { body, status } of responseCases) {
      const response = createResponse();
      await changePassword({ user: { _id: 'user-1' }, body }, response);
      assert.equal(response.statusCode, status);
    }
  } finally {
    User.findById = originalFindById;
  }

  assert.equal(readCount, 0);
});
