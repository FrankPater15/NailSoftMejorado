const Cita = require('../modules/cita');
const Cliente = require('../modules/cliente');
const Empleado = require('../modules/empleado');
const Servicio = require('../modules/servicio'); // Importar el modelo de servicio
const { esRolCliente, obtenerClienteActual, mismoId } = require('../helpers/clienteActual');
const { errorHorarioCliente } = require('../helpers/horario');
const { enviarConfirmacion, enviarCancelacion } = require('../helpers/avisosCita');

const esId = (valor) => typeof valor === 'string' && /^[0-9a-fA-F]{24}$/.test(valor);

// Estados que un cliente puede asignar al agendar
const ESTADOS_INICIALES_CLIENTE = ['Pendiente', 'Confirmada'];

// Para un cliente devuelve su perfil, o responde 403 si no tiene uno.
// Para el personal devuelve undefined (sin restricción).
const clienteRestringido = async (req, res) => {
    if (!esRolCliente(req)) return undefined;
    const cliente = await obtenerClienteActual(req);
    if (!cliente) {
        res.status(403).json({ message: 'Tu cuenta no tiene un perfil de cliente asociado' });
        return null;
    }
    return cliente;
};

const crearCita = async (req, res) => {
    try {
        const {
            nombreempleado,
            fechacita,
            horacita,
            duracionTotal,
            montototal,
            servicios
        } = req.body;
        let { nombrecliente, estadocita } = req.body;

        // Un cliente solo puede agendar a su nombre y en estado inicial
        const clientePropio = await clienteRestringido(req, res);
        if (clientePropio === null) return;
        if (clientePropio) {
            nombrecliente = clientePropio._id;
            if (!ESTADOS_INICIALES_CLIENTE.includes(estadocita)) {
                estadocita = undefined;
            }
            // Un cliente no puede agendar en el pasado, en días cerrados ni fuera de horario
            const errorHorario = errorHorarioCliente({ fechacita, horacita, duracionTotal });
            if (errorHorario) {
                return res.status(400).json({ message: errorHorario });
            }
        }

        // Identificadores con tipo o formato incorrecto: 400 en lugar de un error 500 de Mongoose
        if (!esId(nombreempleado)) {
            return res.status(400).json({ message: 'El identificador del empleado no es válido' });
        }
        if (!clientePropio && !esId(nombrecliente)) { // el id del cliente autenticado ya viene de la base
            return res.status(400).json({ message: 'El identificador del cliente no es válido' });
        }
        if (!Array.isArray(servicios) || servicios.length === 0) {
            return res.status(400).json({ message: 'Debe proporcionar al menos un servicio' });
        }
        if (!servicios.every((s) => esId(s) || s && typeof s === 'object' && (s.servicio === undefined || esId(s.servicio)))) {
            return res.status(400).json({ message: 'El identificador de un servicio no es válido' });
        }

        // Verificar que el empleado y cliente existen
        const empleado = await Empleado.findById(nombreempleado);
        const cliente = await Cliente.findById(nombrecliente);

        if (!empleado || !cliente) {
            return res.status(400).json({ message: 'Empleado o cliente no encontrados' });
        }

        // Crear fecha y hora combinadas
        // const fechaHoraCompleta = new Date(`${fechacita}T${horacita}`);

        // Crear una nueva instancia de Cita
        const nuevaCita = new Cita({
            nombreempleado,
            nombrecliente,
            fechacita,
            horacita,
            duracionTotal,
            montototal,
            estadocita: estadocita || 'Confirmada',
            servicios
        });

        // Guardar la cita en la base de datos
        await nuevaCita.save();
        res.status(201).json({ 
            message: 'Cita creada con éxito', 
            cita: nuevaCita 
        });

        // Confirmación por correo al cliente (no retrasa ni afecta la respuesta)
        enviarConfirmacion(nuevaCita, cliente, empleado);
    } catch (error) {
        console.error('Error al crear la cita:', error);
        res.status(500).json({ 
            message: 'Error al crear la cita', 
            error: error.message 
        });
    }
};

// Obtener todas las citas
const obtenerCitas = async (req, res) => {
    try {
        // Un cliente solo ve sus propias citas
        const clientePropio = await clienteRestringido(req, res);
        if (clientePropio === null) return;
        const filtro = clientePropio ? { nombrecliente: clientePropio._id } : {};

        const citas = await Cita.find(filtro)
            .populate('nombreempleado', 'nombreempleado') // Puedes incluir más campos si es necesario
            .populate('nombrecliente', 'nombrecliente apellidocliente celularcliente')
            .populate('servicios', 'nombreServicio precio'); // Asegúrate de que los campos existan en el modelo Servicio
        res.json({ citas });
    } catch (error) {
        res.status(500).json({ message: 'Error al obtener citas', error });
    }
};

