import type { SesionUsuario } from '../componentes/organismos/PerfilProtegido';

const gateway = (import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8080').replace(/\/+$/, '');

// Se pueden configurar direcciones individuales en .env.local.
export const api = {
    usuarios: import.meta.env.VITE_USUARIOS_URL || `${gateway}/usuarios`,
    mensajeria: import.meta.env.VITE_MENSAJERIA_URL || `${gateway}/mensajeria`,
    mascotas: import.meta.env.VITE_MASCOTAS_URL || `${gateway}/mascotas`,
    catalogo: import.meta.env.VITE_CATALOGO_URL || `${gateway}/catalogo`,
    ficha: import.meta.env.VITE_FICHA_URL || `${gateway}/ficha`,
    productos: import.meta.env.VITE_PRODUCTOS_URL || `${gateway}/productos`,
    pedidos: import.meta.env.VITE_PEDIDOS_URL || `${gateway}/pedidos`,
    agenda: import.meta.env.VITE_AGENDA_URL || `${gateway}/agenda`,
    compras: import.meta.env.VITE_COMPRAS_URL || `${gateway}/compras`,
    servicios: import.meta.env.VITE_SERVICIOS_URL || `${gateway}/servicios`
};

export const urlContactos = (import.meta.env.VITE_CONTACTOS_URL || `${api.mensajeria}/api/contactos`).replace(/\/+$/, '');

export class ErrorApi extends Error {
    pedidoId?: number;
    estado: number;

    constructor(mensaje: string, estado: number, pedidoId?: number) {
        super(mensaje);
        this.estado = estado;
        this.pedidoId = pedidoId;
    }
}

function tokenParaOperacion(url: string, metodo?: string) {
    const ruta = url.split(/[?#]/, 1)[0];
    const operacion = metodo?.toUpperCase();
    const productos = api.productos + '/api/productos';
    const registro = api.usuarios + '/registro';

    const productoProtegido =
        (operacion === 'POST' && ruta === productos) ||
        (['PUT', 'PATCH', 'DELETE'].includes(operacion ?? '') && ruta.startsWith(productos + '/'));
    const usuarioProtegido =
        (operacion === 'POST' && ruta === registro + '/agregar') ||
        (operacion === 'PUT' && ruta.startsWith(registro + '/actualizar/')) ||
        (operacion === 'DELETE' && ruta.startsWith(registro + '/eliminar/'));

    const contactoProtegido =
        (ruta === urlContactos && operacion !== 'POST') || ruta.startsWith(urlContactos + '/');

    if (productoProtegido || usuarioProtegido || contactoProtegido) {
        return obtenerSesion()?.accessToken;
    }
}

export async function pedirDatos<T>(url: string, opciones: RequestInit = {}): Promise<T> {
    let respuesta: Response;
    const token = tokenParaOperacion(url, opciones.method);

    try {
        respuesta = await fetch(url, {
            ...opciones,
            headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(opciones.body ? { 'Content-Type': 'application/json' } : {}),
                ...opciones.headers,
            },
        });
    } catch {
        throw new Error(
            'No se pudo conectar con el servicio. Comprueba que esté iniciado.',
        );
    }

    const texto = await respuesta.text();
    let datos;

    try {
        datos = texto ? JSON.parse(texto) : undefined;
    } catch {
        datos = texto;
    }

    if (!respuesta.ok) {
        const mensaje =
            datos?.mensaje ||
            datos?.detail ||
            datos?.message ||
            (respuesta.status === 401 && /\bBearer\b/i.test(respuesta.headers?.get('WWW-Authenticate') ?? '')
                ? 'Tu sesión no es válida o expiró. Vuelve a iniciar sesión.'
                : undefined) ||
            `No se pudo completar la operación (${respuesta.status}).`;
        throw new ErrorApi(mensaje, respuesta.status, datos?.pedidoId);
    }

    return datos as T;
}

export function obtenerSesion(): SesionUsuario | null {
    try {
        const sesion = JSON.parse(localStorage.getItem('sesion-veterinaria') || 'null');
        return sesion && Number.isInteger(sesion.id) ? sesion : null;
    } catch {
        return null;
    }
}

export function mensajeError(error: unknown) {
    return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}

export interface UsuarioApi {
    id: number;
    nombre: string;
    email: string;
    rol: string;
    telefono?: string;
    ciudad?: string;
    especialidad?: string;
    experiencia?: string;
    bio?: string;
    imagen?: string;
}

export interface MascotaApi {
    id: number;
    nombre: string;
    especie: string;
    raza?: string;
    edad: number;
    sexo?: string;
    pesoKg?: number;
    clienteId: number;
    activo: boolean;
}

export interface HorarioApi {
    id: number;
    fecha: string;
    hora: string;
    veterinario: string;
    reservado: boolean;
    activo: boolean;
}

export interface CitaApi {
    id: number;
    horarioId: number;
    dueno: string;
    correo: string;
    mascota: string;
    especie: string;
    servicio: string;
    motivo: string;
    fecha: string;
    hora: string;
    veterinario: string;
    estado: string;
}

export const estadosCita: Record<string, string> = {
    RESERVADA: 'Reservada',
    EN_ESPERA: 'En sala de espera',
    EN_ATENCION: 'En atención',
    ATENDIDA: 'Atendida',
    CANCELADA: 'Cancelada',
};

export function reprogramarCita(cita: CitaApi, horarioId: number) {
    const { dueno, correo, mascota, especie, servicio, motivo } = cita;
    return pedirDatos<CitaApi>(`${api.agenda}/api/citas/${cita.id}`, {
        method: 'PUT',
        body: JSON.stringify({ horarioId, dueno, correo, mascota, especie, servicio, motivo }),
    });
}

export function fechaClinica() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
}

export interface PedidoApi {
    id: number;
    nombreCompleto: string;
    correo: string;
    direccion: string;
    metodo: string;
    fecha: string;
    estado: string;
    total: number;
    productos: {
        codigo: string;
        nombre: string;
        cantidad: number;
        precioUnitario: number;
        subtotal: number;
    }[];
}

export interface CompraClinicaApi {
    id: number;
    nombreDueno: string;
    fechaCompra: string;
    totalClp: number;
    estado: string;
    detalles: { id: number; nombreComercial: string; cantidad: number }[];
}

export interface ConsultaApi {
    id: number;
    pacienteId: number;
    nombrePaciente: string;
    veterinarioId: number;
    nombreVeterinario: string;
    fechaConsulta: string;
    tipoServicio: string;
    motivoConsulta: string;
    diagnostico: string;
    medicamentosRecetados?: string;
    indicaciones?: string;
    pesoKg?: number;
    proximoControl?: string;
}

export interface FichaApi {
    id: number;
    nombre: string;
    especie: string;
    raza?: string;
    duenoId: number;
    nombreDueno: string;
    telefonoDueno?: string;
    historialConsultas?: ConsultaApi[];
}

export interface ContactoApi {
    id: number;
    nombreCompleto: string;
    correo: string;
    telefono?: string;
    asunto: string;
    mensaje: string;
    usuarioId?: number | null;
    estado: 'PENDIENTE' | 'ATENDIDO' | 'FINALIZADO';
    fechaCreacion?: string;
    fechaActividad?: string;
    sinLeer?: boolean;
}

export interface MensajeContactoApi {
    id: number;
    autor: 'CLIENTE' | 'ADMINISTRADOR';
    texto: string;
    fechaEnvio?: string | null;
}

export interface ServicioApi {
    codigo: string;
    nombre: string;
    categoria: string;
    precioClp: number;
    duracionAprox?: string;
    observaciones?: string;
    imagen?: string;
    tipoItem: string;
    especie: string;
    activo: boolean;
}

export function mostrarErrorFormulario(
    error: unknown,
    mostrarConexion: (mensaje: string) => void,
) {
    if (error instanceof ErrorApi && error.estado >= 400 && error.estado < 500) {
        mostrarConexion('');
        alert(mensajeError(error));
    } else {
        mostrarConexion(mensajeError(error));
    }
}
