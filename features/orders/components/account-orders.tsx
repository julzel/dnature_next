import Link from "next/link";
import { currentCustomer } from "@/features/account/server/session";
import { SessionGuard } from "@/features/account/components/session-guard";
import { readHousehold } from "@/features/account/server/household";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { orders } from "../server/store";
import { commerceConfig } from "../server/config";
import { addresses } from "../server/addresses";
import { AddressBook } from "./address-book";
import { paymentLabels, deliveryLabels } from "../model";
import styles from "./commerce.module.css";

export async function AccountOrders({
  addressBook = false,
  search,
}: {
  addressBook?: boolean;
  search?: Promise<{ pet?: string }>;
}) {
  const user = await currentCustomer();
  if (!user || !commerceConfig().enabled) return <Link href="/mi-dnature">Ingresar a Mi DNAture</Link>;
  const petId = (await search)?.pet;
  const pet = petId ? (await readHousehold(user.id)).pets.find((p) => p.id === petId) : null;
  const history = addressBook ? [] : await orders({ owner: user.id });
  const filtered = pet
    ? history.filter(
        (o) => o.payment === "paid" && o.items.some((i) => i.allocations?.some((a) => a.pet === pet.id)),
      )
    : history;
  return (
    <div className={styles.stack}>
      <SessionGuard />
      <nav className={styles.nav}>
        <Link href="/mi-dnature">Mi DNAture</Link>
        <Link href="/mi-dnature/pedidos">Todos los pedidos</Link>
        <Link href="/mi-dnature/direcciones">Mis direcciones</Link>
      </nav>
      {addressBook ? (
        <AddressBook owner={user.id} initial={await addresses(user.id)} />
      ) : (
        <>
          {pet && <h2>Compras para {pet.name}</h2>}
          {!filtered.length && (
            <p>
              Aún no hay pedidos para mostrar. <Link href="/productos">Explorar productos</Link>
            </p>
          )}
          {filtered.map((order) => (
            <article key={order.id} className={styles.section}>
              <div className={styles.row}>
                <h3>
                  {order.reference} {order.mode !== "live" && "· Prueba"}
                </h3>
                <time dateTime={order.created}>
                  {new Date(order.created).toLocaleDateString("es-CR", {
                    dateStyle: "long",
                    timeZone: "America/Costa_Rica",
                  })}
                </time>
              </div>
              <p>
                {paymentLabels[order.payment]} · {deliveryLabels[order.fulfillment]}
              </p>
              {pet &&
                order.items.map((i) => {
                  const units = i.allocations?.find((a) => a.pet === pet.id)?.quantity;
                  return units ? (
                    <p key={i.sku}>
                      {units} × {i.name} · {i.presentation}
                    </p>
                  ) : null;
                })}
              <div className={styles.row}>
                <strong>Total del pedido {formatCatalogPrice(order.totals.total)}</strong>
                <Link href={"/pedidos/" + order.id}>Ver pedido {order.reference}</Link>
              </div>
            </article>
          ))}
        </>
      )}
    </div>
  );
}
