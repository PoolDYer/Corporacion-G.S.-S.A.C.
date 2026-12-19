import { ValidationError } from "../errors";
import { err, ok, type Result } from "../result";

export class StockQuantity {
  public static readonly MAX_STOCK = 1_000_000;

  private constructor(public readonly value: number) {}

  static create(value: number): Result<StockQuantity, ValidationError> {
    if (!Number.isInteger(value) || value < 0 || value > StockQuantity.MAX_STOCK) {
      return err(
        new ValidationError(
          `La cantidad de stock debe ser un entero entre 0 y ${StockQuantity.MAX_STOCK}.`,
        ),
      );
    }
    return ok(new StockQuantity(value));
  }

  add(delta: number): Result<StockQuantity, ValidationError> {
    if (!Number.isInteger(delta) || delta < 0) {
      return err(new ValidationError("El incremento de stock debe ser un entero no negativo."));
    }
    return StockQuantity.create(this.value + delta);
  }

  subtract(delta: number): Result<StockQuantity, ValidationError> {
    if (!Number.isInteger(delta) || delta < 0) {
      return err(new ValidationError("El descuento de stock debe ser un entero no negativo."));
    }
    if (this.value - delta < 0) {
      return err(new ValidationError("El stock resultante no puede ser negativo."));
    }
    return StockQuantity.create(this.value - delta);
  }
}
