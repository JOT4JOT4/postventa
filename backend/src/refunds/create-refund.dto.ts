import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';

export class CreateRefundDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString({ message: 'El monto debe enviarse como texto.' })
  // Finanzas opera en pesos chilenos enteros (contrato de reembolsos v1).
  @Matches(/^[1-9]\d{0,12}$/, {
    message: 'El monto debe ser un entero positivo en pesos (CLP), sin decimales ni separador de miles.',
  })
  amount!: string;
}
