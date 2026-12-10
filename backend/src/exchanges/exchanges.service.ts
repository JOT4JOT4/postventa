
import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  InventoryStockGateway,
  ProductAvailability,
} from './inventory-stock.gateway';

@Injectable()
export class ExchangesService {
  constructor(
    private readonly inventory: InventoryStockGateway,
  ) {}

  async findAvailability(
    productId: number,
  ): Promise<ProductAvailability> {

    let product: ProductAvailability | null;

    try {
      product = await this.inventory.findAvailability(
        productId,
      );
    } catch {
      throw new ServiceUnavailableException(
        'No fue posible consultar la disponibilidad en Inventario.',
      );
    }

    if (!product) {
      throw new NotFoundException(
        'El producto indicado no existe.',
      );
    }

    return product;
  }
}
