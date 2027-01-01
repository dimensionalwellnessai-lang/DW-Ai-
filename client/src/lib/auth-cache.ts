import type {QueryClient} from "@tanstack/react-query";

/** Old pages still have endpoint-only query keys. On a *confirmed* identity
 * change, clear those cached records and old owner-scoped records instead of
 * allowing another account to inherit a prior account's cached screen. */
export async function reconcileAccountCache(client:QueryClient,nextOwner:string|null){
  const previous=client.getQueryData<{user?:{id:string}}|null>(["/api/auth/me"]);
  if(previous===undefined || (previous?.user?.id??null)===nextOwner)return;
  const other={predicate:(q:{queryKey:readonly unknown[]})=>q.queryKey[0]!=="/api/auth/me"};
  await client.cancelQueries(other);
  client.removeQueries(other);
  client.getMutationCache().clear();
}
