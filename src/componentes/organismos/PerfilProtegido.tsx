import { rutasPerfil } from '../../servicios/rutas';

import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

export type RolUsuario =
    | 'cliente'
    | 'veterinario'
    | 'recepcionista'
    | 'administrador';

export interface SesionUsuario {
    id?: number;
    nombre: string;
    correo: string;
    rol: RolUsuario;
    accessToken?: string;
}



interface PerfilProtegidoProps {
    sesion: SesionUsuario | null;
    rol: RolUsuario;
    children: (sesion: SesionUsuario) => ReactNode;
}

export default function PerfilProtegido({
    sesion,
    rol,
    children,
}: PerfilProtegidoProps) {
    if (!sesion) {
        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }

    if (sesion.rol !== rol) {
        return (
            <Navigate
                to={rutasPerfil[sesion.rol]}
                replace
            />
        );
    }

    return <>{children(sesion)}</>;
}


