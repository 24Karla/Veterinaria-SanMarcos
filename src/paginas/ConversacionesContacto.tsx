import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronLeft, CircleCheck, MessageCircle, Plus, RotateCcw, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import EstadoApi from '../componentes/moleculas/EstadoApi';
import {
    ErrorApi,
    mensajeError,
    pedirDatos,
    urlContactos,
    type ContactoApi,
    type MensajeContactoApi,
} from '../servicios/api';
import './ConversacionesContacto.css';

interface Props {
    administrador?: boolean;
}

type Filtro = 'TODAS' | ContactoApi['estado'];
type Accion = 'enviar' | 'finalizar' | 'reabrir';

const filtros: Filtro[] = ['TODAS', 'PENDIENTE', 'ATENDIDO', 'FINALIZADO'];
const formatoFecha = new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

function etiquetaEstado(estado: Filtro, administrador: boolean) {
    if (estado === 'TODAS') return 'Todas';
    if (estado === 'FINALIZADO') return 'Finalizadas';
    if (estado === 'PENDIENTE') return administrador ? 'Por responder' : 'Esperando a la veterinaria';
    return administrador ? 'Respondidas' : 'Respondidas por la veterinaria';
}

function estadoConversacion(contacto: ContactoApi, administrador: boolean) {
    if (contacto.estado === 'FINALIZADO') return 'Finalizada';
    if (contacto.estado === 'PENDIENTE') return etiquetaEstado(contacto.estado, administrador);
    return administrador && contacto.usuarioId ? 'Esperando al cliente' : 'Respondida';
}

function HoraMensaje({ fecha }: { fecha?: string | null }) {
    const instante = fecha ? new Date(fecha) : null;
    if (!instante || Number.isNaN(instante.getTime())) return null;

    return <time dateTime={fecha ?? undefined} title="Hora de Chile continental">{formatoFecha.format(instante)}</time>;
}

function GloboMensaje({ autor, texto, fecha, propio }: {
    autor: string;
    texto: string;
    fecha?: string | null;
    propio: boolean;
}) {
    return (
        <article className={`chat-globo ${propio ? 'chat-globo-propio' : ''}`}>
            <div className="chat-globo-meta">
                <strong>{autor}</strong>
                <HoraMensaje fecha={fecha} />
            </div>
            <p>{texto}</p>
        </article>
    );
}

