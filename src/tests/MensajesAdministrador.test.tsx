import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { MensajesAdministrador } from '../paginas/GestionAdministrador';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test('retira del panel el mensaje cuando el servidor confirma la respuesta', async () => {
    const contacto = {
        id: 42,
        nombreCompleto: 'Sofía Pérez',
        correo: 'sofia@example.com',
        asunto: 'Horarios',
        mensaje: '¿Cuándo abren?',
        estado: 'PENDIENTE',
    };
    const respuesta = 'Atendemos desde las 9:00.';
    const respondido = { ...contacto, respuesta, estado: 'ATENDIDO' };
    const atendidoAnterior = { ...respondido, id: 41, mensaje: 'Consulta anterior' };
    const fetchSimulado = vi.fn()
        .mockResolvedValueOnce(Response.json([contacto, atendidoAnterior]))
        .mockResolvedValueOnce(Response.json({ detail: 'No se pudo registrar la respuesta.' }, { status: 500 }))
        .mockResolvedValueOnce(Response.json(respondido));
    vi.stubGlobal('fetch', fetchSimulado);
    render(<MemoryRouter><MensajesAdministrador /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Responder' }));
    const enviar = screen.getByRole<HTMLButtonElement>('button', { name: 'Registrar respuesta' });
    expect(enviar.disabled).toBe(true);
    expect(screen.queryByText(atendidoAnterior.mensaje)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Marcar atendido' })).toBeNull();

    const campo = screen.getByRole('textbox', { name: 'Respuesta para Sofía Pérez' });
    fireEvent.change(campo, { target: { value: respuesta } });
    fireEvent.click(screen.getByRole('button', { name: 'Responder luego' }));

    expect(screen.getByText(contacto.mensaje)).toBeTruthy();
    expect(screen.getByText('PENDIENTE')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
    expect(fetchSimulado).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Responder' }));
    expect(screen.getByDisplayValue(respuesta)).toBeTruthy();
    const reintentarEnvio = screen.getByRole('button', { name: 'Registrar respuesta' });
    fireEvent.click(reintentarEnvio);
    expect(await screen.findByText('No se pudo registrar la respuesta.')).toBeTruthy();
    expect(screen.getByDisplayValue(respuesta)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Marcar atendido' })).toBeNull();

    fireEvent.click(reintentarEnvio);
    expect(await screen.findByText('No hay mensajes pendientes.')).toBeTruthy();
    expect(screen.queryByText(contacto.mensaje)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(fetchSimulado).toHaveBeenCalledTimes(3);
    expect(fetchSimulado).toHaveBeenNthCalledWith(3, expect.stringContaining('/42/respuesta'),
        expect.objectContaining({ method: 'POST', body: JSON.stringify({ respuesta }) }));
});
