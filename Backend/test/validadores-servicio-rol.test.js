const { servicioSchema, servicioUpdateSchema } = require("../validators/servicio.validator")
const { rolSchema, rolUpdateSchema } = require("../validators/rol.validator")

const ID = "507f1f77bcf86cd799439011"

const servicioValido = () => ({
  nombreServicio: "Manicura Francesa",
  descripcion: "Esmaltado clásico con punta blanca",
  precio: 35000,
  tiempo: 60,
  tipoServicio: ID,
  tipoServicio2: [ID],
  imagenUrl: "https://res.cloudinary.com/demo/uno.jpg",
  estado: true,
})

const rolValido = () => ({ nombreRol: "Recepcion", permisoRol: [ID], estadoRol: true })

describe("Validador de servicios", () => {
  test("acepta un servicio completo, con tildes y ñ", () => {
    const { error } = servicioSchema.validate({ ...servicioValido(), nombreServicio: "Diseño Muñeca Único" })
    expect(error).toBeUndefined()
  })

  test.each([
    ["precio decimal", { precio: 10.5 }],
    ["precio cero", { precio: 0 }],
    ["precio sobre el máximo", { precio: 1000000 }],
    ["tiempo cero", { tiempo: 0 }],
    ["tiempo sobre el máximo", { tiempo: 1000 }],
    ["nombre solo números", { nombreServicio: "123456" }],
    ["nombre con letras repetidas", { nombreServicio: "Hooola mundo" }],
    ["nombre de cadena repetida", { nombreServicio: "abcabc" }],
    ["nombre demasiado corto", { nombreServicio: "Uña" }],
    ["imagen sin extensión válida", { imagenUrl: "https://sitio.com/foto.pdf" }],
    ["tipoServicio con ID inválido", { tipoServicio: "no-es-un-id" }],
    ["estado que no es booleano", { estado: "tal vez" }],
  ])("rechaza %s", (_nombre, cambio) => {
    const { error } = servicioSchema.validate({ ...servicioValido(), ...cambio })
    expect(error).toBeDefined()
  })

  test("rechaza si falta un campo obligatorio", () => {
    const { precio, ...sinPrecio } = servicioValido()
    expect(servicioSchema.validate(sinPrecio).error).toBeDefined()
  })

  test("la versión de actualización permite enviar solo algunos campos", () => {
    expect(servicioUpdateSchema.validate({ precio: 20000 }).error).toBeUndefined()
    expect(servicioUpdateSchema.validate({ precio: -5 }).error).toBeDefined()
  })
})

describe("Validador de roles", () => {
  test("acepta un rol válido, con un ID o con varios", () => {
    expect(rolSchema.validate(rolValido()).error).toBeUndefined()
    expect(rolSchema.validate({ ...rolValido(), permisoRol: ID }).error).toBeUndefined()
  })

  test.each([
    ["nombre demasiado corto", { nombreRol: "Ab" }],
    ["nombre demasiado largo", { nombreRol: "a".repeat(31) }],
    ["nombre con símbolos", { nombreRol: "Admin<script>" }],
    ["permiso con ID inválido", { permisoRol: ["123"] }],
    ["estado que no es booleano", { estadoRol: "si" }],
  ])("rechaza %s", (_nombre, cambio) => {
    expect(rolSchema.validate({ ...rolValido(), ...cambio }).error).toBeDefined()
  })

  test("rechaza si faltan permisos", () => {
    const { permisoRol, ...sinPermisos } = rolValido()
    expect(rolSchema.validate(sinPermisos).error).toBeDefined()
  })

  test("la versión de actualización permite enviar solo el estado", () => {
    expect(rolUpdateSchema.validate({ estadoRol: false }).error).toBeUndefined()
  })
})
