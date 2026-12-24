// Tokens: cada tipo se firma con su propia clave y no sirve para otro fin
const jwt = require("jsonwebtoken")

const SECRETO = "un-secreto-de-prueba-bastante-largo-123456"

describe("helpers/tokens", () => {
  let tokens
  const secretoOriginal = process.env.JWT_SECRET

  beforeEach(() => {
    process.env.JWT_SECRET = SECRETO
    jest.resetModules()
    tokens = require("../helpers/tokens")
  })
  afterAll(() => {
    process.env.JWT_SECRET = secretoOriginal
  })

  test("un token de sesión se firma y se verifica", () => {
    const token = tokens.firmarTokenSesion({ userId: "abc" })
    expect(tokens.verificarTokenSesion(token).userId).toBe("abc")
  })

  test("el token de sesión dura 24 horas", () => {
    const { iat, exp } = jwt.decode(tokens.firmarTokenSesion({ userId: "abc" }))
    expect(exp - iat).toBe(24 * 3600)
  })

  test("los tokens de recuperación y activación duran 15 minutos", () => {
    const reset = jwt.decode(tokens.firmarTokenReset({ userId: "abc" }))
    const activ = jwt.decode(tokens.firmarTokenActivacion({ userId: "abc" }))
    expect(reset.exp - reset.iat).toBe(15 * 60)
    expect(activ.exp - activ.iat).toBe(15 * 60)
  })

  test("un token de recuperación no sirve como sesión ni como activación", () => {
    const token = tokens.firmarTokenReset({ userId: "abc" })
    expect(() => tokens.verificarTokenSesion(token)).toThrow()
    expect(() => tokens.verificarTokenActivacion(token)).toThrow()
    expect(tokens.verificarTokenReset(token).userId).toBe("abc")
  })

  test("un token de sesión o de activación no sirve para restablecer contraseña", () => {
    expect(() => tokens.verificarTokenReset(tokens.firmarTokenSesion({ userId: "abc" }))).toThrow()
    expect(() => tokens.verificarTokenReset(tokens.firmarTokenActivacion({ userId: "abc" }))).toThrow()
  })

  test("un token de activación no sirve como sesión", () => {
    const token = tokens.firmarTokenActivacion({ userId: "abc" })
    expect(() => tokens.verificarTokenSesion(token)).toThrow()
    expect(tokens.verificarTokenActivacion(token).userId).toBe("abc")
  })

  test("rechaza un token de recuperación firmado con la clave correcta pero sin propósito", () => {
    const sinProposito = jwt.sign({ userId: "abc" }, `${SECRETO}:password-reset`)
    expect(() => tokens.verificarTokenReset(sinProposito)).toThrow(/inválido/)
  })

  test("sin JWT_SECRET falla al firmar y al validar la configuración", () => {
    delete process.env.JWT_SECRET
    expect(() => tokens.firmarTokenSesion({ userId: "abc" })).toThrow(/JWT_SECRET/)
    expect(() => tokens.validarConfiguracionJWT()).toThrow(/JWT_SECRET/)
  })

  test("avisa si el secreto es corto y no avisa si es largo", () => {
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {})
    process.env.JWT_SECRET = "corto"
    tokens.validarConfiguracionJWT()
    expect(aviso).toHaveBeenCalledTimes(1)
    aviso.mockClear()
    process.env.JWT_SECRET = SECRETO
    tokens.validarConfiguracionJWT()
    expect(aviso).not.toHaveBeenCalled()
    aviso.mockRestore()
  })
})
