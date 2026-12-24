import env from '#start/env'
import jwt from 'jsonwebtoken'

import { IJwtPayload, IJwtUser } from '../interfaces/jwt.js'

class JwtUtil {
  // Em segundos; fonte única do `exp` do token e do `expiresAt` devolvido
  private static expirationTime = 3600

  static generateAccessToken(payload: any) {
    const token = jwt.sign(
      {
        payload,
      },
      env.get('APP_KEY'),
      { expiresIn: JwtUtil.expirationTime }
    )

    return {
      accessToken: token,
      // Timestamp em milissegundos
      expiresAt: Date.now() + JwtUtil.expirationTime * 1000,
    }
  }

  static validate(accessToken: string): IJwtUser | false {
    try {
      const { payload } = jwt.verify(accessToken, env.get('APP_KEY')) as IJwtPayload
      return payload
    } catch (error) {
      console.log(error)
      return false
    }
  }
}

export default JwtUtil
