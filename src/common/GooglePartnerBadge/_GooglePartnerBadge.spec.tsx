import { GooglePartnerBadge } from '@common/GooglePartnerBadge/GooglePartnerBadge';
import { render } from '@test-utils/test-utils';
import { fireEvent, getByTestId, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, expect, test } from 'vitest';

describe('GooglePartnerBadge component tests', () => {
  test('should render image', async () => {
    const imageSrc = 'https://www.gstatic.com/partners/badge/images/2023/PartnerBadgeClickable.svg';

    render(<GooglePartnerBadge />);
    const googlePartnerBadgeElement = await screen.findByTestId('googlePartnerImage');
    expect(googlePartnerBadgeElement).toHaveAttribute('src', imageSrc);
  });

  test('should render anchor', async () => {
    const anchorLink = 'https://www.google.com/partners/agency?id=2194615496';

    render(<GooglePartnerBadge />);
    const googlePartnerBadgeElement = await screen.findByTestId('googlePartnerAnchor');
    expect(googlePartnerBadgeElement).toHaveAttribute('href', anchorLink);
  });
});
