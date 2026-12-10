
import { useState } from 'react';
import type { FormEvent } from 'react';

import { getProductAvailability } from './exchange-api';
import type { ProductAvailability } from './exchange-api';

import './exchange.css';

interface Props {
  embedded?: boolean;
  disabled?: boolean;
  onAvailabilityChange?: (
    product: ProductAvailability | null
  ) => void;
  onBusyChange?: (busy: boolean) => void;
}

export function AvailabilitySection({
  embedded = false,
  disabled = false,
  onAvailabilityChange,
  onBusyChange,
}: Props) {

  const [productId, setProductId] = useState('');
  const [product, setProduct] =
    useState<ProductAvailability | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function changeProductId(value: string) {

    setProductId(value);
    setProduct(null);
    setError('');

    onAvailabilityChange?.(null);
  }

  async function search(event: FormEvent<HTMLFormElement>) {

    event.preventDefault();

    if (loading || disabled) return;

    setError('');
    setProduct(null);
    onAvailabilityChange?.(null);

    const id = Number(productId);

    if (
      !/^\d+$/.test(productId.trim()) ||
      !Number.isInteger(id) ||
      id <= 0 ||
      id > 2147483647
    ) {
      setError(
        'Ingresa un identificador de producto válido.',
      );

      return;
    }

    setLoading(true);
    onBusyChange?.(true);

    try {

      const result = await getProductAvailability(id);

      setProduct(result);
      onAvailabilityChange?.(result);

    } catch (failure) {

      setError(
        failure instanceof Error
          ? failure.message
          : 'No fue posible consultar la disponibilidad.',
      );

    } finally {

      setLoading(false);
      onBusyChange?.(false);
    }
  }

  const hasStock =
    product?.active === true &&
    product.warehouses.some(
      warehouse => warehouse.availableQuantity > 0,
    );

  const content = (
    <>
      <form
        className="exchange-availability-form"
        onSubmit={search}
      >
        <div className="field-group">
          <label htmlFor="exchange-product-id">
            ID del producto de reemplazo
          </label>

          <div className="exchange-search-row">
            <input
              id="exchange-product-id"
              type="text"
              placeholder="Ingresa el ID del producto"
              inputMode="numeric"
              maxLength={10}
              value={productId}
              disabled={loading || disabled}
              onChange={event =>
                changeProductId(event.target.value)
              }
            />

            <button
              type="submit"
              className="secondary-button"
              disabled={loading || disabled}
            >
              {loading
                ? 'Consultando Inventario...'
                : 'Consultar disponibilidad'}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      {product && (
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
      )}
    </>
  );

  if (embedded) {
    return <div>{content}</div>;
  }

  return (
    <section
      className="case-card exchange-card"
      aria-labelledby="exchange-heading"
      aria-busy={loading}
    >
      <h2 id="exchange-heading" className="card-title">
        <span>06</span> Disponibilidad del reemplazo
      </h2>

      <p className="section-desc">
        Consulta la disponibilidad del producto
        de reemplazo en Inventario.
      </p>

      {content}
    </section>
  );
}
