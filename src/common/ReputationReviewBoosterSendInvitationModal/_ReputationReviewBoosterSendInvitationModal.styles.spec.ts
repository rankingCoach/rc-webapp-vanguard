import postcss from 'postcss';
import { expect, test } from 'vitest';
import { compileScssFile } from '../../vanguard-config/_spec-scss';

/** The preview tile and the e-mail card on it stay two surfaces in every look, also without a host theme. */
test('the preview tile and the e-mail card have a fallback paint in every look', () => {
  const file =
    'src/common/ReputationReviewBoosterSendInvitationModal/ReputationReviewBoosterSendInvitationModal.module.scss';
  const paint: Record<string, string> = {};
  postcss.parse(compileScssFile(file)).walkDecls('background', (decl) => {
    const { selector } = decl.parent as postcss.Rule;
    if (selector === '.tile' || selector === '.email') paint[selector] = decl.value;
  });
  expect(paint).toEqual({
    '.tile': 'var(--fn-bg-var, var(--vgk-role-surface-variant, light-dark(#f2f5f9, #01040b)))',
    '.email': 'var(--fn-bg-surface, var(--vgk-role-surface, light-dark(#ffffff, #18212f)))',
  });
});
