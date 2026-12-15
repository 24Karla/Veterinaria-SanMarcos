import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { MensajesAdministrador } from '../paginas/GestionAdministrador';
import ConversacionesContacto from '../paginas/ConversacionesContacto';
import type { ContactoApi, MensajeContactoApi } from '../servicios/api';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const contacto: ContactoApi = {
    id: 42,
    usuarioId: 7,
    nombreCompleto: 'Sofía Pérez',
    correo: 'sofia@example.com',
    asunto: 'Horarios',
    mensaje: '¿Cuándo abren?',
    estado: 'PENDIENTE',
};

test('el administrador conserva la conversación y su respuesta tras volver a abrirla', async () => {
    const respuesta = 'Atendemos desde las 9:00.';
    const respondido: ContactoApi = { ...contacto, estado: 'ATENDIDO' };
    let historial: MensajeContactoApi[] = [];
    let intentos = 0;
    const fetchSimulado = vi.fn(async (url: string, opciones: RequestInit) => {
        if (url.endsWith('/42/respuesta') && opciones.method === 'POST') {
            intentos++;
            if (intentos === 1) return Response.json({ detail: 'No se pudo registrar la respuesta.' }, { status: 500 });
            historial = [{ id: 1, autor: 'ADMINISTRADOR', texto: respuesta }];
            return Response.json(respondido);
        }
        if (url.endsWith('/42/mensajes')) return Response.json(historial);
        return Response.json([historial.length ? respondido : contacto]);
    });
    vi.stubGlobal('fetch', fetchSimulado);
    const vista = render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: /Horarios/ }));
    const campo = screen.getByRole('textbox', { name: 'Tu mensaje' });
    const enviar = screen.getByRole<HTMLButtonElement>('button', { name: 'Enviar respuesta' });
    expect(enviar.disabled).toBe(true);

    fireEvent.change(campo, { target: { value: respuesta } });
    fireEvent.click(enviar);
    expect(await screen.findByText('No se pudo registrar la respuesta.')).toBeTruthy();
    expect(screen.getByDisplayValue(respuesta)).toBeTruthy();

    fireEvent.click(enviar);
    expect(await screen.findByText(respuesta)).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Conversación' })).getByText('Esperando al cliente')).toBeTruthy();
    expect(fetchSimulado).toHaveBeenCalledWith(expect.stringContaining('/42/respuesta'),
        expect.objectContaining({ method: 'POST', body: JSON.stringify({ respuesta }) }));

    vista.unmount();
    render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Respondidas' }));
    fireEvent.click(await screen.findByRole('button', { name: /Horarios/ }));
    const chat = screen.getByRole('log', { name: 'Historial de la conversación' });
    expect(within(chat).getByText(contacto.mensaje)).toBeTruthy();
    expect(await within(chat).findByText(respuesta)).toBeTruthy();
});

test('el cliente puede leer la respuesta y seguir la conversación', async () => {
    const respuesta = '¿También atienden el sábado?';
    let actual: ContactoApi = { ...contacto, estado: 'ATENDIDO' };
    const historial: MensajeContactoApi[] = [{ id: 1, autor: 'ADMINISTRADOR', texto: 'Atendemos desde las 9:00.' }];
    const fetchSimulado = vi.fn(async (url: string, opciones: RequestInit) => {
        if (opciones.method === 'POST') {
            actual = { ...actual, estado: 'PENDIENTE' };
            historial.push({ id: 2, autor: 'CLIENTE', texto: respuesta });
            return Response.json(actual);
        }
        return Response.json(url.endsWith('/mensajes') ? historial : [actual]);
    });
    vi.stubGlobal('fetch', fetchSimulado);
    render(<MemoryRouter><ConversacionesContacto /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: /Horarios/ }));
    expect(await screen.findByText('Veterinaria San Marcos')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Tu mensaje' }), { target: { value: respuesta } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respuesta' }));

    expect(await screen.findByText(respuesta)).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Conversación' })).getByText('Esperando a la veterinaria')).toBeTruthy();
    expect(fetchSimulado).toHaveBeenCalledWith(expect.stringContaining('/mis-conversaciones/42/mensajes'),
        expect.objectContaining({ method: 'POST', body: JSON.stringify({ respuesta }) }));
});

test('la bandeja abierta recibe el seguimiento del cliente en la actualización periódica', async () => {
    vi.useFakeTimers();
    let actual: ContactoApi = { ...contacto, estado: 'ATENDIDO' };
    const historial: MensajeContactoApi[] = [{ id: 1, autor: 'ADMINISTRADOR', texto: 'Atendemos desde las 9:00.' }];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url.endsWith('/mensajes') ? historial : [actual])));

    await act(async () => {
        render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Respondidas' }));
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Horarios/ }));
    });

    expect(within(screen.getByRole('region', { name: 'Conversación' })).getByText('Esperando al cliente')).toBeTruthy();
    actual = contacto;
    historial.push({ id: 2, autor: 'CLIENTE', texto: '¿Me confirma el horario del sábado?' });
    await act(async () => {
        await vi.advanceTimersByTimeAsync(10000);
    });

    expect(within(screen.getByRole('region', { name: 'Conversación' })).getByText('Por responder')).toBeTruthy();
    expect(within(screen.getByRole('log')).getByText('¿Me confirma el horario del sábado?')).toBeTruthy();
});

