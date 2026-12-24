import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'

import Transaction from '#models/transaction'

import { TransactionType } from '../../app/enums/transaction.js'
import {
  createCategory,
  createOwnerAndOther,
  createTransaction,
  currentMonthDate,
} from '../helpers/factories.js'

const TRANSACTION_KEYS = ['id', 'title', 'amount', 'date', 'type', 'createdAt', 'updatedAt']

test.group('Transactions | owner CRUD (INV-001, INV-005, INV-006, INV-010)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('POST /transactions returns 200 with the created transaction', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id, 'Contas')

    const response = await client
      .post('/api/transactions')
      .header('Authorization', owner.auth)
      .json({
        title: 'Luz',
        amount: 120.5,
        date: currentMonthDate().toISO(),
        description: 'Conta de luz',
        type: TransactionType.EXPENSE,
        categoryId: category.id,
      })

    response.assertStatus(200)
    const { data } = response.body()
    assert.includeMembers(Object.keys(data), TRANSACTION_KEYS)
    assert.equal(data.title, 'Luz')
    assert.equal(data.amount, 120.5)
    assert.equal(data.type, 'EXPENSE')
    assert.equal(data.description, 'Conta de luz')

    const stored = await Transaction.findOrFail(data.id)
    assert.equal(stored.userId, owner.user.id)
    assert.equal(stored.categoryId, category.id)
    assert.equal(stored.amount, 120.5)
  })

  test('POST /transactions with invalid payload returns a validation error and creates nothing', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)

    const response = await client
      .post('/api/transactions')
      .header('Authorization', owner.auth)
      .json({
        title: 'X',
        amount: -5,
        date: currentMonthDate().toISO(),
        type: 'OTHER',
        categoryId: category.id,
      })

    assert.isAtLeast(response.status(), 400)
    assert.lengthOf(await Transaction.query().where('user_id', owner.user.id), 0)
  })

  test('PUT /transactions/:id returns 200 with the updated transaction', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id, 'Contas')
    const newCategory = await createCategory(owner.user.id, 'Lazer')
    const transaction = await createTransaction(owner.user.id, category.id, {
      title: 'Antigo',
      amount: 10,
    })

    const response = await client
      .put(`/api/transactions/${transaction.id}`)
      .header('Authorization', owner.auth)
      .json({
        title: 'Novo',
        amount: 55.5,
        type: TransactionType.INCOME,
        categoryId: newCategory.id,
      })

    response.assertStatus(200)
    const { data } = response.body()
    assert.includeMembers(Object.keys(data), TRANSACTION_KEYS)
    assert.equal(data.id, transaction.id)
    assert.equal(data.title, 'Novo')
    assert.equal(data.amount, 55.5)
    assert.equal(data.type, 'INCOME')

    await transaction.refresh()
    assert.equal(transaction.title, 'Novo')
    assert.equal(transaction.amount, 55.5)
    assert.equal(transaction.categoryId, newCategory.id)
  })

  test('DELETE /transactions/:id returns 200 with the deleted transaction and removes it', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const transaction = await createTransaction(owner.user.id, category.id, { title: 'Apagar' })

    const response = await client
      .delete(`/api/transactions/${transaction.id}`)
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    const { data } = response.body()
    assert.equal(data.id, transaction.id)
    assert.equal(data.title, 'Apagar')
    assert.isNull(await Transaction.find(transaction.id))
  })
})

test.group('Transactions | listing and period (INV-011, INV-012)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('GET /transactions returns only the transactions of the logged user', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const ownerCategory = await createCategory(owner.user.id)
    const otherCategory = await createCategory(other.user.id)
    const mine = await createTransaction(owner.user.id, ownerCategory.id, { title: 'Minha' })
    await createTransaction(other.user.id, otherCategory.id, { title: 'Do outro' })

    const response = await client.get('/api/transactions').header('Authorization', owner.auth)

    response.assertStatus(200)
    const { data } = response.body()
    assert.lengthOf(data, 1)
    assert.equal(data[0].id, mine.id)
    assert.equal(data[0].title, 'Minha')
    assert.equal(data[0].category.id, ownerCategory.id)
    assert.equal(data[0].creator.id, owner.user.id)
  })

  test('GET /transactions without dates returns the current month ordered by date desc', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    await createTransaction(owner.user.id, category.id, {
      title: 'Dia 10',
      date: currentMonthDate(10),
    })
    await createTransaction(owner.user.id, category.id, {
      title: 'Dia 20',
      date: currentMonthDate(20),
    })
    await createTransaction(owner.user.id, category.id, {
      title: 'Ano passado',
      date: currentMonthDate(15).minus({ years: 1 }),
    })

    const response = await client.get('/api/transactions').header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(
      response.body().data.map((t: { title: string }) => t.title),
      ['Dia 20', 'Dia 10']
    )
  })

  test('GET /transactions with start_date and end_date (YYYY-MM-DD) returns only the period, date desc', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const otherCategory = await createCategory(other.user.id)
    const at = (iso: string) => DateTime.fromISO(`${iso}T12:00:00`)
    await createTransaction(owner.user.id, category.id, {
      title: 'Marco 05',
      date: at('2025-03-05'),
    })
    await createTransaction(owner.user.id, category.id, {
      title: 'Marco 20',
      date: at('2025-03-20'),
    })
    await createTransaction(owner.user.id, category.id, {
      title: 'Abril 10',
      date: at('2025-04-10'),
    })
    await createTransaction(owner.user.id, category.id, {
      title: 'Fevereiro 10',
      date: at('2025-02-10'),
    })
    await createTransaction(other.user.id, otherCategory.id, {
      title: 'Outro',
      date: at('2025-03-10'),
    })

    const response = await client
      .get('/api/transactions')
      .qs({ start_date: '2025-03-01', end_date: '2025-03-31' })
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(
      response.body().data.map((t: { title: string }) => t.title),
      ['Marco 20', 'Marco 05']
    )
  })

  test('GET /transactions accepts dates in DD-MM-YYYY', async ({ client, assert }) => {
    const { owner } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    await createTransaction(owner.user.id, category.id, {
      title: 'Marco 05',
      date: DateTime.fromISO('2025-03-05T12:00:00'),
    })
    await createTransaction(owner.user.id, category.id, {
      title: 'Abril 10',
      date: DateTime.fromISO('2025-04-10T12:00:00'),
    })

    const response = await client
      .get('/api/transactions')
      .qs({ start_date: '01-03-2025', end_date: '31-03-2025' })
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(
      response.body().data.map((t: { title: string }) => t.title),
      ['Marco 05']
    )
  })
})

test.group('Transactions | category validation on update (INV-016)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('PUT /transactions/:id with a category of another user returns 400 and changes nothing', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const ownerCategory = await createCategory(owner.user.id)
    const otherCategory = await createCategory(other.user.id)
    const transaction = await createTransaction(owner.user.id, ownerCategory.id, {
      title: 'Original',
    })

    const response = await client
      .put(`/api/transactions/${transaction.id}`)
      .header('Authorization', owner.auth)
      .json({ title: 'Alterado', categoryId: otherCategory.id })

    response.assertStatus(400)
    assert.equal(response.body().error.code, 'E_BAD_REQUEST')
    assert.isString(response.body().error.message)

    await transaction.refresh()
    assert.equal(transaction.title, 'Original')
    assert.equal(transaction.categoryId, ownerCategory.id)
  })
})
