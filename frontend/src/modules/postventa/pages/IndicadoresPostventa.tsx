import { useEffect, useState } from 'react';
import { models } from 'powerbi-client';
import { PowerBIEmbed } from 'powerbi-client-react';
import { authFetch } from '../../../auth/auth-api';
import './indicadores-postventa.css';

interface EmbedConfig {
  id: string;
  embedUrl: string;
  embedToken: string;
  tokenType: 'Embed';
  expiration: string;
}

interface ApiError {
  message?: string | string[];
}

const apiUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

async function loadEmbedConfig(signal: AbortSignal): Promise<EmbedConfig> {
  let response: Response;
  try {
    response = await authFetch(`${apiUrl}/powerbi/postventa/embed-config`, {
      signal,
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor de Postventa.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as ApiError;
    throw new Error(
      Array.isArray(body.message)
        ? body.message.join(' ')
        : body.message ?? 'No fue posible cargar los indicadores.',
    );
  }
  return response.json() as Promise<EmbedConfig>;
}

interface Props {
  canView: boolean;
}

export function IndicadoresPostventa({ canView }: Props) {
  const [config, setConfig] = useState<EmbedConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(canView);

  useEffect(() => {
    if (!canView) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    void loadEmbedConfig(controller.signal).then(
      setConfig,
      (reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'No fue posible cargar los indicadores.');
        }
      },
    ).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [canView]);

  if (!canView) {
    return (
      <main id="main-content" tabIndex={-1} className="postventa-page">
        <section className="indicators-message" role="alert">
          <h1>Acceso restringido</h1>
          <p>Se requiere acceso activo al módulo de Postventa.</p>
        </section>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="postventa-page indicators-page">
      <header className="indicators-heading">
        <div>
          <p className="indicators-eyebrow">Analítica de servicio</p>
          <h1>Indicadores de Postventa</h1>
          <p>Informe integrado desde Power BI.</p>
        </div>
      </header>
      {loading && <p className="indicators-message" role="status">Cargando informe…</p>}
      {error && (
        <section className="indicators-message indicators-error" role="alert">
          <h2>No se pudo cargar el informe</h2>
          <p>{error}</p>
        </section>
      )}
      {config && (
        <section className="indicators-report" aria-label="Informe Power BI de Postventa">
          <PowerBIEmbed
            embedConfig={{
              type: 'report',
              id: config.id,
              embedUrl: config.embedUrl,
              accessToken: config.embedToken,
              tokenType: models.TokenType.Embed,
              settings: {
                panes: {
                  filters: { visible: false },
                  pageNavigation: { visible: true },
                },
              },
            }}
            cssClassName="indicators-report-frame"
          />
        </section>
      )}
    </main>
  );
}

export default IndicadoresPostventa;
