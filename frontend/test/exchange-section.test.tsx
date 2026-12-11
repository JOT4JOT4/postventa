
import {
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  ExchangeSection,
} from '../src/exchanges/ExchangeSection';

import {
  createExchange,
  listExchanges,
  getProductAvailability,
} from '../src/exchanges/exchange-api';

import {
  getReturns,
} from '../src/returns/return-api';

vi.mock('../src/exchanges/exchange-api', () => ({
  createExchange: vi.fn(),
  listExchanges: vi.fn(),
  getProductAvailability: vi.fn(),
}));

vi.mock('../src/returns/return-api', () => ({
  getReturns: vi.fn(),
}));

describe('HU-08 / HU-09: formulario de cambios', () => {

  const originalReturn = {
    id: 30,
    caseId: 15,
    purchaseId: 25,
    customerId: 10,
    purchaseItemId: 40,
    productId: 1,
    productName: 'Downtown',
    quantity: 2,
    returnDate: '2026-12-09',
    reason: 'Producto defectuoso',
  };

  const reception = {
    status: 'Recibida apta' as const,
    warehouseId: 2,
    warehouseName: 'Bodega Coquimbo',
    quantity: 2,
    recordedAt: null,
    movements: [],
  };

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

  const exchange = {
    id: 8,
    caseId: 15,
    replacementProductId: 1,
    justification: 'Producto defectuoso',
    returnId: 30,
    originalProductId: 1,
    quantity: 2,
    status: 'Pendiente de despacho',
  };

  beforeEach(() => {

    vi.resetAllMocks();

    vi.mocked(listExchanges)
      .mockResolvedValue([]);

    vi.mocked(getReturns)
      .mockResolvedValue({
        returns: [originalReturn],
        products: [],
        reception,
      });

    vi.mocked(getProductAvailability)
      .mockResolvedValue(product);

    vi.mocked(createExchange)
      .mockResolvedValue(exchange);
  });

  async function openExchange() {

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Aprobado"
        canManage={true}
        stepNumber="06"
        requirement="required"
      />
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    await screen.findByLabelText(
      'ID del producto de reemplazo',
    );

    return user;
  }

  async function searchProduct(
    user: ReturnType<typeof userEvent.setup>,
  ) {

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

    await screen.findByText(
      'Bodega Coquimbo',
    );
  }

  async function fillJustification(
    user: ReturnType<typeof userEvent.setup>,
  ) {

    await user.type(
      screen.getByLabelText(
        'Justificación del cambio',
      ),
      'Producto defectuoso',
    );
  }

  it('registra un cambio desde el formulario', async () => {

    const user = await openExchange();

    expect(
      screen.getByText('Downtown (#1)'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Recibida apta'),
    ).toBeInTheDocument();

    const registerButton = screen.getByRole(
      'button',
      { name: 'Registrar cambio' },
    );

    expect(registerButton).toBeDisabled();

    await searchProduct(user);

    await fillJustification(user);

    expect(registerButton).toBeEnabled();

    await user.click(registerButton);

    await waitFor(() => {

      expect(createExchange)
        .toHaveBeenCalledWith(15, {
          replacementProductId: 1,
          justification: 'Producto defectuoso',
        });
    });

    expect(
      await screen.findByText(
        /Cambio #8 registrado/,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Pendiente de despacho'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Registrar cambio',
      }),
    ).not.toBeInTheDocument();
  });

  it('bloquea el cambio cuando no existe stock', async () => {

    vi.mocked(getProductAvailability)
      .mockResolvedValue({
        ...product,
        warehouses: [
          {
            ...product.warehouses[0],
            availableQuantity: 0,
          },
        ],
      });

    const user = await openExchange();

    await searchProduct(user);

    await fillJustification(user);

    expect(
      screen.getByText('Sin stock'),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Registrar cambio',
      }),
    ).toBeDisabled();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('bloquea el cambio sin recepción confirmada', async () => {

    vi.mocked(getReturns)
      .mockResolvedValue({
        returns: [originalReturn],
        products: [],
        reception: {
          ...reception,
          status: 'Pendiente de recepción',
          quantity: null,
        },
      });

    const user = await openExchange();

    await searchProduct(user);

    await fillJustification(user);

    expect(
      screen.getByText('Pendiente de recepción'),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Registrar cambio',
      }),
    ).toBeDisabled();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('bloquea el cambio sin devolución registrada', async () => {

    vi.mocked(getReturns)
      .mockResolvedValue({
        returns: [],
        products: [],
        reception: null,
      });

    const user = await openExchange();

    await searchProduct(user);

    await fillJustification(user);

    expect(
      screen.getByText(
        /Debes registrar primero la devolución/,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Registrar cambio',
      }),
    ).toBeDisabled();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('invalida la disponibilidad al cambiar el ID', async () => {

    const user = await openExchange();

    await searchProduct(user);

    await fillJustification(user);

    const registerButton = screen.getByRole(
      'button',
      { name: 'Registrar cambio' },
    );

    expect(registerButton).toBeEnabled();

    const productInput = screen.getByLabelText(
      'ID del producto de reemplazo',
    );

    await user.clear(productInput);

    await user.type(productInput, '3');

    expect(registerButton).toBeDisabled();

    expect(
      screen.queryByText('Bodega Coquimbo'),
    ).not.toBeInTheDocument();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('muestra un cambio previamente registrado', async () => {

    vi.mocked(listExchanges)
      .mockResolvedValue([exchange]);

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Aprobado"
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    expect(
      await screen.findByText(
        /Cambio #8 registrado/,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Producto defectuoso'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Registrar cambio',
      }),
    ).not.toBeInTheDocument();

    expect(getReturns)
      .not.toHaveBeenCalled();
  });

  it('permite consultar cambios de un caso cerrado', async () => {

    vi.mocked(listExchanges)
      .mockResolvedValue([{
        ...exchange,
        status: 'Despacho sin verificar',
        caseStatus: 'Cerrado',
      }]);

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Cerrado"
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    expect(
      await screen.findByText(
        /Cambio #8 registrado/,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Despacho sin verificar'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Registrar cambio',
      }),
    ).not.toBeInTheDocument();
  });

  it('informa si Inventario ya no tiene stock al registrar', async () => {

    vi.mocked(createExchange)
      .mockRejectedValue(
        new Error(
          'No existe stock suficiente para realizar el cambio.',
        ),
      );

    const user = await openExchange();

    await searchProduct(user);

    await fillJustification(user);

    await user.click(
      screen.getByRole('button', {
        name: 'Registrar cambio',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No existe stock suficiente',
    );

    expect(
      screen.queryByText(/Cambio #8 registrado/),
    ).not.toBeInTheDocument();
  });

  it.each([
    {
      status: 'Sin evidencia' as const,
      quantity: 0,
      movementIds: [],
    },
    {
      status: 'Despacho parcial' as const,
      quantity: 1,
      movementIds: [200],
    },
    {
      status: 'Evidencia compatible' as const,
      quantity: 2,
      movementIds: [200],
    },
    {
      status: 'Inconsistencia de despacho' as const,
      quantity: null,
      movementIds: [200, 201],
    },
  ])('muestra el estado $status', async evidence => {

    vi.mocked(listExchanges)
      .mockResolvedValue([{
        ...exchange,
        status: 'Despacho sin verificar',
        dispatchEvidence: {
          status: evidence.status,
          expectedQuantity: 2,
          dispatchedQuantity: evidence.quantity,
          movementIds: evidence.movementIds,
          observation: 'Resultado de la consulta.',
        },
      }]);

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Aprobado"
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    const panel = await screen.findByRole(
      'group',
      {
        name: 'Evidencia de despacho en Inventario',
      },
    );

    expect(
      within(panel).getByText(evidence.status),
    ).toBeInTheDocument();

    expect(
      within(panel).getByText(
        'Resultado de la consulta.',
      ),
    ).toBeInTheDocument();

    expect(
      within(panel).getByText(
        evidence.movementIds.length > 0
          ? evidence.movementIds
              .map(id => `#${id}`)
              .join(', ')
          : 'Sin movimientos',
      ),
    ).toBeInTheDocument();

    if (evidence.quantity === null) {
      expect(
        within(panel).getByText('No determinada'),
      ).toBeInTheDocument();
    }

    expect(
      screen.getByText('Despacho sin verificar'),
    ).toBeInTheDocument();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('permite mostrar cambios sin evidencia incluida', async () => {

    vi.mocked(listExchanges)
      .mockResolvedValue([exchange]);

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Aprobado"
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    const panel = await screen.findByRole(
      'group',
      {
        name: 'Evidencia de despacho en Inventario',
      },
    );

    expect(
      within(panel).getByText(
        'Pendiente de consulta',
      ),
    ).toBeInTheDocument();

    expect(
      within(panel).getByText(
        /Utiliza Actualizar cambio/,
      ),
    ).toBeInTheDocument();
  });

  it('actualiza la evidencia de despacho', async () => {

    vi.mocked(listExchanges)
      .mockResolvedValueOnce([exchange])
      .mockResolvedValueOnce([{
        ...exchange,
        status: 'Despacho sin verificar',
        dispatchEvidence: {
          status: 'Evidencia compatible',
          expectedQuantity: 2,
          dispatchedQuantity: 2,
          movementIds: [200],
          observation:
            'El egreso coincide con el reemplazo.',
        },
      }]);

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Aprobado"
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    expect(
      await screen.findByText(
        'Pendiente de consulta',
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Actualizar cambio',
      }),
    );

    expect(
      await screen.findByText(
        'Evidencia compatible',
      ),
    ).toBeInTheDocument();

    expect(listExchanges)
      .toHaveBeenCalledTimes(2);

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('permite al Asistente consultar stock sin mostrar el formulario de registro', async () => {

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Aprobado"
        canManage={false}
        requirement="required"
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    expect(
      await screen.findByText(
        /Tu rol permite consultar los cambios registrados/,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Recibida apta'),
    ).toBeInTheDocument();

    await searchProduct(user);

    expect(getProductAvailability)
      .toHaveBeenCalledWith(1);

    expect(
      screen.getByText('Con stock reportado'),
    ).toBeInTheDocument();

    expect(
      screen.queryByLabelText(
        'Justificación del cambio',
      ),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Registrar cambio',
      }),
    ).not.toBeInTheDocument();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

  it('permite al Asistente consultar un cambio y su evidencia de despacho', async () => {

    vi.mocked(listExchanges)
      .mockResolvedValue([{
        ...exchange,
        status: 'Despacho sin verificar',
        dispatchEvidence: {
          status: 'Evidencia compatible',
          expectedQuantity: 2,
          dispatchedQuantity: 2,
          movementIds: [200],
          observation:
            'El egreso coincide con el reemplazo.',
        },
      }]);

    const user = userEvent.setup();

    render(
      <ExchangeSection
        caseId={15}
        status="Cerrado"
        canManage={false}
      />,
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar cambio',
      }),
    );

    expect(
      await screen.findByText(
        /Cambio #8 registrado/,
      ),
    ).toBeInTheDocument();

    const panel = screen.getByRole('group', {
      name: 'Evidencia de despacho en Inventario',
    });

    expect(
      within(panel).getByText(
        'Evidencia compatible',
      ),
    ).toBeInTheDocument();

    expect(
      within(panel).getByText('#200'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Registrar cambio',
      }),
    ).not.toBeInTheDocument();

    expect(createExchange)
      .not.toHaveBeenCalled();
  });

});
