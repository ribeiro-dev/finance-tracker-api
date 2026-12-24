import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import env from '#start/env'
import jwt from 'jsonwebtoken'
import { OAuth2Client } from 'google-auth-library'

import User from '#models/user'
import Category from '#models/category'

import { createOwnerAndOther, createUser, DEFAULT_PASSWORD } from '../helpers/factories.js'

const DEFAULT_CATEGORY_NAMES = ['Contas', 'Lazer', 'Presente', 'Transporte']

test.group('Auth | login (INV-002, INV-015)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('login with valid credentials returns 200 with accessToken and numeric expiresAt', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client
      .post('/api/auth/login')
      .json({ email: owner.user.email, password: DEFAULT_PASSWORD })

    response.assertStatus(200)
    const body = response.body()
    assert.properties(body, ['data'])
    assert.isString(body.data.accessToken)
    assert.isNotEmpty(body.data.accessToken)
    assert.isNumber(body.data.expiresAt)

    // The token identifies the logged user on a protected route
    const categories = await client
      .get('/api/categories')
      .header('Authorization', `Bearer ${body.data.accessToken}`)
    categories.assertStatus(200)
  })

  test('login with wrong password returns 400 E_INVALID_CREDENTIALS', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client
      .post('/api/auth/login')
      .json({ email: owner.user.email, password: 'wrong-password' })

    response.assertStatus(400)
    assert.equal(response.body().error.code, 'E_INVALID_CREDENTIALS')
    assert.isString(response.body().error.message)
    assert.notProperty(response.body(), 'data')
  })
})

test.group('Auth | login with Google (INV-002, INV-014)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const originalGetToken = OAuth2Client.prototype.getToken
  const originalVerifyIdToken = OAuth2Client.prototype.verifyIdToken

  // Google is an external dependency: only the OAuth2Client network calls are faked
  function fakeGoogle(email: string, name: string) {
    OAuth2Client.prototype.getToken = (async () => ({
      tokens: { id_token: 'fake-id-token' },
    })) as any
    OAuth2Client.prototype.verifyIdToken = (async () => ({
      getPayload: () => ({ email, name }),
    })) as any
  }

  group.each.teardown(() => {
    OAuth2Client.prototype.getToken = originalGetToken
    OAuth2Client.prototype.verifyIdToken = originalVerifyIdToken
  })

  test('first Google login returns 200 with accessToken and numeric expiresAt and creates the 4 default categories', async ({
    client,
    assert,
  }) => {
    const email = `google-${Date.now()}@example.com`
    fakeGoogle(email, 'Google User')

    const response = await client.post('/api/auth/google').json({ code: 'auth-code' })

    response.assertStatus(200)
    assert.isString(response.body().data.accessToken)
    assert.isNumber(response.body().data.expiresAt)

    const user = await User.findByOrFail('email', email)
    const categories = await Category.query().where('user_id', user.id).orderBy('name')
    assert.deepEqual(
      categories.map((c) => c.name),
      DEFAULT_CATEGORY_NAMES
    )
  })

  test('Google login of an existing user does not create the user again', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    fakeGoogle(owner.user.email, 'Owner')

    const response = await client.post('/api/auth/google').json({ code: 'auth-code' })

    response.assertStatus(200)
    assert.isNumber(response.body().data.expiresAt)
    const users = await User.query().where('email', owner.user.email)
    assert.lengthOf(users, 1)
    const categories = await Category.query().where('user_id', owner.user.id)
    assert.lengthOf(categories, 0)
  })
})

test.group('Auth | register (INV-003, INV-014)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('register returns 201 with message, data and token', async ({ client, assert }) => {
    const email = `new-${Date.now()}@example.com`

    const response = await client
      .post('/api/auth/register')
      .json({ email, password: 'secret123', name: 'New User' })

    response.assertStatus(201)
    const body = response.body()
    assert.isString(body.message)
    assert.isNumber(body.data.id)
    assert.equal(body.data.name, 'New User')
    assert.equal(body.data.email, email)
    assert.notProperty(body.data, 'password')
    assert.isString(body.token.accessToken)
    assert.isNumber(body.token.expiresAt)

    // The registered user can log in with the plain password (single hash)
    const login = await client.post('/api/auth/login').json({ email, password: 'secret123' })
    login.assertStatus(200)
  })

  test('register creates the 4 default categories for the new user', async ({ client, assert }) => {
    const email = `cats-${Date.now()}@example.com`

    const response = await client.post('/api/auth/register').json({ email, password: 'secret123' })
    response.assertStatus(201)

    const categories = await client
      .get('/api/categories')
      .header('Authorization', `Bearer ${response.body().token.accessToken}`)
    categories.assertStatus(200)
    assert.deepEqual(
      categories.body().data.map((c: { name: string }) => c.name),
      DEFAULT_CATEGORY_NAMES
    )
  })

  test('register with an existing email returns E_CONFLICT and creates nothing', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client
      .post('/api/auth/register')
      .json({ email: owner.user.email, password: 'secret123' })

    // Current behavior: ConflictException.handle() answers with response.badRequest(), so the status is 400
    // even though the class declares 409 (divergence from INV-003, reported to the orchestrator)
    response.assertStatus(400)
    assert.equal(response.body().error.code, 'E_CONFLICT')
    const users = await User.query().where('email', owner.user.email)
    assert.lengthOf(users, 1)
  })
})

test.group('Auth | middleware (INV-004)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('request without Authorization header returns 401 E_UNAUTHORIZED', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/api/categories')

    response.assertStatus(401)
    assert.equal(response.body().error.code, 'E_UNAUTHORIZED')
    assert.isString(response.body().error.message)
  })

  test('request with an invalid token returns 400 E_INVALID_TOKEN', async ({ client, assert }) => {
    const response = await client
      .get('/api/categories')
      .header('Authorization', 'Bearer invalid.token.here')

    response.assertStatus(400)
    assert.equal(response.body().error.code, 'E_INVALID_TOKEN')
  })

  test('request with a token signed by another key returns 400 E_INVALID_TOKEN', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const forged = jwt.sign({ payload: { id: owner.user.id } }, 'not-the-app-key', {
      expiresIn: '1 hour',
    })

    const response = await client.get('/api/categories').header('Authorization', `Bearer ${forged}`)

    response.assertStatus(400)
    assert.equal(response.body().error.code, 'E_INVALID_TOKEN')
  })

  test('request with an expired token returns 400 E_INVALID_TOKEN', async ({ client, assert }) => {
    const { user } = await createUser()
    const expired = jwt.sign(
      {
        payload: { id: user.id, name: user.name, email: user.email },
        exp: Math.floor(Date.now() / 1000) - 60,
      },
      env.get('APP_KEY')
    )

    const response = await client
      .get('/api/categories')
      .header('Authorization', `Bearer ${expired}`)

    response.assertStatus(400)
    assert.equal(response.body().error.code, 'E_INVALID_TOKEN')
  })

  test('request with a valid token passes the middleware', async ({ client }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client.get('/api/categories').header('Authorization', owner.auth)

    response.assertStatus(200)
  })
})
