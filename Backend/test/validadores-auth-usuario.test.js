const { loginSchema, resetPasswordSchema, registroSchema, validar, PASSWORD_REGEX } = require("../validators/auth.validator")
const { usuarioSchema, usuarioUpdateSchema } = require("../validators/usuario.validator")

const ID = "507f1f77bcf86cd799439011"

describe("Validador de contraseña", () => {
  test.each(["Abcdef1!", "Zz9$zzzzzz"])("acepta %s", (p) => {
    expect(PASSWORD_REGEX.test(p)).toBe(true)
  })

  test.each([
    ["sin mayúscula", "abcdef1!"],
    ["sin minúscula", "ABCDEF1!"],
    ["sin número", "Abcdefg!"],
    ["sin carácter especial", "Abcdefg1"],
    ["con espacios", "Abcd ef1!"],
    ["demasiado corta", "Ab1!"],
    ["demasiado larga", "Ab1!" + "a".repeat(61)],
  ])("rechaza contraseña %s", (_n, p) => {
    expect(PASSWORD_REGEX.test(p)).toBe(false)
  })
})

describe("Validador de login", () => {
  test("normaliza el correo (recorta y pasa a minúsculas)", () => {
    const { value, mensaje } = validar(loginSchema, { email: "  Ana@Gmail.COM ", password: "x" })
    expect(mensaje).toBeUndefined()
    expect(value.email).toBe("ana@gmail.com")
  })

  test("descarta campos desconocidos", () => {
    const { value } = validar(loginSchema, { email: "a@b.co", password: "x", rol: "admin" })
    expect(value.rol).toBeUndefined()
  })

  test.each([
    ["sin datos", undefined],
    ["sin contraseña", { email: "a@b.co" }],
    ["correo vacío", { email: "", password: "x" }],
  ])("%s devuelve el mensaje de requeridos", (_n, datos) => {
    expect(validar(loginSchema, datos).mensaje).toBe("Email y contraseña son requeridos")
  })

  test("rechaza contraseñas excesivamente largas con mensaje genérico", () => {
    expect(validar(loginSchema, { email: "a@b.co", password: "x".repeat(129) }).mensaje).toBe("Credenciales inválidas")
  })
})

describe("Validador de restablecimiento de contraseña", () => {
  const ok = () => ({ token: "abc", password: "Abcdef1!", confirmPassword: "Abcdef1!" })

  test("acepta datos válidos", () => {
    expect(validar(resetPasswordSchema, ok()).mensaje).toBeUndefined()
  })

  test("exige token", () => {
    const { token, ...sinToken } = ok()
    expect(validar(resetPasswordSchema, sinToken).mensaje).toMatch(/requeridos/)
  })

  test("rechaza confirmación distinta", () => {
    expect(validar(resetPasswordSchema, { ...ok(), confirmPassword: "Otra1234!" }).mensaje).toBe("Las contraseñas no coinciden.")
  })

  test("rechaza contraseña débil", () => {
    const r = validar(resetPasswordSchema, { ...ok(), password: "abc", confirmPassword: "abc" })
    expect(r.mensaje).toMatch(/contraseña/i)
  })
})

describe("Validador de registro público", () => {
  test("ignora rol y estado enviados por el cliente", () => {
    const { value, mensaje } = validar(registroSchema, {
      nombre: "María", apellido: "Núñez", email: "Maria@Gmail.com", celular: "3001234567",
      password: "Abcdef1!", confirmPassword: "Abcdef1!", rol: ID, estado: true,
    })
    expect(mensaje).toBeUndefined()
    expect(value.rol).toBeUndefined()
    expect(value.estado).toBeUndefined()
    expect(value.email).toBe("maria@gmail.com")
  })

  test("rechaza celular que empieza por 0", () => {
    const r = validar(registroSchema, {
      nombre: "María", apellido: "Núñez", email: "m@gmail.com", celular: "0001234567",
      password: "Abcdef1!", confirmPassword: "Abcdef1!",
    })
    expect(r.mensaje).toMatch(/celular/)
  })
})

describe("Validador de usuarios (administración)", () => {
  const valido = () => ({
    nombre: "Laura", apellido: "Gómez", email: "laura.gomez@gmail.com", celular: "3101234567",
    password: "Abcdef1!", confirmPassword: "Abcdef1!", rol: ID, estado: true,
  })

  test("acepta un usuario completo con uno o varios roles", () => {
    expect(usuarioSchema.validate(valido()).error).toBeUndefined()
    expect(usuarioSchema.validate({ ...valido(), rol: [ID, ID] }).error).toBeUndefined()
  })

  test.each([
    ["dominio de correo no permitido", { email: "laura.gomez@dominio-raro.com" }],
    ["celular con dígitos repetidos", { celular: "3333333333" }],
    ["celular de 9 dígitos", { celular: "310123456" }],
    ["nombre con números", { nombre: "Lau1ra" }],
    ["rol con ID inválido", { rol: "no-es-id" }],
    ["rol en arreglo con ID inválido", { rol: [ID, "xx"] }],
    ["confirmación distinta", { confirmPassword: "Otra1234!" }],
    ["campo desconocido", { admin: true }],
  ])("rechaza %s", (_n, cambio) => {
    expect(usuarioSchema.validate({ ...valido(), ...cambio }).error).toBeDefined()
  })

  test("al actualizar no exige los campos principales pero sigue validando los enviados", () => {
    expect(usuarioUpdateSchema.validate({}).error).toBeUndefined()
    expect(usuarioUpdateSchema.validate({ estado: false }).error).toBeUndefined()
    expect(usuarioUpdateSchema.validate({ celular: "0000" }).error).toBeDefined()
  })
})
