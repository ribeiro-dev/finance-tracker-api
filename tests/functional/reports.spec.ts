import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'

import { TransactionType } from '../../app/enums/transaction.js'
import {
  createCategory,
  createOwnerAndOther,
  createTransaction,
  currentMonthDate,
} from '../helpers/factories.js'

// Only the case without dates is characterized: the period with dates is ALT-09
test.group('Reports | summary without dates (INV-001, INV-005, INV-013)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  test('GET /reports/summary without dates returns the current month period and totals', async ({
    client,
    assert,
  }) => {
    const { owner, other } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const otherCategory = await createCategory(other.user.id)

    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.INCOME,
      amount: 100.5,
    })
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.INCOME,
      amount: 49.5,
      date: currentMonthDate(5),
    })
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.EXPENSE,
      amount: 30.25,
    })
    // Outside the current month: must not count
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.EXPENSE,
      amount: 1000,
      date: currentMonthDate(15).minus({ years: 1 }),
    })
    // Another user: must not count
    await createTransaction(other.user.id, otherCategory.id, {
      type: TransactionType.INCOME,
      amount: 999,
    })

    const response = await client.get('/api/reports/summary').header('Authorization', owner.auth)

    response.assertStatus(200)
    const today = DateTime.now()
    assert.deepEqual(response.body(), {
      data: {
        period: {
          start: today.startOf('month').toFormat('yyyy-MM-dd'),
          end: today.endOf('month').toFormat('yyyy-MM-dd'),
        },
        income: 150,
        expenses: 30.25,
        balance: 119.75,
      },
    })
  })

  test('GET /reports/summary without transactions returns zero totals', async ({
    client,
    assert,
  }) => {
    const { owner } = await createOwnerAndOther()

    const response = await client.get('/api/reports/summary').header('Authorization', owner.auth)

    response.assertStatus(200)
    const { data } = response.body()
    assert.equal(data.income, 0)
    assert.equal(data.expenses, 0)
    assert.equal(data.balance, 0)
  })

  test('GET /reports/summary without token returns 401 E_UNAUTHORIZED', async ({
    client,
    assert,
  }) => {
    const response = await client.get('/api/reports/summary')

    response.assertStatus(401)
    assert.equal(response.body().error.code, 'E_UNAUTHORIZED')
  })
})
