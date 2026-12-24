import { DateTime } from 'luxon'

import User from '#models/user'
import Category from '#models/category'
import Transaction from '#models/transaction'

import JwtUtil from '../../app/utils/jwt.js'
import { TransactionType } from '../../app/enums/transaction.js'

export const DEFAULT_PASSWORD = 'secret123'

let sequence = 0

/**
 * Creates a user through the model. The password goes in plain text:
 * the @beforeSave hook in User hashes it.
 */
export async function createUser(
  overrides: Partial<{ name: string; email: string; password: string }> = {}
) {
  sequence++
  const user = await User.create({
    name: overrides.name ?? `User ${sequence}`,
    email: overrides.email ?? `user${sequence}-${Date.now()}@example.com`,
    password: overrides.password ?? DEFAULT_PASSWORD,
  })
  const { accessToken } = JwtUtil.generateAccessToken({
    id: user.id,
    name: user.name,
    email: user.email,
  })

  return { user, token: accessToken, auth: `Bearer ${accessToken}` }
}

/**
 * Owner and another user, the pair used by every characterization test.
 */
export async function createOwnerAndOther() {
  const owner = await createUser({ name: 'Owner' })
  const other = await createUser({ name: 'Other' })
  return { owner, other }
}

export async function createCategory(userId: number, name = 'Categoria') {
  return Category.create({ name, userId })
}

export async function createTransaction(
  userId: number,
  categoryId: number,
  overrides: Partial<{
    title: string
    amount: number
    date: DateTime
    type: TransactionType
    description: string | null
  }> = {}
) {
  return Transaction.create({
    title: overrides.title ?? 'Transacao',
    amount: overrides.amount ?? 10,
    date: overrides.date ?? currentMonthDate(),
    description: overrides.description ?? null,
    type: overrides.type ?? TransactionType.EXPENSE,
    userId,
    categoryId,
  })
}

/**
 * A date in the middle of the current month, at noon, far from the period edges.
 */
export function currentMonthDate(day = 15) {
  return DateTime.now().set({ day, hour: 12, minute: 0, second: 0, millisecond: 0 })
}
