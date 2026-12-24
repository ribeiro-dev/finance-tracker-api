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

// Characterization of the case without dates (INV-013); the period with dates (ALT-09) is in the last group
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

// Intentional change approved on 2026-12-24 (02-requisitos.md): the requested period is used
test.group('Reports | summary with dates (ALT-09)', (group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())

  const at = (iso: string) => DateTime.fromISO(`${iso}T12:00:00`)

  // March 2025 for the owner: income 200 + 50, expense 80.25; the rest is outside
  async function seedMarch2025() {
    const { owner, other } = await createOwnerAndOther()
    const category = await createCategory(owner.user.id)
    const otherCategory = await createCategory(other.user.id)

    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.INCOME,
      amount: 200,
      date: at('2025-03-05'),
    })
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.INCOME,
      amount: 50,
      date: at('2025-03-20'),
    })
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.EXPENSE,
      amount: 80.25,
      date: at('2025-03-10'),
    })
    // Outside the period
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.INCOME,
      amount: 1000,
      date: at('2025-02-10'),
    })
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.EXPENSE,
      amount: 500,
      date: at('2025-04-10'),
    })
    // In the current month: would count if the period were ignored
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.INCOME,
      amount: 7777,
    })
    // Another user, inside the period
    await createTransaction(other.user.id, otherCategory.id, {
      type: TransactionType.INCOME,
      amount: 999,
      date: at('2025-03-15'),
    })

    return { owner, category }
  }

  const EXPECTED_MARCH_2025 = {
    data: {
      period: { start: '2025-03-01', end: '2025-03-31' },
      income: 250,
      expenses: 80.25,
      balance: 169.75,
    },
  }

  test('ALT-09: GET /reports/summary with dates in YYYY-MM-DD returns the requested period and totals', async ({
    client,
    assert,
  }) => {
    const { owner } = await seedMarch2025()

    const response = await client
      .get('/api/reports/summary')
      .qs({ start_date: '2025-03-01', end_date: '2025-03-31' })
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(response.body(), EXPECTED_MARCH_2025)
  })

  test('ALT-09: GET /reports/summary with dates in DD-MM-YYYY returns the period in yyyy-MM-dd and the same totals', async ({
    client,
    assert,
  }) => {
    const { owner } = await seedMarch2025()

    const response = await client
      .get('/api/reports/summary')
      .qs({ start_date: '01-03-2025', end_date: '31-03-2025' })
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(response.body(), EXPECTED_MARCH_2025)
  })

  test('ALT-09: GET /reports/summary with a period without transactions returns zero totals', async ({
    client,
    assert,
  }) => {
    const { owner } = await seedMarch2025()

    const response = await client
      .get('/api/reports/summary')
      .qs({ start_date: '2024-01-01', end_date: '2024-01-31' })
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.deepEqual(response.body(), {
      data: {
        period: { start: '2024-01-01', end: '2024-01-31' },
        income: 0,
        expenses: 0,
        balance: 0,
      },
    })
  })

  test('ALT-09: GET /reports/summary with only start_date is rejected by validation', async ({
    client,
    assert,
  }) => {
    const { owner } = await seedMarch2025()

    const response = await client
      .get('/api/reports/summary')
      .qs({ start_date: '2025-03-01' })
      .header('Authorization', owner.auth)

    response.assertStatus(422)
    assert.notProperty(response.body(), 'data')
  })

  // REV-005 (technical debt, not a rule): the end of the period is the date without time.
  // Characterizes the current behavior with a transaction at midnight on the first day,
  // which is inside the period in SQLite and Postgres. Do not read this as the desired rule for the last day.
  test('REV-005 (characterization): a transaction at 00:00 on the first day of the period is counted', async ({
    client,
    assert,
  }) => {
    const { owner, category } = await seedMarch2025()
    await createTransaction(owner.user.id, category.id, {
      type: TransactionType.EXPENSE,
      amount: 19.75,
      date: DateTime.fromISO('2025-03-01T00:00:00'),
    })

    const response = await client
      .get('/api/reports/summary')
      .qs({ start_date: '2025-03-01', end_date: '2025-03-31' })
      .header('Authorization', owner.auth)

    response.assertStatus(200)
    assert.equal(response.body().data.expenses, 100)
    assert.equal(response.body().data.balance, 150)
  })
})
