import { describe, expect, it } from 'vitest';
import { historyDiagnostics, historyReason } from '../../src/history/history-status.js';

describe('historical status presentation', () => {
  it.each([
    ['Statistics metadata is unavailable', 'Long-term statistics are unavailable for this entity'],
    ['Statistics do not provide min/max', 'Required minimum and maximum statistics are unavailable'],
    ['Long-term statistics are not available for entity attributes', 'Entity attributes do not support historical statistics'],
    ['Statistics and entity units are incompatible', 'Statistics and Recorder units are incompatible'],
    ['Statistics contain missing or malformed hourly buckets', 'Required history intervals are missing'],
  ])('maps %s safely', (reason, expected) => {
    expect(historyReason({ status: 'unavailable', provenance: { coverage: { reason } } })).toBe(expected);
  });

  it('does not expose transport errors and distinguishes loading, stale and alignment failures', () => {
    expect(historyReason({ status: 'unavailable', provenance: { error: new Error('secret token') } })).toBe('History is temporarily unavailable');
    expect(historyReason({ status: 'unavailable', provenance: { error: new Error('Historical statistics require whole UTC-hour boundaries') } })).toBe('Historical window boundaries are unsupported');
    const reason = historyReason({ status: 'unavailable', provenance: { error: new Error('Unsupported boundaries') } });
    expect(historyDiagnostics('sensor.power', { enabled: true, reason, status: 'unavailable', window: '7d' }))
      .toMatchObject([{ severity: 'error', message: expect.stringContaining('Choose a different history window.') }]);
    expect(historyReason({ status: 'pending' })).toBe('Historical data is still loading');
    expect(historyReason({ status: 'stale' })).toBe('Cached history is stale; refresh failed');
    expect(historyReason({ status: 'available', provenance: { coverage: { kind: 'unknown' } } })).toBeNull();
  });

  it('keeps pending status internal while retaining marker-specific diagnostics and helper issues', () => {
    const pending = { enabled: true, status: 'pending', visible: false, reason: 'Historical data is still loading', window: 'today' };
    expect(historyReason(pending)).toBe('Historical data is still loading');
    expect(historyDiagnostics('sensor.temperature', pending, { enabled: false, status: 'pending' })).toEqual([]);
    expect(historyDiagnostics('sensor.temperature', {
      ...pending,
      windowHelperIssue: { helper: 'input_select.period', fallback: 'today', reason: 'unavailable' },
    }, { enabled: false, status: 'pending' })).toEqual([
      expect.objectContaining({ code: 'history.window_helper.unavailable', severity: 'warning' }),
    ]);
  });

  it('produces marker-specific diagnostics with severity, configured windows, and consequences', () => {
    const diagnostics = historyDiagnostics('sensor.temperature',
      { enabled: true, status: 'partial', visible: false, reason: 'History is incomplete', window: 'today' },
      { enabled: true, status: 'stale', visible: true, reason: historyReason({ status: 'stale' }), window: '24h' });
    expect(diagnostics).toEqual([
      expect.objectContaining({ code: 'history.marker.partial', severity: 'warning', entity: 'sensor.temperature',
        area: 'Peak marker · Configured window: today', message: expect.stringContaining('Cannot show Peak') }),
      expect.objectContaining({ code: 'history.marker.stale', severity: 'warning', entity: 'sensor.temperature',
        area: 'Floor marker · Configured window: 24h', message: 'History has not been refreshed. The displayed Floor may be out of date.' }),
    ]);
  });

  it('distinguishes invalid windows, temporary outages and structural failures and clears on recovery', () => {
    expect(historyDiagnostics('sensor.temperature',
      { enabled: true, status: 'invalid', visible: false, reason: 'Historical window is invalid or unsupported', window: 'bad' },
      { enabled: true, status: 'unavailable', visible: false, reason: 'History is temporarily unavailable', window: 'today' })
    ).toEqual([
      expect.objectContaining({ severity: 'error', area: 'Peak marker · Configured window: bad',
        message: 'Cannot show Peak. Check the history window “bad”.' }),
      expect.objectContaining({ severity: 'warning', area: 'Floor marker · Configured window: today',
        message: expect.stringContaining('Cannot show Floor. Check Recorder') }),
    ]);
    for (const [reason, severity, fix] of [
      ['Statistics metadata is unavailable', 'error', 'Check statistics'],
      ['Statistics do not provide min/max', 'error', 'minimum and maximum statistics'],
      ['Long-term statistics are not available for entity attributes', 'error', 'shorter window'],
      ['Statistics and entity units are incompatible', 'error', 'Check the entity and statistics units'],
      ['Statistics are missing for the requested period', 'warning', 'Check history coverage'],
    ]) {
      const result = { status: 'unavailable', provenance: { coverage: { statistics: { reason } } } };
      expect(historyDiagnostics('sensor.temperature', {
        enabled: true, status: result.status, visible: false, window: '7d', reason: historyReason(result),
      })).toMatchObject([{ severity, message: expect.stringContaining(fix) }]);
    }
    expect(historyDiagnostics('sensor.temperature',
      { enabled: true, status: 'stale', visible: false, window: '1h' },
      { enabled: true, status: 'partial', visible: true, window: '1h', reason: 'History is incomplete' }
    )).toMatchObject([
      { severity: 'warning', message: expect.stringContaining('Cannot show Peak') },
      { severity: 'warning', message: expect.stringContaining('may miss the true low') },
    ]);
    expect(historyDiagnostics('sensor.temperature',
      { enabled: true, status: 'available', visible: true, window: 'today' },
      { enabled: false, status: 'pending', visible: false, window: 'today' })).toEqual([]);
  });
});