test('el administrador finaliza la conversación y ambos conservan el historial sin poder responder', async () => {
    let actual: ContactoApi = { ...contacto, estado: 'ATENDIDO' };
    const texto = 'Consulta resuelta.';
    const historial: MensajeContactoApi[] = [{ id: 1, autor: 'ADMINISTRADOR', texto }];
    const fetchSimulado = vi.fn(async (url: string, opciones: RequestInit) => {
        if (opciones.method === 'PUT' && url.endsWith('/42/finalizado')) {
            actual = { ...actual, estado: 'FINALIZADO' };
            return Response.json(actual);
        }
        return Response.json(url.endsWith('/mensajes') ? historial : [actual]);
    });
    vi.stubGlobal('fetch', fetchSimulado);
    const vista = render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Respondidas' }));
    fireEvent.click(await screen.findByRole('button', { name: /Horarios/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar conversación' }));

    expect(await screen.findByText('Conversación finalizada.')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Tu mensaje' })).toBeNull();
    expect(await within(screen.getByRole('log')).findByText(texto)).toBeTruthy();
    expect(fetchSimulado).toHaveBeenCalledWith(expect.stringContaining('/42/finalizado'),
        expect.objectContaining({ method: 'PUT' }));

    vista.unmount();
    render(<MemoryRouter><ConversacionesContacto /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Horarios/ }));
    expect(await within(screen.getByRole('log')).findByText(texto)).toBeTruthy();
    expect(screen.getByText('Conversación finalizada.')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Tu mensaje' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Finalizar conversación' })).toBeNull();
});

test('filtra los chats y marca como leídos solo los mensajes que abre', async () => {
    const nuevo = { ...contacto, sinLeer: true, fechaCreacion: '2026-12-14T21:10:00-03:00' };
    const cerrado = { ...contacto, id: 41, asunto: 'Consulta anterior', estado: 'FINALIZADO' };
    const fechaEnvio = '2026-12-15T00:20:00Z';
    const fetchSimulado = vi.fn(async (url: string, opciones: RequestInit) => {
        if (opciones.method === 'PUT') return new Response(null, { status: 204 });
        if (url.endsWith('/42/mensajes')) {
            return Response.json([{ id: 21, autor: 'CLIENTE', texto: '¿Puedo ir por la tarde?', fechaEnvio }]);
        }
        return Response.json([nuevo, cerrado]);
    });
    vi.stubGlobal('fetch', fetchSimulado);
    render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);

    expect(await screen.findByText('1 sin leer')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Consulta anterior/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Finalizadas' }));
    expect(screen.getByRole('button', { name: /Consulta anterior/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Por responder' }));
    fireEvent.click(screen.getByRole('button', { name: /Horarios/ }));

    const chat = screen.getByRole('log');
    await within(chat).findByText('¿Puedo ir por la tarde?');
    const hora = chat.querySelector(`time[datetime="${fechaEnvio}"]`);
    expect(hora?.textContent).toMatch(/14 dic.*2026.*21:20/);
    expect(fetchSimulado).toHaveBeenCalledWith(expect.stringContaining('/42/leido'),
        expect.objectContaining({ method: 'PUT', body: JSON.stringify({ hastaId: 21 }) }));
    expect(screen.queryByText('1 sin leer')).toBeNull();
});

test('el administrador puede reabrir un chat finalizado desde su historial', async () => {
    let actual: ContactoApi = { ...contacto, estado: 'FINALIZADO' };
    const fetchSimulado = vi.fn(async (url: string, opciones: RequestInit) => {
        if (opciones.method === 'PUT' && url.endsWith('/42/reabierto')) {
            actual = { ...contacto, estado: 'ATENDIDO' };
            return Response.json(actual);
        }
        return Response.json(url.endsWith('/mensajes') ? [] : [actual]);
    });
    vi.stubGlobal('fetch', fetchSimulado);
    render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: 'Finalizadas' }));
    fireEvent.click(await screen.findByRole('button', { name: /Horarios/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir conversación' }));

    expect(await screen.findByRole('textbox', { name: 'Tu mensaje' })).toBeTruthy();
    expect(fetchSimulado).toHaveBeenCalledWith(expect.stringContaining('/42/reabierto'),
        expect.objectContaining({ method: 'PUT' }));
    expect(within(screen.getByRole('log')).getByText(contacto.mensaje)).toBeTruthy();
});
