// helpers/correo: enviarCorreo nunca lanza, omite destinos inválidos y respeta el modo de pruebas
const { transporter, enviarCorreo, correoConfigurado } = require("../helpers/correo")

const datos = { para: "clienta@gmail.com", asunto: "Cita confirmada", html: "<p>Hola</p>", texto: "Hola" }

describe("enviarCorreo", () => {
  const entorno = { ...process.env }
  let envio

  beforeEach(() => {
    // Simula un servidor configurado fuera del modo de pruebas
    process.env.NODE_ENV = "production"
    process.env.EMAIL_USER = "salon@gmail.com"
    process.env.EMAIL_PASSWORD = "clave"
    envio = jest.spyOn(transporter, "sendMail").mockResolvedValue({})
    jest.spyOn(console, "error").mockImplementation(() => {})
  })

  afterEach(() => {
    process.env = { ...entorno }
    jest.restoreAllMocks()
  })

  test("en NODE_ENV=test nunca sale un correo real", async () => {
    process.env.NODE_ENV = "test"
    expect(correoConfigurado()).toBe(false)
    expect(await enviarCorreo(datos)).toBe(false)
    expect(envio).not.toHaveBeenCalled()
  })

  test("sin usuario o clave del correo se omite el envío", async () => {
    delete process.env.EMAIL_PASSWORD
    expect(await enviarCorreo(datos)).toBe(false)
    expect(envio).not.toHaveBeenCalled()
  })

  test("un destino inválido o ficticio no se envía", async () => {
    for (const para of ["", "sin-arroba", undefined, "alguien@example.com", "a@sitio.test"]) {
      expect(await enviarCorreo({ ...datos, para })).toBe(false)
    }
    expect(envio).not.toHaveBeenCalled()
  })

  test("envía con el destino recortado y devuelve true", async () => {
    expect(await enviarCorreo({ ...datos, para: "  clienta@gmail.com " })).toBe(true)
    expect(envio).toHaveBeenCalledWith(
      expect.objectContaining({ to: "clienta@gmail.com", subject: "Cita confirmada", html: "<p>Hola</p>", text: "Hola" }),
    )
  })

  test("si el servidor falla devuelve false sin lanzar", async () => {
    envio.mockRejectedValue(new Error("SMTP caído"))
    await expect(enviarCorreo(datos)).resolves.toBe(false)
    expect(console.error).toHaveBeenCalled()
  })
})
