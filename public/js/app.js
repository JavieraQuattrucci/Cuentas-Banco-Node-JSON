// Base URL de la API. Como el frontend es servido por el mismo servidor,
    // usamos una ruta relativa o la URL completa con el puerto.
    const API = 'http://localhost:3006';

    // Almacena la lista de clientes cargada para uso interno del frontend
    let clientesCache = [];

    // ── Utilidades ─────────────────────────────────────────────

    /**
     * formatPeso(numero)
     * Formatea un número como pesos chilenos: $1.500.000
     */
    function formatPeso(numero) {
      return `$${Number(numero).toLocaleString('es-CL')}`;
    }

    /**
     * inicialMayuscula(nombre)
     * Devuelve la primera letra del nombre (para el avatar).
     */
    function inicialMayuscula(nombre) {
      return nombre ? nombre.charAt(0).toUpperCase() : '?';
    }

    /**
     * mostrarMensaje(containerId, texto, tipo)
     * Muestra un mensaje de alerta en el contenedor indicado.
     * tipo: 'success' | 'error' | 'info'
     */
    function mostrarMensaje(containerId, texto, tipo = 'info') {
      const iconos = { success: '✅', error: '❌', info: 'ℹ️' };
      const el = document.getElementById(containerId);
      if (!el) return;
      el.innerHTML = `
        <div class="alert alert-${tipo}">
          <span>${iconos[tipo]}</span>
          <span>${texto}</span>
        </div>
      `;
      // Auto-desaparece a los 5 segundos
      setTimeout(() => { el.innerHTML = ''; }, 5000);
    }

    // ── Cargar todos los clientes (GET /clientes) ───────────────

    /**
     * cargarClientes()
     * Hace GET /clientes y renderiza las tarjetas en #lista-clientes.
     */
    async function cargarClientes() {
      const contenedor = document.getElementById('lista-clientes');
      contenedor.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon"><span class="spinner"></span></div>
          <p>Cargando clientes…</p>
        </div>
      `;

      try {
        const res  = await fetch(`${API}/clientes`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.mensaje || 'Error al cargar clientes');

        clientesCache = data.clientes;
        actualizarSelectClientes();
        renderClientes(data.clientes);

      } catch (err) {
        mostrarMensaje('mensaje-global', err.message, 'error');
        contenedor.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">❌</div>
            <p>${err.message}</p>
          </div>
        `;
      }
    }

    /**
     * actualizarStats(clientes)
     * Actualiza los contadores de la barra de estadísticas.
     */
    function actualizarStats(clientes) {
      const strip = document.getElementById('stats-strip');
      strip.style.display = 'grid';
      document.getElementById('stat-clientes').textContent = clientes.length;
      document.getElementById('stat-rut').textContent = clientes.filter(c => c.cuentaRUT).length;
      document.getElementById('stat-ahorro').textContent =
        clientes.reduce((acc, c) => acc + (c.cuentasAhorro?.length || 0), 0);
    }

    /**
     * renderClientes(clientes)
     * Genera el HTML de las tarjetas de clientes y las inserta en el DOM.
     */
    function renderClientes(clientes) {
      const contenedor = document.getElementById('lista-clientes');

      if (!clientes || clientes.length === 0) {
        contenedor.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">📂</div>
            <p>No hay clientes registrados aún.</p>
          </div>
        `;
        return;
      }

      contenedor.innerHTML = clientes.map(c => `
        <div class="cliente-card" id="card-cliente-${c.id}">

          <!-- Encabezado de tarjeta -->
          <div class="cliente-card-header">
            <div class="cliente-info">
              <h3>${c.nombre}</h3>
            </div>
            <div class="cliente-id-badge">ID: ${c.id}</div>
          </div>
           <div class="rut-badge kode-mono-bold">${c.rut}</div>

          <!-- Cuerpo de tarjeta -->
          <div class="cliente-card-body">

            <!-- Cuenta RUT -->
            <div class="cuenta-rut-box">
              <div class="cuenta-rut-label">🔷 Cuenta RUT</div>
              <div class="cuenta-numero">${c.cuentaRUT?.numero || 'Sin cuenta RUT'}</div>
              <div class="cuenta-saldo">${formatPeso(c.cuentaRUT?.saldo ?? 0)}</div>
            </div>

            <!-- Cuentas de Ahorro -->
            <div class="cuentas-ahorro-title">
              Cuentas de Ahorro
              <span style="background:rgba(78,205,196,0.15);color:var(--accent2);padding:1px 8px;border-radius:12px;font-size:0.7rem">
                ${c.cuentasAhorro?.length || 0}
              </span>
            </div>
            ${(c.cuentasAhorro || []).map(a => `
              <div class="ahorro-item">
                <div class="ahorro-data">
                  <div class="ahorro-numero">${a.numero}</div>
                  <div class="ahorro-saldo">${formatPeso(a.saldo)}</div>
                </div>
                <button class="btn btn-danger btn-sm"
                  onclick="eliminarAhorro(${c.id}, ${a.id})"
                  title="Eliminar cuenta ahorro ${a.numero}">
                  <i class="bi bi-x-circle"></i>
                </button>
              </div>
            `).join('')}

          </div><!-- /card-body -->

          <!-- Acciones -->
          <div class="cliente-card-footer">
            <button class="btn btn-danger btn-sm btn-card"
              onclick="eliminarCliente(${c.id})">
               Eliminar Cliente
            </button>
            <button class="btn btn-outline btn-sm btn-card"
              onclick="eliminarCuentaRUT(${c.id})">
               Eliminar CuentaRUT
            </button>
          </div>

        </div>
      `).join('');
    }

    // ── Crear cliente (POST /clientes) ──────────────────────────

    /**
     * crearCliente(event)
     * Lee el formulario, hace POST /clientes y recarga la lista.
     */
    async function crearCliente(event) {
      event.preventDefault();

      const nombre      = document.getElementById('nuevo-nombre').value.trim();
      const rut         = document.getElementById('nuevo-rut').value.trim();
      const saldoRUT    = Number(document.getElementById('nuevo-saldo-rut').value) || 0;
      const saldoAhorro = Number(document.getElementById('nuevo-saldo-ahorro').value) || 0;

      if (!nombre || !rut) {
        mostrarMensaje('msg-crear-cliente', 'Nombre y RUT son obligatorios.', 'error');
        return;
      }

      try {
        const res  = await fetch(`${API}/clientes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nombre, rut, saldoRUT, saldoAhorro })
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.mensaje || 'Error al crear cliente');

        mostrarMensaje(
          'msg-crear-cliente',
          `Cliente "${data.cliente.nombre}" creado con ${data.cliente.cuentaRUT.numero} y ${data.cliente.cuentasAhorro[0].numero}`,
          'success'
        );

        // Limpiar formulario
        event.target.reset();

        // Recargar la lista si ya está visible
        if (clientesCache.length > 0) cargarClientes();

      } catch (err) {
        mostrarMensaje('msg-crear-cliente', err.message, 'error');
      }
    }

    // ── Agregar cuenta ahorro (POST /clientes/:id/ahorro) ───────

    /**
     * actualizarSelectClientes()
     * Rellena el <select> con los clientes del cache.
     */
    function actualizarSelectClientes() {
      const sel = document.getElementById('select-cliente-ahorro');
      sel.innerHTML = '<option value="">— Selecciona un cliente —</option>' +
        clientesCache.map(c =>
          `<option value="${c.id}">${c.nombre} (RUT: ${c.rut})</option>`
        ).join('');
    }

    /**
     * agregarAhorro(event)
     * Lee el formulario, hace POST /clientes/:id/ahorro y recarga la lista.
     */
    async function agregarAhorro(event) {
      event.preventDefault();

      const clienteId = document.getElementById('select-cliente-ahorro').value;
      const saldo     = Number(document.getElementById('saldo-nueva-ahorro').value) || 0;

      if (!clienteId) {
        mostrarMensaje('msg-agregar-ahorro', 'Debes seleccionar un cliente.', 'error');
        return;
      }

      try {
        const res  = await fetch(`${API}/clientes/${clienteId}/ahorro`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ saldo })
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.mensaje || 'Error al agregar cuenta');

        mostrarMensaje(
          'msg-agregar-ahorro',
          `Cuenta ${data.cuentaAhorro.numero} agregada exitosamente (Saldo: ${formatPeso(saldo)})`,
          'success'
        );

        event.target.reset();
        if (clientesCache.length > 0) cargarClientes();

      } catch (err) {
        mostrarMensaje('msg-agregar-ahorro', err.message, 'error');
      }
    }

    // ── Eliminar cliente (DELETE /clientes/:id) ─────────────────

    /**
     * eliminarCliente(id)
     * Pide confirmación y hace DELETE /clientes/:id.
     */
    async function eliminarCliente(id) {
      const cliente = clientesCache.find(c => c.id === id);
      const nombre  = cliente ? cliente.nombre : `ID ${id}`;

      if (!confirm(`¿Eliminar al cliente "${nombre}" y TODAS sus cuentas?\n\nEsta acción no se puede deshacer.`)) return;

      try {
        const res  = await fetch(`${API}/clientes/${id}`, { method: 'DELETE' });
        const data = await res.json();

        if (!res.ok) throw new Error(data.mensaje || 'Error al eliminar cliente');

        mostrarMensaje('mensaje-global', `Cliente "${nombre}" eliminado correctamente.`, 'success');
        cargarClientes();

      } catch (err) {
        mostrarMensaje('mensaje-global', err.message, 'error');
      }
    }

    // ── Eliminar CuentaRUT (DELETE /clientes/:id/rut) ───────────

    /**
     * eliminarCuentaRUT(id)
     * Intenta eliminar la cuentaRUT. El servidor validará la regla de negocio.
     */
    async function eliminarCuentaRUT(id) {
      const cliente = clientesCache.find(c => c.id === id);
      const nombre  = cliente ? cliente.nombre : `ID ${id}`;

      if (!confirm(
        `¿Intentar eliminar la CuentaRUT de "${nombre}"?\n\n` +
        `AVISO: Según las reglas de negocio, un cliente no puede quedar sin cuentaRUT.\n` +
        `El servidor rechazará la operación si viola esta regla.`
      )) return;

      try {
        const res  = await fetch(`${API}/clientes/${id}/rut`, { method: 'DELETE' });
        const data = await res.json();

        if (!res.ok) throw new Error(data.mensaje);

        mostrarMensaje('mensaje-global', `CuentaRUT eliminada de "${nombre}".`, 'success');
        cargarClientes();

      } catch (err) {
        // En este caso el error es informativo: explica la regla de negocio
        mostrarMensaje('mensaje-global', `Regla de negocio: ${err.message}`, 'error');
      }
    }

    // ── Eliminar cuenta ahorro (DELETE /clientes/:id/ahorro/:ahorroId) ──

    /**
     * eliminarAhorro(clienteId, ahorroId)
     * Intenta eliminar una cuentaAhorro específica.
     */
    async function eliminarAhorro(clienteId, ahorroId) {
      const cliente = clientesCache.find(c => c.id === clienteId);
      const nombre  = cliente ? cliente.nombre : `ID ${clienteId}`;

      if (!confirm(`¿Eliminar la cuenta de ahorro ID ${ahorroId} de "${nombre}"?`)) return;

      try {
        const res  = await fetch(`${API}/clientes/${clienteId}/ahorro/${ahorroId}`, {
          method: 'DELETE'
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.mensaje);

        mostrarMensaje('mensaje-global', `Cuenta de ahorro eliminada de "${nombre}".`, 'success');
        cargarClientes();

      } catch (err) {
        mostrarMensaje('mensaje-global', `Regla de negocio: ${err.message}`, 'error');
      }
    }

    // ── Inicialización ──────────────────────────────────────────
    // Cargamos los clientes automáticamente al abrir la página
    window.addEventListener('DOMContentLoaded', cargarClientes);