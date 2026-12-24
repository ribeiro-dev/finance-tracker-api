import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import app from '@adonisjs/core/services/app'

import Transaction from '#models/transaction'
import Category from '#models/category'
import User from '#models/user'
import { TransactionService } from '#services/transaction_service'
import CategoryService from '#services/category_service'
import { UserService } from '#services/user_service'

import { createCategory, createOwnerAndOther, createTransaction } from '../helpers/factories.js'

/**
 * Resource removed between the controller's ownership check and the write.
 * The race is simulated by swapping the real service for a subclass that
 * deletes the row right before delegating to the real implementation, so the
 * service under the controller is still the production one.
 */
class TransactionServiceDeletedBeforeWrite extends TransactionService {
  async update(...args: Parameters<TransactionService['update']>) {
    await Transaction.query().where('id', args[1]).delete()
    return super.update(...args)
  }

  async delete(transactionId: number) {
    await Transaction.query().where('id', transactionId).delete()
    return super.delete(transactionId)
  }
}

class CategoryServiceDeletedBeforeWrite extends CategoryService {
  async update(...args: Parameters<CategoryService['update']>) {
    await Category.query().where('id', args[1]).delete()
    return super.update(...args)
  }
}

class FailingTransactionService extends TransactionService {
  async update(): Promise<never> {
    throw new Error('database down')
  }
}

class FailingCategoryService extends CategoryService {
  async create(): Promise<never> {
    throw new Error('database down')
  }

  async update(): Promise<never> {
    throw new Error('database down')
  }
}

class FailingUserService extends UserService {
  async delete(): Promise<never> {
    throw new Error('database down')
  }
}

test.group('Race | resource deleted during the operation responds 404', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.teardown(() => {
    app.container.restoreAll()
  })

  test('PUT /transactions/:id deleted after the ownership check returns 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const transaction = await createTransaction(owner.user.id, category.id)
    app.container.swap(TransactionService, () => new TransactionServiceDeletedBeforeWrite())

    const response = await client
      .put(`/api/transactions/${transaction.id}`)
      .header('Authorization', owner.auth)
      .json({ title: 'Novo titulo' })

    response.assertStatus(404)
    response.assertBody({ error: { code: 'E_NOT_FOUND', message: 'Transaction not found' } })
    assert.isNull(await Transaction.find(transaction.id))
  })

  test('DELETE /transactions/:id deleted after the ownership check returns 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const transaction = await createTransaction(owner.user.id, category.id)
    app.container.swap(TransactionService, () => new TransactionServiceDeletedBeforeWrite())

    const response = await client
      .delete(`/api/transactions/${transaction.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(404)
    response.assertBody({ error: { code: 'E_NOT_FOUND', message: 'Transaction not found' } })
    assert.isNull(await Transaction.find(transaction.id))
  })

  test('PUT /categories/:id deleted after the ownership check returns 404 E_NOT_FOUND', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    app.container.swap(CategoryService, () => new CategoryServiceDeletedBeforeWrite())

    const response = await client
      .put(`/api/categories/${category.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Novo nome' })

    response.assertStatus(404)
    response.assertBody({ error: { code: 'E_NOT_FOUND', message: 'Category not found' } })
    assert.isNull(await Category.find(category.id))
  })
})

test.group('Server errors | unexpected failure responds 500 E_INTERNAL_SERVER_ERROR', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.teardown(() => {
    app.container.restoreAll()
  })

  test('PUT /transactions/:id with a failing write returns 500 and keeps the transaction', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const transaction = await createTransaction(owner.user.id, category.id, { title: 'Original' })
    app.container.swap(TransactionService, () => new FailingTransactionService())

    const response = await client
      .put(`/api/transactions/${transaction.id}`)
      .header('Authorization', owner.auth)
      .json({ title: 'Novo titulo' })

    response.assertStatus(500)
    response.assertBodyContains({ error: { code: 'E_INTERNAL_SERVER_ERROR' } })
    const stored = await Transaction.findOrFail(transaction.id)
    assert.equal(stored.title, 'Original')
  })

  test('POST /categories with a failing write returns 500', async ({ client, assert }) => {
    const { owner } = await createOwnerAndOther()
    app.container.swap(CategoryService, () => new FailingCategoryService())

    const response = await client
      .post('/api/categories')
      .header('Authorization', owner.auth)
      .json({ name: 'Nova' })

    response.assertStatus(500)
    response.assertBodyContains({ error: { code: 'E_INTERNAL_SERVER_ERROR' } })
    assert.lengthOf(await Category.query().where('user_id', owner.user.id).where('name', 'Nova'), 0)
  })

  test('PUT /categories/:id with a failing write returns 500 (not 404)', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id, 'Original')
    app.container.swap(CategoryService, () => new FailingCategoryService())

    const response = await client
      .put(`/api/categories/${category.id}`)
      .header('Authorization', owner.auth)
      .json({ name: 'Novo nome' })

    response.assertStatus(500)
    response.assertBodyContains({ error: { code: 'E_INTERNAL_SERVER_ERROR' } })
    const stored = await Category.findOrFail(category.id)
    assert.equal(stored.name, 'Original')
  })

  test('DELETE /users/:id with a failing delete (not E_ROW_NOT_FOUND) returns 500 and keeps the user', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    app.container.swap(UserService, () => new FailingUserService())

    const response = await client
      .delete(`/api/users/${owner.user.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(500)
    response.assertBodyContains({ error: { code: 'E_INTERNAL_SERVER_ERROR' } })
    assert.isNotNull(await User.find(owner.user.id))
  })
})
