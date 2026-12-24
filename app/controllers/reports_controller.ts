import ReportService from '#services/report_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { ISuccessResponse } from '../interfaces/responses.js'
import { DateTime } from 'luxon'
import { reportsSummaryValidator } from '#validators/report'

@inject()
export default class ReportsController {
  private reportService: ReportService

  constructor(reportService: ReportService) {
    this.reportService = reportService
  }

  public async summary({ request, response }: HttpContext) {
    const userId = request.user.id

    // Usa o retorno do validator, e não a query string crua: as datas chegam
    // normalizadas em yyyy-MM-dd nos dois formatos aceitos
    let { start_date, end_date } = await request.validateUsing(reportsSummaryValidator)

    const datesNotDefined = !start_date || !end_date
    if (datesNotDefined) {
      const today = DateTime.now()
      start_date = today.startOf('month').toFormat('yyyy-MM-dd')
      end_date = today.endOf('month').toFormat('yyyy-MM-dd')
    }

    // ATENÇÃO: o limite final é a data sem hora; transações do último dia com
    // horário posterior a 00:00 podem ficar fora dos totais
    const data = await this.reportService.summary(userId, start_date!, end_date!)
    return response.ok({ data } as ISuccessResponse)
  }
}
