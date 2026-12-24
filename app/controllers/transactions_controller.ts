import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import InternalServerErrorException from '#exceptions/internal_server_error_exception'
import BadRequestException from '#exceptions/bad_request_exception'
import NotFoundException from '#exceptions/not_found_exception'

import { TransactionService } from '#services/transaction_service'
import { createTransactionValidator, getTransactionsValidator, updateTransactionValidator } from '#validators/transaction'
import CategoryService from '#services/category_service'

import { ISuccessResponse } from '../interfaces/responses.js'
import { ITransactionCreate, ITransactionUpdate } from '../interfaces/transactions.js'

import { DateTime } from 'luxon'

@inject()
export default class TransactionsController {
  private transactionService: TransactionService
  private categoryService: CategoryService

  constructor(transactionService: TransactionService, categoryService: CategoryService) {
    this.transactionService = transactionService
    this.categoryService = categoryService
  }

  async index({ request, response }: HttpContext) {
    let { start_date, end_date } = await request.validateUsing(getTransactionsValidator)
    const userId = request.user.id

    const datesNotDefined = !start_date || !end_date
    if (datesNotDefined) {
      const today = DateTime.now()
      start_date = today.startOf('month').toFormat('yyyy-MM-dd')
      end_date = today.endOf('month').toFormat('yyyy-MM-dd')
    }

    try {
      const transactions = await this.transactionService.findByUserId(userId, start_date!, end_date!)
      return response.ok({ data: transactions } as ISuccessResponse)

    } catch (error) {
      console.log(error)
      throw new InternalServerErrorException()
    }
  }

  async store({ request, response }: HttpContext) {
    const userId = request.user.id
    const payload = await request.validateUsing(createTransactionValidator)

    // O `await` é indispensável: sem ele a Promise é sempre verdadeira e uma
    // categoria de outro usuário seria aceita
    const categoryBelongsToUser = await this.categoryService.userIsOwner(payload.categoryId, userId)
    if (!categoryBelongsToUser) {
      throw new BadRequestException('Category is not valid')
    }

    try {
      const created = await this.transactionService.create({
        ...payload,
        userId,
      } as ITransactionCreate)
      return response.ok({ data: created } as ISuccessResponse)

    } catch (error) {
      console.log(error)
      throw new InternalServerErrorException()
    }
  }

  async update({ request, response }: HttpContext) {
    const { transactionId } = request.params()
    const userId = request.user.id

    const payload = await request.validateUsing(updateTransactionValidator)

    // Inexistente e de outro usuário recebem o mesmo 404, para não revelar IDs.
    // Não usar 401: o frontend desloga o usuário ao recebê-lo
    const transaction = await this.transactionService.findById(transactionId)
    if (!transaction || transaction.creator.id !== userId) {
      throw new NotFoundException('Transaction not found')
    }

    const categoryId = payload.categoryId ?? transaction.category.id
    const categoryBelongsToUser = await this.categoryService.userIsOwner(categoryId, userId)
    if (!categoryBelongsToUser) {
      throw new BadRequestException('Invalid category id')
    }

    try {
      const updated = await this.transactionService.update(payload as ITransactionUpdate, transactionId)
      if (!updated)
        throw new Error()

      return response.ok({ data: updated } as ISuccessResponse)

    } catch (error) {
      console.error(error)

      // ATENÇÃO: se a transação for apagada entre a checagem acima e a gravação,
      // o service devolve null e cai no `throw new Error()`, sem `code`: a resposta é
      // E_INTERNAL_SERVER_ERROR com status 400, e não o 404 dos demais casos.
      // O ramo E_ROW_NOT_FOUND abaixo não é alcançado por esse caminho
      if (error.code === 'E_ROW_NOT_FOUND') {
        throw new BadRequestException('Transaction not found')
      }

      throw new InternalServerErrorException('Error updating transaction')
    }
  }

  async destroy({ request, response }: HttpContext) {
    const { transactionId } = request.params()
    const userId = request.user.id

    const transaction = await this.transactionService.findById(transactionId)
    if (!transaction || transaction.creator.id !== userId) {
      throw new NotFoundException('Transaction not found')
    }

    const deleted = await this.transactionService.delete(transactionId)
    if (!deleted)
      throw new InternalServerErrorException()

    return response.ok({ data: deleted } as ISuccessResponse)
  }
}
