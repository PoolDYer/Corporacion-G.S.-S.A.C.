import { ValidationError } from "../errors";
import { err, ok, type Result } from "../result";

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

function srgbToLinear(channel8Bit: number): number {
  const s = channel8Bit / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export class HexColor {
  private constructor(public readonly value: string) {}

  static create(input: string): Result<HexColor, ValidationError> {
    const normalized = input.trim().toLowerCase();
    if (!HEX_REGEX.test(normalized)) {
      return err(new ValidationError(`Color hexadecimal inválido: "${input}". Use formato #rrggbb.`));
    }
    return ok(new HexColor(normalized));
  }

  toRgb(): { r: number; g: number; b: number } {
    return {
      r: parseInt(this.value.slice(1, 3), 16),
      g: parseInt(this.value.slice(3, 5), 16),
      b: parseInt(this.value.slice(5, 7), 16),
    };
  }

  relativeLuminance(): number {
    const { r, g, b } = this.toRgb();
    return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
  }

  contrastRatio(other: HexColor): number {
    const l1 = this.relativeLuminance();
    const l2 = other.relativeLuminance();
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
  }

  meetsWcagAANormalText(background: HexColor): boolean {
    return this.contrastRatio(background) >= 4.5;
  }

  meetsWcagAAUiComponent(background: HexColor): boolean {
    return this.contrastRatio(background) >= 3.0;
  }

  pickReadableForeground(): HexColor {
    const white = new HexColor("#ffffff");
    const darkInk = new HexColor("#0f172a");
    return this.contrastRatio(white) >= this.contrastRatio(darkInk) ? white : darkInk;
  }
}
