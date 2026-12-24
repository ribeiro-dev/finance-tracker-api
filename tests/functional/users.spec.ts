import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import hash from '@adonisjs/core/services/hash'

import User from '#models/user'

import { createCategory, createOwnerAndOther, DEFAULT_PASSWORD } from '../helpers/factories.js'

// Own-account characterization (INV-006, INV-017); the ALT-05 to ALT-08 changes are in the last group
test.group('Users | own account (INV-006, INV-017)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('PUT /users/:id of the own account returns 204 and changes only name and isActive', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const originalEmail = owner.user.email

    const response = await client
      .put(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)
      .json({
        name: 'Nome Novo',
        isActive: false,
        email: 'hacked@example.com',
        password: 'hacked-pass',
      })

    response.assertStatus(204)

    const stored = await User.findOrFail(owner.user.id)
    assert.equal(stored.name, 'Nome Novo')
    assert.isFalse(Boolean(stored.isActive))
    assert.equal(stored.email, originalEmail)
    assert.isTrue(await hash.verify(stored.password, DEFAULT_PASSWORD))
    assert.isFalse(await hash.verify(stored.password, 'hacked-pass'))
  })

  test('PUT /users/:id of the own account keeps the user able to log in with the old password', async ({
    client,
  }) => {
    const { owner } = await createOwnerAndOther()

    const update = await client
      .put(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Outro Nome', password: 'hacked-pass' })
    update.assertStatus(204)

    const login = await client
      .post('/api/auth/login')
      .json({ email: owner.user.email, password: DEFAULT_PASSWORD })
    login.assertStatus(200)
  })

  test('DELETE /users/:id of the own account returns 204 and removes the user', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()

    const response = await client
      .delete(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(204)
    assert.isNull(await User.find(owner.user.id))
    assert.isNotNull(await User.find(other.user.id))
  })
})

// Intentional changes approved on 2026-12-24 (02-requisitos.md): each user only sees and changes the own account
test.group('Users | own account only (ALT-05, ALT-06, ALT-07, ALT-08)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('ALT-05: GET /users returns a list with only the logged user, in the same format', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    await createCategory(owner.user.id, 'Mercado')
    await createCategory(other.user.id, 'Do outro')

    const response = await client.get('/api/users').header('Authorization', owner.auth)

    response.assertStatus(200)
    const { data } = response.body()
    assert.isArray(data)
    assert.lengthOf(data, 1)
    assert.sameMembers(Object.keys(data[0]), ['id', 'name', 'email', 'isActive', 'categories'])
    assert.equal(data[0].id, owner.user.id)
    assert.equal(data[0].name, 'Owner')
    assert.equal(data[0].email, owner.user.email)
    assert.notProperty(data[0], 'password')
    assert.deepEqual(
      data[0].categories.map((c: { name: string }) => c.name),
      ['Mercado']
    )
  })

  test('ALT-06: PUT /users/:id of another user returns 404 E_NOT_FOUND and changes nothing', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const before = await User.findOrFail(other.user.id)

    const response = await client
      .put(`/api/users/${other.user.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Invadido', isActive: false })

    response.assertStatus(404)
    assert.equal(response.body().error.code, 'E_NOT_FOUND')
    assert.isString(response.body().error.message)

    const stored = await User.findOrFail(other.user.id)
    assert.equal(stored.name, 'Other')
    assert.equal(stored.isActive, before.isActive)
  })

  test('ALT-06: DELETE /users/:id of another user returns 404 E_NOT_FOUND and keeps the user', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()

    const response = await client
      .delete(`/api/users/${other.user.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(404)
    assert.equal(response.body().error.code, 'E_NOT_FOUND')
    assert.isNotNull(await User.find(other.user.id))
    assert.isNotNull(await User.find(owner.user.id))
  })

  test('ALT-06: PUT and DELETE /users/:id of a missing id return 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const update = await client
      .put('/api/users/999999')
      .header('Authorization', owner.auth)
      .json({ name: 'Nada' })
    update.assertStatus(404)
    assert.equal(update.body().error.code, 'E_NOT_FOUND')

    const destroy = await client.delete('/api/users/999999').header('Authorization', owner.auth)
    destroy.assertStatus(404)
    assert.equal(destroy.body().error.code, 'E_NOT_FOUND')
  })

  test('ALT-07: POST /users no longer exists (404) and creates nothing', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const email = `post-users-${Date.now()}@example.com`

    const response = await client
      .post('/api/users')
      .header('Authorization', owner.auth)
      .json({ email, password: 'secret123', name: 'Via POST' })

    response.assertStatus(404)
    assert.isNull(await User.findBy('email', email))
  })

  test('ALT-08: PUT /users/:id of the own account already deleted returns 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    // The token stays valid after the account is gone
    await User.query().where('id', owner.user.id).delete()

    const response = await client
      .put(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Fantasma' })

    response.assertStatus(404)
    assert.equal(response.body().error.code, 'E_NOT_FOUND')
    assert.isNull(await User.find(owner.user.id))
  })
  test('DELETE /users/:id of the own account already deleted returns 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    // The token stays valid after the account is gone
    await User.query().where('id', owner.user.id).delete()

    const response = await client
      .delete(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(404)
    assert.equal(response.body().error.code, 'E_NOT_FOUND')
  })

  test('PUT /users/:id of the own account with an invalid payload returns 422 and changes nothing', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client
      .put(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'x'.repeat(51) })

    response.assertStatus(422)
    const stored = await User.findOrFail(owner.user.id)
    assert.equal(stored.name, owner.user.name)
  })
})
