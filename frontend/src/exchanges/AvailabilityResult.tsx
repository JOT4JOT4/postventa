import type { ProductAvailability } from './exchange-api';

export function AvailabilityResult({ product }: { product: ProductAvailability }) {
  const hasStock = product.active && product.warehouses.some(row => row.availableQuantity > 0);
  return (
<div className="exchange-inventory-box">

          <div className="exchange-inventory-header">
            <strong>{product.productName}</strong>

            <span
              className={`exchange-badge ${
                hasStock ? 'available' : 'unavailable'
              }`}
            >
              {hasStock
                ? 'Con stock reportado'
                : 'Sin stock'}
            </span>
          </div>

          <p>
            SKU: {product.sku} ·{' '}
            {product.active
              ? 'Producto activo'
              : 'Producto inactivo'}
          </p>

          {product.warehouses.length > 0 ? (

            <div className="exchange-table-wrapper">
              <table className="exchange-table">

                <thead>
                  <tr>
                    <th>Bodega</th>
                    <th>Disponible</th>
                    <th>Reservado</th>
                  </tr>
                </thead>

                <tbody>
                  {product.warehouses.map(warehouse => (
                    <tr key={warehouse.warehouseId}>
                      <td>
                        <strong>
                          {warehouse.warehouseName}
                        </strong>
                        <small>
                          {warehouse.warehouseAddress}
                        </small>
                      </td>

                      <td>
                        {warehouse.availableQuantity}
                      </td>

                      <td>
                        {warehouse.reservedQuantity}
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>

          ) : (
            <p>No existen bodegas asociadas al producto.</p>
          )}

          <p className="field-hint">
            Esta consulta no realiza reservas ni modifica
            el stock de Inventario.
          </p>
        </div>
  );
}
