import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import Contacto from '../paginas/Contacto';
import { MemoryRouter } from 'react-router-dom';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function rellenarContacto() {
  render(<Contacto />);
  fireEvent.change(screen.getByPlaceholderText('Ej: María González'), {
    target: { value: 'María González' },
  });
  fireEvent.change(screen.getByPlaceholderText('ejemplo@correo.com'), {
    target: { value: 'maria@example.com' },
  });
  fireEvent.change(screen.getByPlaceholderText('Escribe tu consulta aquí...'), {
    target: { value: 'Consulta de prueba' },
  });
}

test('envía el contacto y espera al servidor antes de confirmar', async () => {
  let confirmar!: (respuesta: Response) => void;
  const peticion = new Promise<Response>((resolve) => {
    confirmar = resolve;
  });
  const fetchSimulado = vi.fn().mockReturnValue(peticion);
  vi.stubGlobal('fetch', fetchSimulado);
  rellenarContacto();

  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));

  expect(fetchSimulado).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('/api/contactos'),
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombreCompleto: 'María González',
        correo: 'maria@example.com',
        telefono: '',
        asunto: 'Consulta General',
        mensaje: 'Consulta de prueba',
      }),
    }),
  );
  expect(screen.queryByText('¡Mensaje enviado con éxito!')).toBeNull();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Enviando…' }).disabled).toBe(true);

  confirmar(new Response(null, { status: 201 }));
  expect(await screen.findByText('¡Mensaje enviado con éxito!')).toBeTruthy();
});

test('conserva el mensaje si el servidor rechaza el envío', async () => {
  const alerta = vi.spyOn(window, 'alert').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 400 })));
  rellenarContacto();

  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));

  await waitFor(() => expect(alerta).toHaveBeenCalledWith(expect.stringContaining('Revisa el formato')));
  expect(screen.queryByText('¡Mensaje enviado con éxito!')).toBeNull();
  expect(screen.getByDisplayValue('Consulta de prueba')).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Enviar Mensaje' }).disabled).toBe(false);
});

test('usa los datos de la sesión y oculta los campos personales', async () => {
  const fetchSimulado = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal('fetch', fetchSimulado);
  render(
    <MemoryRouter>
      <Contacto sesion={{
        id: 42, nombre: 'María González', correo: 'maria@example.com', rol: 'cliente', accessToken: 'token-cliente',
      }} />
    </MemoryRouter>,
  );

  expect(screen.queryByPlaceholderText('Ej: María González')).toBeNull();
  expect(screen.queryByPlaceholderText('ejemplo@correo.com')).toBeNull();
  expect(screen.queryByPlaceholderText('+56912345678')).toBeNull();

  fireEvent.change(screen.getByPlaceholderText('Escribe tu consulta aquí...'), {
    target: { value: 'Consulta desde mi cuenta' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar Mensaje' }));

  expect(fetchSimulado).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('/api/contactos'),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        nombreCompleto: 'María González',
        correo: 'maria@example.com',
        telefono: '',
        asunto: 'Consulta General',
        mensaje: 'Consulta desde mi cuenta',
      }),
    }),
  );
  expect((await screen.findByRole('link', { name: 'Ver mis conversaciones' })).getAttribute('href')).toBe('/perfil/cliente/mensajes');
});
