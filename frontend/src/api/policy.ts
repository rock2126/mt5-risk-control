import { useEffect } from "react";
import { useResource } from "./client";

export interface Policy {
  timezone: string;
  retentionDays: number;
  refreshSec: number;
  stormLimitPerMin: number;
  frontendPush: boolean;
  sound: boolean;
  desktopNotify: boolean;
  revision: number;
}
export function usePolicy() {
  const resource = useResource<Policy>("/session/policy");
  useEffect(() => {
    window.addEventListener("policy-updated", resource.reload);
    return () => window.removeEventListener("policy-updated", resource.reload);
  }, [resource.reload]);
  return resource.data;
}
