import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import ListaServicios from '../componentes/organismos/ListaServicios';

test('filtra los servicios recibidos del servidor por categoría', async () => {
    vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify([
                    {
                        codigo: 'SV001',
                        nombre: 'Consulta general',
                        categoria: 'Consultas',
                        precioClp: 15000,
                    },
                    {
                        codigo: 'SV002',
                        nombre: 'Cirugía menor',
                        categoria: 'Cirugía',
                        precioClp: 35000,
                    },
                ]),
                { status: 200 },
            ),
        ),
    );
    render(
        <MemoryRouter>
            <ListaServicios />
        </MemoryRouter>,
    );
    await screen.findByText('Cirugía menor');
    expect(
        screen.getByRole('img', { name: 'Consulta general' }).getAttribute('src'),
    ).toBe('/img/consulta-general.jpg');
    fireEvent.change(screen.getByLabelText('Filtrar por categoría'), {
        target: { value: 'Cirugía' },
    });
    expect(screen.getByText('Cirugía menor')).toBeTruthy();
    expect(screen.queryByText('Consulta general')).toBeNull();
});

test('permite recuperar el catálogo cuando Compras se está iniciando', async () => {
    const fetchSimulado = vi.fn()
        .mockResolvedValueOnce(Response.json({}, { status: 503 }))
        .mockResolvedValueOnce(Response.json([{
            codigo: 'VA001',
            nombre: 'Vacuna antirrábica canina',
            categoria: 'Vacunación',
            precioClp: 12000,
        }]));
    vi.stubGlobal('fetch', fetchSimulado);

    render(<MemoryRouter><ListaServicios /></MemoryRouter>);

    expect((await screen.findByRole('alert')).textContent).toMatch(/todavía no está disponible/);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    const foto = await screen.findByRole('img', { name: 'Vacuna antirrábica canina' });
    expect(foto.getAttribute('src')).toBe('/img/vacuna-antirrabica-canina.jpg');
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
});

test('deja de esperar cuando el catálogo no responde', async () => {
    vi.useFakeTimers();
    try {
        vi.stubGlobal('fetch', vi.fn((_url: string, opciones: RequestInit) =>
            new Promise<Response>((_resolver, rechazar) => {
                opciones.signal?.addEventListener('abort', () => rechazar(opciones.signal?.reason), { once: true });
            })
        ));
        render(<MemoryRouter><ListaServicios /></MemoryRouter>);
        expect(screen.getByRole('status').textContent).toContain('Cargando servicios');

        await act(async () => {
            await vi.advanceTimersByTimeAsync(8000);
        });

        expect(screen.getByRole('alert').textContent).toMatch(/demorando más de lo habitual/);
        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
    } finally {
        vi.useRealTimers();
    }
});
