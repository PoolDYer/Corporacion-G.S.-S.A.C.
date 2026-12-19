import { createCatalogCurrencyServices } from "../composition/catalog-currency.factory";
import { closeAllDbPools } from "../infrastructure/db/pools";
import { LimaClock } from "../shared-kernel";

/**
 * Job programado diario (cron): sincroniza tipo de cambio oficial del BCRP (RF-035).
 */
export async function runDailyExchangeRateSync(): Promise<void> {
  const clock = new LimaClock();
  const today = clock.todayLimaIso();
  const { syncExchangeRate } = createCatalogCurrencyServices();
  const rate = await syncExchangeRate.execute(today);
  console.log(
    rate
      ? `[scheduler] Tipo de cambio vigente (${rate.fecha}): compra=${rate.compra}, venta=${rate.venta} (${rate.fuente})`
      : `[scheduler] Sin tipo de cambio BCRP disponible para ${today}.`,
  );
}

if (require.main === module) {
  runDailyExchangeRateSync()
    .catch((err) => {
      console.error("[scheduler] Error:", err);
      process.exitCode = 1;
    })
    .finally(() => closeAllDbPools());
}
