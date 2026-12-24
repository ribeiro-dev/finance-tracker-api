import vine from '@vinejs/vine'

export const updateUserValidator = vine.compile(
  vine.object({
    name: vine.string().trim().maxLength(50).optional(),
    isActive: vine.boolean().optional(),
  })
)
