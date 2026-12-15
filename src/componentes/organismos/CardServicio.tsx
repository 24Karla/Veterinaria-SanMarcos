import { crearRutaReserva } from '../../servicios/rutas';
import { Link } from 'react-router-dom';

export interface Servicio {
  id: number | string;
  titulo: string;
  descripcion: string;
  precio: string;
  duracion: string;
  categoria: string;
  imagen: string;
}

interface CardServicioProps {
  servicio: Servicio;
  cargaImagen?: 'eager' | 'lazy';
}



export default function CardServicio({ servicio, cargaImagen }: CardServicioProps) {
  return (
    <div className="card h-100 shadow-sm border-0 rounded-3 text-start bg-white overflow-hidden">
      <img
        src={servicio.imagen}
        alt={servicio.titulo}
        loading={cargaImagen}
        decoding="async"
        className="card-img-top"
        style={{ height: '200px', objectFit: 'cover' }}
      />
      <div className="card-body p-4 d-flex flex-column justify-content-between">
        <div>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="badge etiqueta-categoria fw-bold">
              {servicio.categoria}
            </span>
            <small className="text-muted">Duración: {servicio.duracion}</small>
          </div>

          <h4 className="card-title fw-bold texto-marca mb-2">{servicio.titulo}</h4>
          <p className="card-text text-muted small mb-3">{servicio.descripcion}</p>
        </div>

        <div className="pt-3 border-top d-flex justify-content-between align-items-center">
          <span className="fw-bold fs-5 texto-marca">{servicio.precio}</span>
          <Link
            to={crearRutaReserva(servicio.titulo)}
            className="btn btn-sm btn-tienda"
          >
            Reservar hora
          </Link>
        </div>
      </div>
    </div>
  );
}
