
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateExchangeDto {

  @IsInt({
    message: 'El identificador del reemplazo debe ser entero.',
  })
  @Min(1, {
    message: 'El identificador debe ser mayor que cero.',
  })
  @Max(2147483647)
  replacementProductId!: number;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({
    message: 'La justificación debe ser un texto.',
  })
  @Length(1, 2000, {
    message: 'La justificación debe contener entre 1 y 2000 caracteres.',
  })
  justification!: string;
}
