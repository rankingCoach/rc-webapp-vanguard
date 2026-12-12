import postcss from 'postcss';
import { describe, expect, test } from 'vitest';
import { compileScssFile } from '../../vanguard-config/_spec-scss';

/**
 * Review 28 F7: the donor (rc 421f1d3cda0, ReputationReviewBoosterSendInvitationModal.module.scss:4) read the two theme
 * variables bare, so classic and design language without a host theme stay transparent. Fallback paint is for the
 * default look only.
 */
const file =
  'src/common/ReputationReviewBoosterSendInvitationModal/ReputationReviewBoosterSendInvitationModal.module.scss';
const DEFAULT_LOOK = /\[data-design-language=['"]?shadcn['"]?\]/;

const backgrounds = () => {
  const found: { selector: string; value: string }[] = [];
  postcss.parse(compileScssFile(file)).walkDecls('background-color', (decl) => {
    const rule = decl.parent as postcss.Rule;
    if (/\.message(-container)?\b/.test(rule.selector)) found.push({ selector: rule.selector, value: decl.value });
  });
  return found;
};

describe('ReputationReviewBoosterSendInvitationModal surfaces', () => {
  test('classic and design language read the host theme bare, as the donor did', () => {
    const outside = backgrounds().filter(({ selector }) => !DEFAULT_LOOK.test(selector));
    expect(outside).toEqual([
      { selector: '.message-container', value: 'var(--fn-bg-var)' },
      { selector: '.message', value: 'var(--fn-bg-surface)' },
    ]);
  });

  test('the fallback paint exists only under the default look', () => {
    const fallbacks = backgrounds().filter(({ value }) => /#f2f5f9|Canvas/.test(value));
    expect(fallbacks.length).toBeGreaterThan(0);
    for (const { selector } of fallbacks) expect(selector).toMatch(DEFAULT_LOOK);
  });
});
