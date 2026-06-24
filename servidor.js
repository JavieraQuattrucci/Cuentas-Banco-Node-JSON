/*import http from 'http';
'use strict';

const server = http.createServer((req,res) => {
    console.log('solicitus recibida');
    res.writeHead(200,{'Content-Type':'text/html'});
    res.write('<h1>hola mundoo</h1>');
    res.end();
});
server.listen(3000); */

/*Puedo usar el modulo http de node.js que está arriba 
    para crear un servidor web, pero es menos
    eficiente que el módulo express.*/


import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs/promises';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3006;
const DB_PATH = path.join(__dirname, 'bd', 'clientes.json');

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// CORS: permite que el frontend (browser) acceda a esta API
// aunque estén en orígenes distintos
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  // Para peticiones OPTIONS (preflight de CORS) respondemos 204 y listo
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

async function leerDB() {
  const raw = await fs.readFile(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

async function escribirDB(data) {
  await fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function generarNumeroRUT(clienteId) {
  return `RUT-${String(clienteId).padStart(5, '0')}`;
}

function formatearPeso(numero) {
  return `$${Number(numero).toLocaleString('es-CL')}`;
}

function generarNumeroAHR(ahorroId) {
  return `AHR-${String(ahorroId).padStart(5, '0')}`;
}


// ── GET /clientes ────────────────────────────────────────────
/**
 * Devuelve la lista completa de clientes con todas sus cuentas.
 * Útil para el panel principal del ejecutivo bancario.
 *
 * Respuesta 200: array de clientes (puede estar vacío [])
 */
app.get('/clientes', async (req, res) => {
  try {
    const db = await leerDB();

    // Devolvemos el arreglo de clientes tal cual está en el JSON
    res.status(200).json({
      ok: true,
      total: db.clientes.length,
      clientes: db.clientes
    });
  } catch (error) {
    console.error('Error al leer clientes:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});

// ── GET /clientes/con-rut ────────────────────────────────────
app.get('/clientes/con-rut', async (req, res) => {
  try {
    const db = await leerDB();

    // Filtramos: solo clientes cuya cuentaRUT existe y tiene número de cuenta
    const conRUT = db.clientes.filter(
      (c) => c.cuentaRUT && c.cuentaRUT.numero
    );

    res.status(200).json({
      ok: true,
      total: conRUT.length,
      clientes: conRUT
    });
  } catch (error) {
    console.error('Error en /clientes/con-rut:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});

// ── GET /clientes/:id ────────────────────────────────────────

app.get('/clientes/:id', async (req, res) => {
  try {
    const db = await leerDB();

    // Convertimos el parámetro de ruta (string) a número entero
    const id = parseInt(req.params.id, 10);

    // Buscamos el cliente por ID con .find()
    const cliente = db.clientes.find((c) => c.id === id);

    if (!cliente) {
      return res.status(404).json({
        ok: false,
        mensaje: `No se encontró ningún cliente con id ${id}`
      });
    }

    res.status(200).json({ ok: true, cliente });
  } catch (error) {
    console.error('Error al buscar cliente:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});
// ── POST /clientes ───────────────────────────────────────────
app.post('/clientes', async (req, res) => {
  try {
    const { nombre, rut, saldoRUT = 0, saldoAhorro = 0 } = req.body;

    // Validación: campos obligatorios
    if (!nombre || !rut) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Los campos "nombre" y "rut" son obligatorios'
      });
    }

    const db = await leerDB();

    // Validación: RUT único — cada cliente puede tener MÁXIMO 1 cuenta RUT
    const rutExistente = db.clientes.find((c) => c.rut === rut);
    if (rutExistente) {
      return res.status(400).json({
        ok: false,
        mensaje: `El RUT ${rut} ya está registrado para el cliente "${rutExistente.nombre}"`
      });
    }

    // Incrementamos los contadores globales del archivo JSON
    db.contadores.clienteId += 1;
    db.contadores.ahorroId  += 1;

    const nuevoClienteId = db.contadores.clienteId;
    const nuevoAhorroId  = db.contadores.ahorroId;

    // Construimos el nuevo objeto cliente siguiendo la estructura del JSON
    const nuevoCliente = {
      id: nuevoClienteId,
      nombre: nombre.trim(),
      rut: rut.trim(),
      // Regla de negocio: todo cliente DEBE tener una cuentaRUT
      cuentaRUT: {
        numero: generarNumeroRUT(nuevoClienteId),
        saldo: Number(saldoRUT)
      },
      // Regla de negocio: todo cliente DEBE tener al menos 1 cuentaAhorro
      cuentasAhorro: [
        {
          id: 1, // id LOCAL dentro del cliente (1, 2, 3…)
          numero: generarNumeroAHR(nuevoAhorroId),
          saldo: Number(saldoAhorro)
        }
      ]
    };

    db.clientes.push(nuevoCliente);
    await escribirDB(db);

    console.log(
      `[POST /clientes] Creado: ${nuevoCliente.nombre} | ` +
      `CuentaRUT: ${nuevoCliente.cuentaRUT.numero} (${formatearPeso(saldoRUT)}) | ` +
      `Ahorro: ${nuevoCliente.cuentasAhorro[0].numero} (${formatearPeso(saldoAhorro)})`
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Cliente creado exitosamente',
      cliente: nuevoCliente
    });
  } catch (error) {
    console.error('Error al crear cliente:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});

// ── POST /clientes/:id/ahorro ────────────────────────────────
/* Agrega una nueva cuentaAhorro a un cliente existente.
 *
 * Regla: un cliente puede tener MÚLTIPLES cuentas de ahorro.
 * El id LOCAL de la nueva cuenta es el siguiente en la lista del cliente.
 * El número de cuenta usa el contador GLOBAL de ahorroId para unicidad.
 *
 * Body esperado (JSON):
 *   { "saldo": 50000 }
 *
 * Respuesta 201: la nueva cuentaAhorro creada
 * Respuesta 404: si el cliente no existe
 */
app.post('/clientes/:id/ahorro', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { saldo = 0 } = req.body;

    const db = await leerDB();

    // Buscamos el índice del cliente (necesitamos el índice para modificar el array)
    const idx = db.clientes.findIndex((c) => c.id === id);

    if (idx === -1) {
      return res.status(404).json({
        ok: false,
        mensaje: `No se encontró ningún cliente con id ${id}`
      });
    }

    const cliente = db.clientes[idx];

    // Incrementamos el contador global de ahorros (número de cuenta único)
    db.contadores.ahorroId += 1;
    const nuevoAhorroId = db.contadores.ahorroId;

    // El id LOCAL es la siguiente posición en la lista de ahorros del cliente
    const idLocal = cliente.cuentasAhorro.length + 1;

    const nuevaCuenta = {
      id: idLocal,
      numero: generarNumeroAHR(nuevoAhorroId),
      saldo: Number(saldo)
    };

    cliente.cuentasAhorro.push(nuevaCuenta);
    await escribirDB(db);

    console.log(
      `[POST /clientes/${id}/ahorro] Nueva cuenta: ${nuevaCuenta.numero} ` +
      `(${formatearPeso(saldo)}) para ${cliente.nombre}`
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Cuenta de ahorro agregada exitosamente',
      clienteId: id,
      cuentaAhorro: nuevaCuenta
    });
  } catch (error) {
    console.error('Error al agregar cuenta ahorro:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});
// ── DELETE /clientes/:id ─────────────────────────────────────

/* Respuesta 200: confirmación con el cliente eliminado
 * Respuesta 404: si el cliente no existe
 */
app.delete('/clientes/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const db = await leerDB();

    const idx = db.clientes.findIndex((c) => c.id === id);

    if (idx === -1) {
      return res.status(404).json({
        ok: false,
        mensaje: `No se encontró ningún cliente con id ${id}`
      });
    }

    // Guardamos referencia al cliente antes de eliminarlo (para la respuesta)
    const clienteEliminado = db.clientes[idx];

    // .splice(idx, 1) elimina 1 elemento en la posición idx del arreglo
    db.clientes.splice(idx, 1);
    await escribirDB(db);

    console.log(`[DELETE /clientes/${id}] Eliminado: ${clienteEliminado.nombre}`);

    res.status(200).json({
      ok: true,
      mensaje: `Cliente "${clienteEliminado.nombre}" eliminado exitosamente`,
      clienteEliminado
    });
  } catch (error) {
    console.error('Error al eliminar cliente:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});
// ── DELETE /clientes/:id/rut ─────────────────────────────────
 /* Intenta eliminar la cuentaRUT de un cliente.
 *
 * Regla de negocio CRÍTICA:
 *   "No puede existir un cliente sin cuentaRUT"
 *   → Si el cliente solo tiene su cuentaRUT, no se puede eliminar.
 *     Se responde 400 con mensaje explicativo.
*/
app.delete('/clientes/:id/rut', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const db = await leerDB();

    const idx = db.clientes.findIndex((c) => c.id === id);

    if (idx === -1) {
      return res.status(404).json({
        ok: false,
        mensaje: `No se encontró ningún cliente con id ${id}`
      });
    }

    const cliente = db.clientes[idx];

    // Regla de negocio: un cliente siempre debe tener cuentaRUT
    // En este modelo la cuentaRUT es la única cuenta de tipo RUT que existe,
    // por lo que eliminarla violaría la integridad del modelo de datos.
    if (cliente.cuentaRUT) {
      return res.status(400).json({
        ok: false,
        mensaje: `No se puede eliminar: el cliente "${cliente.nombre}" quedaría sin cuentaRUT`
      });
    }

    // Este bloque solo se alcanzaría si cuentaRUT fuera null/undefined
    // (situación que no debería ocurrir según las reglas de negocio)
    const cuentaEliminada = cliente.cuentaRUT;
    cliente.cuentaRUT = null;
    await escribirDB(db);

    res.status(200).json({
      ok: true,
      mensaje: 'CuentaRUT eliminada',
      cuentaEliminada
    });
  } catch (error) {
    console.error('Error al eliminar cuentaRUT:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});

// ── DELETE /clientes/:id/ahorro/:ahorroId ───────────────────
 /* Regla de negocio CRÍTICA:
 *   "No puede existir un cliente sin al menos 1 cuentaAhorro"
 *   → Si el cliente solo tiene 1 cuenta de ahorro, no se puede eliminar.
 *     Se responde 400 con mensaje explicativo.*/
app.delete('/clientes/:id/ahorro/:ahorroId', async (req, res) => {
  try {
    const id       = parseInt(req.params.id, 10);
    const ahorroId = parseInt(req.params.ahorroId, 10);

    const db = await leerDB();

    const idxCliente = db.clientes.findIndex((c) => c.id === id);

    if (idxCliente === -1) {
      return res.status(404).json({
        ok: false,
        mensaje: `No se encontró ningún cliente con id ${id}`
      });
    }

    const cliente = db.clientes[idxCliente];

    // Regla de negocio: el cliente debe mantener al menos 1 cuentaAhorro
    if (cliente.cuentasAhorro.length <= 1) {
      return res.status(400).json({
        ok: false,
        mensaje: `No se puede eliminar: "${cliente.nombre}" quedaría sin ninguna cuenta de ahorro`
      });
    }

    // Buscamos la cuenta de ahorro por su id LOCAL dentro del cliente
    const idxAhorro = cliente.cuentasAhorro.findIndex((a) => a.id === ahorroId);

    if (idxAhorro === -1) {
      return res.status(404).json({
        ok: false,
        mensaje: `No se encontró cuenta de ahorro con id ${ahorroId} para el cliente ${id}`
      });
    }

    const cuentaEliminada = cliente.cuentasAhorro[idxAhorro];

    // Eliminamos la cuenta del arreglo
    cliente.cuentasAhorro.splice(idxAhorro, 1);

    await escribirDB(db);

    console.log(
      `[DELETE /clientes/${id}/ahorro/${ahorroId}] ` +
      `Eliminada cuenta ${cuentaEliminada.numero} de ${cliente.nombre}`
    );

    res.status(200).json({
      ok: true,
      mensaje: `Cuenta de ahorro ${cuentaEliminada.numero} eliminada exitosamente`,
      cuentaEliminada
    });
  } catch (error) {
    console.error('Error al eliminar cuenta ahorro:', error.message);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
  }
});

// ── Ruta raíz — sirve el frontend ───────────────────────────
/**
 * GET / → entrega el archivo index.html al navegador.
 * express.static() ya lo maneja, pero agregamos una ruta explícita
 * como respaldo por si el middleware no lo resuelve.
 */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ── 404 para rutas no definidas ──────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    ok: false,
    mensaje: `Ruta no encontrada: ${req.method} ${req.url}`
  });
});

// ── Iniciar el servidor ──────────────────────────────────────
app.listen(PORT, () => {
  console.log('╔══════════════════════════════════════════╗');
  console.log('║   BancoEstado — Sistema de Cuentas       ║');
  console.log(`║   Servidor en http://localhost:${PORT}       ║`);
  console.log('║   Base de datos: data/clientes.json      ║');
  console.log('╚══════════════════════════════════════════╝');
});


app.listen(PORT,() => {
    console.log(`servidor escuchando en el puerto ${PORT}`);
});