export default function ConversacionesContacto({ administrador = false }: Props) {
    const url = administrador ? urlContactos : urlContactos + '/mis-conversaciones';
    const [contactos, setContactos] = useState<ContactoApi[]>([]);
    const [filtro, setFiltro] = useState<Filtro>(administrador ? 'PENDIENTE' : 'TODAS');
    const [seleccionId, setSeleccionId] = useState<number | null>(null);
    const [historial, setHistorial] = useState<{ id: number; mensajes: MensajeContactoApi[] } | null>(null);
    const [borradores, setBorradores] = useState<Record<number, string>>({});
    const [revision, setRevision] = useState(0);
    const [cargando, setCargando] = useState(true);
    const [accion, setAccion] = useState<Accion | null>(null);
    const [errorConsulta, setErrorConsulta] = useState('');
    const [errorOperacion, setErrorOperacion] = useState('');
    const cajaMensajes = useRef<HTMLDivElement>(null);
    const seguirAlFinal = useRef(true);

    useEffect(() => {
        const controlador = new AbortController();
        let consultando = false;
        let sesionVencida = false;

        async function actualizar() {
            if (consultando || sesionVencida) return;
            consultando = true;
            try {
                const opciones = { signal: controlador.signal };
                const lista = await pedirDatos<ContactoApi[]>(url, opciones);
                if (controlador.signal.aborted) return;
                setContactos(lista);

                const abierta = lista.find((contacto) => contacto.id === seleccionId);
                if (abierta) {
                    const ruta = `${url}/${abierta.id}`;
                    const mensajes = await pedirDatos<MensajeContactoApi[]>(`${ruta}/mensajes`, opciones);
                    if (controlador.signal.aborted) return;
                    setHistorial({ id: abierta.id, mensajes });

                    if (abierta.sinLeer && document.visibilityState !== 'hidden') {
                        await pedirDatos<void>(`${ruta}/leido`, {
                            ...opciones,
                            method: 'PUT',
                            body: JSON.stringify({ hastaId: mensajes.at(-1)?.id ?? 0 }),
                        });
                        if (controlador.signal.aborted) return;
                        setContactos((actuales) => actuales.map((contacto) =>
                            contacto.id === abierta.id ? { ...contacto, sinLeer: false } : contacto));
                    }
                } else if (seleccionId !== null) {
                    setSeleccionId(null);
                    setHistorial(null);
                }

                setErrorConsulta('');
            } catch (error) {
                if (!controlador.signal.aborted) {
                    sesionVencida = error instanceof ErrorApi && error.estado === 401;
                    if (sesionVencida) {
                        setContactos([]);
                        setHistorial(null);
                    }
                    setErrorConsulta(sesionVencida
                        ? 'Vuelve a iniciar sesión para ver tus conversaciones.'
                        : mensajeError(error));
                }
            } finally {
                consultando = false;
                if (!controlador.signal.aborted) setCargando(false);
            }
        }

        void actualizar();
        const intervalo = window.setInterval(() => void actualizar(), 10000);
        return () => {
            window.clearInterval(intervalo);
            controlador.abort();
        };
    }, [url, seleccionId, revision]);

    const seleccion = contactos.find((contacto) => contacto.id === seleccionId);
    const visibles = contactos.filter((contacto) => filtro === 'TODAS' || contacto.estado === filtro);
    const sinLeer = contactos.filter((contacto) => contacto.sinLeer).length;
    const mensajes = historial?.id === seleccionId ? historial?.mensajes : undefined;
    const ultimoMensajeId = mensajes?.at(-1)?.id;
    const borrador = seleccion ? borradores[seleccion.id] ?? '' : '';
    const finalizada = seleccion?.estado === 'FINALIZADO';
    const ocupado = accion !== null;

    useEffect(() => {
        const caja = cajaMensajes.current;
        if (caja && seguirAlFinal.current) caja.scrollTop = caja.scrollHeight;
    }, [seleccionId, ultimoMensajeId]);

    function seleccionar(id: number | null) {
        seguirAlFinal.current = true;
        setSeleccionId(id);
        setErrorOperacion('');
    }

    async function guardar(ruta: string, opciones: RequestInit, tipo: Accion) {
        if (!seleccion || ocupado) return;

        const { id } = seleccion;
        setAccion(tipo);
        setErrorOperacion('');
        try {
            const actualizado = await pedirDatos<ContactoApi>(`${url}/${id}/${ruta}`, opciones);
            setContactos((actuales) => actuales.map((contacto) =>
                contacto.id === id ? { ...contacto, estado: actualizado.estado } : contacto));
            if (tipo === 'enviar') {
                seguirAlFinal.current = true;
                setBorradores((actuales) => ({ ...actuales, [id]: '' }));
            }
            setRevision((actual) => actual + 1);
        } catch (error) {
            setErrorOperacion(mensajeError(error));
            if (error instanceof ErrorApi && error.estado === 409) setRevision((actual) => actual + 1);
        } finally {
            setAccion(null);
        }
    }

    function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault();
        const respuesta = borrador.trim();
        if (!respuesta) return;
        void guardar(administrador ? 'respuesta' : 'mensajes', {
            method: 'POST',
            body: JSON.stringify({ respuesta }),
        }, 'enviar');
    }

    return (
        <main className="container chat-pagina">
            <Link to={administrador ? '/perfil/administrador' : '/perfil/cliente'} className="chat-enlace-perfil">
                <ArrowLeft size={16} aria-hidden="true" /> Volver a mi perfil
            </Link>
            <header className="chat-cabecera">
                <h1>{administrador ? 'Mensajes de contacto' : 'Mis conversaciones'}</h1>
                {!administrador && (
                    <Link to="/contacto" className="btn btn-tienda">
                        <Plus size={17} aria-hidden="true" /> Nueva consulta
                    </Link>
                )}
            </header>

            <EstadoApi cargando={cargando} error={errorConsulta} />

            <div className={`chat-espacio ${seleccion ? 'chat-espacio-abierto' : ''}`}>
                <aside className="chat-bandeja" aria-label="Bandeja de conversaciones">
                    <div className="chat-bandeja-cabecera">
                        <div className="chat-bandeja-titulo">
                            <h2>Bandeja</h2>
                            {sinLeer > 0 && <span className="chat-nuevos" aria-live="polite">{sinLeer} sin leer</span>}
                        </div>
                        <div className="chat-filtros" role="group" aria-label="Filtrar conversaciones">
                            {filtros.map((opcion) => (
                                <button
                                    key={opcion}
                                    type="button"
                                    aria-pressed={filtro === opcion}
                                    onClick={() => setFiltro(opcion)}
                                >
                                    {etiquetaEstado(opcion, administrador)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <ul className="chat-lista" aria-label="Conversaciones">
                        {visibles.map((contacto) => (
                            <li key={contacto.id}>
                                <button
                                    type="button"
                                    className="chat-contacto"
                                    aria-pressed={seleccionId === contacto.id}
                                    disabled={ocupado}
                                    onClick={() => seleccionar(contacto.id)}
                                >
                                    <span className="chat-contacto-icono" aria-hidden="true">
                                        <MessageCircle size={19} />
                                    </span>
                                    <span className="chat-contacto-texto">
                                        <span className="chat-contacto-linea">
                                            <strong>{contacto.asunto}</strong>
                                            {contacto.sinLeer && <span className="chat-contacto-nuevo">Sin leer</span>}
                                        </span>
                                        {administrador && <span className="chat-contacto-nombre">{contacto.nombreCompleto}</span>}
                                        <span className="chat-contacto-vista">{contacto.mensaje}</span>
                                        <span className="chat-contacto-meta">
                                            <small className="chat-estado" data-estado={contacto.estado}>{estadoConversacion(contacto, administrador)}</small>
                                            <HoraMensaje fecha={contacto.fechaActividad} />
                                        </span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    {!cargando && !errorConsulta && visibles.length === 0 && (
                        <p className="chat-vacio-lista">
                            {contactos.length ? 'No hay conversaciones en este filtro.' : 'Aún no hay conversaciones.'}
                        </p>
                    )}
                </aside>

                <section className="chat-panel" aria-label="Conversación">
                    {!seleccion ? (
                        <div className="chat-panel-vacio">
                            <span aria-hidden="true"><MessageCircle size={30} /></span>
                            <p>Selecciona una conversación para ver sus mensajes.</p>
                        </div>
                    ) : (
                        <>
                            <header className="chat-panel-cabecera">
                                <button type="button" className="chat-volver-bandeja" onClick={() => seleccionar(null)} disabled={ocupado}>
                                    <ChevronLeft size={19} aria-hidden="true" /> Bandeja
                                </button>
                                <div className="chat-panel-identidad">
                                    <h2>{seleccion.asunto}</h2>
                                    {administrador && (
                                        <p>{[seleccion.nombreCompleto, seleccion.correo, seleccion.telefono].filter(Boolean).join(' · ')}</p>
                                    )}
                                </div>
                                <span className="chat-estado" data-estado={seleccion.estado}>
                                    {estadoConversacion(seleccion, administrador)}
                                </span>
                            </header>

                            <div
                                ref={cajaMensajes}
                                role="log"
                                aria-label="Historial de la conversación"
                                className="chat-historial"
                                onScroll={(evento) => {
                                    const caja = evento.currentTarget;
                                    seguirAlFinal.current = caja.scrollHeight - caja.scrollTop - caja.clientHeight < 72;
                                }}
                            >
                                <GloboMensaje
                                    autor={administrador ? seleccion.nombreCompleto : 'Tú'}
                                    texto={seleccion.mensaje}
                                    fecha={seleccion.fechaCreacion}
                                    propio={!administrador}
                                />
                                {mensajes?.map((mensaje) => {
                                    const delAdmin = mensaje.autor === 'ADMINISTRADOR';
                                    const propio = administrador === delAdmin;
                                    return (
                                        <GloboMensaje
                                            key={mensaje.id}
                                            autor={propio ? 'Tú' : delAdmin ? 'Veterinaria San Marcos' : seleccion.nombreCompleto}
                                            texto={mensaje.texto}
                                            fecha={mensaje.fechaEnvio}
                                            propio={propio}
                                        />
                                    );
                                })}
                                {!mensajes && !errorConsulta && <p className="chat-cargando" role="status">Cargando respuestas…</p>}
                            </div>

                            <div className="chat-compositor">
                                {errorOperacion && <p className="alert alert-danger" role="alert">{errorOperacion}</p>}
                                {administrador && !seleccion.usuarioId && (
                                    <p className="chat-nota">Consulta enviada sin una cuenta vinculada.</p>
                                )}
                                {finalizada ? (
                                    <div className="chat-acciones">
                                        <p role="status" className="chat-nota">Conversación finalizada.</p>
                                        {administrador && (
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                disabled={ocupado}
                                                onClick={() => void guardar('reabierto', { method: 'PUT' }, 'reabrir')}
                                            >
                                                <RotateCcw size={16} aria-hidden="true" />
                                                {accion === 'reabrir' ? 'Reabriendo…' : 'Reabrir conversación'}
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <form onSubmit={enviar}>
                                        <label className="form-label" htmlFor="respuesta-contacto">Tu mensaje</label>
                                        <textarea
                                            id="respuesta-contacto"
                                            className="form-control"
                                            rows={2}
                                            required
                                            maxLength={5000}
                                            value={borrador}
                                            disabled={ocupado}
                                            onChange={(evento) => {
                                                const texto = evento.target.value;
                                                setBorradores((actuales) => ({ ...actuales, [seleccion.id]: texto }));
                                            }}
                                        />
                                        <div className="chat-acciones chat-acciones-envio">
                                            {administrador && (
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-secondary"
                                                    disabled={ocupado}
                                                    onClick={() => void guardar('finalizado', { method: 'PUT' }, 'finalizar')}
                                                >
                                                    <CircleCheck size={16} aria-hidden="true" />
                                                    {accion === 'finalizar' ? 'Finalizando…' : 'Finalizar conversación'}
                                                </button>
                                            )}
                                            <button type="submit" className="btn btn-tienda" disabled={ocupado || !borrador.trim()}>
                                                <Send size={16} aria-hidden="true" />
                                                {accion === 'enviar' ? 'Enviando…' : 'Enviar respuesta'}
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </div>
        </main>
    );
}
