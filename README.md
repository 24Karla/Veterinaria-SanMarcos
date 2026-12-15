# Veterinaria San Marcos · Frontend

Aplicación web para comprar productos para mascotas, reservar citas y conversar con la clínica. La interfaz usa React, TypeScript, React Router, Bootstrap y CSS. Vite ejecuta y compila el proyecto.

[Repositorio del backend e instrucciones de Docker](https://github.com/valerycribillero/Veterinaria-SanMarcos-Backend)

## Ejecutar el frontend

1. Levanta el backend siguiendo su README. En otro computador, prepara el `.env` del backend con su propia clave JWT.
2. Instala Node.js 22.12 o superior con npm. Desde la carpeta de este repositorio ejecuta:

   ```powershell
   npm ci
   npm run dev
   ```

3. Abre [la aplicación](http://localhost:5173).

La configuración predeterminada usa el API Gateway en `http://localhost:8080`. Si necesitas otra dirección, crea `.env.local` con `VITE_API_GATEWAY_URL` y reinicia Vite. El navegador recibe el token desde el login. La clave de firma se configura en el backend.

## Funcionalidades

| Área | Qué puedes hacer |
|---|---|
| Tienda | Explorar productos, agregar al carrito y confirmar pedidos. |
| Servicios | Ver el catálogo de Compras, filtrar por categoría y acceder a la reserva. Si la API falla o tarda demasiado, la página permite reintentar. |
| Cliente | Gestionar mascotas, revisar citas y pedidos, y continuar consultas desde **Mi perfil → Mis conversaciones**. |
| Recepción y veterinaria | Gestionar el flujo de citas y registrar atenciones desde los perfiles correspondientes. |
| Administración | Gestionar agenda, usuarios, inventario, ventas y contenido clínico. Desde **Mensajes de contacto** se pueden filtrar consultas, responder y finalizar o reabrir conversaciones. |

Las conversaciones conservan el historial, muestran avisos de mensajes sin leer y presentan las horas registradas en la zona de Chile continental.

## Pruebas y compilación

```powershell
npm test -- --run
npm run build
```

Las pruebas usan Vitest, React Testing Library y jsdom. Cubren, entre otros flujos, el inicio de sesión, la validación de formularios, el catálogo y las conversaciones. La compilación genera el sitio en `dist/`.
