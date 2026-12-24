import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

import { UserService } from '#services/user_service'
import { updateUserValidator } from '#validators/user'

import { IUserUpdate } from '../interfaces/user.js'
import { ISuccessResponse } from '../interfaces/responses.js'

import InternalServerErrorException from '#exceptions/internal_server_error_exception'
import ConflictException from '#exceptions/conflict_exception'
import NotFoundException from '#exceptions/not_found_exception'

@inject()
export default class UsersController {
  private userService: UserService

  constructor(userService: UserService) {
    this.userService = userService
  }

  // Devolve uma lista (formato mantido) só com a conta de quem está logado.
  // Não há `store`: contas são criadas apenas por `/auth/register` e pelo Google
  async index({ request, response }: HttpContext) {
    const users = await this.userService.findAllByUserId(request.user.id)
    const responseBody: ISuccessResponse = {
      data: users,
    }

    return response.ok(responseBody)
  }

  async update({ request, params, response }: HttpContext) {
    const { userId } = params

    // Só a própria conta; o 404 não revela se o outro id existe.
    // `userId` vem da URL como string, por isso o `Number`
    if (Number(userId) !== request.user.id) throw new NotFoundException('User not found')

    // O token continua válido depois que a conta é apagada; a busca cobre esse caso.
    // Fica fora do `try` para o 404 não passar pelo `catch`
    const user = await this.userService.findById(userId)
    if (!user) throw new NotFoundException('User not found')

    // Fora do `try`: payload inválido responde 422, não E_INTERNAL_SERVER_ERROR
    const payload = await request.validateUsing(updateUserValidator)

    try {

      const updateData = {
        name: payload.name,
        isActive: payload.isActive,
      } as IUserUpdate

      await this.userService.update(userId, updateData)
      return response.noContent()
    } catch (error) {
      console.error(error)

      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        //! Change validation code later
        throw new ConflictException('Email already exists', { code: 'E_UNIQUE_CONSTRAINT_VIOLATION' })
      }

      if (error.code === 'E_ROW_NOT_FOUND') {
        throw new NotFoundException('User not found')
      }

      throw new InternalServerErrorException('Error creating user')
    }
  }

  async destroy({ request, params, response }: HttpContext) {
    const { userId } = params

    if (Number(userId) !== request.user.id) throw new NotFoundException('User not found')

    try {
      await this.userService.delete(userId)
      return response.noContent()
    } catch (error) {
      console.error(error)

      // Conta já apagada (o token continua válido até expirar)
      if (error.code === 'E_ROW_NOT_FOUND') {
        throw new NotFoundException('User not found')
      }

      throw new InternalServerErrorException('Error deleting user')
    }
  }
}
