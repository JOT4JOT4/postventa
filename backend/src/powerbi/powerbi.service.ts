import {
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfidentialClientApplication } from '@azure/msal-node';
import { EmbedConfigDto } from './dto/embed-config.dto';

const POWER_BI_SCOPE = 'https://analysis.windows.net/powerbi/api/.default';
const POWER_BI_API = 'https://api.powerbi.com/v1.0/myorg';

interface PowerBIReport {
  id: string;
  embedUrl: string;
}

interface PowerBIEmbedToken {
  token: string;
  expiration: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

@Injectable()
export class PowerBIService {
  private client?: ConfidentialClientApplication;

  constructor(private readonly config: ConfigService) {}

  async getEmbedConfig(): Promise<EmbedConfigDto> {
    const tenantId = this.requiredSetting('POWERBI_TENANT_ID');
    const clientId = this.requiredSetting('POWERBI_CLIENT_ID');
    const clientSecret = this.requiredSetting('POWERBI_CLIENT_SECRET');
    const workspaceId = this.requiredSetting('POWERBI_WORKSPACE_ID');
    const reportId = this.requiredSetting('POWERBI_REPORT_ID');

    try {
      const accessToken = await this.getAccessToken(tenantId, clientId, clientSecret);
      const report = await this.getReport(accessToken, workspaceId, reportId);
      const embedToken = await this.generateEmbedToken(accessToken, workspaceId, reportId);

      return {
        id: report.id,
        embedUrl: report.embedUrl,
        embedToken: embedToken.token,
        tokenType: 'Embed',
        expiration: embedToken.expiration,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        'No fue posible obtener la configuración del informe de Power BI.',
      );
    }
  }

  private requiredSetting(name: string): string {
    const value = this.config.get<string>(name)?.trim();
    if (!value) {
      throw new ServiceUnavailableException(
        'La integración de Power BI no está configurada en el servidor.',
      );
    }
    return value;
  }

  private async getAccessToken(
    tenantId: string,
    clientId: string,
    clientSecret: string,
  ): Promise<string> {
    this.client ??= new ConfidentialClientApplication({
      auth: {
        authority: `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}`,
        clientId,
        clientSecret,
      },
    });

    const result = await this.client.acquireTokenByClientCredential({
      scopes: [POWER_BI_SCOPE],
    });
    if (!result?.accessToken) {
      throw new ServiceUnavailableException(
        'No fue posible autenticar el servicio con Power BI.',
      );
    }
    return result.accessToken;
  }

  private async getReport(
    accessToken: string,
    workspaceId: string,
    reportId: string,
  ): Promise<PowerBIReport> {
    const result = await this.powerBIRequest(
      `${POWER_BI_API}/groups/${encodeURIComponent(workspaceId)}/reports/${encodeURIComponent(reportId)}`,
      accessToken,
    );
    if (
      !isRecord(result)
      || typeof result.id !== 'string'
      || typeof result.embedUrl !== 'string'
    ) {
      throw new ServiceUnavailableException(
        'Power BI devolvió una configuración de informe inválida.',
      );
    }
    return { id: result.id, embedUrl: result.embedUrl };
  }

  private async generateEmbedToken(
    accessToken: string,
    workspaceId: string,
    reportId: string,
  ): Promise<PowerBIEmbedToken> {
    const result = await this.powerBIRequest(
      `${POWER_BI_API}/groups/${encodeURIComponent(workspaceId)}/reports/${encodeURIComponent(reportId)}/GenerateToken`,
      accessToken,
      { accessLevel: 'View' },
    );
    if (
      !isRecord(result)
      || typeof result.token !== 'string'
      || typeof result.expiration !== 'string'
    ) {
      throw new ServiceUnavailableException(
        'Power BI no devolvió un token de inserción válido.',
      );
    }
    return { token: result.token, expiration: result.expiration };
  }

  private async powerBIRequest(
    url: string,
    accessToken: string,
    body?: { accessLevel: 'View' },
  ): Promise<unknown> {
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      throw new ServiceUnavailableException(
        'Power BI no pudo completar la solicitud del informe.',
      );
    }
    return response.json() as Promise<unknown>;
  }
}
