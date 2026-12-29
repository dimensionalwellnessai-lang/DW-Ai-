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
});
