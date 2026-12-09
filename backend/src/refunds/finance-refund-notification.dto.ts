import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class FinanceRefundNotificationDto {
  @IsIn(['aprobado', 'rechazado'], {
    message: 'El estado debe ser aprobado o rechazado.',
  })
  estado!: 'aprobado' | 'rechazado';

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  id_operacion_finanzas!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  detalle?: string;
}
