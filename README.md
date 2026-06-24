# Sistema de Gestión de Automóviles

Proyecto desarrollado con Node.js, Express y MySQL.
Servidor que administra información de
las cuentas RUT y AHORRO de clientes. Para eso se
implementa un archivo de texto con formato JSON

![Home](./web/public/img/pantallazo01.jpg)

## Tecnologías utilizadas

- Node.js
- Express
- JSON
- dotenv

Requisitos:
- Node.js instalado

1. Instalar dependencias

npm install


3. Configurar variables de entorno

Crear un archivo `.env` basado en `.env.example` con tus credenciales y nombre de base de datos

5. Ejecutar el servidor

- productivo:
npm start

- desarrollo (ejecución automática al guardar cambios):
npm run dev

6. Ver sitio en navegador

ej: http://localhost:3006/

# Notas

- La carpeta `node_modules` no viene incluida.
- Las dependencias se instalan con `npm install`.
- El proyecto utiliza variables de entorno mediante `dotenv`