// Obtener una cita por ID
const obtenerCitaPorId = async (req, res) => {
    try {
        const { id } = req.params;
        const cita = await Cita.findById(id)
            .populate('nombreempleado', 'nombreempleado')
            .populate('nombrecliente', 'nombrecliente apellidocliente celularcliente')
            .populate('servicios', 'nombreServicio precio'); // Asegúrate de hacer populate para los servicios
        // A un cliente, las citas ajenas se le responden como inexistentes
        const clientePropio = await clienteRestringido(req, res);
        if (clientePropio === null) return;
        if (!cita || (clientePropio && !mismoId(cita.nombrecliente, clientePropio))) {
            return res.status(404).json({ message: 'Cita no encontrada' });
        }
        res.json({ cita });
    } catch (error) {
        res.status(500).json({ message: 'Error al obtener la cita', error });
    }
};

// Horarios ocupados de los empleados, sin datos de los clientes.
// Lo usa la página de agendar para mostrar la disponibilidad.
const obtenerOcupacion = async (req, res) => {
    try {
        const filtro = { estadocita: { $ne: 'Cancelada' } };
        if (req.query.empleado) filtro.nombreempleado = String(req.query.empleado);

        const citas = await Cita.find(filtro)
            .select('nombreempleado fechacita horacita duracionTotal estadocita')
            .lean();

        res.json({ citas });
    } catch (error) {
        console.error('Error al obtener la ocupación:', error);
        res.status(500).json({ message: 'Error al obtener la ocupación' });
    }
};

// Actualizar una cita por ID
const actualizarCita = async (req, res) => {
    try {
        const { id } = req.params;
        const { nombreempleado, nombrecliente, fechacita, montototal, estadocita, servicios } = req.body;

        const cita = await Cita.findByIdAndUpdate(id, {
            nombreempleado,
            nombrecliente,
            fechacita,
            montototal,
            estadocita,
            servicios // Incluir servicios en la actualización
        }, { new: true })
        .populate('nombreempleado', 'nombreempleado')
        .populate('nombrecliente', 'nombrecliente apellidocliente celularcliente')
        .populate('servicios', 'nombreServicio precio'); // Asegúrate de hacer populate para los servicios

        if (!cita) {
            return res.status(404).json({ message: 'Cita no encontrada' });
        }
        res.json({ message: 'Cita actualizada con éxito', cita });
    } catch (error) {
        res.status(500).json({ message: 'Error al actualizar la cita', error });
    }
};

const cancelarCita = async (req, res) => {
    try {
        const { id } = req.params;
        const { motivo } = req.body;

        // Validar que se proporcione un motivo de cancelación
        if (!motivo) {
            return res.status(400).json({ 
                message: 'Debe proporcionar un motivo de cancelación' 
            });
        }

        // Revisar la cita antes de cambiarla: dueño y estado
        const citaActual = await Cita.findById(id);
        const clientePropio = await clienteRestringido(req, res);
        if (clientePropio === null) return;
        if (!citaActual || (clientePropio && !mismoId(citaActual.nombrecliente, clientePropio))) {
            return res.status(404).json({ message: 'Cita no encontrada' });
        }
        if (citaActual.estadocita === 'Completada') {
            return res.status(400).json({ message: 'No se puede cancelar una cita ya completada' });
        }
        if (citaActual.estadocita === 'Cancelada') {
            return res.status(400).json({ message: 'La cita ya está cancelada' });
        }

        // Actualizar la cita, incluyendo motivo y fecha de cancelación
        const cita = await Cita.findByIdAndUpdate(
            id,
            {
                estadocita: 'Cancelada',
                motivo: motivo,
                fechacancelacion: new Date() // Fecha actual automáticamente
            },
            { new: true }
        )
        .populate('nombreempleado', 'nombreempleado')
        .populate('nombrecliente', 'nombrecliente apellidocliente celularcliente correocliente')
        .populate('servicios', 'nombreServicio precio');

        if (!cita) {
            return res.status(404).json({ message: 'Cita no encontrada' });
        }

        // Aviso por correo al cliente (no retrasa ni afecta la respuesta)
        enviarCancelacion(cita, cita.nombrecliente, cita.nombreempleado);

        res.json({
            message: 'Cita cancelada con éxito',
            cita: {
                ...cita._doc,
                motivo: motivo,
                fechacancelacion: new Date()
            }
        });
    } catch (error) {
        console.error('Error al cancelar la cita:', error);
        res.status(500).json({ 
            message: 'Error al cancelar la cita', 
            error: error.message 
        });
    }
};
// Eliminar una cita por ID
const eliminarCita = async (req, res) => {
    try {
        const { id } = req.params;
        const cita = await Cita.findByIdAndDelete(id);
        if (!cita) {
            return res.status(404).json({ message: 'Cita no encontrada' });
        }
        res.json({ message: 'Cita eliminada con éxito', cita });
    } catch (error) {
        res.status(500).json({ message: 'Error al eliminar la cita', error });
    }
};

