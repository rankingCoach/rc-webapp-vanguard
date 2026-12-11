import { render } from '@testing-library/react';
import React from 'react';
import { describe, test } from 'vitest';
import { ListPageHeader } from './ListPageHeader';

describe('ListPageHeader component tests', () => {
  test('should render', async () => {
    const props = {} as any;
    render(
      <ListPageHeader subTitle={''} testId={''} title={''} Card={(<div></div>) as any} dataLength={0} {...props} />,
    );
  });
});
