import { useEffect, useState } from 'react';
import CardServicio from './CardServicio';
import type { Servicio } from './CardServicio';
import { api, ErrorApi, pedirDatos, mensajeError, type ServicioApi } from '../../servicios/api';

// Códigos del catálogo actual y del catálogo anterior.
const imagenesServicios: Record<string, string> = {
    SV001: '/img/consulta-general.jpg',
    SV002: '/img/consulta-urgencia.jpg',
    SV003: '/img/control-postoperatorio.jpg',
    SV004: '/img/consulta-ave-conejo.jpg',
    SV005: '/img/segunda-opinion-medica.jpg',
    SV006: '/img/vacuna-antirrabica-canina.jpg',
    VA001: '/img/vacuna-antirrabica-canina.jpg',
    SV007: '/img/vacuna-sextuple-canina.jpg',
    VA002: '/img/vacuna-sextuple-canina.jpg',
    SV008: '/img/vacuna-bivalente-felina.jpg',
    VA003: '/img/vacuna-bivalente-felina.jpg',
    SV009: '/img/vacuna-triple-felina.jpg',
    VA004: '/img/vacuna-triple-felina.jpg',
    SV010: '/img/vacuna-bordetella-canina.jpg',
    VA005: '/img/vacuna-bordetella-canina.jpg',
    SV011: '/img/vacuna-antirrabica-felina.jpg',
    VA006: '/img/vacuna-antirrabica-felina.jpg',
    SV012: '/img/esterilizacion-hembra-canina.jpg',
    CI001: '/img/esterilizacion-hembra-canina.jpg',
    SV013: '/img/esterilizacion-macho-canino.jpg',
    CI002: '/img/esterilizacion-macho-canino.jpg',
    SV014: '/img/esterilizacion-hembra-felina.jpg',
    CI003: '/img/esterilizacion-hembra-felina.jpg',
    SV015: '/img/esterilizacion-macho-felino.jpg',
    CI004: '/img/esterilizacion-macho-felino.jpg',
    SV016: '/img/extirpacion-tumor-cutaneo.jpg',
    CI005: '/img/extirpacion-tumor-cutaneo.jpg',
    SV017: '/img/cesarea-urgencia.jpg',
    CI006: '/img/cesarea-urgencia.jpg',
    SV018: '/img/desparasitacion-interna-pequenos.jpg',
    DE001: '/img/desparasitacion-interna-pequenos.jpg',
    SV019: '/img/desparasitacion-interna-medianos.jpg',
    DE002: '/img/desparasitacion-interna-medianos.jpg',
    SV020: '/img/desparasitacion-interna-grandes.jpg',
    DE003: '/img/desparasitacion-interna-grandes.jpg',
    SV021: '/img/desparasitacion-interna-felina.jpg',
    DE004: '/img/desparasitacion-interna-felina.jpg',
    SV022: '/img/antiparasitario-externo-pipeta.jpg',
    DE005: '/img/antiparasitario-externo-pipeta.jpg',
    SV023: '/img/hemograma-completo.jpg',
    EX001: '/img/hemograma-completo.jpg',
    SV024: '/img/perfil-bioquimico-completo.jpg',
    EX002: '/img/perfil-bioquimico-completo.jpg',
    SV025: '/img/radiografia-1-proyeccion.jpg',
    EX003: '/img/radiografia-1-proyeccion.jpg',
    SV026: '/img/ecografia-abdominal.jpg',
    EX004: '/img/ecografia-abdominal.jpg',
    SV027: '/img/test-leishmaniasis.jpg',
    EX005: '/img/test-leishmaniasis.jpg',
    SV028: '/img/corte-de-unas.jpg',
    OT001: '/img/corte-de-unas.jpg',
    SV029: '/img/limpieza-dental.jpg',
    OT002: '/img/limpieza-dental.jpg',
    SV030: '/img/microchip-identificacion.jpg',
    OT003: '/img/microchip-identificacion.jpg',
    SV031: '/img/hospitalizacion-por-dia.jpg',
    OT004: '/img/hospitalizacion-por-dia.jpg',
};

function filtrarServicios(categoria: string, servicios: Servicio[] = []) {
    return categoria === 'Todas'
        ? servicios
        : servicios.filter((servicio) => servicio.categoria === categoria);
}

export default function ListaServicios() {
    const [servicios, setServicios] = useState<Servicio[]>([]);
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todas');
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        const controlador = new AbortController();
        const esperaMaxima = window.setTimeout(() => controlador.abort(), 8000);
        let montado = true;

        pedirDatos<ServicioApi[]>(`${api.compras}/api/catalogo/servicios`, {
            signal: controlador.signal,
        })
            .then((datos) => {
                if (!montado) return;
                setServicios(datos.map((servicio) => ({
                    id: servicio.codigo,
                    titulo: servicio.nombre,
                    descripcion: servicio.observaciones || '',
                    precio: '$' + servicio.precioClp.toLocaleString('es-CL'),
                    duracion: servicio.duracionAprox || '',
                    categoria: servicio.categoria,
                    imagen: servicio.imagen || imagenesServicios[servicio.codigo] || '/img/consulta-general.jpg',
                })));
            })
            .catch((problema) => {
                if (!montado) return;
                if (controlador.signal.aborted) {
                    setError('El catálogo está demorando más de lo habitual.');
                } else if (problema instanceof ErrorApi && problema.estado === 503) {
                    setError('El catálogo todavía no está disponible. Puede estar iniciándose.');
                } else {
                    setError(mensajeError(problema));
                }
            })
            .finally(() => {
                window.clearTimeout(esperaMaxima);
                if (montado) setCargando(false);
            });

        return () => {
            montado = false;
            window.clearTimeout(esperaMaxima);
            controlador.abort();
        };
    }, [intento]);

    const categorias = [
        'Todas',
        ...new Set(servicios.map((servicio) => servicio.categoria)),
    ];
    const filtrados = filtrarServicios(categoriaSeleccionada, servicios);

    if (cargando) return <p role="status">Cargando servicios…</p>;

    if (error || servicios.length === 0) {
        return (
            <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2">
                <p className="mb-0" role={error ? 'alert' : 'status'}>
                    {error || 'No hay servicios disponibles en el catálogo.'}
                </p>
                <button
                    className="btn btn-sm btn-outline-dark"
                    type="button"
                    onClick={() => {
                        setError('');
                        setCargando(true);
                        setIntento((actual) => actual + 1);
                    }}
                >
                    Reintentar
                </button>
            </div>
        );
    }

    return (
        <>
            <div className="mb-4" style={{ maxWidth: '320px' }}>
                <label
                    htmlFor="categoria-servicio"
                    className="form-label fw-bold texto-marca"
                >
                    Filtrar por categoría
                </label>
                <select
                    id="categoria-servicio"
                    className="form-select"
                    value={categoriaSeleccionada}
                    onChange={(event) => setCategoriaSeleccionada(event.target.value)}
                >
                    {categorias.map((categoria) => (
                        <option key={categoria} value={categoria}>
                            {categoria === 'Todas' ? 'Todas las categorías' : categoria}
                        </option>
                    ))}
                </select>
            </div>
            {filtrados.length === 0 && (
                <p>No hay servicios disponibles en esta categoría.</p>
            )}
            <div className="row g-4">
                {filtrados.map((servicio, indice) => (
                    <div key={servicio.id} className="col-md-6 col-lg-4">
                        <CardServicio servicio={servicio} cargaImagen={indice < 3 ? 'eager' : 'lazy'} />
                    </div>
                ))}
            </div>
        </>
    );
}
