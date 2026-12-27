const mongoose = require("mongoose")

// Parámetros de ruta que son siempre identificadores de MongoDB
const PARAMETROS_ID = ["id", "citaId"]

// Rechaza con 400 un identificador mal formado antes de llegar al controlador,
// en lugar de dejar que Mongoose lance un CastError y se responda 500.
const validarId = (req, res, next, valor) => {
  if (typeof valor !== "string" || !/^[0-9a-fA-F]{24}$/.test(valor) || !mongoose.Types.ObjectId.isValid(valor)) {
    return res.status(400).json({ message: "El identificador indicado no es válido." })
  }
  return next()
}

// Aplica la validación a todos los parámetros de identificador del router
const protegerIds = (router) => {
  PARAMETROS_ID.forEach((nombre) => router.param(nombre, validarId))
  return router
}

module.exports = { validarId, protegerIds, PARAMETROS_ID }
