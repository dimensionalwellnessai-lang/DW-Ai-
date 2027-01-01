import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalNotifications } from "@capacitor/local-notifications";
import { ensureNativePermission, rescheduleNativeReminders } from "./capacitor-notifications";

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    cancel: vi.fn(),
    schedule: vi.fn(),
  },
}));

const prefs = {
  preTaskEnabled: true,
  postTaskEnabled: false,
  preTaskMinutes: 5,
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "08:00",
};

const items = () => [{
  id: "event:fictional",
  name: "Stretch",
  start: new Date(Date.now() + 600_000),
  end: null,
}];

describe("native reminder device consent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("Capacitor", { isNativePlatform: () => true });
    localStorage.clear();
    vi.mocked(LocalNotifications.cancel).mockResolvedValue(undefined);
    vi.mocked(LocalNotifications.schedule).mockResolvedValue({ notifications: [] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("cancels previously scheduled reminders even when permission is revoked", async () => {
    localStorage.setItem("dw_native_scheduled_ids", JSON.stringify([4]));
    vi.mocked(LocalNotifications.checkPermissions).mockResolvedValue({ display: "denied" });
    await rescheduleNativeReminders(items(), prefs);
    expect(LocalNotifications.cancel).toHaveBeenCalledWith({ notifications: [{ id: 4 }] });
    expect(LocalNotifications.requestPermissions).not.toHaveBeenCalled();
    expect(LocalNotifications.schedule).not.toHaveBeenCalled();
    expect(localStorage.getItem("dw_native_scheduled_ids")).toBe("[]");
  });

  it("neither checks nor requests a device grant when only clearing reminders", async () => {
    localStorage.setItem("dw_native_scheduled_ids", JSON.stringify([7]));
    await rescheduleNativeReminders([], prefs);
    expect(LocalNotifications.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
    expect(LocalNotifications.checkPermissions).not.toHaveBeenCalled();
    expect(LocalNotifications.requestPermissions).not.toHaveBeenCalled();
  });

  it("keeps schedule refresh passive and allows an explicit opt-in to request consent", async () => {
    vi.mocked(LocalNotifications.checkPermissions).mockResolvedValue({ display: "prompt" });
    vi.mocked(LocalNotifications.requestPermissions).mockResolvedValue({ display: "granted" });
    await rescheduleNativeReminders(items(), prefs);
    expect(LocalNotifications.requestPermissions).not.toHaveBeenCalled();
    expect(LocalNotifications.schedule).not.toHaveBeenCalled();
    expect(await ensureNativePermission()).toBe(true);
    expect(LocalNotifications.requestPermissions).toHaveBeenCalledOnce();
    vi.mocked(LocalNotifications.checkPermissions).mockResolvedValue({ display: "granted" });
    expect(await rescheduleNativeReminders(items(), prefs)).toEqual({ scheduled: 1, skipped: 0 });
  });

  it("checks consecutive dates and both quiet-hour boundaries, keeping private transition details out of alerts",async()=>{
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2027,0,1,12));
      vi.mocked(LocalNotifications.checkPermissions).mockResolvedValue({display:"granted"});
      const times=[new Date(2027,0,1,21,59),new Date(2027,0,1,22),new Date(2027,0,2,7,59),new Date(2027,0,2,8)];
      const input=times.map((date,i)=>({
        id:"event:private"+i,privateTransition:true,name:"Sensitive detail",start:date,end:null,
      }));
      const settings={...prefs,preTaskMinutes:0,quietHoursEnabled:true};
      const result=await rescheduleNativeReminders(input,settings);
      expect(result).toEqual({scheduled:2,skipped:2});
      const entries=vi.mocked(LocalNotifications.schedule).mock.calls[0][0].notifications;
      expect(entries.map(n=>n.schedule?.at)).toEqual([times[0],times[3]]);
      expect(JSON.stringify(entries)).not.toMatch(/Sensitive detail|event:private/);
      await rescheduleNativeReminders(input,settings);
      expect(LocalNotifications.cancel).toHaveBeenCalledWith({notifications:entries.map(n=>({id:n.id}))});
      expect(LocalNotifications.requestPermissions).not.toHaveBeenCalled();
    } finally {vi.useRealTimers();}
  });
});
