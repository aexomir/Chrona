import { useEffect, useRef, useState } from "react";
import { SectionLabel } from "@/components/section-label";
import { AnimatedHeaderScrollView } from "@/components/animated-header-scroll-view";
import { Neutral, Semantic } from "@/constants/theme";
import { StaticAuraBackground } from "@/features/aurora/components/static-aura-background";
import { useAuroraTheme } from "@/features/aurora/use-aurora-theme";
import { calendarStatusLabel } from "@/features/calendar/calendar";
import { useCalendarStore } from "@/features/calendar/calendar-store";
import { clearAllSessions, seedDemoData } from "@/features/sessions/seed-demo-data";
import { usePendingUsageStore } from "@/features/intelligence/pending-usage-store";
import { getAppsForWindow } from "@/features/intelligence/usage-query";
import { useSettingsStore } from "@/features/settings/settings-store";
import { useStreamStore } from "@/features/stream/stream-store";
import type { ConnectionStatus } from "@/modules/chrona-stream";
import { native } from "@/modules/chrona-stream";
import { Image } from "expo-image";
import { router, Stack } from "expo-router";
import { ListGroup, PortalHost, Select, Separator, Switch } from "heroui-native";

import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

type SelectOption = { value: string; label: string };

const MIN_DURATION_OPTIONS: SelectOption[] = [
  { value: "0", label: "Off" },
  { value: "30", label: "30 seconds" },
  { value: "60", label: "1 minute" },
  { value: "120", label: "2 minutes" },
  { value: "300", label: "5 minutes" },
];

const MAC_STATUS_CONFIG: Record<ConnectionStatus, { label: string; color: string }> = {
  idle: { label: "Off", color: Neutral.z600 },
  scanning: { label: "Searching…", color: "#d97706" },
  connecting: { label: "Connecting…", color: "#d97706" },
  connected: { label: "Connected", color: Semantic.success },
  disconnected: { label: "Not Found", color: Neutral.z600 },
  pairing_required: { label: "Needs Pairing", color: "#d97706" },
  auth_failed: { label: "Pairing Failed", color: Semantic.danger },
};

function promptForPairingCode(onSubmit: (code: string) => void) {
  Alert.prompt(
    "Pair with Chrona Helper",
    "Enter the pairing code shown in the Chrona Helper menu on your Mac.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Pair",
        onPress: (code?: string) => {
          if (code && code.trim().length > 0) onSubmit(code.trim().toUpperCase());
        },
      },
    ],
    "plain-text"
  );
}

const DEV_MODE_TAP_THRESHOLD = 5;
const DEV_MODE_TAP_WINDOW_MS = 2000;

const LEDGER_PROBE_WINDOW_MS = 60 * 60 * 1000;

