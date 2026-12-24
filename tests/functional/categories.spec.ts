import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'

import Category from '#models/category'

import { createCategory, createOwnerAndOther } from '../helpers/factories.js'

const CATEGORY_KEYS = ['id', 'name', 'createdAt', 'updatedAt']

test.group('Categories | owner CRUD (INV-001, INV-005, INV-006, INV-010)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('GET /categories returns 200 with { data: [...] } ordered by name', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    await createCategory(owner.user.id, 'Mercado')
    await createCategory(owner.user.id, 'Aluguel')

    const response = await client.get('/api/categories').header('Authorization', owner.auth)

    response.assertStatus(200)
    const { data } = response.body()
    assert.isArray(data)
    assert.deepEqual(
      data.map((c: { name: string }) => c.name),
      ['Aluguel', 'Mercado']
    )
    assert.sameMembers(Object.keys(data[0]), CATEGORY_KEYS)
  })

  test('POST /categories returns 201 with the created category', async ({ client, assert }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client
      .post('/api/categories')
      .header('Authorization', owner.auth)
      .json({ name: '  Saude  ' })

    response.assertStatus(201)
    const { data } = response.body()
    assert.sameMembers(Object.keys(data), CATEGORY_KEYS)
    assert.equal(data.name, 'Saude')

    const stored = await Category.findOrFail(data.id)
    assert.equal(stored.userId, owner.user.id)
    assert.equal(stored.name, 'Saude')
  })

  test('PUT /categories/:id returns 200 with the updated category', async ({ client, assert }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id, 'Antigo')

    const response = await client
      .put(`/api/categories/${category.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Novo' })

    response.assertStatus(200)
    const { data } = response.body()
    assert.sameMembers(Object.keys(data), CATEGORY_KEYS)
    assert.equal(data.id, category.id)
    assert.equal(data.name, 'Novo')

    await category.refresh()
    assert.equal(category.name, 'Novo')
  })

  test('DELETE /categories/:id returns 204 and removes the category', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id, 'Apagar')

    const response = await client
      .delete(`/api/categories/${category.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(204)
    assert.isNull(await Category.find(category.id))
  })

  test('POST /categories without name returns a validation error and creates nothing', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client
      .post('/api/categories')
      .header('Authorization', owner.auth)
      .json({})

    assert.isAtLeast(response.status(), 400)
    const stored = await Category.query().where('user_id', owner.user.id)
    assert.lengthOf(stored, 0)
  })
})

test.group('Categories | isolation between users (INV-011)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('GET /categories returns only the categories of the logged user', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const mine = await createCategory(owner.user.id, 'Minha')
    await createCategory(other.user.id, 'Do outro')

    const response = await client.get('/api/categories').header('Authorization', owner.auth)

    response.assertStatus(200)
    const { data } = response.body()
    assert.lengthOf(data, 1)
    assert.equal(data[0].id, mine.id)
    assert.equal(data[0].name, 'Minha')
  })

  test('GET /categories of a user without categories returns an empty list', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    await createCategory(other.user.id, 'Do outro')

    const response = await client.get('/api/categories').header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(response.body(), { data: [] })
  })
})

// Intentional change approved on 2026-12-24 (02-requisitos.md): ownership refusal is 404, never 401
test.group('Categories | ownership (ALT-04)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('ALT-04: PUT /categories/:id of another user returns 404 E_NOT_FOUND and changes nothing', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const otherCategory = await createCategory(other.user.id, 'Do outro')

    const response = await client
      .put(`/api/categories/${otherCategory.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Invadida' })

    response.assertStatus(404)
    assert.equal(response.body().error.code, 'E_NOT_FOUND')
    assert.isString(response.body().error.message)
    assert.notProperty(response.body(), 'data')

    await otherCategory.refresh()
    assert.equal(otherCategory.name, 'Do outro')
    assert.equal(otherCategory.userId, other.user.id)
  })

  test('ALT-04: DELETE /categories/:id of another user returns 404 E_NOT_FOUND and keeps the category', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const otherCategory = await createCategory(other.user.id, 'Do outro')

    const response = await client
      .delete(`/api/categories/${otherCategory.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(404)
    assert.equal(response.body().error.code, 'E_NOT_FOUND')
    assert.isNotNull(await Category.find(otherCategory.id))
  })

  test('ALT-04: PUT and DELETE /categories/:id of a missing category return 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const update = await client
      .put('/api/categories/999999')
      .header('Authorization', owner.auth)
      .json({ name: 'Nada' })
    update.assertStatus(404)
    assert.equal(update.body().error.code, 'E_NOT_FOUND')

    const destroy = await client
      .delete('/api/categories/999999')
      .header('Authorization', owner.auth)
    destroy.assertStatus(404)
    assert.equal(destroy.body().error.code, 'E_NOT_FOUND')
  })
})
