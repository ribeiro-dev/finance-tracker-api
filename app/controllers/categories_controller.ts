import InternalServerErrorException from '#exceptions/internal_server_error_exception'
import CategoriesService from '#services/category_service'
import { createCategoryValidator, updateCategoryValidator } from '#validators/category'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { ISuccessResponse } from '../interfaces/responses.js'
import { ICategoryRetrieve } from '../interfaces/categories.js'
import NotFoundException from '#exceptions/not_found_exception'

@inject()
export default class CategoriesController {
  private categoryService: CategoriesService

  constructor(categoriesService: CategoriesService) {
    this.categoryService = categoriesService
  }

  async index({ request, response }: HttpContext) {
    const userId = request.user.id
    const categories = await this.categoryService.findByUserId(userId)

    const responseBody: ISuccessResponse = {
      data: categories,
    }

    return response.ok(responseBody)
  }

  async store({ request, response }: HttpContext) {
    const userId = request.user.id
    // Fora do `try`: payload inválido responde 422, não E_INTERNAL_SERVER_ERROR
    const payload = await request.validateUsing(createCategoryValidator)

    try {
      const created = await this.categoryService.create({ ...payload, userId })

      const responseBody: ISuccessResponse = {
        data: created,
      }
      return response.created(responseBody)
    } catch (error) {
      console.log(error)

      throw new InternalServerErrorException()
    }
  }

  async update({ request, response }: HttpContext) {
    const { categoryId } = request.params()
    const userId = request.user.id
    const payload = await request.validateUsing(updateCategoryValidator)

    // 404 também para categoria de outro usuário, para não revelar IDs.
    // Fica fora do `try`, cujo `catch` trocaria a exceção por E_INTERNAL_SERVER_ERROR
    const categoryExists = await this.categoryService.userIsOwner(categoryId, userId)
    if (!categoryExists) {
      throw new NotFoundException('Category not found')
    }

    let updated: ICategoryRetrieve | false
    try {
      updated = await this.categoryService.update(payload, categoryId, userId)
    } catch (error) {
      console.error(error)
      throw new InternalServerErrorException('Erro ao atualizar categoria')
    }

    // Categoria apagada entre a checagem acima e a gravação: o service devolve false
    if (!updated) {
      throw new NotFoundException('Category not found')
    }

    const responseBody: ISuccessResponse = {
      data: updated,
    }

    return response.ok(responseBody)
  }

  async delete({ request, response }: HttpContext) {
    const { categoryId } = request.params()
    const userId = request.user.id

    // Mesma regra de dono do `update`
    const categoryExists = await this.categoryService.userIsOwner(categoryId, userId)
    if (!categoryExists) {
      throw new NotFoundException('Category not found')
    }

    try {
      await this.categoryService.delete(categoryId)
      return response.noContent()
    } catch (error) {
      throw new InternalServerErrorException('Erro ao deletar categoria')
    }

  }
}
