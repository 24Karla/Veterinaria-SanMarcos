import { useEffect, useState } from 'react';
import {
    ArrowUpRight,
    CalendarDays,
    ClipboardList,
    FileText,
    MessageSquare,
    Package,
    ShoppingBag,
    Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Producto } from '../componentes/organismos/CardTienda';
import EstadoApi from '../componentes/moleculas/EstadoApi';
import {
    api,
    fechaClinica,
    mensajeError,
    pedirDatos,
    type CitaApi,
    type PedidoApi,
} from '../servicios/api';
import './PerfilAdministrador.css';

interface Props {
    sesion: { nombre: string; correo: string };
}

const formatoFecha = new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
});

const grupos = [
    {
        titulo: 'Atención',
        enlaces: [
            { ruta: 'citas', titulo: 'Agenda de citas', detalle: 'Reservas, horarios y atención', Icono: CalendarDays },
            { ruta: 'mensajes', titulo: 'Mensajes de contacto', detalle: 'Conversaciones con clientes', Icono: MessageSquare },
            { ruta: 'usuarios', titulo: 'Equipo y clientes', detalle: 'Cuentas y roles de usuario', Icono: Users },
        ],
    },
    {
        titulo: 'Tienda',
        enlaces: [
            { ruta: 'productos', titulo: 'Productos e inventario', detalle: 'Catálogo y stock de la tienda', Icono: Package },
            { ruta: 'ventas', titulo: 'Pedidos y ventas', detalle: 'Seguimiento de pedidos y pagos', Icono: ShoppingBag },
        ],
    },
    {
        titulo: 'Gestión clínica',
        enlaces: [
            { ruta: 'clinica', titulo: 'Catálogo y compras clínicas', detalle: 'Suministros y compras de atención', Icono: ClipboardList },
            { ruta: 'contenido', titulo: 'Servicios y blog', detalle: 'Servicios clínicos y publicaciones', Icono: FileText },
        ],
    },
];

export default function PerfilAdministrador({ sesion }: Props) {
    const [resumen, setResumen] = useState({ citas: 0, productos: 0, ventas: 0 });
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const hoy = fechaClinica();

    useEffect(() => {
        const controlador = new AbortController();
        const opciones = { signal: controlador.signal };

        Promise.all([
            pedirDatos<CitaApi[]>(`${api.agenda}/api/citas`, opciones),
            pedirDatos<Producto[]>(`${api.productos}/api/productos`, opciones),
            pedirDatos<PedidoApi[]>(`${api.pedidos}/api/pedidos`, opciones),
        ])
            .then(([citas, productos, pedidos]) => {
                if (controlador.signal.aborted) return;
                setResumen({
                    citas: citas.filter(
                        (cita) => cita.fecha === hoy && cita.estado !== 'CANCELADA',
                    ).length,
                    productos: productos.length,
                    ventas: pedidos
                        .filter(
                            (pedido) =>
                                pedido.fecha.startsWith(hoy) &&
                                ['CONFIRMADO', 'ENVIADO', 'ENTREGADO'].includes(pedido.estado),
                        )
                        .reduce((total, pedido) => total + pedido.total, 0),
                });
                setError('');
            })
            .catch((problema) => {
                if (!controlador.signal.aborted) setError(mensajeError(problema));
            })
            .finally(() => {
                if (!controlador.signal.aborted) setCargando(false);
            });

        return () => controlador.abort();
    }, [hoy]);

    const indicadores = [
        { etiqueta: 'Citas de hoy', valor: resumen.citas, Icono: CalendarDays },
        { etiqueta: 'Productos en inventario', valor: resumen.productos, Icono: Package },
        { etiqueta: 'Ventas del día', valor: `$${resumen.ventas.toLocaleString('es-CL')}`, Icono: ShoppingBag },
    ];

    return (
        <main className="container admin-inicio">
            <header className="admin-inicio-cabecera">
                <div>
                    <h1>Panel de administración</h1>
                    <p>Hola, {sesion.nombre}.</p>
                </div>
                <time className="admin-inicio-fecha" dateTime={hoy}>
                    <CalendarDays size={17} aria-hidden="true" />
                    {formatoFecha.format(new Date(`${hoy}T12:00:00Z`))}
                </time>
            </header>

            <EstadoApi cargando={false} error={error} />
            {cargando && <p role="status" className="visually-hidden">Cargando indicadores…</p>}

            <dl className="admin-inicio-indicadores" aria-label="Indicadores de la veterinaria" aria-busy={cargando}>
                {indicadores.map(({ etiqueta, valor, Icono }) => (
                    <div key={etiqueta} className="admin-inicio-indicador">
                        <span aria-hidden="true" className="admin-inicio-icono admin-inicio-icono-indicador">
                            <Icono size={24} strokeWidth={1.7} />
                        </span>
                        <dt>{etiqueta}</dt>
                        <dd>{cargando || error ? '—' : valor}</dd>
                    </div>
                ))}
            </dl>

            <nav className="admin-inicio-grupos" aria-label="Áreas de administración">
                {grupos.map(({ titulo, enlaces }) => (
                    <section className="admin-inicio-grupo" key={titulo}>
                        <h2>{titulo}</h2>
                        <ul>
                            {enlaces.map(({ ruta, titulo: enlace, detalle, Icono }) => (
                                <li key={ruta}>
                                    <Link className="admin-inicio-acceso" to={`/perfil/administrador/${ruta}`}>
                                        <span aria-hidden="true" className="admin-inicio-icono">
                                            <Icono size={19} strokeWidth={1.7} />
                                        </span>
                                        <span className="admin-inicio-acceso-texto">
                                            <strong>{enlace}</strong>
                                            <span>{detalle}</span>
                                        </span>
                                        <ArrowUpRight className="admin-inicio-flecha" size={17} aria-hidden="true" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </nav>
        </main>
    );
}
