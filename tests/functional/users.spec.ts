import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import hash from '@adonisjs/core/services/hash'

import User from '#models/user'

import { createOwnerAndOther, DEFAULT_PASSWORD } from '../helpers/factories.js'

// Only the own account is characterized: other users' accounts, GET /users and POST /users are ALT-05 to ALT-08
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
