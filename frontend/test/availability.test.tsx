
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  render,
  screen,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  AvailabilitySection,
} from '../src/exchanges/AvailabilitySection';

import {
  fetchMock,
  response,
} from './case-fixtures';

const product = {
  productId: 1,
  productName: 'Downtown',
  sku: '60380-1',
  active: true,
  warehouses: [
    {
      warehouseId: 2,
      warehouseName: 'Bodega Coquimbo',
      warehouseAddress: 'Coquimbo',
      availableQuantity: 14,
      reservedQuantity: 0,
    },
  ],
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('HU-09: consulta de disponibilidad', () => {

  it('consulta y muestra el producto y su bodega', async () => {
    fetchMock.mockResolvedValueOnce(
      response(product),
    );

    render(<AvailabilitySection />);

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText(
        'ID del producto de reemplazo',
      ),
      '1',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar disponibilidad',
      }),
    );

    expect(
      await screen.findByText('Downtown'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Bodega Coquimbo'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('14'),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/postventa/productos/1/disponibilidad',
      ),
      expect.objectContaining({
        headers: expect.any(Headers),
      }),
    );
  });

  it('rechaza un identificador inválido', async () => {
    render(<AvailabilitySection />);

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText(
        'ID del producto de reemplazo',
      ),
      '0',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar disponibilidad',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Ingresa un identificador de producto válido.',
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('informa cuando el producto no existe', async () => {
    fetchMock.mockResolvedValueOnce(
      response({
        message: 'El producto indicado no existe.',
      }, false),
    );

    render(<AvailabilitySection />);

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText(
        'ID del producto de reemplazo',
      ),
      '999',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar disponibilidad',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'El producto indicado no existe.',
    );
  });

  it('informa cuando una bodega no tiene stock', async () => {
    fetchMock.mockResolvedValueOnce(
      response({
        ...product,
        warehouses: [
          {
            ...product.warehouses[0],
            availableQuantity: 0,
          },
        ],
      }),
    );

    render(<AvailabilitySection />);

    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText(
        'ID del producto de reemplazo',
      ),
      '1',
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar disponibilidad',
      }),
    );

    expect(
      await screen.findByText('Sin stock'),
    ).toBeInTheDocument();
  });
});
