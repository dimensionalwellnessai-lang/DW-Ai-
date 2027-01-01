import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "@/lib/queryClient";
import {supportPreferenceSchema} from "@shared/recovery";
import {defaultInteraction,quietActive} from "@shared/support-modes";
export function useSupportExperience(owner:string|undefined,enabled=true){
  const q=useQuery({queryKey:["/api/recovery/support",owner],queryFn:async()=>supportPreferenceSchema.parse(await(await apiRequest("GET","/api/recovery/support")).json()),enabled:!!owner&&enabled,retry:false,refetchInterval:15000,refetchOnWindowFocus:true});
  const interaction=q.data?.interaction??defaultInteraction;
  return {interaction,quiet:quietActive(interaction),verified:!!q.data&&!q.isError,isPending:q.isPending,settings:q.data};
}
