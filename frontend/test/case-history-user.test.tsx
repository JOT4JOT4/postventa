import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { CaseHistory } from '../src/cases/CaseHistory';
import { CaseHistoryEntry } from '../src/cases/case-api';

const history: CaseHistoryEntry[] = [
  { previousStatus: null, newStatus: 'Abierto', note: 'Registro inicial de solicitud',
    changedAt: '2026-10-25T10:00:00Z', userId: null, userName: null },
  { previousStatus: 'Abierto', newStatus: 'En revisión', note: null,
    changedAt: '2026-10-26T10:00:00Z', userId: 'co-1', userName: 'Coordinación de prueba' },
  { previousStatus: 'En revisión', newStatus: 'Aprobado', note: 'Antecedentes válidos.',
    changedAt: '2026-10-27T10:00:00Z' },
];

describe('HU-15: historial con fecha y usuario', () => {
  it('muestra para cada cambio su fecha y quién lo registró', () => {
    render(<CaseHistory history={history} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);

    expect(within(items[1]).getByText('Registrado por: Coordinación de prueba')).toBeInTheDocument();
    expect(items[1].querySelector('time')).toHaveAttribute('dateTime', '2026-10-26T10:00:00Z');
    expect(within(items[1]).queryByText('Usuario no registrado')).not.toBeInTheDocument();
  });

  it('indica "Usuario no registrado" en registros anteriores sin usuario', () => {
    render(<CaseHistory history={history} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');

    expect(within(items[0]).getByText('Usuario no registrado')).toBeInTheDocument();
    expect(within(items[2]).getByText('Usuario no registrado')).toBeInTheDocument();
    expect(screen.queryByText(/Registrado por: null/)).not.toBeInTheDocument();
  });
});
