import { InProcessEventBus, LimaClock, type IClock, type IEventBus } from "../shared-kernel";
import * as platformAdmin from "../modules/platform-admin/public-api";
import * as identityAccess from "../modules/identity-access/public-api";
import * as brandingDomains from "../modules/branding-domains/public-api";
import * as areasCatalog from "../modules/areas-catalog/public-api";
import * as commerceCommon from "../modules/commerce-common/public-api";
import * as genericBusiness from "../modules/generic-business/public-api";
import * as budgetsAnalytics from "../modules/budgets-analytics/public-api";
import * as currency from "../modules/currency/public-api";

export interface PlatformComposition {
  readonly eventBus: IEventBus;
  readonly clock: IClock;
  readonly registeredModules: readonly string[];
}

let singleton: PlatformComposition | null = null;

export function getComposition(): PlatformComposition {
  if (!singleton) {
    singleton = {
      eventBus: new InProcessEventBus(),
      clock: new LimaClock(),
      registeredModules: [
        platformAdmin.MODULE_NAME,
        identityAccess.MODULE_NAME,
        brandingDomains.MODULE_NAME,
        areasCatalog.MODULE_NAME,
        commerceCommon.MODULE_NAME,
        genericBusiness.MODULE_NAME,
        budgetsAnalytics.MODULE_NAME,
        currency.MODULE_NAME,
      ],
    };
  }
  return singleton;
}
