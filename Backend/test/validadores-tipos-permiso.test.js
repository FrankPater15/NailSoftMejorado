const { tipoDescuentoSchema, tipoDescuentoUpdateSchema } = require("../validators/tipodescuento.validator")
const { permisoSchema, permisopdateSchema } = require("../validators/permiso.validator")

// tiposervicio.validator importa un modelo de Mongoose; se evita cargar la base de datos en las pruebas.
jest.mock("../modules/tiposerv", () => ({}))
const { tipoServicioSchema, tipoServicioUpdateSchema } = require("../validators/tiposervicio.validator")

describe("Validador de tipos de descuento", () => {
  const valido = () => ({ nombreTs: "Cliente Frecuente", activo: true, descuento: 15, esPromocional: false })

  test("acepta un tipo completo", () => {
    expect(tipoDescuentoSchema.validate(valido()).error).toBeUndefined()
  })

  test("aplica los valores por defecto de descuento y esPromocional", () => {
    const { value, error } = tipoDescuentoSchema.validate({ nombreTs: "Navidad", activo: true })
    expect(error).toBeUndefined()
    expect(value.descuento).toBe(0)
    expect(value.esPromocional).toBe(false)
  })

  test.each([
    ["descuento negativo", { descuento: -1 }],
    ["descuento sobre 100", { descuento: 101 }],
    ["descuento decimal", { descuento: 10.5 }],
    ["nombre solo números", { nombreTs: "12345" }],
    ["nombre con letras repetidas", { nombreTs: "Gooool" }],
    ["nombre de cadena repetida", { nombreTs: "abcabc" }],
    ["nombre demasiado corto", { nombreTs: "ab" }],
    ["activo que no es booleano", { activo: "quizá" }],
  ])("rechaza %s", (_n, cambio) => {
    expect(tipoDescuentoSchema.validate({ ...valido(), ...cambio }).error).toBeDefined()
  })

  test("exige nombre y activo al crear, pero no al actualizar", () => {
    expect(tipoDescuentoSchema.validate({ descuento: 5 }).error).toBeDefined()
    expect(tipoDescuentoUpdateSchema.validate({ descuento: 5 }).error).toBeUndefined()
    expect(tipoDescuentoUpdateSchema.validate({ descuento: 500 }).error).toBeDefined()
  })
})

describe("Validador de tipos de servicio", () => {
  test("acepta un tipo con tildes y ñ", () => {
    expect(tipoServicioSchema.validate({ nombreTipoServicio: "Diseño Añejo", activo: true }).error).toBeUndefined()
  })

  test.each([
    ["nombre solo números", { nombreTipoServicio: "99999" }],
    ["nombre con letras repetidas", { nombreTipoServicio: "Uñasss" }],
    ["nombre de cadena repetida", { nombreTipoServicio: "holaholahola" }],
    ["nombre con símbolos", { nombreTipoServicio: "Uñas #1" }],
    ["activo ausente", { activo: undefined }],
  ])("rechaza %s", (_n, cambio) => {
    const { error } = tipoServicioSchema.validate({ nombreTipoServicio: "Manicura", activo: true, ...cambio })
    expect(error).toBeDefined()
  })

  test("la actualización parcial acepta solo uno de los campos", () => {
    expect(tipoServicioUpdateSchema.validate({ activo: false }).error).toBeUndefined()
    expect(tipoServicioUpdateSchema.validate({ nombreTipoServicio: "x" }).error).toBeDefined()
  })
})

describe("Validador de permisos", () => {
  const valido = () => ({
    nombrePermiso: "Ver citas",
    descripcion: "Permite consultar las citas",
    activo: true,
    categoria: "citas",
    nivel: "read",
  })

  test("acepta un permiso completo", () => {
    expect(permisoSchema.validate(valido()).error).toBeUndefined()
  })

  test.each([
    ["nombre con símbolos", { nombrePermiso: "Ver-citas!" }],
    ["nombre demasiado corto", { nombrePermiso: "Ver" }],
    ["nombre demasiado largo", { nombrePermiso: "a".repeat(31) }],
    ["descripción demasiado corta", { descripcion: "Corta" }],
    ["descripción demasiado larga", { descripcion: "a".repeat(81) }],
    ["nivel desconocido", { nivel: "admin" }],
    ["categoría ausente", { categoria: undefined }],
  ])("rechaza %s", (_n, cambio) => {
    expect(permisoSchema.validate({ ...valido(), ...cambio }).error).toBeDefined()
  })

  test("la actualización parcial no exige todos los campos pero valida los enviados", () => {
    expect(permisopdateSchema.validate({ activo: false }).error).toBeUndefined()
    expect(permisopdateSchema.validate({ nivel: "admin" }).error).toBeDefined()
  })
})
