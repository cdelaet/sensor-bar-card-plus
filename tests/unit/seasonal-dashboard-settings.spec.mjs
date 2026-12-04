import { describe, expect, it, vi } from 'vitest';
import { subscribeDashboardPaintPresets } from '../../src/dashboard/paint-preset-registry.js';

function createConnection(config = {}) {
  const listeners = new Map();
  const subscriptions = [];
  let response = config;
  return {
    connected: true,
    sendMessagePromise: vi.fn(() => Promise.resolve(response)),
    subscribeEvents: vi.fn((callback, eventType) => {
      const subscription = { callback, eventType, stop: vi.fn() };
      subscriptions.push(subscription);
      return Promise.resolve(subscription.stop);
    }),
    addEventListener: vi.fn((type, callback) => listeners.set(type, callback)),
    removeEventListener: vi.fn(type => listeners.delete(type)),
    emit(type, event = {}) { listeners.get(type)?.(event); },
    setResponse(next) { response = next; },
    subscriptions,
  };
}

const hassFor = connection => ({ connection, connected: true });
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
const settingsCard = settings => ({ type: 'custom:sensor-bar-card-plus', dashboard_settings: settings });

describe('dashboard seasonal settings registry', () => {
  it('discovers one dashboard setting without requiring a Paint library', async () => {
    const connection = createConnection({ views: [{ cards: [settingsCard({ easter_eggs: 'random' })] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'seasonal', vi.fn());
    await flush();
    expect(consumer.getSnapshot()).toMatchObject({
      status: 'empty',
      presets: {},
      dashboardSettings: { easter_eggs: 'random' },
      dashboardSettingConflicts: {},
    });
    expect(Object.isFrozen(consumer.getSnapshot().dashboardSettings)).toBe(true);
    consumer.unsubscribe();
  });

  it('applies a dashboard setting across views, nested containers and header/footer/sidebar cards', async () => {
    const connection = createConnection({ views: [
      { cards: [{ type: 'custom:sensor-bar-card-plus', entity: 'sensor.one' }] },
      { header: { card: settingsCard({ easter_eggs: 'always' }) } },
    ] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'multi-view', vi.fn());
    await flush();
    expect(consumer.getSnapshot().dashboardSettings).toEqual({ easter_eggs: 'always' });
    expect(consumer.getSnapshot().dashboardSettingConflicts).toEqual({});
    consumer.unsubscribe();

    for (const location of [
      { cards: [settingsCard({ easter_eggs: 'random' })] },
      { sections: [{ sections: [{ cards: [settingsCard({ easter_eggs: 'random' })] }] }] },
      { footer: { card: settingsCard({ easter_eggs: 'random' }) } },
      { sidebar: { sections: [{ cards: [settingsCard({ easter_eggs: 'random' })] }] } },
    ]) {
      const nestedConnection = createConnection({ views: [location] });
      const nested = subscribeDashboardPaintPresets(hassFor(nestedConnection), 'nested', vi.fn());
      await flush();
      expect(nested.getSnapshot().dashboardSettings.easter_eggs).toBe('random');
      nested.unsubscribe();
    }
  });

  it('keeps unique properties independent and never resolves a duplicate arbitrarily', async () => {
    const connection = createConnection({ views: [{ cards: [
      settingsCard({ easter_eggs: 'always' }),
      settingsCard({ easter_eggs: 'random' }),
      settingsCard({}),
    ] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'duplicates', vi.fn());
    await flush();
    const snapshot = consumer.getSnapshot();
    expect(snapshot.dashboardSettings).toEqual({});
    expect(snapshot.dashboardSettingConflicts).toEqual({ easter_eggs: 2 });
    expect(Object.isFrozen(snapshot.dashboardSettingConflicts)).toBe(true);
    consumer.unsubscribe();
  });

  it('counts three duplicate definitions and exposes the owner count', async () => {
    const connection = createConnection({ views: [{ cards: [
      settingsCard({ easter_eggs: 'random' }),
      settingsCard({ easter_eggs: 'random' }),
      settingsCard({ easter_eggs: 'forced' }),
    ] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'three', vi.fn());
    await flush();
    expect(consumer.getSnapshot().dashboardSettingConflicts).toEqual({ easter_eggs: 3 });
    consumer.unsubscribe();
  });

  it('updates and removes saved dashboard settings after a dashboard change', async () => {
    const connection = createConnection({ views: [{ cards: [settingsCard({ easter_eggs: 'random' })] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'saved', vi.fn());
    await flush();
    const initial = consumer.getSnapshot();
    expect(consumer.getSnapshot().dashboardSettings.easter_eggs).toBe('random');

    connection.setResponse({ views: [{ cards: [settingsCard({ easter_eggs: 'forced' })] }] });
    connection.subscriptions[0].callback({ event_type: 'lovelace_updated' });
    await flush();
    expect(consumer.getSnapshot().dashboardSettings.easter_eggs).toBe('forced');
    expect(consumer.getSnapshot().revision).toBeGreaterThan(initial.revision);

    connection.setResponse({ views: [{ cards: [settingsCard({})] }] });
    connection.subscriptions[0].callback({ event_type: 'lovelace_updated' });
    await flush();
    expect(consumer.getSnapshot().dashboardSettings).toEqual({});
    expect(consumer.getSnapshot().dashboardSettingConflicts).toEqual({});
    consumer.unsubscribe();
  });

  it('isolates settings between dashboards and Home Assistant connections', async () => {
    const firstConnection = createConnection();
    firstConnection.sendMessagePromise.mockImplementation(({ url_path }) => Promise.resolve({
      views: [{ cards: [settingsCard({ easter_eggs: url_path === 'one' ? 'always' : 'never' })] }],
    }));
    const first = subscribeDashboardPaintPresets(hassFor(firstConnection), 'one', vi.fn());
    const second = subscribeDashboardPaintPresets(hassFor(firstConnection), 'two', vi.fn());
    const otherConnection = createConnection({ views: [{ cards: [settingsCard({ easter_eggs: 'forced' })] }] });
    const other = subscribeDashboardPaintPresets(hassFor(otherConnection), 'one', vi.fn());
    await flush();
    expect(first.getSnapshot().dashboardSettings.easter_eggs).toBe('always');
    expect(second.getSnapshot().dashboardSettings.easter_eggs).toBe('never');
    expect(other.getSnapshot().dashboardSettings.easter_eggs).toBe('forced');
    first.unsubscribe(); second.unsubscribe(); other.unsubscribe();
  });

  it('does not perform repeated dashboard reads during unrelated consumer updates', async () => {
    const connection = createConnection({ views: [{ cards: [settingsCard({ easter_eggs: 'random' })] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'updates', vi.fn());
    await flush();
    expect(connection.sendMessagePromise).toHaveBeenCalledTimes(1);
    for (let index = 0; index < 20; index += 1) {
      consumer.update(hassFor(connection));
    }
    await flush();
    expect(connection.sendMessagePromise).toHaveBeenCalledTimes(1);
    expect(consumer.getSnapshot().dashboardSettings.easter_eggs).toBe('random');
    consumer.unsubscribe();
  });

  it('keeps existing Paint preset behavior and settings in the same snapshot', async () => {
    const connection = createConnection({ views: [{ cards: [{
      type: 'custom:sensor-bar-card-plus',
      preset_library: { paint: { warm: { fill_style: 'solid', color: '#ff9800' } } },
      dashboard_settings: { easter_eggs: 'random' },
    }] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'combined', vi.fn());
    await flush();
    expect(consumer.getSnapshot().presets).toEqual({ warm: { fill_style: 'solid', color: '#ff9800' } });
    expect(consumer.getSnapshot().dashboardSettings).toEqual({ easter_eggs: 'random' });
    consumer.unsubscribe();
  });

  it('ignores non-object settings and unknown setting keys', async () => {
    const connection = createConnection({ views: [{ cards: [
      { type: 'custom:sensor-bar-card-plus', dashboard_settings: 'random' },
      { type: 'custom:sensor-bar-card-plus', dashboard_settings: { future_occasion: 'easter' } },
      { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'always' } },
    ] }] });
    const consumer = subscribeDashboardPaintPresets(hassFor(connection), 'unknown', vi.fn());
    await flush();
    expect(consumer.getSnapshot().dashboardSettings).toEqual({ easter_eggs: 'always' });
    expect(consumer.getSnapshot().dashboardSettingConflicts).toEqual({});
    consumer.unsubscribe();
  });
});