function formatCoverage(seconds: number): string {
  const m = Math.round(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60}m` : `${m}m`;
}

const styles = StyleSheet.create({
  chevron: {
    width: 13,
    height: 13,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontSize: 14,
  },
  container: {
    flex: 1,
  },
});

function ValueChevronSuffix({ value }: { value: string }) {
  return (
    <ListGroup.ItemSuffix className="flex-row items-center gap-1">
      <Text className="text-neutral-500 text-sm">{value}</Text>
      <Image source="sf:chevron.right" style={styles.chevron} tintColor="#636366" />
    </ListGroup.ItemSuffix>
  );
}

function MacHelperStatus({ status }: { status: ConnectionStatus }) {
  const { label, color } = MAC_STATUS_CONFIG[status];
  return (
    <ListGroup.ItemSuffix className="flex-row items-center gap-2">
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text testID="mac-helper-status" style={[styles.statusText, { color }]}>
        {label}
      </Text>
      <Image source="sf:arrow.clockwise" style={styles.chevron} tintColor="#636366" />
    </ListGroup.ItemSuffix>
  );
}

function formatTimestamp(ts: number | null): string {
  if (ts === null) return "—";
  return new Date(ts).toLocaleTimeString();
}

function formatEventTime(ts: number): string {
  return new Date(ts * 1000).toLocaleTimeString();
}

export default function SettingsScreen() {
  const theme = useAuroraTheme();
  const permissionStatus = useCalendarStore((s) => s.permissionStatus);
  const isEnabled = useCalendarStore((s) => s.isEnabled);
  const streamStatus = useStreamStore((s) => s.status);
  const pathSatisfied = useStreamStore((s) => s.pathSatisfied);
  const currentEvent = useStreamStore((s) => s.currentEvent);
  const lastEventTime = useStreamStore((s) => s.lastEventTime);
  const lastHeartbeat = useStreamStore((s) => s.lastHeartbeat);
  const needsPairing = useStreamStore((s) => s.needsPairing);
  const reconnect = useStreamStore((s) => s.reconnect);
  const clearEndpointCache = useStreamStore((s) => s.clearEndpointCache);
  const submitPairingCode = useStreamStore((s) => s.submitPairingCode);
  const pendingBackfills = usePendingUsageStore((s) => s.queue.length);
  const [ledgerProbe, setLedgerProbe] = useState<string | null>(null);
  const [seedResult, setSeedResult] = useState<string | null>(null);
  const {
    auroraEnabled,
    setAuroraEnabled,
    constellationEnabled,
    setConstellationEnabled,
    developerMode,
    setDeveloperMode,
    autoTrackMinDurationSec,
    setAutoTrackMinDurationSec,
  } = useSettingsStore();

  const currentMinDuration =
    MIN_DURATION_OPTIONS.find((o) => o.value === autoTrackMinDurationSec.toString()) ??
    MIN_DURATION_OPTIONS[2];

  const hasAutoPrompted = useRef(false);
  useEffect(() => {
    if (needsPairing && !hasAutoPrompted.current) {
      hasAutoPrompted.current = true;
      promptForPairingCode(submitPairingCode);
    } else if (!needsPairing) {
      hasAutoPrompted.current = false;
    }
  }, [needsPairing, submitPairingCode]);

  const devTapCount = useRef(0);
  const devTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleVersionTap = () => {
    devTapCount.current += 1;
    if (devTapTimer.current) clearTimeout(devTapTimer.current);
    if (devTapCount.current >= DEV_MODE_TAP_THRESHOLD) {
      devTapCount.current = 0;
      setDeveloperMode(!developerMode);
      return;
    }
    devTapTimer.current = setTimeout(() => {
      devTapCount.current = 0;
    }, DEV_MODE_TAP_WINDOW_MS);
  };

  const handleLedgerProbe = async () => {
    setLedgerProbe("Querying…");
    const now = Date.now();
    const started = now;
    const { status, apps, coverage } = await getAppsForWindow(
      now - LEDGER_PROBE_WINDOW_MS,
      now,
    );
    const ms = Date.now() - started;
    if (status === "unreachable") {
      setLedgerProbe(`unreachable (${ms}ms)`);
      return;
    }
    const parts = [`${apps.length} apps`, `${ms}ms`];
    if (coverage) {
      parts.push(
        `tracked ${formatCoverage(coverage.observed)}`,
        `idle ${formatCoverage(coverage.idle)}`,
        `asleep ${formatCoverage(coverage.asleep + coverage.locked)}`,
        `off ${formatCoverage(coverage.offline)}`,
      );
    }
    setLedgerProbe(parts.join(" · "));
  };

  const handleSeedDemoData = () => {
    Alert.alert(
      "Replace all sessions?",
      "This deletes every session on this device and replaces them with a week of sample data. Used for capturing screenshots.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Replace",
          style: "destructive",
          onPress: () => setSeedResult(`Seeded ${seedDemoData()} sessions`),
        },
        {
          text: "Clear All",
          style: "destructive",
          onPress: () => {
            clearAllSessions();
            setSeedResult("Cleared all sessions");
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.modalSheet }]}>
      <StaticAuraBackground />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button
          icon="chevron.left"
          onPress={() => router.back()}
        />
      </Stack.Toolbar>
      <AnimatedHeaderScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
      >
        {/* APPEARANCE */}
        <SectionLabel>Appearance</SectionLabel>
        <ListGroup className={theme.listGroupClassName}>
          <ListGroup.Item>
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle>Aurora Theme</ListGroup.ItemTitle>
            </ListGroup.ItemContent>
            <ListGroup.ItemSuffix>
              <Switch
                isSelected={auroraEnabled}
                onSelectedChange={setAuroraEnabled}
              />
            </ListGroup.ItemSuffix>
          </ListGroup.Item>
          <Separator className="mx-4" />
          <ListGroup.Item>
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle>Constellation</ListGroup.ItemTitle>
            </ListGroup.ItemContent>
            <ListGroup.ItemSuffix>
              <Switch
                isSelected={constellationEnabled}
                onSelectedChange={setConstellationEnabled}
              />
            </ListGroup.ItemSuffix>
          </ListGroup.Item>
        </ListGroup>

        {/* INTEGRATIONS */}
        <View className="mt-10">
          <SectionLabel>Integrations</SectionLabel>
          <ListGroup className={theme.listGroupClassName}>
            <ListGroup.Item
              onPress={() => {
                if (needsPairing) {
                  promptForPairingCode(submitPairingCode);
                } else {
                  reconnect();
                }
              }}
              onLongPress={() => {
                clearEndpointCache();
                reconnect();
              }}
            >
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>Mac Helper</ListGroup.ItemTitle>
              </ListGroup.ItemContent>
              <MacHelperStatus status={streamStatus} />
            </ListGroup.Item>
            <Separator className="mx-4" />
            <ListGroup.Item onPress={() => router.push("/calendar-settings")}>
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>Calendar</ListGroup.ItemTitle>
              </ListGroup.ItemContent>
              <ValueChevronSuffix
                value={calendarStatusLabel(permissionStatus, isEnabled)}
              />
            </ListGroup.Item>
            <Separator className="mx-4" />
            <ListGroup.Item onPress={() => router.push("/tracking-rules")}>
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>Tracking Rules</ListGroup.ItemTitle>
              </ListGroup.ItemContent>
              <ListGroup.ItemSuffix />
            </ListGroup.Item>
            <Separator className="mx-4" />
            <Select
              value={currentMinDuration}
              onValueChange={(v) => {
                if (v) setAutoTrackMinDurationSec(Number((v as SelectOption).value));
              }}
            >
              <Select.Trigger className="bg-transparent shadow-none border-0 rounded-none px-5 py-4">
                <Text className="text-white text-base font-medium flex-1">
                  Min. Session Length
                </Text>
                <View className="flex-row items-center gap-1">
                  <Text className="text-neutral-500 text-sm">
                    {currentMinDuration.label}
                  </Text>
                  <Image
                    source="sf:chevron.right"
                    style={styles.chevron}
                    tintColor="#636366"
                  />
                </View>
              </Select.Trigger>
              <Select.Portal hostName="settings">
                <Select.Overlay />
                <Select.Content
                  presentation="popover"
                  width="trigger"
                  className="border border-white/10 shadow-none"
                  style={{ backgroundColor: Neutral.z900 }}
                >
                  <Select.ListLabel>Min. Session Length</Select.ListLabel>
                  {MIN_DURATION_OPTIONS.map((opt) => (
                    <Select.Item key={opt.value} value={opt.value} label={opt.label}>
                      <Select.ItemLabel />
                      <Select.ItemIndicator />
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Portal>
            </Select>
          </ListGroup>
        </View>

        {/* DATA */}
        <View className="mt-10">
          <SectionLabel>Data</SectionLabel>
          <ListGroup className={theme.listGroupClassName}>
            <ListGroup.Item onPress={() => router.push("/projects")}>
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>Projects</ListGroup.ItemTitle>
              </ListGroup.ItemContent>
              <ListGroup.ItemSuffix />
            </ListGroup.Item>
          </ListGroup>
        </View>

        {/* DBG */}
        {developerMode && (
          <View className="mt-10">
            <SectionLabel>DBG</SectionLabel>
            <ListGroup className={theme.listGroupClassName}>
              <ListGroup.Item>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Status</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  <Text className="text-neutral-400 text-sm font-mono">{streamStatus}</Text>
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Network</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  <Text className={`text-sm font-mono ${pathSatisfied ? "text-green-500" : "text-neutral-500"}`}>
                    {pathSatisfied ? "satisfied" : "unsatisfied"}
                  </Text>
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Last Received</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  <Text className="text-neutral-400 text-sm font-mono">{formatTimestamp(lastEventTime)}</Text>
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Last Heartbeat</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  <Text className="text-neutral-400 text-sm font-mono">{formatTimestamp(lastHeartbeat)}</Text>
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Clock Offset</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  <Text className="text-neutral-400 text-sm font-mono">
                    {`${native.getClockOffset().toFixed(2)}s`}
                  </Text>
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Pending Backfills</ListGroup.ItemTitle>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix>
                  <Text className="text-neutral-400 text-sm font-mono">{pendingBackfills}</Text>
                </ListGroup.ItemSuffix>
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item onPress={handleLedgerProbe}>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Probe Last Hour</ListGroup.ItemTitle>
                  <Text className="text-neutral-500 text-xs mt-0.5" numberOfLines={2}>
                    {ledgerProbe ?? "Tap to query the Mac's ledger"}
                  </Text>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix />
              </ListGroup.Item>
              <Separator className="mx-4" />
              <ListGroup.Item onPress={handleSeedDemoData}>
                <ListGroup.ItemContent>
                  <ListGroup.ItemTitle>Seed Demo Data</ListGroup.ItemTitle>
                  <Text className="text-neutral-500 text-xs mt-0.5" numberOfLines={2}>
                    {seedResult ?? "Replace sessions with sample data"}
                  </Text>
                </ListGroup.ItemContent>
                <ListGroup.ItemSuffix />
              </ListGroup.Item>
              {currentEvent && (
                <>
                  <Separator className="mx-4" />
                  <ListGroup.Item>
                    <ListGroup.ItemContent>
                      <ListGroup.ItemTitle numberOfLines={1}>
                        {currentEvent.appName}
                      </ListGroup.ItemTitle>
                      {currentEvent.windowTitle ? (
                        <Text className="text-neutral-500 text-xs mt-0.5" numberOfLines={1}>
                          {currentEvent.windowTitle}
                        </Text>
                      ) : null}
                      <Text className="text-neutral-600 text-xs font-mono mt-1" numberOfLines={1}>
                        {currentEvent.bundleId}
                      </Text>
                    </ListGroup.ItemContent>
                    <ListGroup.ItemSuffix>
                      <Text className="text-neutral-500 text-xs font-mono">
                        {formatEventTime(currentEvent.timestamp)}
                      </Text>
                    </ListGroup.ItemSuffix>
                  </ListGroup.Item>
                </>
              )}
            </ListGroup>
          </View>
        )}

        {/* VERSION FOOTER */}
        <Pressable className="mt-10 mb-8 items-center" onPress={handleVersionTap}>
          <Text className="text-neutral-600 text-xs">Chrona</Text>
        </Pressable>
      </AnimatedHeaderScrollView>
      <PortalHost name="settings" />
    </View>
  );
}
