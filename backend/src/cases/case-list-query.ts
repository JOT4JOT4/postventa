import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { PositiveIdPipe } from '../positive-id.pipe';
import { RequestType } from '../requests/request.types';
import { CaseStatus } from './case.types';

/** Criterios opcionales de búsqueda del listado de casos (HU-13). */
export interface CaseListFilters {
  id?: number;
  type?: RequestType;
  status?: CaseStatus;
}

const ALLOWED_PARAMS = ['id', 'type', 'status'];
const TYPES: string[] = Object.values(RequestType);
const STATUSES: string[] = Object.values(CaseStatus);

function readParam(query: Record<string, unknown>, key: string, label: string): string | undefined {
  const value = query[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new BadRequestException(`El filtro de ${label} debe indicarse una sola vez.`);
  }
  const trimmed = value.trim();
  if (!trimmed) throw new BadRequestException(`El filtro de ${label} no puede estar vacío.`);
  return trimmed;
}

/**
 * Valida los query params de `GET /postventa/solicitudes`. Sin parámetros devuelve `{}`,
 * por lo que el listado se comporta como en HU-12. Responde 400 en español ante
 * parámetros desconocidos, repetidos, vacíos o con valores fuera del dominio.
 */
@Injectable()
export class CaseListQueryPipe implements PipeTransform<Record<string, unknown>, CaseListFilters> {
  transform(query: Record<string, unknown> | undefined): CaseListFilters {
    const params = query ?? {};
    if (Object.keys(params).some(key => !ALLOWED_PARAMS.includes(key))) {
      throw new BadRequestException('Parámetro de búsqueda no permitido. Usa solo id, type o status.');
    }
    const filters: CaseListFilters = {};
    const id = readParam(params, 'id', 'identificador');
    if (id !== undefined) filters.id = new PositiveIdPipe().transform(id);
    const type = readParam(params, 'type', 'tipo');
    if (type !== undefined) {
      if (!TYPES.includes(type)) {
        throw new BadRequestException(`El tipo indicado no es válido. Usa ${TYPES.join(', ')}.`);
      }
      filters.type = type as RequestType;
    }
    const status = readParam(params, 'status', 'estado');
    if (status !== undefined) {
      if (!STATUSES.includes(status)) {
        throw new BadRequestException(`El estado indicado no es válido. Usa ${STATUSES.join(', ')}.`);
      }
      filters.status = status as CaseStatus;
    }
    return filters;
  }
}
