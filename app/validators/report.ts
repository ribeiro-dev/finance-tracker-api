import vine from '@vinejs/vine'
import { formatDate } from '#validators/transaction'

// As duas datas andam juntas (uma exige a outra) e saem em yyyy-MM-dd,
// com a mesma conversão do filtro de transações
export const reportsSummaryValidator = vine.compile(
  vine.object({
    start_date: vine
      .date({ formats: ['YYYY-MM-DD', 'DD-MM-YYYY'] })
      .optional()
      .requiredIfAnyExists(['end_date'])
      .transform((value) => formatDate(value)),
    end_date: vine
      .date({ formats: ['YYYY-MM-DD', 'DD-MM-YYYY'] })
      .optional()
      .requiredIfAnyExists(['start_date'])
      .transform((value) => formatDate(value)),
  })
)
