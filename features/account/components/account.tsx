import { commerceConfig,staff } from "@/features/orders/server/config";
import { GuidedFeeding } from "@/features/feeding/components/guided-feeding";
import { currentCustomer } from "../server/session";
import { readHousehold } from "../server/household";
import { Access } from "./access";
import { Dashboard } from "./dashboard";
import { SessionGuard } from "./session-guard";
import styles from "./account.module.css";

export async function Account({ guide = false }: { guide?: boolean }) {
  let customer, data;
  try {
    customer = await currentCustomer();
    if (customer) data = await readHousehold(customer.id);
  } catch {
    return <div className={styles.page}>
      <div className={styles.container}>
        <h1>Mi DNAture</h1>
        <p role="alert">No pudimos abrir tu perfil. Volvé a intentarlo en un momento.</p>
        <a href="/mi-dnature">Reintentar</a>
      </div>
    </div>;
  }
  if (!customer || !data) return guide ? <GuidedFeeding /> : <Access />;
  return <><SessionGuard /><Dashboard commerce={commerceConfig().enabled} staff={staff(customer.id)} key={customer.id} customer={customer} initial={data} /></>;
}
