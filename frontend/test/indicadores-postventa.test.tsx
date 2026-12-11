import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { IndicadoresPostventa } from '../src/modules/postventa/pages/IndicadoresPostventa';

vi.mock('powerbi-client', () => ({
  models: { TokenType: { Embed: 1 } },
}));

vi.mock('powerbi-client-react', () => ({
  PowerBIEmbed: ({ embedConfig }: { embedConfig: { id: string } }) => (
    <div data-testid="powerbi-report" data-report-id={embedConfig.id} />
  ),
}));

describe('IndicadoresPostventa', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('solicita al backend la configuración y presenta el informe', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      id: 'report-id',
      embedUrl: 'https://app.powerbi.com/reportEmbed',
      embedToken: 'short-lived-token',
      tokenType: 'Embed',
      expiration: '2026-12-10T21:00:00Z',
    }), { status: 200 }));

    render(<IndicadoresPostventa canView />);

    expect(await screen.findByTestId('powerbi-report')).toHaveAttribute('data-report-id', 'report-id');
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/powerbi\/postventa\/embed-config$/),
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('no solicita credenciales de inserción a un rol sin acceso', () => {
    render(<IndicadoresPostventa canView={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Coordinadores y Administradores');
    expect(fetch).not.toHaveBeenCalled();
  });
});
