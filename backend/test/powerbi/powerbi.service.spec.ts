import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { PowerBIService } from '../../src/powerbi/powerbi.service';

const mockAcquireToken = jest.fn();

jest.mock('@azure/msal-node', () => ({
  ConfidentialClientApplication: jest.fn().mockImplementation(() => ({
    acquireTokenByClientCredential: mockAcquireToken,
  })),
}));

describe('PowerBIService', () => {
  const settings = {
    POWERBI_TENANT_ID: 'tenant-id',
    POWERBI_CLIENT_ID: 'client-id',
    POWERBI_CLIENT_SECRET: 'server-only-secret',
    POWERBI_WORKSPACE_ID: 'workspace-id',
    POWERBI_REPORT_ID: 'report-id',
  };
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    mockAcquireToken.mockResolvedValue({ accessToken: 'aad-access-token' });
    fetchMock = jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({
        id: 'report-id',
        embedUrl: 'https://app.powerbi.com/reportEmbed?reportId=report-id',
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        token: 'short-lived-embed-token',
        expiration: '2026-12-10T21:00:00Z',
      }), { status: 200 }));
  });

  afterEach(() => fetchMock.mockRestore());

  it('obtiene informe y token de solo lectura sin devolver credenciales del servidor', async () => {
    const service = new PowerBIService(new ConfigService(settings));
    const result = await service.getEmbedConfig();

    expect(result).toEqual({
      id: 'report-id',
      embedUrl: 'https://app.powerbi.com/reportEmbed?reportId=report-id',
      embedToken: 'short-lived-embed-token',
      tokenType: 'Embed',
      expiration: '2026-12-10T21:00:00Z',
    });
    expect(JSON.stringify(result)).not.toContain(settings.POWERBI_CLIENT_SECRET);
    expect(ConfidentialClientApplication).toHaveBeenCalledWith({
      auth: {
        authority: 'https://login.microsoftonline.com/tenant-id',
        clientId: 'client-id',
        clientSecret: settings.POWERBI_CLIENT_SECRET,
      },
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.powerbi.com/v1.0/myorg/groups/workspace-id/reports/report-id/GenerateToken',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ accessLevel: 'View' }),
      }),
    );
  });

  it('falla explícitamente si faltan variables de configuración', async () => {
    const service = new PowerBIService(new ConfigService({}));
    await expect(service.getEmbedConfig()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