// Verificar disponibilidad del empleado
const verificarDisponibilidad = async (req, res) => {
    try {
        
        const { nombreempleado, fecha, servicios } = req.body;
        
        // Validar que todos los campos requeridos estén presentes
        if (!nombreempleado || !fecha || !servicios || !Array.isArray(servicios)) {
            return res.status(400).json({ 
                message: 'Datos incompletos o inválidos',
                detalles: 'Se requiere nombreempleado, fecha y un array de servicios' 
            });
        }
        
        // Verificar que el empleado existe
        const empleado = await Empleado.findById(nombreempleado);
        if (!empleado) {
            return res.status(404).json({ 
                message: 'Empleado no encontrado',
                detalles: `No se encontró un empleado con ID: ${nombreempleado}` 
            });
        }
        
        // Obtener la duración total de los servicios
        const serviciosInfo = await Servicio.find({ '_id': { $in: servicios } });
        
        if (serviciosInfo.length === 0) {
            return res.status(404).json({ 
                message: 'Servicios no encontrados',
                detalles: 'No se encontraron los servicios especificados' 
            });
        }
        
        if (serviciosInfo.length !== servicios.length) {
            return res.status(400).json({ 
                message: 'Servicios inválidos',
                detalles: 'Uno o más IDs de servicios no existen en la base de datos' 
            });
        }
        
        const duracionTotal = serviciosInfo.reduce((total, servicio) => total + servicio.tiempo, 0);
        
        // Obtener las citas del empleado para esa fecha
        const fechaInicio = new Date(fecha);
        fechaInicio.setHours(0, 0, 0, 0);
        
        const fechaFin = new Date(fecha);
        fechaFin.setHours(23, 59, 59, 999);
        
        const citasEmpleado = await Cita.find({
            nombreempleado: nombreempleado,
            fechacita: { $gte: fechaInicio, $lte: fechaFin },
            estadocita: { $in: ['Confirmada', 'En Progreso'] }
        });
        
        
        // Generar horarios disponibles (de 9:00 a 19:00 cada 30 minutos)
        const horariosDisponibles = [];
        for (let hora = 9; hora < 19; hora++) {
            for (let minuto of [0, 30]) {
                const horaStr = `${hora.toString().padStart(2, '0')}:${minuto.toString().padStart(2, '0')}`;
                
                // Verificar si este horario está disponible
                const horaInicio = new Date(fecha);
                horaInicio.setHours(hora, minuto, 0, 0);
                
                const horaFin = new Date(fecha);
                const minutosFin = minuto + Math.floor(duracionTotal);
                const horaAdicional = Math.floor(minutosFin / 60);
                horaFin.setHours(hora + horaAdicional, minutosFin % 60, 0, 0);
                
                // Verificar si hay conflicto con otras citas
                let hayConflicto = false;
                
                for (const cita of citasEmpleado) {
                    const citaInicio = new Date(cita.fechacita);
                    const citaHora = citaInicio.getHours();
                    const citaMinuto = citaInicio.getMinutes();
                    
                    // Calcular la duración de la cita basada en sus servicios
                    let citaDuracion = 0;
                    if (cita.servicios && cita.servicios.length > 0) {
                        // Necesitamos obtener la información de los servicios
                        const citaServiciosInfo = await Servicio.find({ '_id': { $in: cita.servicios } });
                        citaDuracion = citaServiciosInfo.reduce((total, s) => total + s.tiempo, 0);
                    } else {
                        citaDuracion = 60; // 1 hora por defecto si no hay servicios
                    }
                    
                    const citaFin = new Date(citaInicio);
                    const citaMinutosFin = citaMinuto + Math.floor(citaDuracion);
                    const citaHoraAdicional = Math.floor(citaMinutosFin / 60);
                    citaFin.setHours(citaHora + citaHoraAdicional, citaMinutosFin % 60, 0, 0);
                    
                    // Verificar si hay solapamiento
                    if (
                        (horaInicio >= citaInicio && horaInicio < citaFin) ||
                        (horaFin > citaInicio && horaFin <= citaFin) ||
                        (horaInicio <= citaInicio && horaFin >= citaFin)
                    ) {
                        hayConflicto = true;
                        break;
                    }
                }
                
                if (!hayConflicto) {
                    horariosDisponibles.push({
                        hora: horaStr,
                        duracion: duracionTotal,
                        inicio: horaInicio,
                        fin: horaFin
                    });
                }
            }
        }
        
        
        res.json({ 
            horariosDisponibles,
            duracionTotal,
            servicios: serviciosInfo.map(s => ({
                id: s._id,
                nombreServicio: s.nombreServicio,
                precio: s.precio,
                tiempo: s.tiempo
            }))
        });
    } catch (error) {
        console.error('Error en verificarDisponibilidad:', error);
        res.status(500).json({ 
            message: 'Error al verificar disponibilidad', 
            error: error.message || 'Error desconocido',
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};


// Iniciar cita (cambiar a "En Progreso")

const iniciarCita = async (req, res) => {
    try {
        const { id } = req.params;
        
        const cita = await Cita.findById(id)
            .populate('nombreempleado', 'nombreempleado')
            .populate('nombrecliente', 'nombrecliente apellidocliente correocliente celularcliente');
            
        if (!cita) {
            return res.status(404).json({ message: 'Cita no encontrada' });
        }
        
        if (cita.estadocita !== 'Confirmada') {
            return res.status(400).json({ message: 'La cita debe estar confirmada para iniciarla' });
        }
        
        cita.estadocita = 'En Progreso';
        await cita.save();
        
        // Obtener el siguiente código de venta
        const contador = await Contador.findOneAndUpdate(
            { nombre: "venta" },
            { $inc: { secuencia: 1 } },
            { new: true, upsert: true }
        );
        const codigoVenta = `V${contador.secuencia.toString().padStart(4, "0")}`;
        
        // Crear una venta de servicio inicial con los servicios de la cita
        const ventaServicio = new VentaServicio({
            codigoVenta,
            cliente: cita.nombrecliente._id,
            cita: cita._id,
            empleado: cita.nombreempleado._id,
            servicios: cita.servicios,
            precioTotal: cita.montototal,
            estado: true
        });
        
        await ventaServicio.save();
        
        res.json({ 
            message: 'Cita iniciada con éxito', 
            cita,
            ventaServicio
        });
    } catch (error) {
        console.error('Error al iniciar la cita:', error);
        res.status(500).json({ 
            message: 'Error al iniciar la cita', 
            error: error.message 
        });
    }
};

// En controllers/cita.js
const obtenerCitasPorCliente = async (req, res) => {
    try {
      // Un cliente siempre consulta sus propias citas, sin importar el parámetro
      const clientePropio = await clienteRestringido(req, res);
      if (clientePropio === null) return;
      const clienteId = clientePropio ? String(clientePropio._id) : req.query.clienteId;

      if (!clienteId) {
        return res.status(400).json({ message: "ID de cliente no proporcionado" });
      }

      // Buscar citas donde el cliente coincida con el ID proporcionado
      // Primero intentar buscar por nombrecliente (si es un ID de cliente)
      let citas = await Cita.find({ nombrecliente: clienteId })
        .populate("nombreempleado")
        .populate("nombrecliente")
        .populate("servicios.servicio")
        .sort({ fechacita: 1 });
      
      // Si no hay resultados, intentar buscar por usuario (si es un ID de usuario)
      if (citas.length === 0) {
        // Primero intentar encontrar el cliente asociado al usuario
        const cliente = await Cliente.findOne({ usuario: clienteId });
        
        if (cliente) {
          citas = await Cita.find({ nombrecliente: cliente._id })
            .populate("nombreempleado")
            .populate("nombrecliente")
            .populate("servicios.servicio")
            .sort({ fechacita: 1 });
        }
      }
      

      
      res.status(200).json(citas);
    } catch (error) {
      console.error("Error al obtener citas del cliente:", error);
      res.status(500).json({ message: "Error al obtener las citas", error: error.message });
    }
  };

module.exports = {
    crearCita,
    cancelarCita,
    obtenerCitas,
    obtenerCitaPorId,
    actualizarCita,
    eliminarCita,
    verificarDisponibilidad,
    obtenerOcupacion,
    iniciarCita,
    obtenerCitasPorCliente
};