// Validaciones de proveedor: tildes y ñ válidas, tipos incorrectos rechazados sin lanzar errores
jest.mock("../modules/proveedor", () => jest.fn())

const {
  validarNombreProveedor,
  validarContacto,
  validarNumeroContacto,
  validarEstado,
} = require("../controllers/proveedor")

describe("validarNombreProveedor", () => {
  test("acepta tildes y ñ", () => {
    expect(validarNombreProveedor("Belleza Año Nuevo").valido).toBe(true)
  })
  test("rechaza símbolos", () => {
    expect(validarNombreProveedor("Uñas$$").valido).toBe(false)
  })
  test("rechaza valores que no son texto sin lanzar error", () => {
    expect(validarNombreProveedor(12345).valido).toBe(false)
    expect(validarNombreProveedor({}).mensaje).toMatch(/texto/)
  })
  test("rechaza vacío y longitud fuera de rango", () => {
    expect(validarNombreProveedor("").valido).toBe(false)
    expect(validarNombreProveedor("ab").valido).toBe(false)
    expect(validarNombreProveedor("a".repeat(21)).valido).toBe(false)
  })
})

describe("validarContacto", () => {
  test("acepta nombres con tildes", () => {
    expect(validarContacto("José Núñez").valido).toBe(true)
  })
  test("rechaza números y tipos incorrectos", () => {
    expect(validarContacto("Ana 3").valido).toBe(false)
    expect(validarContacto(["Ana"]).valido).toBe(false)
  })
})

describe("validarNumeroContacto", () => {
  test("acepta entre 8 y 12 dígitos", () => {
    expect(validarNumeroContacto("3001234567").valido).toBe(true)
  })
  test("rechaza números como tipo numérico, cortos o con letras", () => {
    expect(validarNumeroContacto(3001234567).valido).toBe(false)
    expect(validarNumeroContacto("1234567").valido).toBe(false)
    expect(validarNumeroContacto("30012a4567").valido).toBe(false)
  })
})

describe("validarEstado", () => {
  test("solo acepta booleanos", () => {
    expect(validarEstado(true).valido).toBe(true)
    expect(validarEstado(false).valido).toBe(true)
    expect(validarEstado("false").valido).toBe(false)
    expect(validarEstado(0).valido).toBe(false)
    expect(validarEstado(undefined).valido).toBe(false)
  })
})
