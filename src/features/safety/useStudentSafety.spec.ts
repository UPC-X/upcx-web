import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18n } from '@/i18n';
import { installApiErrorMessages } from '@/i18n/apiErrorMessages';
import { ApiError } from '@/services/apiClient';
import { safetyService } from '@/services/safetyService';
import { useStudentSafety, type SafetyTarget } from './useStudentSafety';
vi.mock('@/services/safetyService', () => ({
  safetyService: { block: vi.fn(), unblock: vi.fn(), report: vi.fn() },
}));
installApiErrorMessages();
const person = { id: 'other', name: 'Persona ficticia' };
let scope: ReturnType<typeof effectScope>;
function start(target: Partial<SafetyTarget> = {}) {
  const onChange = vi.fn();
  const state = scope.run(() =>
    useStudentSafety(() => ({ student: person, blocked: false, ...target }), onChange),
  )!;
  state.reset();
  return { state, onChange };
}
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
  vi.mocked(safetyService.report).mockResolvedValue({ id: 'receipt' });
  vi.mocked(safetyService.block).mockResolvedValue(undefined);
  vi.mocked(safetyService.unblock).mockResolvedValue(undefined);
});
afterEach(() => scope.stop());

describe('reporting a person', () => {
  it('sends the conversation and message it refers to, with the explanation trimmed', async () => {
    const { state } = start({ conversationId: 'chat', messageId: 'message' });
    state.reason.value = 'threats';
    state.detail.value = '  Me escribió esto  ';
    expect(await state.report()).toBe(true);
    expect(safetyService.report).toHaveBeenCalledWith('other', {
      reason: 'threats',
      detail: 'Me escribió esto',
      conversationId: 'chat',
      messageId: 'message',
    });
    expect(state.receipt.value).toBe('receipt');
  });
  it('sends only the reason when nothing else applies, and never a second report', async () => {
    const { state } = start();
    state.detail.value = '   ';
    await state.report();
    await state.report();
    expect(safetyService.report).toHaveBeenCalledTimes(1);
    expect(safetyService.report).toHaveBeenCalledWith('other', { reason: 'harassment' });
  });
  it('does not send a message without its conversation, which the API requires', async () => {
    const { state } = start({ messageId: 'message' });
    await state.report();
    expect(safetyService.report).toHaveBeenCalledWith('other', { reason: 'harassment' });
  });
  it('explains a repeated report and lets the student keep the form', async () => {
    vi.mocked(safetyService.report).mockRejectedValue(
      new ApiError('Repeated', 409, 'report.person_already_open'),
    );
    const { state } = start();
    expect(await state.report()).toBe(false);
    expect(state.reportError.value).toBe('api.report.person_already_open');
    expect(i18n.global.te(state.reportError.value)).toBe(true);
    expect(state.receipt.value).toBe('');
    expect(state.busy.value).toBe(false);
  });
  it('falls back to a general message for a failure without a known code', async () => {
    vi.mocked(safetyService.report).mockRejectedValue(new TypeError('offline'));
    const { state } = start();
    await state.report();
    expect(state.reportError.value).toBe('safety.error');
  });
});

describe('blocking a person', () => {
  it('blocks and then unblocks, telling the screen each time', async () => {
    const { state, onChange } = start();
    expect(await state.toggleBlock()).toBe(true);
    expect(safetyService.block).toHaveBeenCalledWith('other');
    expect(state.blocked.value).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(await state.toggleBlock()).toBe(true);
    expect(safetyService.unblock).toHaveBeenCalledWith('other');
    expect(state.blocked.value).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });
  it('starts from the block the screen knows about', () => {
    const { state } = start({ blocked: true });
    expect(state.blocked.value).toBe(true);
  });
  it('keeps the state when the API refuses', async () => {
    vi.mocked(safetyService.block).mockRejectedValue(new ApiError('Own', 400, 'block.self'));
    const { state, onChange } = start();
    expect(await state.toggleBlock()).toBe(false);
    expect(state.blocked.value).toBe(false);
    expect(state.blockError.value).toBe('api.block.self');
    expect(onChange).not.toHaveBeenCalled();
  });
});
