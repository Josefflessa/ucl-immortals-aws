import { describe, expect, it } from 'vitest';
import { isCustomReportReturnToMenu } from './albumGrantPromptState';

describe('isCustomReportReturnToMenu', () => {
  it('suppresses the album reward prompt when returning from a custom competition report', () => {
    expect(isCustomReportReturnToMenu('menu', 'report', true)).toBe(true);
  });

  it('keeps the album reward prompt flow for regular reports and other menu entries', () => {
    expect(isCustomReportReturnToMenu('menu', 'report', false)).toBe(false);
    expect(isCustomReportReturnToMenu('menu', 'album', true)).toBe(false);
    expect(isCustomReportReturnToMenu('report', 'menu', true)).toBe(false);
  });
});
